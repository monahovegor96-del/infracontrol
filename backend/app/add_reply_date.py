"""Run python -m app.add_reply_date before upgrading an existing database."""
from sqlalchemy import text
from app.database import engine

if __name__ == "__main__":
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS department_replied_at TIMESTAMPTZ"))
        conn.execute(text("""
            UPDATE appeals
            SET department_replied_at = created_at AT TIME ZONE 'UTC'
            WHERE department_replied_at IS NULL AND department_reply IS NOT NULL
              AND (title LIKE '[Демо] %' OR title LIKE '[Демо 04] %' OR title LIKE '[Демо 06] %')
              AND author_id IN (SELECT id FROM users WHERE email IN
                  ('ivan.demo@example.com', 'examples.citizen@example.com'))
        """))
