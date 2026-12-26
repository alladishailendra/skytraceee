"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowUpRight, Cloud, Gauge, RefreshCw, Thermometer, Waves, Zap } from "lucide-react";

type EnvironmentDevice = {
  id: string;
  name: string;
  device_type: string;
  hardware_id: string | null;
  status: string;
  last_seen_at: string | null;
  connection_type: string;
};

type EnvironmentReading = {
  id: number | string;
  device_id: string;
  recorded_at: string;
  temperature_c: number | null;
  humidity_percent: number | null;
  pressure_hpa: number | null;
  light_lux: number | null;
  sky_brightness: number | null;
  cloud_estimate_percent: number | null;
  wind_speed_ms: number | null;
  rain_detected: boolean | null;
  battery_voltage: number | null;
};

type Props = {
  initialDevices: EnvironmentDevice[];
  initialReadings: EnvironmentReading[];
  initialError: string | null;
};

type EnvironmentPayload = {
  success: boolean;
  devices: EnvironmentDevice[];
  readings: EnvironmentReading[];
  error?: string;
  retrievedAt: string;
};

function value(value: number | null | undefined, unit: string, digits = 1) {
  return value === null || value === undefined ? "—" : value.toFixed(digits) + unit;
}

function timeLabel(value: string | null | undefined) {
  if (!value) return "No device heartbeat";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : date.toLocaleString();
}

function trendPath(rows: EnvironmentReading[], field: keyof EnvironmentReading) {
  const samples = rows
    .map((row) => row[field])
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (samples.length < 2) return "";

  const min = Math.min(...samples);
  const max = Math.max(...samples);
  const span = max - min || 1;
  return samples.map((sample, index) => {
    const x = 4 + (index / (samples.length - 1)) * 292;
    const y = 54 - ((sample - min) / span) * 46;
    return (index === 0 ? "M " : "L ") + x.toFixed(1) + " " + y.toFixed(1);
  }).join(" ");
}

function Trend({ rows, field, label, unit }: {
  rows: EnvironmentReading[];
  field: keyof EnvironmentReading;
  label: string;
  unit: string;
}) {
  const path = trendPath(rows, field);
  const values = rows
    .map((row) => row[field])
    .filter((sample): sample is number => typeof sample === "number" && Number.isFinite(sample));
  const latest = values[values.length - 1];

  return (
    <article className="st-environment-trend">
      <div className="st-environment-trend__head">
        <span>{label}</span>
        <strong>{latest === undefined ? "—" : latest.toFixed(1) + unit}</strong>
      </div>
      {path ? (
        <svg viewBox="0 0 300 60" role="img" aria-label={label + " from stored sensor readings"}>
          <path d="M 4 55 H 296" className="st-environment-trend__base" />
          <path d={path} className="st-environment-trend__line" />
        </svg>
      ) : (
        <div className="st-environment-trend__empty">Not enough readings to plot a trend</div>
      )}
    </article>
  );
}

export function EnvironmentConsole({ initialDevices, initialReadings, initialError }: Props) {
  const [devices, setDevices] = useState(initialDevices);
  const [readings, setReadings] = useState(initialReadings);
  const [selectedDeviceId, setSelectedDeviceId] = useState(initialDevices[0]?.id ?? "");
  const [lastRefresh, setLastRefresh] = useState<string | null>(null);
  const [clockNow, setClockNow] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(initialError ?? "");

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/device/telemetry?limit=180", { cache: "no-store" });
      const payload = await response.json() as EnvironmentPayload;
      if (!response.ok) throw new Error(payload.error || "Environmental history is unavailable.");
      setDevices(payload.devices ?? []);
      setReadings(payload.readings ?? []);
      setLastRefresh(payload.retrievedAt || new Date().toISOString());
      setError("");
      if (!selectedDeviceId && payload.devices?.[0]) setSelectedDeviceId(payload.devices[0].id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not refresh environmental telemetry.");
    } finally {
      setRefreshing(false);
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setClockNow(Date.now());
      void refresh();
    });
    const interval = window.setInterval(() => {
      setClockNow(Date.now());
      void refresh();
    }, 15000);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(interval);
    };
  }, [refresh]);

  const selectedDevice = devices.find((device) => device.id === selectedDeviceId) ?? null;
  const selectedReadings = readings
    .filter((reading) => reading.device_id === selectedDeviceId)
    .slice()
    .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());
  const latest = selectedReadings[selectedReadings.length - 1] ?? null;
  const lastSeenAge = selectedDevice?.last_seen_at && clockNow !== null
    ? clockNow - new Date(selectedDevice.last_seen_at).getTime()
    : Number.POSITIVE_INFINITY;
  const deviceFreshness = lastSeenAge <= 90000
    ? "RECENT HEARTBEAT"
    : selectedDevice?.last_seen_at
      ? clockNow === null ? "CHECKING HEARTBEAT" : "STALE HEARTBEAT"
      : "NO HEARTBEAT";

  return (
    <main className="st-environment-page">
      <header className="st-environment-hero">
        <span className="st-environment-eyebrow">SKYTRACE / ENVIRONMENT / SENSOR HISTORY</span>
        <p className="st-environment-overline">THE CONDITIONS AROUND THE OBSERVATION</p>
        <h1>Read the<br /><em>observing environment.</em></h1>
        <p className="st-environment-intro">
          Inspect atmospheric measurements recorded by your connected station. This workspace refreshes from stored sensor readings every 15 seconds.
        </p>
        <div className="st-environment-hero__footer">
          <span>ACCOUNT-OWNED SENSOR STREAM</span>
          <span>{lastRefresh ? "LAST DATABASE REFRESH " + timeLabel(lastRefresh) : "AWAITING FIRST REFRESH"}</span>
        </div>
      </header>

      {error && <p className="st-environment-warning" role="status"><AlertTriangle size={14} /> {error}</p>}

      {devices.length === 0 ? (
        <section className="st-environment-empty">
          <Cloud size={25} />
          <span>NO INSTRUMENTS REGISTERED</span>
          <h2>Connect a station before reading conditions.</h2>
          <p>Register an observatory controller, connect it through Device Control and send actual sensor measurements. This page will display the stored data on refresh.</p>
          <a href="/device">Open Device Control <ArrowUpRight size={14} /></a>
        </section>
      ) : (
        <>
          <section className="st-environment-controls">
            <label>
              <span>OBSERVING INSTRUMENT</span>
              <select value={selectedDeviceId} onChange={(event) => setSelectedDeviceId(event.target.value)}>
                {devices.map((device) => <option key={device.id} value={device.id}>{device.name}</option>)}
              </select>
            </label>
            <div className="st-environment-controls__status">
              <i className={lastSeenAge <= 90000 ? "is-recent" : ""} />
              <strong>{deviceFreshness}</strong>
              <span>{selectedDevice ? timeLabel(selectedDevice.last_seen_at) : "No selected device"}</span>
            </div>
            <button type="button" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw size={14} className={refreshing ? "st-environment-spin" : ""} />
              {refreshing ? "REFRESHING" : "REFRESH"}
            </button>
          </section>

          <section className="st-environment-metrics">
            <article><span><Thermometer size={14} /> TEMPERATURE</span><strong>{value(latest?.temperature_c, "°C")}</strong><small>Recorded ambient temperature</small></article>
            <article><span><Waves size={14} /> HUMIDITY</span><strong>{value(latest?.humidity_percent, "%")}</strong><small>Relative humidity</small></article>
            <article><span><Gauge size={14} /> PRESSURE</span><strong>{value(latest?.pressure_hpa, " hPa")}</strong><small>Barometric pressure</small></article>
            <article><span><Zap size={14} /> SKY / LIGHT</span><strong>{value(latest?.light_lux, " lux", 0)}</strong><small>Light sensor measurement</small></article>
          </section>

          <section className="st-environment-trends">
            <div className="st-environment-section-head">
              <div><span>01 / RECORDED SENSOR SERIES</span><h2>Conditions through <em>time.</em></h2></div>
              <span>{selectedReadings.length} READINGS LOADED</span>
            </div>
            <div className="st-environment-trend-grid">
              <Trend rows={selectedReadings} field="temperature_c" label="TEMPERATURE" unit="°C" />
              <Trend rows={selectedReadings} field="humidity_percent" label="RELATIVE HUMIDITY" unit="%" />
              <Trend rows={selectedReadings} field="pressure_hpa" label="BAROMETRIC PRESSURE" unit=" hPa" />
              <Trend rows={selectedReadings} field="cloud_estimate_percent" label="CLOUD ESTIMATE" unit="%" />
            </div>
          </section>

          <section className="st-environment-latest">
            <div className="st-environment-section-head">
              <div><span>02 / RECENT MEASUREMENTS</span><h2>The sensor <em>record.</em></h2></div>
              <span>DATABASE HISTORY · NEWEST FIRST</span>
            </div>
            {selectedReadings.length === 0 ? (
              <div className="st-environment-no-data">
                No sensor readings have been stored for this instrument yet. Connect it in Device Control and send telemetry from actual sensors.
              </div>
            ) : (
              <div className="st-environment-table">
                <div className="st-environment-table__head"><span>RECORDED AT</span><span>TEMP °C</span><span>HUMIDITY %</span><span>PRESSURE hPa</span><span>BATTERY V</span></div>
                {selectedReadings.slice().reverse().slice(0, 12).map((reading) => (
                  <div className="st-environment-table__row" key={reading.id}>
                    <span>{new Date(reading.recorded_at).toLocaleString()}</span>
                    <strong>{value(reading.temperature_c, "°C")}</strong>
                    <strong>{value(reading.humidity_percent, "%")}</strong>
                    <strong>{value(reading.pressure_hpa, "")}</strong>
                    <strong>{value(reading.battery_voltage, " V", 2)}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <p className="st-environment-method">
        Method note: measurements are displayed exactly as recorded by the controller. This page does not infer cloud cover, calibrate sensors, predict observing quality or substitute public weather forecasts for local instrument readings.
      </p>
    </main>
  );
}
