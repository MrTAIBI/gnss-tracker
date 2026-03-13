import { useEffect, useMemo, useState, useCallback } from "react";
import { useMap } from "react-leaflet";
import {
  MapContainer,
  Marker,
  Popup,
  Polyline,
  TileLayer,
  CircleMarker,
  Circle,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
const WS_URL = import.meta.env.VITE_WS_URL || "ws://127.0.0.1:8000/ws/telemetry";

function App() {
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState("");
  const [latestTelemetry, setLatestTelemetry] = useState(null);
  const [devicePositions, setDevicePositions] = useState({});
  const [history, setHistory] = useState([]);
  const [geofences, setGeofences] = useState([]);
  const [geofenceEvents, setGeofenceEvents] = useState([]);
  const [loadingDevices, setLoadingDevices] = useState(true);
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState("");
  const [historyStartTime, setHistoryStartTime] = useState("");
  const [historyEndTime, setHistoryEndTime] = useState("");
  const fetchDevices = useCallback(async () => {
    try {
      setLoadingDevices(true);
      setError("");

      const response = await fetch(`${API_BASE_URL}/devices`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      setDevices(data);

      setSelectedDevice((currentSelectedDevice) => {
        if (!data.length) {
          return "";
        }

        const stillExists = data.some(
          (device) => device.device_uid === currentSelectedDevice
        );

        if (stillExists) {
          return currentSelectedDevice;
        }

        return data[0].device_uid;
      });
    } catch (err) {
      setError(`Impossible de charger les devices: ${err.message}`);
    } finally {
      setLoadingDevices(false);
    }
  }, []);

  const fetchGeofences = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/geofences`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      setGeofences(data);
    } catch (err) {
      setError(`Impossible de charger les geofences: ${err.message}`);
    }
  }, []);

  const fetchLatestTelemetry = useCallback(async (deviceUid) => {
    if (!deviceUid) {
      setLatestTelemetry(null);
      return null;
    }

    try {
      setLoadingTelemetry(true);

      const response = await fetch(
        `${API_BASE_URL}/devices/${deviceUid}/latest`
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      const normalized = {
        ...data,
        lat: Number(data.lat),
        lon: Number(data.lon),
      };

      setLatestTelemetry(normalized);

      setDevicePositions((prev) => ({
        ...prev,
        [deviceUid]: normalized,
      }));

      return normalized;
    } catch (err) {
      setError(`Impossible de charger la télémétrie: ${err.message}`);
      setLatestTelemetry(null);
      return null;
    } finally {
      setLoadingTelemetry(false);
    }
  }, []);

  const fetchHistory = useCallback(
  async (deviceUid, startTime = "", endTime = "") => {
    if (!deviceUid) {
      setHistory([]);
      return;
    }

    try {
      setLoadingHistory(true);

      const params = new URLSearchParams();
      params.set("limit", "500");

      if (startTime) {
        params.set("start_time", new Date(startTime).toISOString());
      }

      if (endTime) {
        params.set("end_time", new Date(endTime).toISOString());
      }

      const response = await fetch(
        `${API_BASE_URL}/devices/${deviceUid}/history?${params.toString()}`
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      const normalizedHistory = [...data]
        .reverse()
        .map((item) => ({
          ...item,
          lat: Number(item.lat),
          lon: Number(item.lon),
        }));

      setHistory(normalizedHistory);

      if (normalizedHistory.length > 0) {
        const lastPoint = normalizedHistory[normalizedHistory.length - 1];
        setDevicePositions((prev) => ({
          ...prev,
          [deviceUid]: {
            device_uid: deviceUid,
            ...lastPoint,
          },
        }));
      }
    } catch (err) {
      setError(`Impossible de charger l'historique: ${err.message}`);
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  },
  []
);

  const fetchAllDevicesLatest = useCallback(async (deviceList) => {
    const entries = await Promise.all(
      deviceList.map(async (device) => {
        try {
          const response = await fetch(
            `${API_BASE_URL}/devices/${device.device_uid}/latest`
          );

          if (!response.ok) {
            return null;
          }

          const data = await response.json();

          return [
            device.device_uid,
            {
              ...data,
              lat: Number(data.lat),
              lon: Number(data.lon),
            },
          ];
        } catch {
          return null;
        }
      })
    );

    const positions = {};
    for (const entry of entries) {
      if (entry) {
        const [deviceUid, telemetry] = entry;
        positions[deviceUid] = telemetry;
      }
    }

    setDevicePositions(positions);
  }, []);

  useEffect(() => {
    fetchDevices();
    fetchGeofences();
  }, [fetchDevices, fetchGeofences]);

  useEffect(() => {
    if (devices.length > 0) {
      fetchAllDevicesLatest(devices);
    }
  }, [devices, fetchAllDevicesLatest]);

  useEffect(() => {
    if (!selectedDevice) {
      setLatestTelemetry(null);
      setHistory([]);
      return;
    }

    setError("");
    fetchLatestTelemetry(selectedDevice);
    fetchHistory(selectedDevice, historyStartTime, historyEndTime);
  }, [selectedDevice, fetchLatestTelemetry, fetchHistory]);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      ws.send("ready");
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        if (message.event === "telemetry_received") {
          const telemetry = {
            device_uid: message.device_uid,
            timestamp: message.timestamp,
            lat: Number(message.lat),
            lon: Number(message.lon),
            speed_kmh: message.speed_kmh,
            battery_percent: message.battery_percent,
            temperature_c: message.temperature_c,
            humidity_percent: message.humidity_percent,
            pressure_hpa: message.pressure_hpa,
          };

          setDevices((prevDevices) => {
            const exists = prevDevices.some(
              (device) => device.device_uid === message.device_uid
            );

            if (exists) {
              return prevDevices;
            }

            return [
              {
                device_uid: message.device_uid,
                name: null,
                created_at: message.timestamp,
              },
              ...prevDevices,
            ];
          });

          setDevicePositions((prev) => ({
            ...prev,
            [message.device_uid]: telemetry,
          }));

          if (message.device_uid === selectedDevice) {
            setLatestTelemetry(telemetry);

            setHistory((prevHistory) => {
              const nextHistory = [
                ...prevHistory,
                {
                  timestamp: message.timestamp,
                  lat: Number(message.lat),
                  lon: Number(message.lon),
                  speed_kmh: message.speed_kmh,
                  battery_percent: message.battery_percent,
                  temperature_c: message.temperature_c,
                  humidity_percent: message.humidity_percent,
                  pressure_hpa: message.pressure_hpa,
                },
              ];

              return nextHistory.slice(-100);
            });
          }
        }

        if (message.event === "geofence_event") {
          setGeofenceEvents((prev) => [message, ...prev].slice(0, 20));
        }
      } catch (err) {
        console.error("Invalid WebSocket message", err);
      }
    };

    return () => {
      ws.close();
    };
  }, [selectedDevice, historyStartTime, historyEndTime, fetchLatestTelemetry, fetchHistory]);

  const allMarkers = useMemo(() => Object.values(devicePositions), [devicePositions]);

  const mapCenter = useMemo(() => {
    if (selectedDevice && devicePositions[selectedDevice]) {
      return [
        devicePositions[selectedDevice].lat,
        devicePositions[selectedDevice].lon,
      ];
    }

    if (allMarkers.length > 0) {
      return [allMarkers[0].lat, allMarkers[0].lon];
    }

    return [48.8566, 2.3522];
  }, [selectedDevice, devicePositions, allMarkers]);

  const polylinePositions = useMemo(() => {
    return history.map((point) => [point.lat, point.lon]);
  }, [history]);

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>GNSS Tracker Dashboard</h1>
          <p style={styles.subtitle}>
            Multi-device tracking + geofencing temps réel
          </p>
        </div>
      </header>

      <main style={styles.layout}>
        <section style={styles.sidebar}>
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Devices</h2>

            {loadingDevices ? (
              <p>Chargement des devices...</p>
            ) : devices.length === 0 ? (
              <p>Aucun device trouvé.</p>
            ) : (
              <>
                <label htmlFor="device-select" style={styles.label}>
                  Choisir un device
                </label>
                <select
                  id="device-select"
                  value={selectedDevice}
                  onChange={(e) => setSelectedDevice(e.target.value)}
                  style={styles.select}
                >
                  {devices.map((device) => (
                    <option key={device.device_uid} value={device.device_uid}>
                      {device.device_uid}
                    </option>
                  ))}
                </select>

                <p style={styles.deviceCount}>
                  Devices actifs affichés: {allMarkers.length}
                </p>
              </>
            )}
          </div>

          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Zones</h2>
            {geofences.length === 0 ? (
              <p>Aucune zone configurée.</p>
            ) : (
              <div style={styles.zoneList}>
                {geofences.map((zone) => (
                  <div key={zone.id} style={styles.zoneItem}>
                    <strong>{zone.name}</strong>
                    <div>Rayon: {zone.radius_m} m</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Device sélectionné</h2>

            {loadingTelemetry ? (
              <p>Chargement de la télémétrie...</p>
            ) : latestTelemetry ? (
              <div style={styles.metrics}>
                <Metric label="ID device" value={latestTelemetry.device_uid} />
                <Metric label="Horodatage" value={latestTelemetry.timestamp} />
                <Metric label="Latitude" value={latestTelemetry.lat} />
                <Metric label="Longitude" value={latestTelemetry.lon} />
                <Metric label="Vitesse" value={formatValue(latestTelemetry.speed_kmh, "km/h")} />
                <Metric label="Batterie" value={formatValue(latestTelemetry.battery_percent, "%")} />
                <Metric label="Température" value={formatValue(latestTelemetry.temperature_c, "°C")} />
                <Metric label="Humidité" value={formatValue(latestTelemetry.humidity_percent, "%")} />
                <Metric label="Pression" value={formatValue(latestTelemetry.pressure_hpa, "hPa")} />
              </div>
            ) : (
              <p>Aucune télémétrie disponible.</p>
            )}
          </div>

          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Événements de zone</h2>
            {geofenceEvents.length === 0 ? (
              <p>Aucun événement pour le moment.</p>
            ) : (
              <div style={styles.historyList}>
                {geofenceEvents.map((event, index) => (
                  <div key={`${event.device_uid}-${event.geofence_id}-${index}`} style={styles.historyItem}>
                    <div><strong>Device:</strong> {event.device_uid}</div>
                    <div><strong>Zone:</strong> {event.geofence_name}</div>
                    <div>
                      <strong>Transition:</strong>{" "}
                      {event.transition === "entered" ? "entrée" : "sortie"}
                    </div>
                    <div><strong>Lat:</strong> {event.lat}</div>
                    <div><strong>Lon:</strong> {event.lon}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={styles.card}>
          <div style={styles.card}>
  <h2 style={styles.cardTitle}>Filtre historique</h2>

  <label htmlFor="history-start" style={styles.label}>
    Début
  </label>
  <input
    id="history-start"
    type="datetime-local"
    value={historyStartTime}
    onChange={(e) => setHistoryStartTime(e.target.value)}
    style={styles.input}
  />

  <label htmlFor="history-end" style={{ ...styles.label, marginTop: "12px" }}>
    Fin
  </label>
  <input
    id="history-end"
    type="datetime-local"
    value={historyEndTime}
    onChange={(e) => setHistoryEndTime(e.target.value)}
    style={styles.input}
  />

  <div style={styles.buttonRow}>
    <button
      type="button"
      style={styles.button}
      onClick={() =>
        fetchHistory(selectedDevice, historyStartTime, historyEndTime)
      }
      disabled={!selectedDevice}
    >
      Charger l'historique
    </button>

    <button
      type="button"
      style={styles.secondaryButton}
      onClick={() => {
        setHistoryStartTime("");
        setHistoryEndTime("");
        fetchHistory(selectedDevice, "", "");
      }}
      disabled={!selectedDevice}
    >
      Réinitialiser
    </button>
  </div>
</div>
            <h2 style={styles.cardTitle}>Historique du device sélectionné</h2>
            {loadingHistory ? (
              <p>Chargement de l'historique...</p>
            ) : (
              <>
                <p style={styles.historyCount}>
                  Nombre de points: {history.length}
                </p>
                <div style={styles.historyList}>
                  {history.length === 0 ? (
                    <p style={{ margin: 0 }}>Aucun point historique.</p>
                  ) : (
                    history.slice().reverse().slice(0, 10).map((point, index) => (
                      <div key={`${point.timestamp}-${index}`} style={styles.historyItem}>
                        <div><strong>Temps:</strong> {point.timestamp}</div>
                        <div><strong>Lat:</strong> {point.lat}</div>
                        <div><strong>Lon:</strong> {point.lon}</div>
                        <div><strong>Vitesse:</strong> {formatValue(point.speed_kmh, "km/h")}</div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>

          {error ? (
            <div style={{ ...styles.card, ...styles.errorCard }}>
              <h2 style={styles.cardTitle}>Erreur</h2>
              <p style={{ margin: 0 }}>{error}</p>
            </div>
          ) : null}
        </section>

        <section style={styles.mapSection}>
          <div style={styles.mapCard}>
            <MapContainer
              center={mapCenter}
              zoom={13}
              scrollWheelZoom={true}
              style={styles.map}
            >
              <AutoCenterMap position={mapCenter} />

              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {geofences.map((zone) => (
                <Circle
                  key={zone.id}
                  center={[zone.center_lat, zone.center_lon]}
                  radius={zone.radius_m}
                >
                  <Popup>
                    <div>
                      <strong>{zone.name}</strong>
                      <br />
                      Rayon: {zone.radius_m} m
                    </div>
                  </Popup>
                </Circle>
              ))}

              {polylinePositions.length >= 2 ? (
                <Polyline positions={polylinePositions} />
              ) : null}

              {history.map((point, index) => (
                <CircleMarker
                  key={`${point.timestamp}-${index}`}
                  center={[point.lat, point.lon]}
                  radius={4}
                >
                  <Popup>
                    <div>
                      <strong>Point historique</strong>
                      <br />
                      Device: {selectedDevice}
                      <br />
                      Temps: {point.timestamp}
                      <br />
                      Lat: {point.lat}
                      <br />
                      Lon: {point.lon}
                    </div>
                  </Popup>
                </CircleMarker>
              ))}

              {allMarkers.map((device) => (
                <Marker key={device.device_uid} position={[device.lat, device.lon]}>
                  <Popup>
                    <div>
                      <strong>{device.device_uid}</strong>
                      <br />
                      Temps: {device.timestamp}
                      <br />
                      Lat: {device.lat}
                      <br />
                      Lon: {device.lon}
                      <br />
                      Vitesse: {formatValue(device.speed_kmh, "km/h")}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </section>
      </main>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div style={styles.metricRow}>
      <span style={styles.metricLabel}>{label}</span>
      <span style={styles.metricValue}>{value ?? "N/A"}</span>
    </div>
  );
}

function formatValue(value, unit) {
  if (value === null || value === undefined) {
    return "N/A";
  }
  return `${value} ${unit}`;
}

function AutoCenterMap({ position }) {
  const map = useMap();

  useEffect(() => {
    if (!position) {
      return;
    }
    map.setView(position);
  }, [position, map]);

  return null;
}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#f3f4f6",
  },
  header: {
    padding: "20px 24px",
    backgroundColor: "#111827",
    color: "#ffffff",
  },
  title: {
    margin: 0,
    fontSize: "24px",
  },
  subtitle: {
    margin: "6px 0 0 0",
    fontSize: "14px",
    opacity: 0.85,
  },
  layout: {
    display: "grid",
    gridTemplateColumns: "420px 1fr",
    gap: "24px",
    padding: "24px",
  },
  sidebar: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: "12px",
    padding: "16px",
    boxShadow: "0 2px 10px rgba(0, 0, 0, 0.08)",
  },
  errorCard: {
    border: "1px solid #ef4444",
  },
  cardTitle: {
    marginTop: 0,
    marginBottom: "12px",
    fontSize: "18px",
  },
  label: {
    display: "block",
    marginBottom: "8px",
    fontWeight: 600,
  },
  select: {
    width: "100%",
    padding: "10px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
  },
  input: {
  width: "100%",
  padding: "10px",
  borderRadius: "8px",
  border: "1px solid #d1d5db",
  font: "inherit",
},

buttonRow: {
  display: "flex",
  gap: "10px",
  marginTop: "14px",
},

button: {
  flex: 1,
  padding: "10px 12px",
  borderRadius: "8px",
  border: "none",
  backgroundColor: "#111827",
  color: "#ffffff",
  cursor: "pointer",
},

secondaryButton: {
  flex: 1,
  padding: "10px 12px",
  borderRadius: "8px",
  border: "1px solid #d1d5db",
  backgroundColor: "#ffffff",
  color: "#111827",
  cursor: "pointer",
},
  deviceCount: {
    marginTop: "12px",
    marginBottom: 0,
    fontSize: "14px",
  },
  zoneList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  zoneItem: {
    padding: "10px",
    borderRadius: "8px",
    backgroundColor: "#f9fafb",
    border: "1px solid #e5e7eb",
    fontSize: "14px",
  },
  metrics: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  metricRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: "16px",
    paddingBottom: "8px",
    borderBottom: "1px solid #e5e7eb",
  },
  metricLabel: {
    fontWeight: 600,
  },
  metricValue: {
    textAlign: "right",
  },
  historyCount: {
    marginTop: 0,
    marginBottom: "12px",
  },
  historyList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    maxHeight: "220px",
    overflowY: "auto",
  },
  historyItem: {
    padding: "10px",
    borderRadius: "8px",
    backgroundColor: "#f9fafb",
    border: "1px solid #e5e7eb",
    fontSize: "14px",
  },
  mapSection: {
    minWidth: 0,
  },
  mapCard: {
    backgroundColor: "#ffffff",
    borderRadius: "12px",
    padding: "16px",
    boxShadow: "0 2px 10px rgba(0, 0, 0, 0.08)",
    height: "calc(100vh - 140px)",
  },
  map: {
    width: "100%",
    height: "100%",
    borderRadius: "8px",
  },
};

export default App;