from pydantic import BaseModel


class GeofenceOut(BaseModel):
    id: str
    name: str
    center_lat: float
    center_lon: float
    radius_m: float