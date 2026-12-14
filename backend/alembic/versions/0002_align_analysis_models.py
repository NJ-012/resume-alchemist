"""Align persisted analysis fields with the ORM."""

from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.alter_column("email", existing_type=sa.String(), nullable=True)
        batch.add_column(
            sa.Column("is_admin", sa.Boolean(), nullable=False, server_default=sa.false())
        )
    with op.batch_alter_table("analyses") as batch:
        batch.alter_column("agent_b_output", new_column_name="agent_critic_output")
        batch.alter_column("agent_c_output", new_column_name="agent_alchemist_output")
        batch.add_column(sa.Column("agent_scout_output", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("agent_mentor_output", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("resume_preview", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("target_company", sa.String(), nullable=True))
        batch.add_column(sa.Column("target_role", sa.String(), nullable=True))
        batch.add_column(sa.Column("match_score", sa.Integer(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("analyses") as batch:
        batch.drop_column("match_score")
        batch.drop_column("target_role")
        batch.drop_column("target_company")
        batch.drop_column("resume_preview")
        batch.drop_column("agent_mentor_output")
        batch.drop_column("agent_scout_output")
        batch.alter_column("agent_alchemist_output", new_column_name="agent_c_output")
        batch.alter_column("agent_critic_output", new_column_name="agent_b_output")
    with op.batch_alter_table("users") as batch:
        batch.drop_column("is_admin")
        batch.alter_column("email", existing_type=sa.String(), nullable=False)
