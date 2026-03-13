from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.geofence import Geofence
from app.models.geofence_schema import GeofenceOut

router = APIRouter(prefix="/geofences", tags=["geofences"])


@router.get("", response_model=list[GeofenceOut])
def list_geofences(db: Session = Depends(get_db)):
    geofences = db.query(Geofence).order_by(Geofence.name.asc()).all()

    return [
        GeofenceOut(
            id=geofence.id,
            name=geofence.name,
            center_lat=geofence.center_lat,
            center_lon=geofence.center_lon,
            radius_m=geofence.radius_m,
        )
        for geofence in geofences
    ]