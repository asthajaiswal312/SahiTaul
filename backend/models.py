from datetime import datetime
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base

class Centre(Base):
    __tablename__ = "centres"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    district: Mapped[str] = mapped_column(String(120), nullable=False)
    state: Mapped[str] = mapped_column(String(120), default="Uttar Pradesh")
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="NORMAL")
    risk_score: Mapped[float] = mapped_column(Float, default=0.0)
    cheating_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    trolleys: Mapped[list["Trolley"]] = relationship(back_populates="centre")
    trips: Mapped[list["Trip"]] = relationship(back_populates="centre")
    dossiers: Mapped[list["Dossier"]] = relationship(back_populates="centre")

class Trolley(Base):
    __tablename__ = "trolleys"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    anonymous_id: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    centre_id: Mapped[int | None] = mapped_column(ForeignKey("centres.id"), nullable=True)
    baseline_empty_weight: Mapped[float] = mapped_column(Float, default=1600.0)
    registered: Mapped[bool] = mapped_column(Boolean, default=True)
    centre: Mapped["Centre | None"] = relationship(back_populates="trolleys")
    trips: Mapped[list["Trip"]] = relationship(back_populates="trolley")

class Trip(Base):
    __tablename__ = "trips"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    trolley_id: Mapped[int] = mapped_column(ForeignKey("trolleys.id"), nullable=False)
    centre_id: Mapped[int] = mapped_column(ForeignKey("centres.id"), nullable=False)
    gross_weight: Mapped[float | None] = mapped_column(Float, nullable=True)
    centre_empty_weight: Mapped[float | None] = mapped_column(Float, nullable=True)
    centre_cane_weight: Mapped[float | None] = mapped_column(Float, nullable=True)
    outside_empty_weight: Mapped[float | None] = mapped_column(Float, nullable=True)
    outside_gross_weight: Mapped[float | None] = mapped_column(Float, nullable=True)
    outside_cane_weight: Mapped[float | None] = mapped_column(Float, nullable=True)
    shortfall_kg: Mapped[float] = mapped_column(Float, default=0.0)
    duplicate_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, unique=True)
    slip_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    mystery_trip_id: Mapped[int | None] = mapped_column(ForeignKey("trips.id"), nullable=True, unique=True)
    status: Mapped[str] = mapped_column(String(30), default="PENDING")
    source: Mapped[str] = mapped_column(String(30), default="FARMER")
    complaint_hint: Mapped[str | None] = mapped_column(Text, nullable=True)
    slip_data: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    trolley: Mapped["Trolley"] = relationship(back_populates="trips")
    centre: Mapped["Centre"] = relationship(back_populates="trips")

class Dossier(Base):
    __tablename__ = "dossiers"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    centre_id: Mapped[int] = mapped_column(ForeignKey("centres.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    complaint_hi: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="DRAFT")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    centre: Mapped["Centre"] = relationship(back_populates="dossiers")
