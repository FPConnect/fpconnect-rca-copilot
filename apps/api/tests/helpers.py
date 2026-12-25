"""Shared test data."""

from sqlalchemy.orm import Session

from app.models.organization import Organization
from app.models.user import User


def organization_id(db: Session, name: str = "Cliente A") -> int:
    """Return the id of a client, creating it when needed."""
    organization = db.query(Organization).filter(Organization.name == name).first()
    if organization is None:
        organization = Organization(name=name)
        db.add(organization)
        db.commit()
    return organization.id


def link_to_client(db: Session, email: str, name: str = "Cliente A") -> None:
    db.query(User).filter(User.email == email).update(
        {User.organization_id: organization_id(db, name)}
    )
    db.commit()
