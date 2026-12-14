
from fastapi import FastAPI

from app.api.auth import router as auth_router


app = FastAPI(
    title="ИнфраКонтроль API",
    description="Система обработки обращений граждан",
    version="1.0.0"
)


app.include_router(auth_router)


@app.get("/")
def root():
    return {
        "message": "ИнфраКонтроль работает!",
        "status": "OK"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}
