"""Pydantic schemas for clients, maintenance, history and indicators."""

from datetime import date, datetime
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


class OrganizationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)
    ]


class OrganizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    is_demo: bool


MaintenanceKind = Literal["preventive", "corrective", "calibration"]
MaintenanceStatus = Literal["scheduled", "in_progress", "completed", "cancelled"]


class MaintenanceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    machine_id: int
    kind: MaintenanceKind
    scheduled_for: date
    technician: Optional[str] = Field(default=None, max_length=120)


class MaintenanceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: MaintenanceStatus


class MaintenanceResponse(BaseModel):
    id: int
    machine_id: int
    machine_code: str
    machine_name: str
    kind: str
    scheduled_for: date
    technician: Optional[str]
    status: str
    completed_on: Optional[date]


class HistoryEvent(BaseModel):
    id: int
    kind: str
    action: str
    resource: str
    detail: Optional[str]
    user: Optional[str]
    created_at: datetime


class HistoryPage(BaseModel):
    total: int
    items: list[HistoryEvent]


class DeviceTickets(BaseModel):
    code: str
    name: str
    tickets: int
    open: int


class Overview(BaseModel):
    """Indicators computed only from stored records."""

    days: int
    own_tickets_only: bool
    open: int
    in_progress: int
    critical_open: int
    opened_in_period: int
    resolved_in_period: int
    resolved_today: int
    average_resolution_hours: Optional[float]
    devices: int
    devices_attention: int
    maintenance_overdue: int
    maintenance_next_30_days: int
    tickets_by_device: list[DeviceTickets]


class Alert(BaseModel):
    severity: Literal["critical", "high", "medium", "low"]
    kind: Literal["ticket", "device", "maintenance", "contract"]
    reason: Literal[
        "ticket_open",
        "device_offline",
        "device_warning",
        "maintenance_overdue",
        "maintenance_soon",
        "contract_expired",
        "contract_soon",
        "contract_sla",
    ]
    subject: str
    on: Optional[date]
