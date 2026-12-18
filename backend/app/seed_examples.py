"""Run python -m app.seed_examples once from datetime import datetime, timezone
from backend. Only for demo data."""
import logging
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.api.appeals import CATEGORIES, REGIONS
from app.database import SessionLocal
from app.models import Appeal, AppealStatus, Photo, User, UserRole
from app.photos import photo_bytes

ROOT = Path(__file__).resolve().parents[2] / "demo-photos"
EMAIL = "examples.citizen@example.com"
EXAMPLES = [
    ("01", "Москва", "house", "Москва, ул. Арбат, 18", "Переполнены контейнеры",
     "Третий день не вывозят мусор. Пакеты лежат рядом с контейнерами, проход к подъезду сужен.", "new"),
    ("02", "Москва", "street", "Москва, ул. Покровка, 12", "Яма у перехода",
     "У зебры разрушилось покрытие. После дождя яма скрывается под водой. Прошу восстановить асфальт.", "in_progress"),
    ("03", "Республика Татарстан", "house", "Казань, ул. Баумана, 20", "Погасли фонари",
     "Два фонаря у входа во двор не работают с прошлой недели. Вечером плохо видно ступени.", "new"),
    ("04", "Республика Татарстан", "park", "Казань, парк Горького", "Сломана скамейка",
     "У скамейки возле центральной аллеи сломаны доски сиденья. Прошу заменить доски.", "completed"),
    ("05", "Санкт-Петербург", "bus", "Санкт-Петербург, Невский проспект, 90", "Повреждён павильон остановки",
     "В боковой стенке остановки треснуло стекло. Прошу убрать опасные фрагменты и заменить панель.", "new"),
    ("06", "Самарская область", "street", "Самара, ул. Ленинградская, 42", "Просела плитка",
     "В центре тротуара образовалась глубокая впадина. Прошу выровнять основание и переложить плитку.", "completed"),
    ("07", "Пермский край", "water", "Пермь, набережная Камы", "Свалка у берега",
     "Возле спуска к воде оставлены мешки со строительным мусором. Прошу организовать уборку.", "in_progress"),
    ("08", "Новосибирская область", "other", "Новосибирск, ул. Ленина, 10", "Накренился указатель",
     "После ветра металлический указатель наклонился над тротуаром. Прошу проверить крепление.", "new"),
]
COORDINATES = {"04": (55.7993481, 49.1486746), "06": (53.1876415, 50.0917941)}
REPLIES = {"04": "Повреждённые доски заменили, крепления проверили.",
           "06": "Основание выровняли, плитку уложили заново."}


def sync(create=False):
    with SessionLocal.begin() as db:
        user = db.query(User).filter_by(email=EMAIL).first()
        if not user and create:
            user = User(email=EMAIL, full_name="Демо Гражданин", role=UserRole.citizen,
                        hashed_password="DEMO_EXAMPLES")
            db.add(user)
            db.flush()
        if not user or user.hashed_password != "DEMO_EXAMPLES":
            if create:
                raise RuntimeError("Demo email already in use")
            return
        rows = {(r.original_submission or {}).get("title", r.title): r for r in db.query(Appeal).filter_by(author_id=user.id).order_by(Appeal.id.desc())}
        for code, region, key, address, title, description, status in EXAMPLES:
            assert region in REGIONS
            title = f"[Демо {code}] {title}"
            row = rows.get(title)
            if row is None and create:
                row = Appeal(author_id=user.id, region=region, category=CATEGORIES[key],
                             title=title, description=description, address=address,
                             status=AppealStatus(status), from_other=key == "other",
                             department_reply=REPLIES.get(code),
                             department_replied_at=datetime.now(timezone.utc) if code in REPLIES else None)
                db.add(row)
                db.flush()
            if row is None:
                continue
            if create:
                print(code, row.id, region, row.category)
            if code in COORDINATES and row.latitude is None and row.address == address:
                row.latitude, row.longitude = COORDINATES[code]
            for suffix, field in [("", "photo_id"), ("-reply", "reply_photo_id")]:
                if getattr(row, field) or (suffix and code not in REPLIES):
                    continue
                for ext in ("jpg", "jpeg", "png", "webp"):
                    path = ROOT / f"{code}{suffix}.{ext}"
                    if not path.is_file() or path.is_symlink() or path.resolve().parent != ROOT:
                        continue
                    try:
                        with path.open("rb") as stream:
                            photo = Photo(content=photo_bytes(UploadFile(file=stream)))
                    except (HTTPException, OSError):
                        logging.warning("Invalid demo photo %s", path.name)
                        continue
                    db.add(photo)
                    db.flush()
                    setattr(row, field, photo.id)
                    break


if __name__ == "__main__":
    sync(create=True)
