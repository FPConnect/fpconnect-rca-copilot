"""OPSPECTA FastAPI application entry point."""

from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
import structlog
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.routes import (
    analyze,
    auth,
    contracts,
    enterprise,
    machines,
    maintenance as maintenance_routes,
    notifications,
    organizations,
    overview,
    playbooks,
    service_orders,
    tickets,
    users,
)
from app.core.config import settings
from app.core.base import Base
from app.core.database import SessionLocal, engine
from app.core.security import limiter
from app.core.test_accounts import reset_test_accounts
from app.models import (  # noqa: F401
    email_verification,
    machine,
    maintenance,
    organization,
    playbook,
    ticket,
    user,
)

structlog.configure(
    processors=[
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.JSONRenderer(),
    ]
)
log = structlog.get_logger()


class LoggingMiddleware(BaseHTTPMiddleware):
    """Emit structured JSON logs for HTTP requests."""

    async def dispatch(self, request: Request, call_next):
        start = datetime.now(timezone.utc)
        response = await call_next(request)
        duration = (datetime.now(timezone.utc) - start).total_seconds()
        log.info(
            "http_request",
            method=request.method,
            path=request.url.path,
            status=response.status_code,
            duration=duration,
        )
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=()"
        )
        if settings.app_env != "development":
            response.headers["Strict-Transport-Security"] = (
                "max-age=63072000; includeSubDomains"
            )
        return response


# Create database tables on startup
Base.metadata.create_all(bind=engine)

if settings.seed_test_accounts:
    if settings.test_account_password is None:
        raise RuntimeError(
            "TEST_ACCOUNT_PASSWORD is required when SEED_TEST_ACCOUNTS is enabled"
        )
    with SessionLocal() as seed_db:
        reset_test_accounts(seed_db, settings.test_account_password)

app = FastAPI(
    title="OPSPECTA API",
    description="Operational intelligence for healthcare technology teams",
    version="1.0.0",
    docs_url="/docs" if settings.app_env == "development" else None,
    redoc_url="/redoc" if settings.app_env == "development" else None,
    openapi_url="/openapi.json" if settings.app_env == "development" else None,
)
app.add_middleware(LoggingMiddleware)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS middleware: explicit allowlist (required when credentials are enabled)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Organization-Id"],
)

# Routers
app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(tickets.router, prefix="/tickets", tags=["tickets"])
app.include_router(machines.router, prefix="/machines", tags=["machines"])
app.include_router(
    notifications.router, prefix="/notifications", tags=["notifications"]
)
app.include_router(analyze.router, prefix="/analyze", tags=["clinical-diagnosis"])
app.include_router(playbooks.router, prefix="/playbooks", tags=["playbooks"])
app.include_router(contracts.router, prefix="/contracts", tags=["contracts"])
app.include_router(enterprise.router, prefix="/enterprise", tags=["enterprise"])
app.include_router(
    service_orders.router, prefix="/service-orders", tags=["service-orders"]
)
app.include_router(users.router, prefix="/users", tags=["users"])
app.include_router(
    organizations.router, prefix="/organizations", tags=["organizations"]
)
app.include_router(
    maintenance_routes.router, prefix="/maintenance", tags=["maintenance"]
)
app.include_router(overview.router, prefix="/overview", tags=["overview"])


@app.get("/health")
def health_check():
    """Health check endpoint."""
    return {"status": "ok"}
