"""Playbook CRUD routes."""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import ClientUser, require_client
from app.core.database import get_db
from app.crud.audit import record_event
from app.crud.playbook import (
    create_playbook,
    delete_playbook,
    get_playbook,
    get_playbooks,
    update_playbook,
)
from app.schemas.playbook import PlaybookCreate, PlaybookResponse, PlaybookUpdate

router = APIRouter()


def _record(db: Session, user: ClientUser, action: str, resource: str) -> None:
    """Added before the change, which commits both together."""
    record_event(
        db,
        organization_id=user.organization_id,
        user_id=user.id,
        kind="playbook",
        action=action,
        resource=resource,
    )


def _own_playbook(db: Session, user: ClientUser, playbook_id: int):
    playbook = get_playbook(db, user.organization_id, playbook_id)
    if not playbook:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playbook not found")
    return playbook


@router.get("/", response_model=List[PlaybookResponse])
def list_playbooks(
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client()),
):
    return get_playbooks(db, current_user.organization_id, search=search)


@router.post("/", response_model=PlaybookResponse, status_code=status.HTTP_201_CREATED)
def create_new_playbook(
    payload: PlaybookCreate,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client(3)),
):
    _record(db, current_user, "playbook_created", payload.title)
    return create_playbook(db, current_user.organization_id, payload)


@router.put("/{playbook_id}", response_model=PlaybookResponse)
def update_existing_playbook(
    playbook_id: int,
    payload: PlaybookUpdate,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client(3)),
):
    _record(db, current_user, "playbook_updated", _own_playbook(db, current_user, playbook_id).title)
    return update_playbook(db, current_user.organization_id, playbook_id, payload)


@router.delete("/{playbook_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_playbook(
    playbook_id: int,
    db: Session = Depends(get_db),
    current_user: ClientUser = Depends(require_client(3)),
):
    _record(db, current_user, "playbook_deleted", _own_playbook(db, current_user, playbook_id).title)
    delete_playbook(db, current_user.organization_id, playbook_id)
