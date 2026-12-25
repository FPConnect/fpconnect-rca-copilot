"""Device registry of one client."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import ClientUser, require_client
from app.core.database import get_db
from app.crud.audit import record_event
from app.crud.machine import (
    create_machine,
    get_machine,
    get_machine_by_code,
    get_machines,
    has_history,
    update_machine,
)
from app.schemas.machine import MachineCreate, MachineResponse, MachineUpdate

router = APIRouter()


def _record(db: Session, user: ClientUser, action: str, machine, detail=None) -> None:
    record_event(
        db,
        organization_id=user.organization_id,
        user_id=user.id,
        kind="machine",
        action=action,
        resource=f"{machine.code} {machine.name}",
        detail=detail,
    )


def _own_machine(db: Session, user: ClientUser, machine_id: int):
    machine = get_machine(db, user.organization_id, machine_id)
    if machine is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Equipment not found"
        )
    return machine


@router.get("/", response_model=List[MachineResponse])
def list_machines(
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client()),
):
    return get_machines(db, current_user.organization_id)


@router.post("/", response_model=MachineResponse, status_code=status.HTTP_201_CREATED)
def register_machine(
    payload: MachineCreate,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client(3)),
):
    if get_machine_by_code(db, current_user.organization_id, payload.code):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Code already registered"
        )
    machine = create_machine(db, current_user.organization_id, payload)
    _record(db, current_user, "machine_created", machine)
    db.commit()
    db.refresh(machine)
    return machine


@router.patch("/{machine_id}", response_model=MachineResponse)
def change_machine(
    machine_id: int,
    payload: MachineUpdate,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client(3)),
):
    machine = _own_machine(db, current_user, machine_id)
    previous = machine.status
    if update_machine(machine, payload):
        detail = f"{previous}>{machine.status}" if previous != machine.status else None
        _record(db, current_user, "machine_updated", machine, detail)
    db.commit()
    db.refresh(machine)
    return machine


@router.delete("/{machine_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client(3)),
):
    machine = _own_machine(db, current_user, machine_id)
    if has_history(db, machine):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Equipment has tickets or maintenance records",
        )
    _record(db, current_user, "machine_deleted", machine)
    db.delete(machine)
    db.commit()
