"""Store registration e-mail codes in the shared database.

Revision ID: 008
Revises: 007
Create Date: 2026-12-25 00:00:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "008"
down_revision = "007"
branch_labels = None
depends_on = None

TABLE = "email_verification_codes"


def upgrade() -> None:
    # The API also runs metadata.create_all on startup, so the table may exist.
    if TABLE in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        TABLE,
        sa.Column("email_hash", sa.String(length=64), nullable=False),
        sa.Column("code_hash", sa.String(length=64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("attempts", sa.Integer(), server_default="0", nullable=False),
        sa.PrimaryKeyConstraint("email_hash"),
    )
    op.create_index(f"ix_{TABLE}_expires_at", TABLE, ["expires_at"], unique=False)


def downgrade() -> None:
    op.drop_table(TABLE)
