"""Apply versioned database migrations to the configured database."""

from alembic import context
from bondtrail.store import engine, meta

with engine().begin() as connection:
    context.configure(connection=connection, target_metadata=meta)
    with context.begin_transaction():
        context.run_migrations()
