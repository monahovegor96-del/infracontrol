"""Run python -m app.add_departments for the local demo."""
from sqlalchemy import text
from app.database import engine, SessionLocal
from app.models import User, UserRole
from app.api.appeals import CATEGORIES

if __name__ == "__main__":
    with engine.begin() as conn:
        conn.execute(text("ALTER TYPE userrole ADD VALUE IF NOT EXISTS 'employee'"))
        conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS department VARCHAR(32)"))
        conn.execute(text("ALTER TABLE appeals ADD COLUMN IF NOT EXISTS department_reply TEXT"))
    with SessionLocal.begin() as db:
        for code, label in CATEGORIES.items():
            if code == "other":
                continue
            email = f"department.{code}@example.com"
            user = db.query(User).filter_by(email=email).first()
            if user is None:
                db.add(User(email=email, full_name="Сотрудник ведомства · " + label,
                            hashed_password="DEMO_DEPARTMENT", role=UserRole.employee, department=code))
            elif user.role != UserRole.employee or user.department != code:
                raise RuntimeError("Demo email already used")
