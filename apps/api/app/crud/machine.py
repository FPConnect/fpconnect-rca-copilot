"""CRUD operations for a client's devices."""

from datetime import datetime, timezone

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.machine import Machine
from app.models.maintenance import MaintenanceEvent
from app.models.ticket import Ticket
from app.schemas.machine import MachineCreate, MachineUpdate


def get_machines(db: Session, organization_id: int) -> list[Machine]:
    return (
        db.query(Machine)
        .filter(Machine.organization_id == organization_id)
        .order_by(Machine.code.asc())
        .all()
    )


def get_machine(db: Session, organization_id: int, machine_id: int) -> Machine | None:
    return (
        db.query(Machine)
        .filter(Machine.organization_id == organization_id, Machine.id == machine_id)
        .first()
    )


def get_machine_by_code(db: Session, organization_id: int, code: str) -> Machine | None:
    return (
        db.query(Machine)
        .filter(
            Machine.organization_id == organization_id,
            func.lower(Machine.code) == code.strip().lower(),
        )
        .first()
    )


def create_machine(db: Session, organization_id: int, payload: MachineCreate) -> Machine:
    machine = Machine(organization_id=organization_id, **payload.model_dump())
    db.add(machine)
    db.flush()
    return machine


def update_machine(machine: Machine, payload: MachineUpdate) -> list[str]:
    """Apply the changes and return the names of the fields that changed."""
    changed = []
    for field, value in payload.model_dump(exclude_unset=True).items():
        if getattr(machine, field) != value:
            setattr(machine, field, value)
            changed.append(field)
    if changed:
        machine.last_check = datetime.now(timezone.utc)
    return changed


def has_history(db: Session, machine: Machine) -> bool:
    """Whether tickets or maintenance records refer to the device."""
    in_maintenance = db.query(MaintenanceEvent.id).filter(
        MaintenanceEvent.machine_id == machine.id
    )
    in_tickets = db.query(Ticket.id).filter(
        Ticket.organization_id == machine.organization_id,
        Ticket.device_id == machine.code,
    )
    return in_maintenance.first() is not None or in_tickets.first() is not None
