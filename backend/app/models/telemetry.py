from datetime import datetime
from pydantic import BaseModel, Field


class TelemetryIn(BaseModel):
    device_id: str = Field(..., min_length=1, max_length=100)
    timestamp: datetime
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    speed_kmh: float | None = Field(default=None, ge=0)
    battery_percent: float | None = Field(default=None, ge=0, le=100)
    temperature_c: float | None = None
    humidity_percent: float | None = Field(default=None, ge=0, le=100)
    pressure_hpa: float | None = Field(default=None, ge=0)


class TelemetryOut(BaseModel):
    message: str
    device_uid: str
    telemetry_id: int


class TelemetryHistoryItem(BaseModel):
    timestamp: datetime
    lat: float
    lon: float
    speed_kmh: float | None
    battery_percent: float | None
    temperature_c: float | None
    humidity_percent: float | None
    pressure_hpa: float | None