from datetime import datetime
from pydantic import BaseModel


class DeviceOut(BaseModel):
    device_uid: str
    name: str | None
    created_at: datetime


class DeviceLatestTelemetryOut(BaseModel):
    device_uid: str
    timestamp: datetime
    lat: float
    lon: float
    speed_kmh: float | None
    battery_percent: float | None
    temperature_c: float | None
    humidity_percent: float | None
    pressure_hpa: float | None