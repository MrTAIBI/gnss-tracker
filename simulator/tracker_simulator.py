import math
import time
from dataclasses import dataclass
from datetime import datetime, timezone

import requests

API_URL = "http://127.0.0.1:8000/ingest/device"
API_KEY = "change-me-in-dev"
SEND_INTERVAL_SECONDS = 2.0

HEADERS = {
    "x-api-key": API_KEY,
    "Content-Type": "application/json",
}


@dataclass
class SimulatedDevice:
    device_id: str
    base_lat: float
    base_lon: float
    radius: float
    angle: float
    angle_step: float
    speed_kmh: float
    battery_percent: float
    temperature_c: float
    humidity_percent: float
    pressure_hpa: float


DEVICES: list[SimulatedDevice] = [
    SimulatedDevice(
        device_id="simulator-001",
        base_lat=48.8566,
        base_lon=2.3522,
        radius=0.0020,
        angle=0.0,
        angle_step=0.15,
        speed_kmh=32.0,
        battery_percent=80.0,
        temperature_c=21.5,
        humidity_percent=52.0,
        pressure_hpa=1013.0,
    ),
    SimulatedDevice(
        device_id="simulator-002",
        base_lat=48.8580,
        base_lon=2.3490,
        radius=0.0015,
        angle=1.2,
        angle_step=0.12,
        speed_kmh=27.0,
        battery_percent=74.0,
        temperature_c=20.8,
        humidity_percent=55.0,
        pressure_hpa=1012.6,
    ),
    SimulatedDevice(
        device_id="simulator-003",
        base_lat=48.8540,
        base_lon=2.3560,
        radius=0.0023,
        angle=2.4,
        angle_step=0.10,
        speed_kmh=18.0,
        battery_percent=91.0,
        temperature_c=22.1,
        humidity_percent=48.0,
        pressure_hpa=1013.4,
    ),
]


def build_payload(device: SimulatedDevice) -> dict:
    latitude = device.base_lat + device.radius * math.cos(device.angle)
    longitude = device.base_lon + device.radius * math.sin(device.angle)

    return {
        "device_id": device.device_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "latitude": latitude,
        "longitude": longitude,
        "speed_kmh": device.speed_kmh,
        "battery_percent": device.battery_percent,
        "temperature_c": device.temperature_c,
        "humidity_percent": device.humidity_percent,
        "pressure_hpa": device.pressure_hpa,
    }


def send_payload(payload: dict) -> None:
    response = requests.post(
        API_URL,
        json=payload,
        headers=HEADERS,
        timeout=5,
    )
    response.raise_for_status()


def update_device_state(device: SimulatedDevice) -> None:
    device.angle += device.angle_step
    device.battery_percent = max(device.battery_percent - 0.02, 5.0)


def main() -> None:
    print(f"Multi-device GNSS simulator started with {len(DEVICES)} devices")

    while True:
        for device in DEVICES:
            payload = build_payload(device)

            try:
                send_payload(payload)
                print(
                    f"[OK] {device.device_id} "
                    f"lat={payload['latitude']:.6f} "
                    f"lon={payload['longitude']:.6f} "
                    f"speed={payload['speed_kmh']:.1f} km/h "
                    f"battery={payload['battery_percent']:.1f}%"
                )
            except requests.RequestException as exc:
                print(f"[ERROR] {device.device_id} {exc}")

            update_device_state(device)

        time.sleep(SEND_INTERVAL_SECONDS)


if __name__ == "__main__":
    main()