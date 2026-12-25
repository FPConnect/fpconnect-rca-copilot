"""Service-order spreadsheet analysis. The uploaded file is never stored."""

from dataclasses import asdict
from typing import Any

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    Request,
    Response,
    UploadFile,
    status,
)

from app.api.deps import AuthenticatedUser, require_access_level
from app.core.security import limiter
from app.services.service_orders import (
    Analysis,
    SpreadsheetError,
    analyze_orders,
    build_workbook,
)

router = APIRouter()

# The hosting platform refuses request bodies above 4.5 MB.
MAX_FILE_BYTES = 4 * 1024 * 1024
MAX_ITEMS_ON_SCREEN = 200
LISTS = ("incomplete", "repeated_failures", "returns", "needs_review", "duplicates")
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _analyze(file: UploadFile, window_days: int) -> Analysis:
    body = file.file.read(MAX_FILE_BYTES + 1)
    if not body:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "O arquivo está vazio.")
    if len(body) > MAX_FILE_BYTES:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "O arquivo passa de 4 MB."
        )
    try:
        return analyze_orders(file.filename or "", body, window_days)
    except SpreadsheetError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc


@router.post("/analyze")
@limiter.limit("20/minute")
def analyze_spreadsheet(
    request: Request,
    file: UploadFile = File(...),
    window_days: int = Query(90, ge=1, le=365),
    _: AuthenticatedUser = Depends(require_access_level(2)),
) -> dict[str, Any]:
    """Return totals and the first items of each list."""
    result = asdict(_analyze(file, window_days))
    result["totals"] = {name: len(result[name]) for name in LISTS}
    for name in LISTS:
        result[name] = result[name][:MAX_ITEMS_ON_SCREEN]
    return result


@router.post("/report")
@limiter.limit("20/minute")
def download_report(
    request: Request,
    file: UploadFile = File(...),
    window_days: int = Query(90, ge=1, le=365),
    _: AuthenticatedUser = Depends(require_access_level(2)),
) -> Response:
    """Return the complete result as a spreadsheet."""
    return Response(
        content=build_workbook(_analyze(file, window_days)),
        media_type=XLSX,
        headers={
            "Content-Disposition": 'attachment; filename="opspecta-analise-de-os.xlsx"',
            "Cache-Control": "no-store",
        },
    )
