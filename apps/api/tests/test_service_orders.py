"""Tests for the service-order spreadsheet analysis (fictitious data only)."""

from datetime import date, datetime
import io

from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook
import pytest

from app.api.deps import AuthenticatedUser, get_current_user
from app.main import app
from app.services import service_orders
from app.services.service_orders import (
    SpreadsheetError,
    analyze_orders,
    build_workbook,
    parse_day,
)

HEADERS = [
    "Nº OS", "Data", "Modelo", "Nº de série", "Técnico",
    "Defeito relatado", "Código de erro", "Serviço executado", "Teste final",
]
ROWS = [
    [101, datetime(2026, 1, 10), "Monitor X", "S1", "Ana", "Não liga", "E10", "Troca", "OK"],
    [102.0, "20/02/2026", "monitor x", "s1", "Ana", "Não liga", "e-10", "Troca", "OK"],
    [103, "2026-09-01", "Monitor X", "S2", "Ana", "Não liga", "E10", "Troca", "OK"],
    [104, "05/03/2026", "Bomba Y", "", "Ana", "Choque ao tocar", "", "Isolado", "N/A"],
    [104, "05/03/2026", "Bomba Y", "", "Ana", "Choque ao tocar", "", "Isolado", "N/A"],
    [105, "31/02/2026", "Bomba Z", "S9", "Ana", "=1+1", "", "Ajuste", "OK"],
    [106, "06/03/2026", "Bomba Z", "S8", "Ana", "=1+1", "", "Ajuste", "OK"],
]


def xlsx(rows, title_lines=0):
    workbook = Workbook()
    sheet = workbook.active
    for _ in range(title_lines):
        sheet.append(["Relatório exportado"])
    for row in rows:
        sheet.append(row)
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                cell.data_type = "s"
    output = io.BytesIO()
    workbook.save(output)
    return output.getvalue()


@pytest.fixture
def client():
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(1, "user", 2)
    yield TestClient(app)
    app.dependency_overrides.pop(get_current_user, None)


def test_analysis_finds_each_kind_of_problem():
    result = analyze_orders("os.xlsx", xlsx([HEADERS, *ROWS]))

    assert result.orders == 6
    assert (result.first_day, result.last_day) == (date(2026, 1, 10), date(2026, 9, 1))
    assert result.missing_columns == []
    assert result.invalid_dates == 1
    assert {i["order"]: i["missing"] for i in result.incomplete} == {
        "104": ["número de controle", "resultado dos testes"],
        "105": ["data"],
    }
    assert result.repeated_failures[0] == {
        "model": "Monitor X",
        "failure": "E10",
        "count": 3,
        "devices": 2,
        "orders": ["101", "102", "103"],
    }
    assert [(i["first_order"], i["return_order"], i["days"]) for i in result.returns] == [
        ("101", "102", 41)
    ]
    assert [(i["order"], i["words"]) for i in result.needs_review] == [("104", ["choque"])]
    assert result.duplicates == [{"order": "104", "lines": [5, 6]}]


def test_return_window_is_inclusive():
    body = xlsx([HEADERS, *ROWS[:2]])
    assert len(analyze_orders("os.xlsx", body, 41).returns) == 1
    assert analyze_orders("os.xlsx", body, 40).returns == []


def test_header_may_come_after_title_lines():
    result = analyze_orders("os.xlsx", xlsx([HEADERS, ROWS[3]], title_lines=3))
    assert result.incomplete[0]["line"] == 5


@pytest.mark.parametrize("delimiter", [";", ",", "\t"])
@pytest.mark.parametrize("encoding", ["utf-8-sig", "cp1252"])
def test_csv_exports(delimiter, encoding):
    lines = [
        delimiter.join(["Nº OS", "Data", "Equipamento", "Série", "Defeito"]),
        delimiter.join(["1", "01/02/2026", "Autoclave", "A1", "Vazão baixa"]),
        delimiter.join(["2", "11/02/2026", "Autoclave", "A1", "Vazão baixa"]),
    ]
    result = analyze_orders("OS.CSV", "\n".join(lines).encode(encoding))
    assert result.returns[0]["days"] == 10
    assert result.returns[0]["failure"] == "Vazão baixa"
    assert "quem executou" in result.missing_columns


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("03/04/2026", date(2026, 4, 3)),
        ("03/04/26 10:30", date(2026, 4, 3)),
        ("2026-04-03T10:30:00", date(2026, 4, 3)),
        (datetime(2026, 4, 3, 10), date(2026, 4, 3)),
        ("31/02/2026", None),
        ("ontem", None),
        (None, None),
    ],
)
def test_parse_day(value, expected):
    assert parse_day(value) == expected


@pytest.mark.parametrize(
    ("name", "body"),
    [
        ("os.pdf", b"x"),
        ("sem-extensao", b"x"),
        ("os.xlsx", b"not a zip"),
        ("os.csv", b"Coluna A;Coluna B\n1;2"),
        ("os.csv", b"OS;Data\n;\n"),
        ("os.csv", b"OS;Data\n\x00;1"),
    ],
)
def test_unusable_files_get_a_clear_error(name, body):
    with pytest.raises(SpreadsheetError):
        analyze_orders(name, body)


def test_limits(monkeypatch):
    body = xlsx([HEADERS, *ROWS])
    monkeypatch.setattr(service_orders, "MAX_ROWS", 3)
    with pytest.raises(SpreadsheetError, match="passa de 3 OS"):
        analyze_orders("os.xlsx", body)
    monkeypatch.setattr(service_orders, "MAX_UNCOMPRESSED_BYTES", 10)
    with pytest.raises(SpreadsheetError, match="grande demais"):
        analyze_orders("os.xlsx", body)


def test_workbook_keeps_client_text_as_text():
    result = analyze_orders("os.xlsx", xlsx([HEADERS, *ROWS]))
    workbook = load_workbook(io.BytesIO(build_workbook(result)))
    assert workbook.sheetnames == [
        "Resumo", "OS incompletas", "Falhas repetidas", "Retornos",
        "Para avaliar", "OS duplicadas",
    ]
    cells = [c for row in workbook["Falhas repetidas"].iter_rows() for c in row]
    formula_like = [c for c in cells if c.value == "=1+1"]
    assert formula_like and all(c.data_type != "f" for c in formula_like)


def test_endpoints(client):
    files = {"file": ("os.xlsx", xlsx([HEADERS, *ROWS]))}
    response = client.post("/service-orders/analyze", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["totals"] == {
        "incomplete": 2, "repeated_failures": 2, "returns": 1,
        "needs_review": 1, "duplicates": 1,
    }
    assert data["first_day"] == "2026-01-10"

    report = client.post("/service-orders/report?window_days=30", files=files)
    assert report.status_code == 200
    assert report.headers["cache-control"] == "no-store"
    assert load_workbook(io.BytesIO(report.content))["Resumo"]["B2"].value == 6


def test_endpoint_errors(client):
    empty = client.post("/service-orders/analyze", files={"file": ("a.csv", b"")})
    assert empty.status_code == 400
    large = client.post(
        "/service-orders/analyze", files={"file": ("a.csv", b"a" * (4 * 1024 * 1024 + 1))}
    )
    assert large.status_code == 413
    wrong = client.post("/service-orders/analyze", files={"file": ("a.pdf", b"x")})
    assert (wrong.status_code, wrong.json()["detail"]) == (
        400, "Envie um arquivo .xlsx ou .csv.",
    )


def test_endpoints_require_a_permitted_account(client):
    files = {"file": ("a.csv", b"OS;Data\n1;01/01/2026")}
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(1, "visitor", 1)
    assert client.post("/service-orders/analyze", files=files).status_code == 403
    app.dependency_overrides.pop(get_current_user)
    assert client.post("/service-orders/analyze", files=files).status_code == 401
    assert client.post("/service-orders/report", files=files).status_code == 401
