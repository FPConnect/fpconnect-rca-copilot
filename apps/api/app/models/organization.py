"""Client organizations, the boundary that separates one client's data from another's."""

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, func

from app.core.base import Base


class Organization(Base):
    """A client. Every operational record belongs to exactly one."""

    __tablename__ = "organizations"

    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False, unique=True)
    # Marks fictitious data, so reports and screens can say so.
    is_demo = Column(Boolean, default=False, server_default="false", nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AuditEvent(Base):
    """What was done, by whom, in one client's data. Kept when the record is deleted."""

    __tablename__ = "audit_events"

    id = Column(Integer, primary_key=True)
    organization_id = Column(
        Integer, ForeignKey("organizations.id"), nullable=False, index=True
    )
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    kind = Column(String(20), nullable=False)
    action = Column(String(40), nullable=False)
    resource = Column(String(200), nullable=False)
    detail = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
