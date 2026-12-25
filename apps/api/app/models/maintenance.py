"""Maintenance and calibration schedule."""

from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, String, func

from app.core.base import Base


class MaintenanceEvent(Base):
    """A planned or finished intervention on one registered device."""

    __tablename__ = "maintenance_events"

    id = Column(Integer, primary_key=True)
    organization_id = Column(
        Integer, ForeignKey("organizations.id"), nullable=False, index=True
    )
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=False, index=True)
    kind = Column(String(20), nullable=False)
    scheduled_for = Column(Date, nullable=False)
    technician = Column(String(120), nullable=True)
    status = Column(String(20), default="scheduled", nullable=False)
    completed_on = Column(Date, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
