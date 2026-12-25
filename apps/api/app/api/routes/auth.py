"""Authentication routes: register and login."""

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, status
from jwt import InvalidTokenError
from sqlalchemy import text
from sqlalchemy.orm import Session
import structlog

from app.core.config import settings
from app.core.database import get_db
from app.api.deps import get_current_user_id
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    limiter,
    password_needs_rehash,
    validate_password,
    verify_password,
)
from app.crud.user import (
    create_user,
    get_user_by_email,
    get_user_by_id,
    save_master,
    update_user,
)
from app.models.email_verification import EmailVerificationCode
from app.schemas.user import (
    PasswordChange,
    RefreshTokenRequest,
    TokenResponse,
    UserCreate,
    UserCreateVerified,
    UserLogin,
    UserResponse,
    VerificationCodeRequest,
    VerificationCodeResponse,
    UserUpdate,
)
from app.services.email_sender import EmailDeliveryError, send_registration_code

router = APIRouter()
log = structlog.get_logger()

VERIFICATION_TTL_SECONDS = 10 * 60
MAX_CODE_ATTEMPTS = 5
LOGIN_RATE_LIMIT = "1000/minute" if settings.app_env == "development" else "5/minute"
REGISTRATION_RATE_LIMIT = (
    "1000/minute" if settings.app_env == "development" else "3/minute"
)
REFRESH_RATE_LIMIT = "1000/minute" if settings.app_env == "development" else "20/minute"
PASSWORD_CHANGE_RATE_LIMIT = (
    "1000/minute" if settings.app_env == "development" else "5/minute"
)


def _rate_limit_bucket(action: str, identifier: str) -> str:
    """Hash rate-limit subjects so addresses and tokens are never stored verbatim."""
    payload = f"{action}:{identifier.strip().lower()}".encode("utf-8")
    return hmac.new(
        settings.secret_key.encode("utf-8"), payload, hashlib.sha256
    ).hexdigest()


def _client_identifier(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").split(",", 1)[0].strip()
    if forwarded:
        return forwarded
    return request.client.host if request.client else "unknown"


def _enforce_shared_rate_limit(
    db: Session,
    action: str,
    identifier: str,
    max_attempts: int,
    window_seconds: int = 60,
    prune_expired: bool = False,
) -> None:
    """Enforce a production-wide fixed window through the shared PostgreSQL database."""
    bind = db.get_bind()
    if settings.app_env == "development" or bind.dialect.name != "postgresql":
        return

    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(seconds=window_seconds)
    if prune_expired:
        db.execute(
            text("DELETE FROM auth_rate_limits " "WHERE window_started_at < :cutoff"),
            {"cutoff": cutoff},
        )
    attempts = db.execute(
        text(
            """
            INSERT INTO auth_rate_limits (bucket, window_started_at, attempts)
            VALUES (:bucket, :now, 1)
            ON CONFLICT (bucket) DO UPDATE SET
                attempts = CASE
                    WHEN auth_rate_limits.window_started_at < :cutoff THEN 1
                    ELSE auth_rate_limits.attempts + 1
                END,
                window_started_at = CASE
                    WHEN auth_rate_limits.window_started_at < :cutoff THEN :now
                    ELSE auth_rate_limits.window_started_at
                END
            RETURNING attempts
            """
        ),
        {
            "bucket": _rate_limit_bucket(action, identifier),
            "now": now,
            "cutoff": cutoff,
        },
    ).scalar_one()
    db.commit()

    if attempts > max_attempts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts. Try again later.",
            headers={"Retry-After": str(window_seconds)},
        )


def _enforce_auth_limits(
    db: Session,
    request: Request,
    action: str,
    subject: str,
    subject_limit: int,
    client_limit: int,
) -> None:
    _enforce_shared_rate_limit(
        db,
        f"{action}:client",
        _client_identifier(request),
        client_limit,
        prune_expired=True,
    )
    _enforce_shared_rate_limit(db, f"{action}:subject", subject, subject_limit)


def _verification_hash(kind: str, value: str) -> str:
    """Keyed hash, so a database copy reveals neither addresses nor codes."""
    return hmac.new(
        settings.secret_key.encode("utf-8"),
        f"registration-{kind}:{value}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def _email_hash(email: str) -> str:
    return _verification_hash("email", email.strip().lower())


def _code_hash(email: str, code: str) -> str:
    """Bind the code to its address."""
    return _verification_hash("code", f"{email.strip().lower()}:{code}")


def _mask_email(email: str) -> str:
    """Mask an address while keeping enough context for the UI."""
    local, _, domain = email.partition("@")
    return f"{local[:1]}***@{domain}"


def _consume_verification_code(db: Session, email: str, code: str) -> None:
    """Accept a code once, within its validity and attempt limit.

    Counting the attempt in a conditional UPDATE keeps the limit under
    concurrent requests. The caller commits the deletion with the new account.
    """
    invalid = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid or expired verification code",
    )
    key = _email_hash(email)
    counted = (
        db.query(EmailVerificationCode)
        .filter(
            EmailVerificationCode.email_hash == key,
            EmailVerificationCode.attempts < MAX_CODE_ATTEMPTS,
            EmailVerificationCode.expires_at > datetime.now(timezone.utc),
        )
        .update(
            {EmailVerificationCode.attempts: EmailVerificationCode.attempts + 1},
            synchronize_session=False,
        )
    )
    db.commit()
    if not counted:
        raise invalid
    # Matching inside DELETE also makes the code single-use when requests race.
    deleted = (
        db.query(EmailVerificationCode)
        .filter(
            EmailVerificationCode.email_hash == key,
            EmailVerificationCode.code_hash == _code_hash(email, code),
        )
        .delete(synchronize_session=False)
    )
    if not deleted:
        db.rollback()
        raise invalid


def _generate_verification_code() -> str:
    """Generate a six-digit registration code."""
    return f"{secrets.randbelow(1_000_000):06d}"


def _is_master_email(email: str) -> bool:
    return bool(settings.master_email) and email.strip().lower() == settings.master_email


def _ensure_registration_allowed(email: str) -> None:
    """Allow self-registration only for explicitly approved production emails."""
    if _is_master_email(str(email)):
        return
    if not settings.public_registration_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Public registration is disabled",
        )
    allowed = set(settings.registration_allowed_emails)
    if allowed and str(email).strip().lower() not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Registration is not available for this email",
        )


def _validate_user_create(user_data: UserCreate, db: Session) -> None:
    """Validate password policy and email uniqueness for a regular account."""
    is_valid, password_errors = validate_password(user_data.password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"password": password_errors},
        )

    if not _is_master_email(str(user_data.email)) and get_user_by_email(
        db, user_data.email
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )


@router.post(
    "/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
@limiter.limit(REGISTRATION_RATE_LIMIT)
def register(request: Request, user_data: UserCreate, db: Session = Depends(get_db)):
    """Development shortcut. Deployments require the code sent by e-mail."""
    if settings.app_env != "development":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="E-mail verification is required",
        )
    _enforce_auth_limits(db, request, "registration", str(user_data.email), 3, 10)
    _ensure_registration_allowed(str(user_data.email))
    _validate_user_create(user_data, db)
    return create_user(db, user_data)


@router.post("/verification-code", response_model=VerificationCodeResponse)
@limiter.limit(REGISTRATION_RATE_LIMIT)
def send_verification_code(
    request: Request, payload: VerificationCodeRequest, db: Session = Depends(get_db)
):
    """E-mail a single-use code to the address that is being registered."""
    email = str(payload.email)
    _enforce_auth_limits(db, request, "registration-code", email, 3, 10)
    _ensure_registration_allowed(email)
    if not settings.email_configured and settings.app_env != "development":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="E-mail delivery is not configured for this deployment",
        )
    if not _is_master_email(email) and get_user_by_email(db, email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    code = _generate_verification_code()
    now = datetime.now(timezone.utc)
    db.query(EmailVerificationCode).filter(
        EmailVerificationCode.expires_at <= now
    ).delete(synchronize_session=False)
    db.merge(
        EmailVerificationCode(
            email_hash=_email_hash(email),
            code_hash=_code_hash(email, code),
            expires_at=now + timedelta(seconds=VERIFICATION_TTL_SECONDS),
            attempts=0,
        )
    )
    db.commit()

    if settings.email_configured:
        try:
            send_registration_code(
                email, code, VERIFICATION_TTL_SECONDS // 60, payload.language
            )
        except EmailDeliveryError as exc:
            log.error("registration_email_failed", reason=str(exc))
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="The verification e-mail could not be sent",
            ) from exc
    return VerificationCodeResponse(
        status="sent" if settings.email_configured else "generated",
        to=_mask_email(email),
        provider="smtp" if settings.email_configured else "development-mock",
        expires_in_seconds=VERIFICATION_TTL_SECONDS,
        verification_code=None if settings.email_configured else code,
    )


@router.post(
    "/register/verify", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
@limiter.limit(REGISTRATION_RATE_LIMIT)
def register_verified(
    request: Request, user_data: UserCreateVerified, db: Session = Depends(get_db)
):
    """Create the account only after the code sent by e-mail is confirmed."""
    email = str(user_data.email)
    _enforce_auth_limits(db, request, "registration", email, 5, 10)
    _ensure_registration_allowed(email)
    # Password problems are reported first, so they do not use up the code.
    _validate_user_create(user_data, db)
    _consume_verification_code(db, email, user_data.verification_code)
    if _is_master_email(email):
        log.info("master_account_confirmed")
        return save_master(db, user_data)
    return create_user(db, user_data)


@router.post("/login", response_model=TokenResponse)
@limiter.limit(LOGIN_RATE_LIMIT)
def login(request: Request, credentials: UserLogin, db: Session = Depends(get_db)):
    """Authenticate a user and return a JWT token."""
    _enforce_auth_limits(db, request, "login", str(credentials.email), 5, 30)
    user = get_user_by_email(db, credentials.email)
    if (
        not user
        or not user.is_active
        or not verify_password(credentials.password, user.hashed_password)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if (
        password_needs_rehash(user.hashed_password)
        and len(credentials.password.encode("utf-8")) <= 72
    ):
        user.hashed_password = hash_password(credentials.password)
        db.add(user)
        db.commit()
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "access_level": user.access_level,
        "ver": user.token_version,
    }
    token = create_access_token(payload)
    refresh_token = create_refresh_token(payload)
    return TokenResponse(access_token=token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenResponse)
@limiter.limit(REFRESH_RATE_LIMIT)
def refresh_token(
    request: Request, payload: RefreshTokenRequest, db: Session = Depends(get_db)
):
    """Exchange a valid refresh token for a new access token."""
    token = payload.refresh_token
    _enforce_auth_limits(db, request, "refresh", token, 20, 60)
    try:
        decoded = decode_token(token, settings.refresh_secret_key)
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        ) from exc
    if decoded.get("type") != "refresh" or "sub" not in decoded:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )
    try:
        user_id = int(decoded["sub"])
        token_version = int(decoded.get("ver", 0))
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        ) from exc

    user = get_user_by_id(db, user_id)
    if not user or not user.is_active or token_version != user.token_version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked refresh token",
        )

    access_payload = {
        "sub": str(user.id),
        "role": user.role,
        "access_level": user.access_level,
        "ver": user.token_version,
    }
    return TokenResponse(
        access_token=create_access_token(access_payload),
        refresh_token=create_refresh_token(access_payload),
    )


@router.get("/me", response_model=UserResponse)
def get_me(user_id: int = Depends(get_current_user_id), db: Session = Depends(get_db)):
    """Return the currently authenticated user profile."""
    user = get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )
    return user


@router.patch("/me", response_model=UserResponse)
def update_me(
    user_data: UserUpdate,
    user_id: int = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    """Update the currently authenticated user profile."""
    user = get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found"
        )
    if user_data.email and user_data.email != user.email:
        existing = get_user_by_email(db, str(user_data.email))
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered",
            )
    return update_user(db, user, user_data)


@router.post("/password")
@limiter.limit(PASSWORD_CHANGE_RATE_LIMIT)
def change_password(
    request: Request,
    payload: PasswordChange,
    user_id: int = Depends(get_current_user_id),
    db: Session = Depends(get_db),
):
    """Replace the authenticated user's password after checking the current one."""
    _enforce_auth_limits(db, request, "password", str(user_id), 5, 15)
    user = get_user_by_id(db, user_id)
    if not user or not verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="New password must be different from the current password",
        )

    is_valid, password_errors = validate_password(payload.new_password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"password": password_errors},
        )

    user.hashed_password = hash_password(payload.new_password)
    user.token_version += 1
    db.add(user)
    db.commit()
    return {"status": "updated"}
