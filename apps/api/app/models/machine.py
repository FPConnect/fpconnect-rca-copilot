"""Machine ORM model."""

from sqlalchemy import (
    Column,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    func,
)

from app.core.base import Base


class Machine(Base):
    """Medical machine monitored by the platform."""

    __tablename__ = "machines"
    __table_args__ = (
        UniqueConstraint("organization_id", "code", name="uq_machines_organization_code"),
    )

    id = Column(Integer, primary_key=True, index=True)
    organization_id = Column(
        Integer, ForeignKey("organizations.id"), nullable=True, index=True
    )
    code = Column(String, nullable=False)
    name = Column(String, nullable=False)
    location = Column(String, nullable=False)
    type = Column(String, nullable=False)
    model = Column(String, nullable=True)
    criticality = Column(String, default="Média", nullable=False)
    last_failure = Column(String, nullable=True)
    recurrent_failures = Column(Integer, default=0, nullable=False)
    status = Column(
        Enum("online", "warning", "offline", name="machine_status"),
        default="online",
        nullable=False,
    )
    last_check = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
