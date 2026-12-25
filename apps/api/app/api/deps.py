"""Shared authentication and authorization dependencies."""

from dataclasses import dataclass
from typing import Optional

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.crud.user import get_user_by_id
from app.models.organization import Organization


@dataclass(frozen=True)
class AuthenticatedUser:
    id: int
    role: str
    access_level: int
    # The client whose data this request may read and change.
    organization_id: Optional[int] = None


@dataclass(frozen=True)
class ClientUser(AuthenticatedUser):
    """An authenticated user whose client is known."""

    organization_id: int = 0


def get_current_user(
    authorization: Optional[str] = Header(None),
    x_organization_id: Optional[int] = Header(None),
    db: Session = Depends(get_db),
) -> AuthenticatedUser:
    """Validate a token against the account's current server-side access state."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )
    token = authorization.split(" ", 1)[1]
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    try:
        user_id = int(payload["sub"])
        access_level = int(payload.get("access_level", 0))
        token_version = int(payload.get("ver", 0))
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token claims",
        ) from exc
    if user_id <= 0 or access_level not in range(1, 6):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token claims"
        )
    user = get_user_by_id(db, user_id)
    if (
        not user
        or not user.is_active
        or token_version != user.token_version
        or access_level != user.access_level
        or str(payload.get("role", "")) != user.role
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked token",
        )
    organization_id = user.organization_id
    if x_organization_id is not None and x_organization_id != organization_id:
        # Only the OPSPECTA master account may look at another client.
        if user.access_level != 5:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions"
            )
        if db.get(Organization, x_organization_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Client not found"
            )
        organization_id = x_organization_id
    return AuthenticatedUser(
        id=user.id,
        role=user.role,
        access_level=user.access_level,
        organization_id=organization_id,
    )


def get_current_user_id(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> int:
    return current_user.id


def require_access_level(minimum: int):
    """Build a dependency that enforces the signed RBAC access level."""

    def dependency(
        current_user: AuthenticatedUser = Depends(get_current_user),
    ) -> AuthenticatedUser:
        if current_user.access_level < minimum:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions"
            )
        return current_user

    return dependency


def require_client(minimum: int = 1):
    """Require an access level and a client. Accounts without a client see nothing."""

    def dependency(
        current_user: AuthenticatedUser = Depends(require_access_level(minimum)),
    ) -> ClientUser:
        if current_user.organization_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is not linked to a client",
            )
        return ClientUser(
            id=current_user.id,
            role=current_user.role,
            access_level=current_user.access_level,
            organization_id=current_user.organization_id,
        )

    return dependency
