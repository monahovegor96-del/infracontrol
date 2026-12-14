from sqlalchemy.orm import Session

from app.models import User, UserRole
from app.core.security import create_access_token


def login_with_esia(
    db: Session,
    esia_id: str,
    full_name: str,
    email: str
):
    user = db.query(User).filter(User.email == email).first()

    if not user:
        user = User(
            full_name=full_name,
            email=email,
            hashed_password="ESIA_AUTH",
            role=UserRole.citizen
        )

        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_access_token(
        user_id=user.id,
        role=user.role.value
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role.value
        }
    }