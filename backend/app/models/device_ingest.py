from datetime import datetime
from pydantic import BaseModel, Field


class DeviceIngestPayload(BaseModel):
    device_id: str = Field(..., min_length=1, max_length=100)
    timestamp: datetime
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    speed_kmh: float | None = Field(default=None, ge=0)
    battery_percent: float | None = Field(default=None, ge=0, le=100)
    temperature_c: float | None = None
    humidity_percent: float | None = Field(default=None, ge=0, le=100)
    pressure_hpa: float | None = Field(default=None, ge=0)


class DeviceIngestResponse(BaseModel):
    status: str
    device_uid: str
    telemetry_id: int