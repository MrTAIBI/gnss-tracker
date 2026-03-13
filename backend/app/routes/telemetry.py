from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.telemetry import TelemetryIn, TelemetryOut
from app.services.telemetry_service import store_telemetry

router = APIRouter(prefix="/telemetry", tags=["telemetry"])


@router.post("", response_model=TelemetryOut)
def receive_telemetry(payload: TelemetryIn, db: Session = Depends(get_db)):
    telemetry = store_telemetry(
        db,
        device_uid=payload.device_id,
        timestamp=payload.timestamp,
        lat=payload.lat,
        lon=payload.lon,
        speed_kmh=payload.speed_kmh,
        battery_percent=payload.battery_percent,
        temperature_c=payload.temperature_c,
        humidity_percent=payload.humidity_percent,
        pressure_hpa=payload.pressure_hpa,
    )

    return TelemetryOut(
        message="Telemetry stored successfully",
        device_uid=payload.device_id,
        telemetry_id=telemetry.id,
    )