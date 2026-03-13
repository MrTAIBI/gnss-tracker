import math
from collections.abc import Sequence

from sqlalchemy.orm import Session

from app.models.geofence import Geofence

# État en mémoire : (device_uid, geofence_id) -> bool (inside/outside)
device_geofence_state: dict[tuple[str, str], bool] = {}


def haversine_distance_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius_m = 6371000.0

    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    return earth_radius_m * c


def is_inside_geofence(
    *,
    lat: float,
    lon: float,
    geofence: Geofence,
) -> bool:
    distance = haversine_distance_m(
        lat,
        lon,
        geofence.center_lat,
        geofence.center_lon,
    )
    return distance <= geofence.radius_m


def evaluate_geofence_events(
    db: Session,
    *,
    device_uid: str,
    lat: float,
    lon: float,
) -> list[dict]:
    geofences: Sequence[Geofence] = db.query(Geofence).all()
    events: list[dict] = []

    for geofence in geofences:
        key = (device_uid, geofence.id)

        inside_now = is_inside_geofence(lat=lat, lon=lon, geofence=geofence)
        inside_before = device_geofence_state.get(key)

        if inside_before is None:
            device_geofence_state[key] = inside_now
            continue

        if inside_before != inside_now:
            event_type = "entered" if inside_now else "exited"

            events.append(
                {
                    "event": "geofence_event",
                    "device_uid": device_uid,
                    "geofence_id": geofence.id,
                    "geofence_name": geofence.name,
                    "transition": event_type,
                    "lat": lat,
                    "lon": lon,
                }
            )

            device_geofence_state[key] = inside_now

    return events