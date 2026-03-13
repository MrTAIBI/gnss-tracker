from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.settings import settings
from app.database.init_db import init_db
from app.routes.devices import router as devices_router
from app.routes.geofences import router as geofences_router
from app.routes.ingest import router as ingest_router
from app.routes.telemetry import router as telemetry_router
from app.routes.ws import router as ws_router

app = FastAPI(
    title="GNSS Tracker API",
    version="1.0.0",
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "GNSS Tracker API running"}


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(telemetry_router)
app.include_router(devices_router)
app.include_router(ingest_router)
app.include_router(geofences_router)
app.include_router(ws_router)