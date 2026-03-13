from sqlalchemy.orm import Session

from app.database.connection import Base, SessionLocal, engine
from app.models.device import Device  # noqa: F401
from app.models.geofence import Geofence  # noqa: F401
from app.models.telemetry_record import TelemetryRecord  # noqa: F401


def seed_geofences() -> None:
    db: Session = SessionLocal()
    try:
        existing = db.query(Geofence).count()
        if existing > 0:
            return

        geofences = [
            Geofence(
                name="Depot Central",
                center_lat=48.8566,
                center_lon=2.3522,
                radius_m=180,
            ),
            Geofence(
                name="Warehouse Nord",
                center_lat=48.8582,
                center_lon=2.3495,
                radius_m=150,
            ),
        ]

        db.add_all(geofences)
        db.commit()
    finally:
        db.close()


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    seed_geofences()