"""Run once on existing PostgreSQL installations with python -m app.add_region."""
from sqlalchemy import text
from app.database import engine

if __name__ == "__main__":
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS region VARCHAR(120)"))
