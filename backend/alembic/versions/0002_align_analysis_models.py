"""Align persisted analysis fields with the ORM."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("users", "email", existing_type=sa.String(), nullable=True)
    op.add_column(
        "users",
        sa.Column("is_admin", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.alter_column("analyses", "agent_b_output", new_column_name="agent_critic_output")
    op.alter_column("analyses", "agent_c_output", new_column_name="agent_alchemist_output")
    op.add_column("analyses", sa.Column("agent_scout_output", postgresql.JSONB(), nullable=True))
    op.add_column("analyses", sa.Column("agent_mentor_output", postgresql.JSONB(), nullable=True))
    op.add_column("analyses", sa.Column("resume_preview", postgresql.JSONB(), nullable=True))
    op.add_column("analyses", sa.Column("target_company", sa.String(), nullable=True))
    op.add_column("analyses", sa.Column("target_role", sa.String(), nullable=True))
    op.add_column("analyses", sa.Column("match_score", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("analyses", "match_score")
    op.drop_column("analyses", "target_role")
    op.drop_column("analyses", "target_company")
    op.drop_column("analyses", "resume_preview")
    op.drop_column("analyses", "agent_mentor_output")
    op.drop_column("analyses", "agent_scout_output")
    op.alter_column("analyses", "agent_alchemist_output", new_column_name="agent_c_output")
    op.alter_column("analyses", "agent_critic_output", new_column_name="agent_b_output")
    op.drop_column("users", "is_admin")
    op.alter_column("users", "email", existing_type=sa.String(), nullable=False)
