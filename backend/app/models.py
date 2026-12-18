
import enum
from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    LargeBinary, Text, JSON, Boolean,
    DateTime,
    Float,
    ForeignKey,
    Enum as SqlEnum
)
from sqlalchemy.orm import relationship

from app.database import Base


class UserRole(str, enum.Enum):
    citizen = "citizen"
    admin = "admin"
    employee = "employee"


class AppealStatus(str, enum.Enum):
    new = "new"
    in_progress = "in_progress"
    completed = "completed"
    rejected = "rejected"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(150), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    department = Column(String(32))
    role = Column(SqlEnum(UserRole), default=UserRole.citizen, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    appeals = relationship("Appeal", back_populates="author")


class Photo(Base):
    __tablename__ = "photos"
    id = Column(Integer, primary_key=True)
    content = Column(LargeBinary, nullable=False)


class Appeal(Base):
    photo_id = Column(Integer, ForeignKey("photos.id"))
    reply_photo_id = Column(Integer, ForeignKey("photos.id"))
    __tablename__ = "appeals"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    department_reply = Column(Text)
    department_replied_at = Column(DateTime(timezone=True))
    unread_reply = Column(Boolean, nullable=False, default=False)
    reply = Column(Text, nullable=True)
    from_other = Column(Boolean, default=False, nullable=False)
    original_submission = Column(JSON, nullable=True)
    region = Column(String(120), nullable=True)
    category = Column(String(100), nullable=False)
    address = Column(String(255), nullable=True)

    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    status = Column(
        SqlEnum(AppealStatus),
        default=AppealStatus.new,
        nullable=False
    )

    author_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    author = relationship("User", back_populates="appeals")
