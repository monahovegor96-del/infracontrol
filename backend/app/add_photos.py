from sqlalchemy import text
from app.database import engine
from app.models import Photo

if __name__ == "__main__":
    with engine.begin() as conn:
        Photo.__table__.create(conn, checkfirst=True)
        conn.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS photo_id INTEGER REFERENCES photos(id)"))
        conn.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS reply_photo_id INTEGER REFERENCES photos(id)"))
