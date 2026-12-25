"""CRUD operations for User model."""

from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.organization import Organization
from app.models.user import User
from app.schemas.user import (
    ROLE_ACCESS_LEVELS,
    ManagedUserCreate,
    ManagedUserUpdate,
    UserCreate,
    UserUpdate,
)


def get_user_by_email(db: Session, email: str) -> Optional[User]:
    """Retrieve a user by email address."""
    normalized = str(email).strip().lower()
    return db.query(User).filter(func.lower(User.email) == normalized).first()


def get_user_by_id(db: Session, user_id: int) -> Optional[User]:
    """Retrieve a user by ID."""
    return db.query(User).filter(User.id == user_id).first()


def list_users(db: Session, organization_id: Optional[int] = None) -> list[User]:
    """Return accounts for access administration, optionally of a single client."""
    query = db.query(User)
    if organization_id is not None:
        query = query.filter(User.organization_id == organization_id)
    return query.order_by(User.created_at.desc(), User.id.desc()).all()


def create_user(db: Session, user_data: UserCreate) -> User:
    """Create a new user with a hashed password."""
    db_user = User(
        email=str(user_data.email).strip().lower(),
        hashed_password=hash_password(user_data.password),
        full_name=user_data.full_name,
        phone_number=user_data.phone_number,
        role="user",
        access_level=ROLE_ACCESS_LEVELS["user"],
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


def save_master(db: Session, user_data: UserCreate) -> User:
    """Create or take over the master account. The caller has verified the mailbox."""
    owner = db.query(Organization).filter(Organization.name == "OPSPECTA").first()
    if owner is None:
        owner = Organization(name="OPSPECTA")
        db.add(owner)
        db.flush()
    user = get_user_by_email(db, str(user_data.email))
    if user is None:
        user = User(email=str(user_data.email).strip().lower())
    else:
        user.token_version += 1  # Ends sessions opened with the previous password.
    user.hashed_password = hash_password(user_data.password)
    user.full_name = user_data.full_name or user.full_name
    user.phone_number = user_data.phone_number or user.phone_number
    user.role = "master"
    user.access_level = ROLE_ACCESS_LEVELS["master"]
    user.is_active = True
    user.organization_id = owner.id
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def create_managed_user(
    db: Session, user_data: ManagedUserCreate, organization_id: int
) -> User:
    """Create an account with a server-derived access level and client."""
    db_user = User(
        email=str(user_data.email).strip().lower(),
        hashed_password=hash_password(user_data.password),
        full_name=user_data.full_name,
        phone_number=user_data.phone_number,
        role=user_data.role,
        access_level=ROLE_ACCESS_LEVELS[user_data.role],
        is_active=True,
        organization_id=organization_id,
    )
    db.add(db_user)
    db.flush()
    return db_user


def update_managed_user(db: Session, user: User, user_data: ManagedUserUpdate) -> User:
    """Update access controls and revoke every existing session when they change."""
    changed = False
    if user_data.role is not None and user_data.role != user.role:
        user.role = user_data.role
        user.access_level = ROLE_ACCESS_LEVELS[user_data.role]
        changed = True
    if user_data.is_active is not None and user_data.is_active != user.is_active:
        user.is_active = user_data.is_active
        changed = True
    if (
        user_data.organization_id is not None
        and user_data.organization_id != user.organization_id
    ):
        user.organization_id = user_data.organization_id
        changed = True
    if changed:
        user.token_version += 1
    db.add(user)
    db.flush()
    return user


def update_user(db: Session, user: User, user_data: UserUpdate) -> User:
    """Update editable profile fields for an existing user."""
    if user_data.email is not None:
        user.email = str(user_data.email)
    if user_data.full_name is not None:
        user.full_name = user_data.full_name
    if user_data.phone_number is not None:
        user.phone_number = user_data.phone_number
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
