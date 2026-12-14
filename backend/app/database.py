from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.orm import Session

class Base(DeclarativeBase):
    pass


class Settings(BaseSettings):
    database_url: str

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8"
    )


settings = Settings()

engine = create_engine(settings.database_url)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)


def check_connection():
    with engine.connect() as connection:
        result = connection.execute(text("SELECT version()"))
        print("Подключение успешно!")
        print(result.scalar())


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()