import hashlib
from datetime import datetime
from random import Random
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..models import Centre, Trolley, Trip

TARE_TOLERANCE_KG = 100.0
SHORTFALL_THRESHOLD_KG = 50.0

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

    gaps = []
    for trip in trips:
        gap_pct = calculate_gap_pct(trip.centre_cane_weight or 0.0, trip.outside_cane_weight or 0.0)
        gaps.append(gap_pct)

    test_count = len(set(trip.trolley_id for trip in trips))
    avg_gap_pct = round(sum(gaps) / len(gaps), 2) if gaps else 0.0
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
    trolleys = list(db.scalars(select(Trolley).where(Trolley.centre_id == centre_id, Trolley.registered.is_(True))))
    if not trolleys:
        trolleys = list(db.scalars(select(Trolley).where(Trolley.registered.is_(True))))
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
