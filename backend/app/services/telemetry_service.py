from sqlalchemy.orm import Session

from app.models.device import Device
from app.models.telemetry_record import TelemetryRecord


def store_telemetry(
    db: Session,
    *,
    device_uid: str,
    timestamp,
    lat: float,
    lon: float,
    speed_kmh: float | None,
    battery_percent: float | None,
    temperature_c: float | None,
    humidity_percent: float | None,
    pressure_hpa: float | None,
) -> TelemetryRecord:
    device = db.query(Device).filter(Device.device_uid == device_uid).first()

    if device is None:
        device = Device(device_uid=device_uid)
        db.add(device)
        db.flush()

    telemetry = TelemetryRecord(
        device_id=device.id,
        ts=timestamp,
        latitude=lat,
        longitude=lon,
        speed_kmh=speed_kmh,
        battery_percent=battery_percent,
        temperature_c=temperature_c,
        humidity_percent=humidity_percent,
        pressure_hpa=pressure_hpa,
    )

    db.add(telemetry)
    db.commit()
    db.refresh(telemetry)

    return telemetry