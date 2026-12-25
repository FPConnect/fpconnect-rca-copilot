"""Clients, managed only by the OPSPECTA master account."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import AuthenticatedUser, require_access_level
from app.core.database import get_db
from app.crud.audit import record_event
from app.models.organization import Organization
from app.schemas.organization import OrganizationCreate, OrganizationResponse

router = APIRouter()


@router.get("", response_model=list[OrganizationResponse])
def list_organizations(
    db: Session = Depends(get_db),
    _: AuthenticatedUser = Depends(require_access_level(5)),
):
    return db.query(Organization).order_by(Organization.name.asc()).all()


@router.post("", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    db: Session = Depends(get_db),
    actor: AuthenticatedUser = Depends(require_access_level(5)),
):
    existing = db.query(Organization.id).filter(
        func.lower(Organization.name) == payload.name.lower()
    )
    if existing.first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Client already registered"
        )
    organization = Organization(name=payload.name)
    db.add(organization)
    db.flush()
    record_event(
        db,
        organization_id=organization.id,
        user_id=actor.id,
        kind="user",
        action="organization_created",
        resource=organization.name,
    )
    db.commit()
    db.refresh(organization)
    return organization
