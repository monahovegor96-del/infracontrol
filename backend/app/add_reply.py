from sqlalchemy import text
from app.database import engine

if __name__ == "__main__":
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS reply TEXT"))
        conn.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS from_other BOOLEAN NOT NULL DEFAULT FALSE"))
        conn.execute(text("""UPDATE appeals SET from_other = TRUE
            WHERE category IN ('Ещё','Еще','Другое')
            OR original_submission ->> 'category' IN ('Ещё','Еще','Другое')"""))
