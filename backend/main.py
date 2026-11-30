from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, SessionLocal, engine, ensure_database_exists
from app.routers import (
    activity_router,
    approvals_router,
    assistant_router,
    auth_router,
    bills_router,
    bookings_router,
    dashboard_router,
    forms_router,
    grocery_router,
    notifications_router,
    subscriptions_router,
    tasks_router,
    travel_router,
)
from app.seed import ensure_demo_user_seeded


@asynccontextmanager
async def lifespan(app: FastAPI):
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    ensure_database_exists()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_demo_user_seeded(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="LIFEWISE AI – Smart Life Administration Agent API",
    description="AI-powered personal life administration backend with strict Human-in-the-Loop approval controls.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(dashboard_router.router)
app.include_router(assistant_router.router)
app.include_router(tasks_router.router)
app.include_router(bills_router.router)
app.include_router(subscriptions_router.router)
app.include_router(forms_router.router)
app.include_router(bookings_router.router)
app.include_router(travel_router.router)
app.include_router(grocery_router.router)
app.include_router(approvals_router.router)
app.include_router(activity_router.router)
app.include_router(notifications_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "LIFEWISE AI Backend"}
