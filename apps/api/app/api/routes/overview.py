"""Indicators, alerts and history computed from one client's records."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import ClientUser, require_client
from app.core import clock
from app.core.database import get_db
from app.models.machine import Machine
from app.models.maintenance import MaintenanceEvent
from app.models.organization import AuditEvent
from app.models.playbook import SLAContract
from app.models.ticket import Ticket
from app.models.user import User
from app.schemas.organization import (
    Alert,
    DeviceTickets,
    HistoryEvent,
    HistoryPage,
    Overview,
)

router = APIRouter()

ACTIVE = ("open", "in_progress")
PENDING = ("scheduled", "in_progress")
SEVERITY_ORDER = {"critical": 0, "high": 1, "medium": 2, "low": 3}
SLA_TARGET = 95


def _utc(value: datetime) -> datetime:
    """SQLite returns naive values; they are stored in UTC."""
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _visible_tickets(db: Session, user: ClientUser):
    query = db.query(Ticket).filter(Ticket.organization_id == user.organization_id)
    if user.access_level < 3:
        query = query.filter(Ticket.creator_id == user.id)
    return query


@router.get("", response_model=Overview)
def get_overview(
    days: int = Query(default=30, ge=1, le=365),
    db: Session = Depends(get_db),
    user: ClientUser = Depends(require_client()),
):
    now = datetime.now(timezone.utc)
    today = clock.today()
    start = now - timedelta(days=days)
    tickets = (
        _visible_tickets(db, user)
        .filter(
            or_(
                Ticket.status.in_(ACTIVE),
                Ticket.created_at >= start,
                Ticket.resolved_at >= start,
            )
        )
        .all()
    )
    machines = (
        db.query(Machine).filter(Machine.organization_id == user.organization_id).all()
    )
    pending = [
        day
        for (day,) in db.query(MaintenanceEvent.scheduled_for).filter(
            MaintenanceEvent.organization_id == user.organization_id,
            MaintenanceEvent.status.in_(PENDING),
        )
    ]

    opened = [t for t in tickets if t.created_at and _utc(t.created_at) >= start]
    resolved = [t for t in tickets if t.resolved_at and _utc(t.resolved_at) >= start]
    hours = [
        (_utc(t.resolved_at) - _utc(t.created_at)).total_seconds() / 3600
        for t in resolved
        if t.created_at
    ]
    by_device = []
    for machine in machines:
        related = [t for t in tickets if t.device_id == machine.code]
        in_period = sum(1 for t in opened if t.device_id == machine.code)
        active = sum(1 for t in related if t.status in ACTIVE)
        if in_period or active:
            by_device.append(
                DeviceTickets(
                    code=machine.code, name=machine.name, tickets=in_period, open=active
                )
            )
    by_device.sort(key=lambda item: (-item.tickets, -item.open, item.code))

    return Overview(
        days=days,
        own_tickets_only=user.access_level < 3,
        open=sum(1 for t in tickets if t.status == "open"),
        in_progress=sum(1 for t in tickets if t.status == "in_progress"),
        critical_open=sum(
            1 for t in tickets if t.status in ACTIVE and t.priority == "critical"
        ),
        opened_in_period=len(opened),
        resolved_in_period=len(resolved),
        resolved_today=sum(1 for t in resolved if clock.local_day(t.resolved_at) == today),
        average_resolution_hours=round(sum(hours) / len(hours), 1) if hours else None,
        devices=len(machines),
        devices_attention=sum(1 for m in machines if m.status != "online"),
        maintenance_overdue=sum(1 for day in pending if day < today),
        maintenance_next_30_days=sum(
            1 for day in pending if today <= day <= today + timedelta(days=30)
        ),
        tickets_by_device=by_device[:20],
    )


@router.get("/alerts", response_model=list[Alert])
def get_alerts(
    db: Session = Depends(get_db),
    user: ClientUser = Depends(require_client()),
):
    """List what needs attention now. An alert ends when its cause is solved."""
    today = clock.today()
    alerts: list[Alert] = []

    def add(severity, kind, reason, subject, on=None):
        alerts.append(
            Alert(severity=severity, kind=kind, reason=reason, subject=subject, on=on)
        )

    for ticket in _visible_tickets(db, user).filter(
        Ticket.status.in_(ACTIVE), Ticket.priority.in_(("critical", "high"))
    ):
        opened = clock.local_day(ticket.created_at) if ticket.created_at else None
        add(ticket.priority, "ticket", "ticket_open", f"#{ticket.id} {ticket.title}", opened)

    machines = db.query(Machine).filter(Machine.organization_id == user.organization_id)
    names = {}
    for machine in machines:
        names[machine.id] = f"{machine.code} {machine.name}"
        if machine.status == "offline":
            critical = machine.criticality in ("Alta", "Crítica")
            add("critical" if critical else "high", "device", "device_offline", names[machine.id])
        elif machine.status == "warning":
            add("medium", "device", "device_warning", names[machine.id])

    for event in db.query(MaintenanceEvent).filter(
        MaintenanceEvent.organization_id == user.organization_id,
        MaintenanceEvent.status.in_(PENDING),
        MaintenanceEvent.scheduled_for <= today + timedelta(days=7),
    ):
        overdue = event.scheduled_for < today
        add(
            "high" if overdue else "low",
            "maintenance",
            "maintenance_overdue" if overdue else "maintenance_soon",
            names[event.machine_id],
            event.scheduled_for,
        )

    for contract in db.query(SLAContract).filter(
        SLAContract.organization_id == user.organization_id
    ):
        subject = f"{contract.equipment} ({contract.vendor})"
        expires = contract.expires_at.date() if contract.expires_at else None
        if expires and expires < today:
            add("high", "contract", "contract_expired", subject, expires)
        elif expires and expires <= today + timedelta(days=30):
            add("medium", "contract", "contract_soon", subject, expires)
        if contract.sla_compliance < SLA_TARGET:
            add("medium", "contract", "contract_sla", subject)

    alerts.sort(key=lambda alert: (SEVERITY_ORDER[alert.severity], alert.on or today))
    return alerts


@router.get("/history", response_model=HistoryPage)
def get_history(
    kind: str | None = Query(default=None, max_length=20),
    search: str | None = Query(default=None, max_length=100),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: ClientUser = Depends(require_client()),
):
    query = (
        db.query(AuditEvent, User)
        .outerjoin(User, User.id == AuditEvent.user_id)
        .filter(AuditEvent.organization_id == user.organization_id)
    )
    if user.access_level < 3:
        query = query.filter(AuditEvent.user_id == user.id)
    if kind:
        query = query.filter(AuditEvent.kind == kind)
    if search:
        term = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        query = query.filter(
            or_(
                AuditEvent.resource.ilike(f"%{term}%", escape="\\"),
                User.full_name.ilike(f"%{term}%", escape="\\"),
            )
        )
    rows = query.order_by(AuditEvent.id.desc()).offset(skip).limit(limit).all()
    return HistoryPage(
        total=query.count(),
        items=[
            HistoryEvent(
                id=event.id,
                kind=event.kind,
                action=event.action,
                resource=event.resource,
                detail=event.detail,
                user=(author.full_name or author.email) if author else None,
                created_at=event.created_at,
            )
            for event, author in rows
        ],
    )
