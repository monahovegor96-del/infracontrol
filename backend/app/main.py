import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from app.seed_examples import ROOT, sync

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.appeals import router as appeals_router
from app.api.auth import router as auth_router

async def watch_examples():
    while True:
        try:
            if ROOT.is_dir() and any(p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"} for p in ROOT.iterdir()):
                await asyncio.to_thread(sync)
        except Exception as exc:
            logging.warning("Demo photo import failed: %s", type(exc).__name__)
        await asyncio.sleep(15)


@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(watch_examples())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(
    lifespan=lifespan,
    title="ИнфраКонтроль API",
    description="Система обработки обращений граждан",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(appeals_router)

@app.get("/")
def root():
    return {"message": "ИнфраКонтроль работает!", "status": "OK"}

@app.get("/health")
def health():
    return {"status": "healthy"}
