import hashlib
from datetime import datetime, timedelta
from random import Random
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..models import Centre, Trolley, Trip

TARE_TOLERANCE_KG = 100.0
SHORTFALL_THRESHOLD_KG = 50.0
AUDIT_PAIR_WINDOW_MINUTES = 180

def calculate_cane_weight(gross_weight: float, tare_weight: float) -> float:
    return round(max(0.0, float(gross_weight) - float(tare_weight)), 2)

def calculate_shortfall(centre_cane_weight: float, outside_cane_weight: float) -> float:
    return round(max(0.0, float(outside_cane_weight) - float(centre_cane_weight)), 2)

def calculate_gap_pct(centre_cane_weight: float, outside_cane_weight: float) -> float:
    if outside_cane_weight <= 0:
        return 0.0
    return round(max(0.0, (float(outside_cane_weight) - float(centre_cane_weight)) / float(outside_cane_weight) * 100), 2)

def recalculate_centre_status(db: Session, centre: Centre) -> dict:
    trips = list(db.scalars(
        select(Trip).where(
            Trip.centre_id == centre.id,
            Trip.source.in_(("MYSTERY", "JUDGE")),
            Trip.outside_cane_weight.is_not(None),
            Trip.centre_cane_weight.is_not(None),
        )
    ))

    gaps_by_trolley: dict[int, list[float]] = {}
    for trip in trips:
        if trip.source == "MYSTERY" and trip.status not in {"SHORTFALL", "VERIFIED"}:
            continue
        gap_pct = calculate_gap_pct(trip.centre_cane_weight or 0.0, trip.outside_cane_weight or 0.0)
        gaps_by_trolley.setdefault(trip.trolley_id, []).append(gap_pct)

    farmer_gaps = [sum(gaps) / len(gaps) for gaps in gaps_by_trolley.values()]
    test_count = len(farmer_gaps)
    avg_gap_pct = round(sum(farmer_gaps) / len(farmer_gaps), 2) if farmer_gaps else 0.0
    if test_count >= 10 and avg_gap_pct >= 2.0:
        status = "INSPECT"
    elif test_count >= 5 and avg_gap_pct >= 1.2:
        status = "WATCH"
    else:
        status = "NORMAL"

    centre.status = status
    centre.risk_score = avg_gap_pct
    return {"test_count": test_count, "avg_gap_pct": avg_gap_pct, "status": status}

def check_tare_drift(current_empty_weight: float, baseline_empty_weight: float) -> dict:
    drift = round(float(current_empty_weight) - float(baseline_empty_weight), 2)
    return {"drift_kg": drift, "suspect": abs(drift) > TARE_TOLERANCE_KG}

def sha256_bytes(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()

def sha256_file(path: str) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

def pick_audit_trolleys(db: Session, centre_id: int, count: int = 1) -> list[Trolley]:
    cutoff = datetime.utcnow() - timedelta(minutes=AUDIT_PAIR_WINDOW_MINUTES)
    pending_trolley_ids = set(db.scalars(
        select(Trip.trolley_id).where(
            Trip.centre_id == centre_id,
            Trip.source == "MYSTERY",
            Trip.status == "AUDIT_SELECTED",
            Trip.created_at >= cutoff,
        )
    ))
    day_start = datetime.combine(datetime.utcnow().date(), datetime.min.time())
    tested_trolley_ids = set(db.scalars(
        select(Trip.trolley_id).where(
            Trip.centre_id == centre_id,
            Trip.source == "MYSTERY",
            Trip.status.in_(("SHORTFALL", "VERIFIED")),
            Trip.created_at >= day_start,
        )
    ))
    excluded_trolley_ids = pending_trolley_ids | tested_trolley_ids
    trolleys = list(db.scalars(select(Trolley).where(Trolley.centre_id == centre_id, Trolley.registered.is_(True))))
    trolleys = [trolley for trolley in trolleys if trolley.id not in excluded_trolley_ids]
    if not trolleys:
        return []
    seed = f"{centre_id}-{datetime.utcnow().date().isoformat()}"
    ranked = sorted(trolleys, key=lambda trolley: Random(f"{seed}-{trolley.id}").random())
    return ranked[:max(0, count)]

def pick_audit_trolley(db: Session, centre_id: int) -> Trolley | None:
    selections = pick_audit_trolleys(db, centre_id, 1)
    return selections[0] if selections else None

def is_duplicate(db: Session, duplicate_hash: str) -> bool:
    return db.scalar(select(Trip.id).where(Trip.duplicate_hash == duplicate_hash)) is not None
