"""One client must never read or change another client's data."""

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.clock import today
from app.core.database import Base, get_db
from app.core.security import create_access_token
from app.main import app
from app.models.organization import Organization
from app.models.ticket import Ticket
from app.models.user import User
from app.schemas.user import ROLE_ACCESS_LEVELS
from tests.helpers import organization_id

engine = create_engine(
    "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
)
Session = sessionmaker(bind=engine)
client = TestClient(app)


@pytest.fixture(autouse=True)
def database():
    def override():
        with Session() as db:
            yield db

    previous = app.dependency_overrides.get(get_db)
    app.dependency_overrides[get_db] = override
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)
    if previous is None:
        app.dependency_overrides.pop(get_db, None)
    else:
        app.dependency_overrides[get_db] = previous


def account(role: str, client_name: str | None = "Cliente A", email: str | None = None):
    """Create an account and return its request headers."""
    with Session() as db:
        user = User(
            email=email or f"{role}-{client_name}@example.com".replace(" ", "").lower(),
            hashed_password="unused",
            full_name=f"{role} {client_name}",
            role=role,
            access_level=ROLE_ACCESS_LEVELS[role],
            organization_id=organization_id(db, client_name) if client_name else None,
        )
        db.add(user)
        db.commit()
        claims = {
            "sub": str(user.id),
            "role": role,
            "access_level": user.access_level,
            "ver": 0,
        }
    return {"Authorization": f"Bearer {create_access_token(claims)}"}


def post(path: str, headers: dict, body: dict, expected: int = 201) -> dict:
    response = client.post(path, headers=headers, json=body)
    assert response.status_code == expected, response.text
    return response.json()


DEVICE = {"code": "OCT-01", "name": "OCT", "location": "Sala 1", "type": "Diagnóstico"}


def fill(headers: dict) -> dict[str, int]:
    device = post("/machines/", headers, DEVICE)["id"]
    return {
        "machines": device,
        "tickets": post(
            "/tickets/",
            headers,
            {"title": "Segredo do cliente A", "priority": "critical", "device_id": "OCT-01"},
        )["id"],
        "maintenance": post(
            "/maintenance",
            headers,
            {"machine_id": device, "kind": "preventive", "scheduled_for": "2020-01-01"},
        )["id"],
        "playbooks": post(
            "/playbooks/", headers, {"title": "Passo a passo", "equipment": "OCT", "steps": "1. Ligar"}
        )["id"],
        "contracts": post(
            "/contracts/",
            headers,
            {"equipment": "OCT", "vendor": "Fornecedor", "response_time_hours": 4, "sla_compliance": 80},
        )["id"],
    }


def test_another_client_sees_and_changes_nothing():
    ids = fill(account("manager"))
    other = account("admin", "Cliente B")

    for path in ("/machines/", "/tickets/", "/maintenance", "/playbooks/", "/contracts/", "/contracts/alerts", "/overview/alerts"):
        assert client.get(path, headers=other).json() == [], path
    history = client.get("/overview/history", headers=other).json()
    assert history == {"total": 0, "items": []}
    overview = client.get("/overview", headers=other).json()
    assert overview["tickets_by_device"] == []
    assert not any(overview[key] for key in ("open", "critical_open", "devices", "maintenance_overdue"))

    ticket = ids["tickets"]
    attempts = [
        ("GET", f"/tickets/{ticket}", None),
        ("PATCH", f"/tickets/{ticket}", {"status": "closed"}),
        ("DELETE", f"/tickets/{ticket}", None),
        ("GET", f"/tickets/{ticket}/attachments", None),
        ("POST", f"/tickets/{ticket}/analyze", {}),
        ("POST", "/analyze", {"ticket_id": ticket}),
        (
            "POST",
            f"/analyze/{ticket}/confirm",
            {"root_cause": "Causa", "recommendation": "Trocar", "evidence_refs": ["a"], "confirmed": True},
        ),
        ("PATCH", f"/machines/{ids['machines']}", {"status": "offline"}),
        ("DELETE", f"/machines/{ids['machines']}", None),
        ("GET", "/enterprise/reports/equipment/OCT-01", None),
        ("PATCH", f"/maintenance/{ids['maintenance']}", {"status": "completed"}),
        ("POST", "/maintenance", {"machine_id": ids["machines"], "kind": "preventive", "scheduled_for": "2030-01-01"}),
        ("PUT", f"/playbooks/{ids['playbooks']}", {"title": "Outro"}),
        ("DELETE", f"/playbooks/{ids['playbooks']}", None),
        ("PUT", f"/contracts/{ids['contracts']}", {"vendor": "Outro"}),
        ("DELETE", f"/contracts/{ids['contracts']}", None),
    ]
    for method, path, body in attempts:
        response = client.request(method, path, headers=other, json=body)
        assert response.status_code == 404, (method, path, response.text)


def test_clients_may_use_the_same_device_code():
    post("/machines/", account("manager"), DEVICE)
    headers = account("manager", "Cliente B")
    post("/machines/", headers, DEVICE)
    post("/machines/", headers, {**DEVICE, "code": "oct-01"}, expected=409)


def test_only_the_master_may_choose_another_client():
    fill(account("manager"))
    with Session() as db:
        header = {"X-Organization-Id": str(organization_id(db))}

    for role in ("admin", "manager", "user"):
        denied = client.get("/tickets/", headers={**account(role, "Cliente B"), **header})
        assert denied.status_code == 403
        assert client.get("/organizations", headers=account(role, "Cliente C")).status_code == 403

    master = account("master", "OPSPECTA")
    assert client.get("/tickets/", headers=master).json() == []
    assert len(client.get("/tickets/", headers={**master, **header}).json()) == 1
    missing = client.get("/tickets/", headers={**master, "X-Organization-Id": "999"})
    assert missing.status_code == 404


def test_account_without_a_client_reaches_no_data():
    with Session() as db:  # A record without a client must stay invisible too.
        db.add(Ticket(title="Sem cliente", creator_id=1))
        db.commit()
    for role in ("user", "admin"):
        headers = account(role, None)
        for path in ("/tickets/", "/machines/", "/maintenance", "/playbooks/", "/contracts/", "/overview", "/overview/alerts", "/overview/history"):
            assert client.get(path, headers=headers).status_code == 403, path
    assert client.get("/users", headers=account("admin", None, "b@example.com")).status_code == 403


def test_every_data_route_requires_a_client():
    """A new route that forgets the client dependency fails here."""
    exempt = ("/auth", "/users", "/organizations", "/notifications", "/service-orders", "/enterprise", "/health", "/docs", "/redoc", "/openapi.json")

    checked = 0
    for path, methods in app.openapi()["paths"].items():
        if path.startswith(exempt) and "reports/equipment" not in path:
            continue
        for method in methods:
            url = path.replace("{equipment_code}", "x")
            for part in ("ticket_id", "machine_id", "event_id", "playbook_id", "contract_id"):
                url = url.replace("{" + part + "}", "1")
            headers = account("admin", None, f"{checked}@example.com")
            response = client.request(method, url, headers=headers)
            assert response.status_code == 403, (method, path, response.status_code)
            checked += 1
    assert checked > 25


def test_admin_manages_only_its_own_client():
    admin = account("admin")
    other = account("user", "Cliente B")
    other_id = client.get("/auth/me", headers=other).json()["id"]
    with Session() as db:
        other_client = organization_id(db, "Cliente B")

    listed = client.get("/users", headers=admin).json()
    assert {item["organization_name"] for item in listed} == {"Cliente A"}
    assert client.patch(f"/users/{other_id}", headers=admin, json={"is_active": False}).status_code == 404

    body = {"email": "new@example.com", "password": "SecurePass123!", "role": "user"}
    post("/users", admin, {**body, "organization_id": other_client}, expected=403)
    created = post("/users", admin, body)
    assert created["organization_name"] == "Cliente A"
    moved = client.patch(f"/users/{created['id']}", headers=admin, json={"organization_id": other_client})
    assert moved.status_code == 403


def test_master_creates_a_client_and_links_an_account():
    master = account("master", "OPSPECTA")
    pending = account("user", None)
    user_id = client.get("/auth/me", headers=pending).json()["id"]
    created = post("/organizations", master, {"name": "Clínica Nova"})
    post("/organizations", master, {"name": "clínica nova"}, expected=409)

    linked = client.patch(f"/users/{user_id}", headers=master, json={"organization_id": created["id"]})
    assert linked.json()["organization_name"] == "Clínica Nova"
    # Changing the client revokes the sessions that were opened before.
    assert client.get("/tickets/", headers=pending).status_code == 401


def test_assignee_must_belong_to_the_same_client():
    headers = account("manager")
    ticket = post("/tickets/", headers, {"title": "OCT não liga"})["id"]
    outsider = client.get("/auth/me", headers=account("user", "Cliente B")).json()["id"]
    response = client.patch(f"/tickets/{ticket}", headers=headers, json={"assignee_id": outsider})
    assert response.status_code == 422


def test_indicators_come_from_the_records():
    headers = account("manager")
    fill(headers)
    ticket = post("/tickets/", headers, {"title": "Lâmpada", "device_id": "OCT-01"})["id"]
    with Session() as db:
        db.get(Ticket, ticket).created_at = datetime.now(timezone.utc) - timedelta(hours=5)
        db.commit()
    resolved = client.patch(f"/tickets/{ticket}", headers=headers, json={"status": "resolved"})
    assert resolved.json()["resolved_at"]

    overview = client.get("/overview?days=30", headers=headers).json()
    assert (overview["open"], overview["critical_open"], overview["resolved_today"]) == (1, 1, 1)
    assert overview["average_resolution_hours"] == 5.0
    assert overview["maintenance_overdue"] == 1
    assert overview["tickets_by_device"] == [{"code": "OCT-01", "name": "OCT", "tickets": 2, "open": 1}]
    assert [item["reason"] for item in client.get("/overview/alerts", headers=headers).json()] == [
        "ticket_open",
        "maintenance_overdue",
        "contract_sla",
    ]

    reopened = client.patch(f"/tickets/{ticket}", headers=headers, json={"status": "open"})
    assert reopened.json()["resolved_at"] is None
    assert client.get("/overview", headers=headers).json()["average_resolution_hours"] is None


def test_empty_client_has_no_invented_data():
    headers = account("manager")
    overview = client.get("/overview", headers=headers).json()
    assert overview["average_resolution_hours"] is None
    assert client.get("/machines/", headers=headers).json() == []
    assert client.get("/overview/alerts", headers=headers).json() == []


def test_history_records_who_did_what_and_survives_deletion():
    manager = account("manager")
    user = account("user")
    ticket = post("/tickets/", user, {"title": "100% parado"})["id"]
    post("/machines/", manager, DEVICE)
    client.patch(f"/tickets/{ticket}", headers=user, json={"status": "in_progress"})
    assert client.delete(f"/tickets/{ticket}", headers=user).status_code == 204

    page = client.get("/overview/history?kind=ticket", headers=manager).json()
    assert [item["action"] for item in page["items"]] == ["ticket_deleted", "ticket_status_changed", "ticket_created"]
    assert page["items"][1]["detail"] == "open>in_progress"
    assert page["items"][0]["user"] == "user Cliente A"
    assert client.get("/overview/history?search=100%25", headers=manager).json()["total"] == 3
    assert client.get("/overview/history", headers=user).json()["total"] == 3
    assert client.get("/overview/history", headers=manager).json()["total"] == 4


def test_maintenance_completion_and_device_with_history():
    headers = account("manager")
    ids = fill(headers)
    done = client.patch(f"/maintenance/{ids['maintenance']}", headers=headers, json={"status": "completed"})
    assert done.json()["completed_on"] == today().isoformat()
    assert client.delete(f"/machines/{ids['machines']}", headers=headers).status_code == 409
    spare = post("/machines/", headers, {**DEVICE, "code": "LF-02"})["id"]
    assert client.delete(f"/machines/{spare}", headers=headers).status_code == 204


def test_only_managers_change_the_device_list():
    post("/machines/", account("user"), DEVICE, expected=403)
    visitor = account("visitor")
    post("/maintenance", visitor, {"machine_id": 1, "kind": "preventive", "scheduled_for": "2030-01-01"}, expected=403)


def test_demonstration_is_marked(monkeypatch):
    headers = account("manager", "Demonstração")
    post("/machines/", headers, DEVICE)
    seen = []

    def fake(_equipment, _tickets, **options):
        seen.append(options["demonstration"])
        return b"%PDF-", "x.pdf"

    monkeypatch.setattr("app.api.routes.enterprise.generate_equipment_pdf", fake)
    client.get("/enterprise/reports/equipment/OCT-01", headers=headers)
    with Session() as db:
        db.query(Organization).update({Organization.is_demo: True})
        db.commit()
    client.get("/enterprise/reports/equipment/OCT-01", headers=headers)
    assert seen == [False, True]
    assert client.get("/auth/me", headers=headers).json()["organization_is_demo"] is True
