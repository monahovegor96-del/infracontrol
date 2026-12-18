"""Initialize local demo accounts and review examples once."""
from sqlalchemy import text
from app.database import SessionLocal
from app.models import Appeal, User, UserRole
from app.api.appeals import CATEGORIES

examples = [
    ("Республика Татарстан", "Казань, сквер у улицы Мира, 12", "Темно на дорожке",
     "Уже неделю не горят три фонаря между сквером и остановкой. Прошу проверить линию освещения."),
    ("Самарская область", "Самара, ул. Садовая, 24", "Контейнеры переполнены",
     "Мусор не забирали четыре дня. Пакеты лежат рядом с контейнерами. Прошу организовать вывоз и уборку."),
    ("Пермский край", "Пермь, ул. Лесная, 8", "Коляска не проходит к переходу",
     "После ремонта тротуара оставили высокий бордюр. Прошу сделать плавный съезд у пешеходного перехода."),
    ("Новосибирская область", "Новосибирск, остановка «Садовая»", "Нет расписания",
     "На остановке в сторону центра сняли табличку с маршрутами и временем прибытия. Прошу восстановить её."),
    ("Тульская область", "Тула, парк у ул. Зелёной, 5", "Сломаны качели",
     "На детской площадке оборвалась цепь качелей. Прошу оградить повреждённое оборудование и отремонтировать его."),
]

if __name__ == "__main__":
    with SessionLocal.begin() as db:
        db.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS original_submission JSON"))
        for mail, name, role in [
            ("admin.review@example.com", "Администратор", UserRole.admin),
            ("demo.review@example.com", "Автор примеров", UserRole.citizen),
        ]:
            account = db.query(User).filter_by(email=mail).first()
            if account is None:
                account = User(email=mail, full_name=name, role=role, hashed_password="DEMO_REVIEW")
                db.add(account)
                db.flush()
            elif account.role != role or account.hashed_password != "DEMO_REVIEW":
                raise RuntimeError("Demo address already in use")
            if role == UserRole.citizen and not db.query(Appeal).filter_by(author_id=account.id).first():
                for region, address, title, description in examples:
                    db.add(Appeal(author_id=account.id, region=region, address=address,
                                  title=title, description=description, category=CATEGORIES["other"]))
        db.flush()
        print("Queue:", db.query(Appeal).filter_by(category=CATEGORIES["other"]).count())
