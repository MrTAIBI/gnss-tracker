from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.device import Device
from app.models.device_schema import DeviceLatestTelemetryOut, DeviceOut
from app.models.telemetry import TelemetryHistoryItem
from app.models.telemetry_record import TelemetryRecord

router = APIRouter(prefix="/devices", tags=["devices"])


@router.get("", response_model=list[DeviceOut])
def list_devices(db: Session = Depends(get_db)):
    devices = db.query(Device).order_by(Device.created_at.desc()).all()
    return [
        DeviceOut(
            device_uid=device.device_uid,
            name=device.name,
            created_at=device.created_at,
        )
        for device in devices
    ]


@router.get("/{device_uid}/latest", response_model=DeviceLatestTelemetryOut)
def get_latest_telemetry(device_uid: str, db: Session = Depends(get_db)):
    device = db.query(Device).filter(Device.device_uid == device_uid).first()
    if device is None:
        raise HTTPException(status_code=404, detail="Device not found")

    telemetry = (
        db.query(TelemetryRecord)
        .filter(TelemetryRecord.device_id == device.id)
        .order_by(TelemetryRecord.ts.desc())
        .first()
    )

    if telemetry is None:
        raise HTTPException(status_code=404, detail="No telemetry found for this device")

    return DeviceLatestTelemetryOut(
        device_uid=device.device_uid,
        timestamp=telemetry.ts,
        lat=telemetry.latitude,
        lon=telemetry.longitude,
        speed_kmh=telemetry.speed_kmh,
        battery_percent=telemetry.battery_percent,
        temperature_c=telemetry.temperature_c,
        humidity_percent=telemetry.humidity_percent,
        pressure_hpa=telemetry.pressure_hpa,
    )


@router.get("/{device_uid}/history", response_model=list[TelemetryHistoryItem])
def get_device_history(
    device_uid: str,
    limit: int = Query(default=100, ge=1, le=5000),
    start_time: datetime | None = Query(default=None),
    end_time: datetime | None = Query(default=None),
    db: Session = Depends(get_db),
):
    device = db.query(Device).filter(Device.device_uid == device_uid).first()
    if device is None:
        raise HTTPException(status_code=404, detail="Device not found")

    query = db.query(TelemetryRecord).filter(TelemetryRecord.device_id == device.id)

    if start_time is not None:
        query = query.filter(TelemetryRecord.ts >= start_time)

    if end_time is not None:
        query = query.filter(TelemetryRecord.ts <= end_time)

    telemetry_rows = (
        query.order_by(TelemetryRecord.ts.desc())
        .limit(limit)
        .all()
    )

    return [
        TelemetryHistoryItem(
            timestamp=row.ts,
            lat=row.latitude,
            lon=row.longitude,
            speed_kmh=row.speed_kmh,
            battery_percent=row.battery_percent,
            temperature_c=row.temperature_c,
            humidity_percent=row.humidity_percent,
            pressure_hpa=row.pressure_hpa,
        )
        for row in telemetry_rows
    ]