from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.core.settings import settings
from app.database.connection import get_db
from app.models.device_ingest import DeviceIngestPayload, DeviceIngestResponse
from app.services.geofence_service import evaluate_geofence_events
from app.services.telemetry_service import store_telemetry
from app.services.websocket_manager import manager

router = APIRouter(prefix="/ingest", tags=["ingest"])


@router.post("/device", response_model=DeviceIngestResponse)
async def ingest_device_payload(
    payload: DeviceIngestPayload,
    db: Session = Depends(get_db),
    x_api_key: str | None = Header(default=None),
):
    if x_api_key != settings.device_ingest_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )

    telemetry = store_telemetry(
        db,
        device_uid=payload.device_id,
        timestamp=payload.timestamp,
        lat=payload.latitude,
        lon=payload.longitude,
        speed_kmh=payload.speed_kmh,
        battery_percent=payload.battery_percent,
        temperature_c=payload.temperature_c,
        humidity_percent=payload.humidity_percent,
        pressure_hpa=payload.pressure_hpa,
    )

    await manager.broadcast(
        {
            "event": "telemetry_received",
            "device_uid": payload.device_id,
            "timestamp": payload.timestamp.isoformat(),
            "lat": payload.latitude,
            "lon": payload.longitude,
            "speed_kmh": payload.speed_kmh,
            "battery_percent": payload.battery_percent,
            "temperature_c": payload.temperature_c,
            "humidity_percent": payload.humidity_percent,
            "pressure_hpa": payload.pressure_hpa,
            "telemetry_id": telemetry.id,
        }
    )

    geofence_events = evaluate_geofence_events(
        db,
        device_uid=payload.device_id,
        lat=payload.latitude,
        lon=payload.longitude,
    )

    for geofence_event in geofence_events:
        await manager.broadcast(geofence_event)

    return DeviceIngestResponse(
        status="accepted",
        device_uid=payload.device_id,
        telemetry_id=telemetry.id,
    )