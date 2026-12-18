"""Run python -m app.seed_ivan from datetime import datetime, timezone
from backend to add local reply examples."""
from sqlalchemy import text
from fastapi import UploadFile
from app.database import engine, SessionLocal
from app.models import Appeal, AppealStatus, Photo, User, UserRole
from app.photos import photo_bytes
from app.seed_examples import ROOT

EXAMPLES = [
    ("ЖКХ", "Старокучергановка, Советская улица, 15", 46.3234216, 47.9635882,
     "Мусор у контейнерной площадки", "После вывоза мусора у площадки остались пакеты. Прошу убрать их.",
     "Площадку очистили. Перевозчик добавил этот адрес в маршрут дополнительной проверки.", "01", "04-reply"),
    ("Благоустройство", "Астрахань, улица Кирова, 7", 46.3525634, 48.0376224,
     "Сломана скамейка у тротуара", "У скамейки треснула доска, из неё выступают шурупы.",
     "Мастера заменили повреждённую доску и проверили крепления. Скамейкой снова можно пользоваться.", "04", "04-reply"),
    ("Дороги и тротуары", "Старокучергановка, улица Ленина, 1", 46.3244007, 47.9678518,
     "Провал на тротуаре", "Плитка просела у поворота. После дождя здесь скапливается вода.",
     "Бригада укрепила основание и переложила плитку. Перепад высоты устранён.", "06", "06-reply"),
]


def attach(db, code):
    with (ROOT / (code + ".jpg")).open("rb") as stream:
        photo = Photo(content=photo_bytes(UploadFile(file=stream)))
    db.add(photo)
    db.flush()
    return photo.id


if __name__ == "__main__":
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS unread_reply BOOLEAN NOT NULL DEFAULT FALSE"))
    with SessionLocal.begin() as db:
        user = db.query(User).filter_by(email="ivan.demo@example.com", role=UserRole.citizen).one()
        for category, address, lat, lon, title, description, reply, before, after in EXAMPLES:
            title = "[Демо] " + title
            if db.query(Appeal).filter_by(author_id=user.id, title=title).first():
                continue
            row = Appeal(author_id=user.id, category=category, region="Астраханская область",
                         address=address, latitude=lat, longitude=lon, title=title,
                         description=description, department_reply=reply, unread_reply=True,
                         department_replied_at=datetime.now(timezone.utc),
                         photo_id=attach(db, before), reply_photo_id=attach(db, after),
                         status=AppealStatus.completed)
            db.add(row)
            db.flush()
            print(row.id, category)
