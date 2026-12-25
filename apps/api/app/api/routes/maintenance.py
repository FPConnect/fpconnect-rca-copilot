"""Maintenance and calibration schedule of one client."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import ClientUser, require_client
from app.core.clock import today
from app.core.database import get_db
from app.crud.audit import record_event
from app.crud.machine import get_machine
from app.models.machine import Machine
from app.models.maintenance import MaintenanceEvent
from app.schemas.organization import (
    MaintenanceCreate,
    MaintenanceResponse,
    MaintenanceUpdate,
)

router = APIRouter()


def _response(event: MaintenanceEvent, machine: Machine) -> MaintenanceResponse:
    return MaintenanceResponse(
        id=event.id,
        machine_id=machine.id,
        machine_code=machine.code,
        machine_name=machine.name,
        kind=event.kind,
        scheduled_for=event.scheduled_for,
        technician=event.technician,
        status=event.status,
        completed_on=event.completed_on,
    )


def _record(db: Session, user: ClientUser, action: str, event, machine, detail) -> None:
    record_event(
        db,
        organization_id=user.organization_id,
        user_id=user.id,
        kind="maintenance",
        action=action,
        resource=f"{machine.code} {machine.name} {event.scheduled_for.isoformat()}",
        detail=detail,
    )


@router.get("", response_model=list[MaintenanceResponse])
def list_maintenance(
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client()),
):
    rows = (
        db.query(MaintenanceEvent, Machine)
        .join(Machine, Machine.id == MaintenanceEvent.machine_id)
        .filter(MaintenanceEvent.organization_id == current_user.organization_id)
        .order_by(MaintenanceEvent.scheduled_for.desc(), MaintenanceEvent.id.desc())
        .all()
    )
    return [_response(event, machine) for event, machine in rows]


@router.post("", response_model=MaintenanceResponse, status_code=status.HTTP_201_CREATED)
def schedule_maintenance(
    payload: MaintenanceCreate,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client(2)),
):
    machine = get_machine(db, current_user.organization_id, payload.machine_id)
    if machine is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found"
        )
    event = MaintenanceEvent(
        organization_id=current_user.organization_id,
        status="scheduled",
        **payload.model_dump(),
    )
    db.add(event)
    _record(db, current_user, "maintenance_scheduled", event, machine, event.kind)
    db.commit()
    db.refresh(event)
    return _response(event, machine)


@router.patch("/{event_id}", response_model=MaintenanceResponse)
def change_maintenance_status(
    event_id: int,
    payload: MaintenanceUpdate,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client(2)),
):
    event = (
        db.query(MaintenanceEvent)
        .filter(
            MaintenanceEvent.organization_id == current_user.organization_id,
            MaintenanceEvent.id == event_id,
        )
        .first()
    )
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Maintenance not found"
        )
    machine = db.get(Machine, event.machine_id)
    if payload.status != event.status:
        detail = f"{event.status}>{payload.status}"
        event.status = payload.status
        event.completed_on = today() if payload.status == "completed" else None
        _record(db, current_user, "maintenance_status_changed", event, machine, detail)
    db.commit()
    db.refresh(event)
    return _response(event, machine)
