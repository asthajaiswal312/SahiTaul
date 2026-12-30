from sqlalchemy.orm import Session
from .database import SessionLocal
from .models import Centre, Trolley

CENTRES = [
    {"name": "Bijnor Purchase Centre", "district": "Bijnor", "latitude": 29.3725, "longitude": 78.1360, "status": "INSPECT", "risk_score": 2.60},
    {"name": "Moradabad Purchase Centre", "district": "Moradabad", "latitude": 28.8386, "longitude": 78.7733, "status": "WATCH", "risk_score": 1.45},
    {"name": "Baghpat Purchase Centre", "district": "Baghpat", "latitude": 28.9421, "longitude": 77.2269, "status": "NORMAL", "risk_score": 0.20},
    {"name": "Muzaffarnagar Purchase Centre", "district": "Muzaffarnagar", "latitude": 29.4727, "longitude": 77.7085, "status": "NORMAL", "risk_score": 0.65},
]

def seed_database(db: Session) -> None:
    if db.query(Centre).count() == 0:
        for data in CENTRES:
            db.add(Centre(name=data["name"], district=data["district"], state="Uttar Pradesh", latitude=data["latitude"], longitude=data["longitude"], status=data["status"], risk_score=data["risk_score"]))
        db.flush()
    if db.query(Trolley).count() == 0:
        centres = db.query(Centre).order_by(Centre.id).all()
        for index in range(1, 11):
            db.add(Trolley(anonymous_id=f"FRM-{100 + index}", centre_id=centres[(index - 1) % len(centres)].id, baseline_empty_weight=1550.0 + (index % 4) * 25))
    db.commit()

def seed_db(db: Session) -> None:
    seed_database(db)

def init_db() -> None:
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
