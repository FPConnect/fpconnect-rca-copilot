"""Audit trail helpers."""

from sqlalchemy.orm import Session

from app.models.organization import AuditEvent


def record_event(
    db: Session,
    *,
    organization_id: int,
    user_id: int,
    kind: str,
    action: str,
    resource: str,
    detail: str | None = None,
) -> None:
    """Add the event to the caller's transaction, so both are saved or neither is."""
    db.add(
        AuditEvent(
            organization_id=organization_id,
            user_id=user_id,
            kind=kind,
            action=action,
            resource=resource[:200],
            detail=detail,
        )
    )
