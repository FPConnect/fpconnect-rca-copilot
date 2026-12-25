"""Pydantic schemas for machines."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

ShortText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
Criticality = Literal["Baixa", "Média", "Alta", "Crítica"]
MachineStatus = Literal["online", "warning", "offline"]


class MachineCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=1, max_length=48, pattern=r"^[^/\\?#%]+$"
        ),
    ]
    name: ShortText
    location: ShortText
    type: ShortText
    model: str | None = Field(default=None, max_length=120)
    criticality: Criticality = "Média"
    status: MachineStatus = "online"


class MachineUpdate(BaseModel):
    """The code stays fixed: tickets and reports refer to it."""

    model_config = ConfigDict(extra="forbid")

    name: ShortText = None
    location: ShortText = None
    type: ShortText = None
    model: str | None = Field(default=None, max_length=120)
    criticality: Criticality = None
    status: MachineStatus = None


class MachineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    name: str
    location: str
    type: str
    model: str | None = None
    criticality: str = "Média"
    last_failure: str | None = None
    recurrent_failures: int = 0
    status: str
    last_check: datetime
