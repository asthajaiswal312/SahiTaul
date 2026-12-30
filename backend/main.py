import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, select, text
from sqlalchemy.orm import Session

from .database import Base, engine, get_db
from .models import Centre, Dossier, Trolley, Trip
from .schemas import CentreOut, DossierCreate, DossierOut, MysterySelection, SlipConfirm, TripCreate, TripOut, TrolleyOut
from .seed import seed_database
from .services.adaption_service import adaption_service
from .services.engine import AUDIT_PAIR_WINDOW_MINUTES, SHORTFALL_THRESHOLD_KG, calculate_cane_weight, calculate_shortfall, check_tare_drift, is_duplicate, pick_audit_trolley, recalculate_centre_status, sha256_bytes

load_dotenv()
PROJECT_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST_DIR = PROJECT_DIR / "frontend" / "dist"
UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Sahi Taul API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

@app.on_event("startup")
def startup() -> None:
    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        columns = {column["name"] for column in inspect(connection).get_columns("trips")}
        if "mystery_trip_id" not in columns:
            connection.execute(text("ALTER TABLE trips ADD COLUMN mystery_trip_id INTEGER"))
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_trips_mystery_trip_id ON trips (mystery_trip_id)"))
    db = next(get_db())
    try:
        seed_database(db)
    finally:
        db.close()

@app.get("/")
def root():
    index_file = FRONTEND_DIST_DIR / "index.html"
    if index_file.is_file():
        return FileResponse(index_file)
    return {"status": "ok", "docs": "/docs", "health": "/health"}

@app.get("/health")
@app.get("/api/health")
def health():
    return {"status": "ok", "service": "Sahi Taul"}

@app.get("/api/centres", response_model=list[CentreOut])
@app.get("/centres", response_model=list[CentreOut], include_in_schema=False)
def list_centres(db: Session = Depends(get_db)):
    return db.scalars(select(Centre).order_by(Centre.id)).all()

@app.get("/api/centres/{centre_id}", response_model=CentreOut)
def get_centre(centre_id: int, db: Session = Depends(get_db)):
    centre = db.get(Centre, centre_id)
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found")
    return centre

@app.get("/api/trolleys", response_model=list[TrolleyOut])
def list_trolleys(centre_id: int | None = None, db: Session = Depends(get_db)):
    statement = select(Trolley).order_by(Trolley.id)
    if centre_id is not None:
        statement = statement.where(Trolley.centre_id == centre_id)
    return db.scalars(statement).all()

@app.post("/api/trips", response_model=TripOut)
def create_trip(payload: TripCreate, db: Session = Depends(get_db)):
    trolley = db.get(Trolley, payload.trolley_id)
    centre = db.get(Centre, payload.centre_id)
    if not trolley or not centre:
        raise HTTPException(status_code=404, detail="Trolley or centre not found")
    if trolley.centre_id not in (None, centre.id):
        raise HTTPException(status_code=400, detail="Selected trolley is not assigned to this centre")
    trip = Trip(trolley_id=trolley.id, centre_id=centre.id, gross_weight=payload.gross_weight, centre_empty_weight=payload.centre_empty_weight, outside_gross_weight=payload.outside_gross_weight, outside_empty_weight=payload.outside_empty_weight, source=payload.source, status="PENDING")
    db.add(trip)
    db.commit()
    db.refresh(trip)
    return trip

@app.post("/api/trips/upload", response_model=TripOut)
async def upload_slip(trolley_id: Annotated[int, Form()], centre_id: Annotated[int, Form()], file: Annotated[UploadFile, File()], gross_weight: Annotated[float | None, Form()] = None, centre_empty_weight: Annotated[float | None, Form()] = None, db: Session = Depends(get_db)):
    trolley = db.get(Trolley, trolley_id)
    centre = db.get(Centre, centre_id)
    if not trolley or not centre:
        raise HTTPException(status_code=404, detail="Trolley or centre not found")
    if trolley.centre_id not in (None, centre.id):
        raise HTTPException(status_code=400, detail="Selected trolley is not assigned to this centre")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Upload is empty")
    if gross_weight is not None and gross_weight <= 0:
        raise HTTPException(status_code=400, detail="Gross weight must be greater than zero")
    if centre_empty_weight is not None and centre_empty_weight < 0:
        raise HTTPException(status_code=400, detail="Tare weight cannot be negative")
    if gross_weight is not None and centre_empty_weight is not None and gross_weight <= centre_empty_weight:
        raise HTTPException(status_code=400, detail="Gross weight must be greater than tare weight")
    duplicate_hash = sha256_bytes(content)
    if is_duplicate(db, duplicate_hash):
        raise HTTPException(status_code=409, detail="Duplicate slip detected")
    safe_name = f"{duplicate_hash[:12]}-{Path(file.filename or 'slip').name}"
    (UPLOAD_DIR / safe_name).write_bytes(content)
    parsed = adaption_service.extract_upload(content, file.content_type, file.filename or "")
    parsed_gross = gross_weight if gross_weight is not None else parsed.get("gross_weight")
    parsed_tare = centre_empty_weight if centre_empty_weight is not None else parsed.get("tare_weight")
    trip = Trip(trolley_id=trolley.id, centre_id=centre.id, gross_weight=parsed_gross, centre_empty_weight=parsed_tare, duplicate_hash=duplicate_hash, slip_url=f"/uploads/{safe_name}", source="FARMER", status="PENDING", slip_data=json.dumps(parsed, ensure_ascii=False))
    db.add(trip)
    db.commit()
    db.refresh(trip)
    return trip

@app.post("/api/trips/confirm", response_model=TripOut)
def confirm_trip(payload: SlipConfirm, db: Session = Depends(get_db)):
    trip = db.get(Trip, payload.trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    if trip.confirmed_at is not None:
        raise HTTPException(status_code=409, detail="Slip has already been confirmed")
    if payload.gross_weight is not None:
        trip.gross_weight = payload.gross_weight
    if payload.empty_weight is not None:
        trip.centre_empty_weight = payload.empty_weight
    if trip.source == "FARMER":
        if trip.gross_weight is None or trip.centre_empty_weight is None:
            raise HTTPException(status_code=400, detail="Gross and tare weights are required to confirm a slip")
        if trip.gross_weight <= 0 or trip.centre_empty_weight < 0 or trip.gross_weight <= trip.centre_empty_weight:
            raise HTTPException(status_code=400, detail="Gross weight must be greater than tare weight")
        trip.centre_cane_weight = calculate_cane_weight(trip.gross_weight, trip.centre_empty_weight)

    if payload.mystery_trip_id is not None:
        if trip.source != "FARMER":
            raise HTTPException(status_code=400, detail="Only a centre slip can be paired with a mystery weighing")
        mystery_trip = db.get(Trip, payload.mystery_trip_id)
        if not mystery_trip or mystery_trip.source != "MYSTERY":
            raise HTTPException(status_code=404, detail="Mystery weighing not found")
        if mystery_trip.status != "AUDIT_SELECTED":
            raise HTTPException(status_code=409, detail="Mystery weighing has already been paired or is no longer pending")
        if mystery_trip.trolley_id != trip.trolley_id or mystery_trip.centre_id != trip.centre_id:
            raise HTTPException(status_code=400, detail="Mystery weighing does not match this centre and trolley")
        elapsed_minutes = (trip.created_at - mystery_trip.created_at).total_seconds() / 60
        if elapsed_minutes < 0 or elapsed_minutes > AUDIT_PAIR_WINDOW_MINUTES:
            raise HTTPException(status_code=400, detail=f"Centre slip must be uploaded within {AUDIT_PAIR_WINDOW_MINUTES} minutes of the independent weighing")
        if db.scalar(select(Trip.id).where(Trip.mystery_trip_id == mystery_trip.id)):
            raise HTTPException(status_code=409, detail="Mystery weighing is already paired")
        trip.mystery_trip_id = mystery_trip.id
        trip.outside_gross_weight = mystery_trip.outside_gross_weight
        trip.outside_empty_weight = mystery_trip.outside_empty_weight
        trip.outside_cane_weight = mystery_trip.outside_cane_weight
        mystery_trip.centre_cane_weight = trip.centre_cane_weight
        mystery_trip.gross_weight = trip.gross_weight
        mystery_trip.centre_empty_weight = trip.centre_empty_weight
        mystery_trip.shortfall_kg = calculate_shortfall(trip.centre_cane_weight, mystery_trip.outside_cane_weight or 0.0)
        mystery_trip.status = "SHORTFALL" if mystery_trip.shortfall_kg > SHORTFALL_THRESHOLD_KG else "VERIFIED"
    if trip.centre_cane_weight is not None and trip.outside_cane_weight is not None:
        trip.shortfall_kg = calculate_shortfall(trip.centre_cane_weight, trip.outside_cane_weight)
    trip.confirmed_at = trip.confirmed_at or datetime.utcnow()
    if trip.centre_empty_weight is not None:
        trolley = db.get(Trolley, trip.trolley_id)
        trip.complaint_hint = json.dumps(check_tare_drift(trip.centre_empty_weight, trolley.baseline_empty_weight), ensure_ascii=False)
    trip.status = "SHORTFALL" if trip.shortfall_kg > SHORTFALL_THRESHOLD_KG else "VERIFIED"
    recalculate_centre_status(db, db.get(Centre, trip.centre_id))
    db.commit()
    db.refresh(trip)
    return trip

@app.get("/api/trips", response_model=list[TripOut])
def list_trips(db: Session = Depends(get_db)):
    return db.scalars(select(Trip).order_by(Trip.created_at.desc())).all()

@app.get("/api/trips/{trip_id}", response_model=TripOut)
def get_trip(trip_id: int, db: Session = Depends(get_db)):
    trip = db.get(Trip, trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    return trip

@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db)):
    output = []
    for centre in db.scalars(select(Centre).order_by(Centre.id)).all():
        trips = db.scalars(select(Trip).where(Trip.centre_id == centre.id)).all()
        verified = sum(trip.status == "VERIFIED" for trip in trips)
        shortfalls = sum(trip.status == "SHORTFALL" for trip in trips)
        total = sum(trip.shortfall_kg for trip in trips)
        stats = recalculate_centre_status(db, centre)
        output.append({
            "centre": CentreOut.model_validate(centre).model_dump(),
            "trip_count": len(trips),
            "verified_count": verified,
            "shortfall_count": shortfalls,
            "total_shortfall_kg": round(total, 2),
            "test_count": stats["test_count"],
            "avg_gap_pct": stats["avg_gap_pct"],
        })
    db.commit()
    return {"centres": output}

@app.get("/api/audit/select")
@app.get("/api/mystery/select")
def select_audit(centre_id: int, db: Session = Depends(get_db)):
    if not db.get(Centre, centre_id):
        raise HTTPException(status_code=404, detail="Centre not found")
    trolley = pick_audit_trolley(db, centre_id)
    if not trolley:
        raise HTTPException(status_code=404, detail="No eligible trolley")
    return {"trolley": TrolleyOut.model_validate(trolley).model_dump(), "anonymous_id": trolley.anonymous_id}

@app.post("/api/audit/submit")
@app.post("/api/mystery/submit")
def submit_mystery(payload: MysterySelection, db: Session = Depends(get_db)):
    trolley = db.get(Trolley, payload.trolley_id)
    centre = db.get(Centre, payload.centre_id)
    if not trolley or not centre:
        raise HTTPException(status_code=404, detail="Trolley or centre not found")
    if payload.outside_empty_weight >= payload.outside_gross_weight:
        raise HTTPException(status_code=400, detail="Outside tare weight must be lower than gross weight")
    if trolley.centre_id not in (None, centre.id):
        raise HTTPException(status_code=400, detail="Selected trolley is not assigned to this centre")
    cutoff = datetime.utcnow() - timedelta(minutes=AUDIT_PAIR_WINDOW_MINUTES)
    day_start = datetime.combine(datetime.utcnow().date(), datetime.min.time())
    pending_audit = db.scalar(
        select(Trip.id).where(
            Trip.trolley_id == trolley.id,
            Trip.centre_id == centre.id,
            Trip.source == "MYSTERY",
            Trip.status == "AUDIT_SELECTED",
            Trip.created_at >= cutoff,
        )
    )
    if pending_audit:
        raise HTTPException(status_code=409, detail="This trolley already has a pending mystery weighing")
    completed_audit = db.scalar(
        select(Trip.id).where(
            Trip.trolley_id == trolley.id,
            Trip.centre_id == centre.id,
            Trip.source == "MYSTERY",
            Trip.status.in_(("SHORTFALL", "VERIFIED")),
            Trip.created_at >= day_start,
        )
    )
    if completed_audit:
        raise HTTPException(status_code=409, detail="This trolley has already completed a mystery weighing today")
    outside_cane = calculate_cane_weight(payload.outside_gross_weight, payload.outside_empty_weight)
    trip = Trip(trolley_id=trolley.id, centre_id=centre.id, outside_gross_weight=payload.outside_gross_weight, outside_empty_weight=payload.outside_empty_weight, outside_cane_weight=outside_cane, source="MYSTERY", status="AUDIT_SELECTED")
    db.add(trip)
    db.commit()
    db.refresh(trip)
    return TripOut.model_validate(trip).model_dump()

@app.post("/api/judge/set-cheat")
def set_cheat(centre_id: int, enabled: bool = True, db: Session = Depends(get_db)):
    centre = db.get(Centre, centre_id)
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found")
    centre.cheating_enabled = enabled
    db.commit()
    return {"centre_id": centre_id, "cheating_enabled": enabled}

@app.post("/api/judge/simulate")
def simulate(centre_id: int, trip_count: int = 10, db: Session = Depends(get_db)):
    centre = db.get(Centre, centre_id)
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found")
    centre.cheating_enabled = True
    centre_trolleys = list(db.scalars(select(Trolley).where(Trolley.centre_id == centre_id)))
    all_trolleys = list(db.scalars(select(Trolley).limit(trip_count)))
    trolleys = (centre_trolleys + [trolley for trolley in all_trolleys if trolley not in centre_trolleys])[:max(trip_count, len(centre_trolleys))]
    created = []
    for index in range(max(1, min(trip_count, 20))):
        if not trolleys:
            break
        trolley = trolleys[index % len(trolleys)]
        gross = 8500.0 + index * 40
        fake_tare = trolley.baseline_empty_weight + 650.0
        outside_tare = trolley.baseline_empty_weight
        centre_cane = calculate_cane_weight(gross, fake_tare)
        outside_cane = calculate_cane_weight(gross, outside_tare)
        trip = Trip(trolley_id=trolley.id, centre_id=centre.id, gross_weight=gross, centre_empty_weight=fake_tare, centre_cane_weight=centre_cane, outside_gross_weight=gross, outside_empty_weight=outside_tare, outside_cane_weight=outside_cane, shortfall_kg=calculate_shortfall(centre_cane, outside_cane), source="JUDGE", status="SHORTFALL")
        db.add(trip)
        created.append(trip)
    db.commit()
    recalculate_centre_status(db, centre)
    db.commit()
    return {"centre_id": centre_id, "cheating_enabled": True, "created_trip_count": len(created)}

@app.get("/api/evidence/{centre_id}")
def evidence(centre_id: int, db: Session = Depends(get_db)):
    centre = db.get(Centre, centre_id)
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found")
    trips = db.scalars(select(Trip).where(Trip.centre_id == centre_id).order_by(Trip.created_at.desc())).all()
    return {"centre": CentreOut.model_validate(centre).model_dump(), "trips": [TripOut.model_validate(trip).model_dump() for trip in trips]}

@app.get("/api/dossiers", response_model=list[DossierOut])
def list_dossiers(db: Session = Depends(get_db)):
    return db.scalars(select(Dossier).order_by(Dossier.created_at.desc())).all()

@app.post("/api/dossiers", response_model=DossierOut)
def create_dossier(payload: DossierCreate, db: Session = Depends(get_db)):
    centre = db.get(Centre, payload.centre_id)
    if not centre:
        raise HTTPException(status_code=404, detail="Centre not found")
    statement = select(Trip).where(Trip.centre_id == centre.id, Trip.status.in_(("VERIFIED", "SHORTFALL")))
    if payload.trip_ids:
        statement = statement.where(Trip.id.in_(payload.trip_ids))
    trips = list(db.scalars(statement))
    paired_audit_ids = {trip.mystery_trip_id for trip in trips if trip.mystery_trip_id is not None}
    trips = [trip for trip in trips if not (trip.source == "MYSTERY" and trip.id in paired_audit_ids)]
    trip_ids = [trip.id for trip in trips]
    shortfall = sum(trip.shortfall_kg for trip in trips)
    complaint = adaption_service.complaint(centre.name, centre.district, shortfall, len(trips))
    dossier = Dossier(centre_id=centre.id, title=payload.title, complaint_hi=complaint, evidence_json=json.dumps({"trip_ids": trip_ids, "total_shortfall_kg": shortfall}, ensure_ascii=False), status="READY")
    db.add(dossier)
    db.commit()
    db.refresh(dossier)
    return dossier

if FRONTEND_DIST_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST_DIR), html=True), name="frontend")
