from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

class CentreOut(ORMModel):
    id: int
    name: str
    district: str
    state: str
    latitude: float | None = None
    longitude: float | None = None
    status: str
    risk_score: float = 0.0
    cheating_enabled: bool = False

class TrolleyOut(ORMModel):
    id: int
    anonymous_id: str
    centre_id: int | None = None
    baseline_empty_weight: float
    registered: bool = True

class TripOut(ORMModel):
    id: int
    trolley_id: int
    centre_id: int
    gross_weight: float | None = None
    centre_empty_weight: float | None = None
    centre_cane_weight: float | None = None
    outside_empty_weight: float | None = None
    outside_gross_weight: float | None = None
    outside_cane_weight: float | None = None
    shortfall_kg: float = 0.0
    mystery_trip_id: int | None = None
    slip_url: str | None = None
    status: str
    source: str
    complaint_hint: str | None = None
    created_at: datetime
    confirmed_at: datetime | None = None

class TripCreate(BaseModel):
    trolley_id: int
    centre_id: int
    gross_weight: float | None = None
    centre_empty_weight: float | None = None
    outside_gross_weight: float | None = None
    outside_empty_weight: float | None = None
    source: str = "FARMER"

class SlipConfirm(BaseModel):
    trip_id: int
    gross_weight: float | None = Field(default=None, gt=0)
    empty_weight: float | None = Field(default=None, ge=0)
    cane_weight: float | None = None
    mystery_trip_id: int | None = None

class MysterySelection(BaseModel):
    trolley_id: int
    centre_id: int
    outside_gross_weight: float = Field(gt=0)
    outside_empty_weight: float = Field(ge=0)

class DossierOut(ORMModel):
    id: int
    centre_id: int
    title: str
    complaint_hi: str
    evidence_json: str | None = None
    status: str
    created_at: datetime

class DossierCreate(BaseModel):
    centre_id: int
    title: str = "सही तौल शिकायत प्रपत्र"
    trip_ids: list[int] = Field(default_factory=list)
