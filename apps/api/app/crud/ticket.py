"""CRUD operations for Ticket model."""

from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models.ticket import (
    RCASuggestion,
    Ticket,
    TicketAttachment,
    TicketLog,
)
from app.schemas.ticket import TicketCreate, TicketUpdate

FINISHED = ("resolved", "closed")


def get_tickets(
    db: Session,
    organization_id: int,
    skip: int = 0,
    limit: int = 100,
    creator_id: int | None = None,
) -> List[Ticket]:
    """Retrieve a paginated list, optionally scoped to one creator."""
    query = db.query(Ticket).filter(Ticket.organization_id == organization_id)
    if creator_id is not None:
        query = query.filter(Ticket.creator_id == creator_id)
    return query.order_by(Ticket.id.desc()).offset(skip).limit(limit).all()


def get_ticket_by_id(
    db: Session, organization_id: int, ticket_id: int
) -> Optional[Ticket]:
    """Retrieve one of the client's tickets."""
    return (
        db.query(Ticket)
        .filter(Ticket.organization_id == organization_id, Ticket.id == ticket_id)
        .first()
    )


def create_ticket(
    db: Session, organization_id: int, ticket_data: TicketCreate, creator_id: int
) -> Ticket:
    """Create a new ticket in the caller's transaction."""
    db_ticket = Ticket(
        organization_id=organization_id,
        creator_id=creator_id,
        **ticket_data.model_dump(),
    )
    db.add(db_ticket)
    db.flush()
    return db_ticket


def update_ticket(ticket: Ticket, ticket_data: TicketUpdate) -> None:
    """Apply the changes and keep the resolution time in step with the status."""
    for field, value in ticket_data.model_dump(exclude_unset=True).items():
        setattr(ticket, field, value)
    if ticket.status not in FINISHED:
        ticket.resolved_at = None
    elif ticket.resolved_at is None:
        ticket.resolved_at = datetime.now(timezone.utc)


def delete_ticket(db: Session, ticket: Ticket) -> None:
    """Delete a ticket with the records that depend on it."""
    for model in (TicketAttachment, TicketLog, RCASuggestion):
        db.query(model).filter(model.ticket_id == ticket.id).delete(
            synchronize_session=False
        )
    db.delete(ticket)


def create_ticket_attachment(
    db: Session,
    *,
    ticket_id: int,
    uploader_id: int,
    object_key: str,
    filename: str,
    content_type: str,
    size_bytes: int,
) -> TicketAttachment:
    """Persist metadata for an uploaded ticket attachment."""
    db_attachment = TicketAttachment(
        ticket_id=ticket_id,
        uploader_id=uploader_id,
        object_key=object_key,
        filename=filename,
        content_type=content_type,
        size_bytes=size_bytes,
    )
    db.add(db_attachment)
    db.commit()
    db.refresh(db_attachment)
    return db_attachment


def get_ticket_attachments(db: Session, ticket_id: int) -> List[TicketAttachment]:
    """Retrieve all attachments for a ticket."""
    return db.query(TicketAttachment).filter(TicketAttachment.ticket_id == ticket_id).all()


def complete_ticket_analysis(
    db: Session,
    ticket: Ticket,
    *,
    root_cause: str,
    recommendation: str,
    commit: bool = True,
) -> Ticket:
    """Persist a human-reviewed result, optionally within a caller transaction.

    With commit=False, the caller must commit the audit event and result
    atomically. This prevents confirmed conclusions without an audit record.
    """
    ticket.root_cause = root_cause
    ticket.recommendation = recommendation
    ticket.analysis_completed = datetime.now(timezone.utc)
    if commit:
        db.commit()
        db.refresh(ticket)
    else:
        db.flush()
    return ticket
