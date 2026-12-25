"""Separate every operational record by client.

Existing accounts and records go to the "OPSPECTA" client. The five sample
devices that earlier versions inserted go, unchanged, to a "Demonstração"
client. Nothing is deleted.

Revision ID: 009
Revises: 008
Create Date: 2026-12-25 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "009"
down_revision = "008"
branch_labels = None
depends_on = None

OWNED = ("users", "tickets", "machines", "playbooks", "sla_contracts")
SAMPLE_DEVICES = {
    "MRI-01": "Ressonância Magnética 1.5T",
    "ECG-02": "Monitor Multiparamétrico",
    "VENT-03": "Ventilador Pulmonar",
    "DEF-04": "Desfibrilador",
    "INF-05": "Bomba de Infusão",
}


def upgrade() -> None:
    bind = op.get_bind()
    # The API runs metadata.create_all on startup, so new tables may already exist.
    tables = set(sa.inspect(bind).get_table_names())
    if "organizations" not in tables:
        op.create_table(
            "organizations",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(120), nullable=False, unique=True),
            sa.Column("is_demo", sa.Boolean(), server_default=sa.false(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
    if "audit_events" not in tables:
        op.create_table(
            "audit_events",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id"), nullable=False),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("kind", sa.String(20), nullable=False),
            sa.Column("action", sa.String(40), nullable=False),
            sa.Column("resource", sa.String(200), nullable=False),
            sa.Column("detail", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_audit_events_organization_id", "audit_events", ["organization_id"])
    if "maintenance_events" not in tables:
        op.create_table(
            "maintenance_events",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("organization_id", sa.Integer(), sa.ForeignKey("organizations.id"), nullable=False),
            sa.Column("machine_id", sa.Integer(), sa.ForeignKey("machines.id"), nullable=False),
            sa.Column("kind", sa.String(20), nullable=False),
            sa.Column("scheduled_for", sa.Date(), nullable=False),
            sa.Column("technician", sa.String(120), nullable=True),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column("completed_on", sa.Date(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_maintenance_events_organization_id", "maintenance_events", ["organization_id"])
        op.create_index("ix_maintenance_events_machine_id", "maintenance_events", ["machine_id"])

    organization_ids = {}
    for name, is_demo in (("OPSPECTA", False), ("Demonstração", True)):
        bind.execute(
            sa.text(
                "INSERT INTO organizations (name, is_demo) VALUES (:name, :is_demo) "
                "ON CONFLICT (name) DO NOTHING"
            ),
            {"name": name, "is_demo": is_demo},
        )
        organization_ids[name] = bind.execute(
            sa.text("SELECT id FROM organizations WHERE name = :name"), {"name": name}
        ).scalar_one()

    for table in OWNED:
        op.add_column(table, sa.Column("organization_id", sa.Integer(), nullable=True))
        op.create_foreign_key(
            f"fk_{table}_organization_id", table, "organizations", ["organization_id"], ["id"]
        )
        op.create_index(f"ix_{table}_organization_id", table, ["organization_id"])

    for code, name in SAMPLE_DEVICES.items():
        bind.execute(
            sa.text(
                "UPDATE machines SET organization_id = :demo WHERE code = :code AND name = :name"
            ),
            {"demo": organization_ids["Demonstração"], "code": code, "name": name},
        )
    for table in OWNED:
        bind.execute(
            sa.text(f"UPDATE {table} SET organization_id = :id WHERE organization_id IS NULL"),
            {"id": organization_ids["OPSPECTA"]},
        )

    # Two clients may use the same device code.
    inspector = sa.inspect(bind)
    constraints = [
        item["name"]
        for item in inspector.get_unique_constraints("machines")
        if item["column_names"] == ["code"]
    ]
    for name in constraints:
        op.drop_constraint(name, "machines", type_="unique")
    for index in inspector.get_indexes("machines"):
        if index["unique"] and index["column_names"] == ["code"] and index["name"] not in constraints:
            op.drop_index(index["name"], table_name="machines")
    op.create_unique_constraint(
        "uq_machines_organization_code", "machines", ["organization_id", "code"]
    )


def downgrade() -> None:
    op.drop_constraint("uq_machines_organization_code", "machines", type_="unique")
    op.create_unique_constraint("machines_code_key", "machines", ["code"])
    for table in OWNED:
        op.drop_index(f"ix_{table}_organization_id", table_name=table)
        op.drop_constraint(f"fk_{table}_organization_id", table, type_="foreignkey")
        op.drop_column(table, "organization_id")
    op.drop_table("maintenance_events")
    op.drop_table("audit_events")
    op.drop_table("organizations")
