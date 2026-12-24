"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity, AlertTriangle, ArrowUpRight, Cable, CheckCircle2,
  CircleDot, Cpu, Gauge, Radio, RefreshCw, Thermometer,
  Unplug, Waves, Zap, Power, ShieldCheck, SlidersHorizontal,
} from "lucide-react";

type Device = {
  id: string;
  name: string;
  device_type: string;
  hardware_id: string | null;
  firmware_version: string | null;
  status: string;
  last_seen_at: string | null;
  connection_type: string;
  observatory_id: string | null;
};

type SensorReading = {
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
  payload?: Record<string, unknown> | null;
};

type SerialPortLike = {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
};

type SerialApiLike = {
  requestPort(): Promise<SerialPortLike>;
};

type Props = {
  devices: Device[];
  initialReadings: SensorReading[];
  queryError: string | null;
};

type CommandCapability =
  | "status.read"
  | "gpio.write"
  | "relay.write"
  | "servo.set_angle"
  | "camera.capture"
  | "camera.set_exposure"
  | "mount.slew_equatorial"
  | "mount.abort"
  | "mount.park"
  | "mount.set_tracking";

type CommandResult = {
  request_id?: string;
  command_id?: string;
  success?: boolean;
  ok?: boolean;
  message?: string;
  error?: string;
};

type PendingCommand = {
  resolve: (result: CommandResult) => void;
  reject: (error: Error) => void;
  timeout: number;
};

const BAUD_RATES = [115200, 9600, 57600, 38400, 230400];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function formatValue(value: number | null | undefined, unit: string, digits = 1) {
  return value === null || value === undefined ? "—" : value.toFixed(digits) + unit;
}

function formatTime(value: string | null | undefined) {
  if (!value) return "No device packet received";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : date.toLocaleString();
}

function trendPath(rows: SensorReading[], key: keyof SensorReading) {
  const values = rows
    .map((row) => row[key])
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));

  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  return values.map((value, index) => {
    const x = 4 + (index / (values.length - 1)) * 292;
    const y = 54 - ((value - min) / span) * 46;
    return (index === 0 ? "M " : "L ") + x.toFixed(1) + " " + y.toFixed(1);
  }).join(" ");
}

function Trend({ rows, field, label, unit }: {
  rows: SensorReading[];
  field: keyof SensorReading;
  label: string;
  unit: string;
}) {
  const path = trendPath(rows, field);
  const values = rows
    .map((row) => row[field])
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const latest = values[values.length - 1];

  return (
    <article className="st-device-trend">
      <div className="st-device-trend__head">
        <span>{label}</span>
        <strong>{latest === undefined ? "—" : latest.toFixed(1) + unit}</strong>
      </div>
      {path ? (
        <svg viewBox="0 0 300 60" role="img" aria-label={label + " trend from received device readings"}>
          <path d="M 4 55 H 296" className="st-device-trend__baseline" />
          <path d={path} className="st-device-trend__line" />
        </svg>
      ) : (
        <div className="st-device-trend__empty">Waiting for two measured values</div>
      )}
    </article>
  );
}

export function DeviceConsole({ devices, initialReadings, queryError }: Props) {
  const [selectedDeviceId, setSelectedDeviceId] = useState(devices[0]?.id ?? "");
  const [baudRate, setBaudRate] = useState("115200");
  const [serialSupported, setSerialSupported] = useState(false);
  const [portOpen, setPortOpen] = useState(false);
  const [handshake, setHandshake] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [lastLine, setLastLine] = useState("");
  const [lastPacketAt, setLastPacketAt] = useState<string | null>(null);
  const [packetCount, setPacketCount] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [readings, setReadings] = useState(initialReadings);
  const [deviceRecords, setDeviceRecords] = useState(devices);
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [commandBusy, setCommandBusy] = useState("");
  const [commandResult, setCommandResult] = useState("");
  const [gpioPin, setGpioPin] = useState("2");
  const [relayChannel, setRelayChannel] = useState("1");
  const [servoChannel, setServoChannel] = useState("0");
  const [servoAngle, setServoAngle] = useState("90");
  const [exposureSeconds, setExposureSeconds] = useState("2");
  const [slewRa, setSlewRa] = useState("12.000");
  const [slewDec, setSlewDec] = useState("20.000");
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [movementConfirmed, setMovementConfirmed] = useState(false);
  const pendingCommandsRef = useRef<Map<string, PendingCommand>>(new Map());
  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const readTaskRef = useRef<Promise<void> | null>(null);
  const stopRequestedRef = useRef(false);

  const selectedDevice = deviceRecords.find((device) => device.id === selectedDeviceId) ?? null;
  const selectedReadings = readings
    .filter((reading) => reading.device_id === selectedDeviceId)
    .slice()
    .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime())
    .slice(-40);
  const latest = selectedReadings[selectedReadings.length - 1] ?? null;

  async function postDeviceMessage(device: Device, message: Record<string, unknown>) {
    const response = await fetch("/api/device/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: device.id, message }),
    });
    const result = await response.json() as { error?: string; stored?: boolean };

    if (!response.ok) throw new Error(result.error || "Device message could not be stored.");
    if (result.stored) setSavedCount((count) => count + 1);
  }

  async function handleProtocolLine(line: string, device: Device) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      return;
    }

    if (!isRecord(parsed) || typeof parsed.type !== "string") return;
    const type = parsed.type;

    setLastLine(line.slice(0, 500));
    setLastPacketAt(new Date().toISOString());
    setPacketCount((count) => count + 1);

    if (type === "command_result" || type === "ack") {
      const requestId = typeof parsed.request_id === "string"
        ? parsed.request_id
        : typeof parsed.command_id === "string"
          ? parsed.command_id
          : "";
      const pending = requestId ? pendingCommandsRef.current.get(requestId) : undefined;
      if (!pending) return;
      window.clearTimeout(pending.timeout);
      pendingCommandsRef.current.delete(requestId);
      const result: CommandResult = {
        request_id: requestId,
        success: parsed.success === true || parsed.ok === true,
        ok: parsed.ok === true || parsed.success === true,
        message: typeof parsed.message === "string" ? parsed.message : undefined,
        error: typeof parsed.error === "string" ? parsed.error : undefined,
      };
      if (result.success) {
        setCommandResult(result.message || "Controller acknowledged the command.");
        setNotice(result.message || "Command acknowledged by the controller.");
        pending.resolve(result);
      } else {
        const reason = result.error || result.message || "The controller rejected the command.";
        setCommandResult(reason);
        pending.reject(new Error(reason));
      }
      return;
    }

    if (type !== "hello" && type !== "heartbeat" && type !== "telemetry") return;

    const reportedHardwareId = typeof parsed.hardware_id === "string" ? parsed.hardware_id.trim() : "";
    if (device.hardware_id && reportedHardwareId && reportedHardwareId !== device.hardware_id) {
      setError("Hardware identity mismatch. Check the selected instrument before accepting telemetry.");
      setHandshake(false);
      return;
    }

    if (type === "hello" || type === "heartbeat") {
      setHandshake(true);
      if (type === "hello") {
        const reported = Array.isArray(parsed.capabilities)
          ? parsed.capabilities.filter((value): value is string => typeof value === "string" && value.length <= 64)
          : [];
        setCapabilities(reported);
      }
      setNotice(type === "hello" ? "Controller identity received. Device capabilities updated." : "Device heartbeat received.");
      try {
        await postDeviceMessage(device, parsed);
        setError("");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Heartbeat could not be stored.");
      }
      return;
    }

    const reading: SensorReading = {
      id: "serial-" + Date.now() + "-" + packetCount,
      device_id: device.id,
      recorded_at: typeof parsed.timestamp === "string" ? parsed.timestamp : new Date().toISOString(),
      temperature_c: finite(parsed.temperature_c),
      humidity_percent: finite(parsed.humidity_percent),
      pressure_hpa: finite(parsed.pressure_hpa),
      light_lux: finite(parsed.light_lux),
      sky_brightness: finite(parsed.sky_brightness),
      cloud_estimate_percent: finite(parsed.cloud_estimate_percent),
      wind_speed_ms: finite(parsed.wind_speed_ms),
      rain_detected: typeof parsed.rain_detected === "boolean" ? parsed.rain_detected : null,
      battery_voltage: finite(parsed.battery_voltage),
      payload: parsed,
    };

    setHandshake(true);
    setReadings((current) => [reading, ...current].slice(0, 300));

    try {
      await postDeviceMessage(device, parsed);
      setError("");
      setNotice("Live telemetry received and stored in your SKYTRACE account.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Telemetry received but database storage failed.");
    }
  }

  async function readSerialPort(port: SerialPortLike, device: Device) {
    const reader = port.readable?.getReader();
    if (!reader) {
      setError("The selected serial port opened but did not provide a readable stream.");
      try {
        await port.close();
      } catch {
        // Ignore close errors from an incomplete serial session.
      }
      portRef.current = null;
      setPortOpen(false);
      return;
    }

    readerRef.current = reader;
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        buffer += decoder.decode(result.value, { stream: true });

        let newline = buffer.indexOf("\n");
        while (newline >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (line) await handleProtocolLine(line, device);
          newline = buffer.indexOf("\n");
        }

        if (buffer.length > 12000) buffer = buffer.slice(-4000);
      }
    } catch (cause) {
      if (!stopRequestedRef.current) {
        setError(cause instanceof Error ? cause.message : "Serial connection ended unexpectedly.");
      }
    } finally {
      reader.releaseLock();
      readerRef.current = null;
      rejectPendingCommands("Serial connection closed before the command was acknowledged.");

      try {
        await port.close();
      } catch {
        // The USB device may already have been unplugged.
      }

      portRef.current = null;
      setPortOpen(false);
      setHandshake(false);
      setCapabilities([]);
      stopRequestedRef.current = false;

      try {
        await postDeviceMessage(device, { type: "disconnect" });
      } catch {
        // The local connection is closed even if the database cannot be reached.
      }

      setNotice("Serial connection closed.");
    }
  }

  async function connectSerial() {
    setError("");
    setNotice("");

    const serialApi = (navigator as Navigator & { serial?: SerialApiLike }).serial;
    if (!serialApi) {
      setError("Web Serial is unavailable in this browser. Use desktop Chrome or Edge over HTTPS, or open localhost during development.");
      return;
    }
    if (!selectedDevice) {
      setError("Register or select an instrument before connecting hardware.");
      return;
    }

    setConnecting(true);
    try {
      const port = await serialApi.requestPort();
      await port.open({ baudRate: Number(baudRate) });
      portRef.current = port;
      stopRequestedRef.current = false;
      setPortOpen(true);
      setHandshake(false);
      setCapabilities([]);
      setCommandResult("");
      setNotice("USB serial port opened. Waiting for the controller hello message and supported capabilities…");

      const task = readSerialPort(port, selectedDevice);
      readTaskRef.current = task;
      void task.catch((cause) => {
        setError(cause instanceof Error ? cause.message : "Unable to read the serial port.");
        setPortOpen(false);
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The hardware connection could not be opened.");
      if (portRef.current) {
        try {
          await portRef.current.close();
        } catch {
          // Ignore close errors after a failed open.
        }
        portRef.current = null;
      }
      setPortOpen(false);
    } finally {
      setConnecting(false);
    }
  }

  async function disconnectSerial() {
    stopRequestedRef.current = true;
    rejectPendingCommands("Operator disconnected the hardware session.");
    const reader = readerRef.current;

    if (reader) {
      try {
        await reader.cancel();
      } catch {
        // The controller may already have disconnected.
      }
    } else if (portRef.current) {
      try {
        await portRef.current.close();
      } catch {
        // The port may already be closed.
      }
      portRef.current = null;
      setPortOpen(false);
    }

    if (readTaskRef.current) {
      await readTaskRef.current.catch(() => undefined);
      readTaskRef.current = null;
    }
  }

  async function sendHardwareCommand(
    command: CommandCapability | "identify",
    params: Record<string, unknown> = {},
    label = command
  ) {
    const port = portRef.current;
    if (!port?.writable || !portOpen) {
      setError("Connect the controller before sending a command.");
      return;
    }
    if (!handshake && command !== "identify") {
      setError("Wait for the controller hello message before using hardware controls.");
      return;
    }
    if (command !== "identify" && !capabilities.includes(command)) {
      setError("This controller has not advertised support for " + command + ".");
      return;
    }

    const requestId = typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : "st-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
    setCommandBusy(command);
    setCommandResult("");
    setError("");

    let writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
    try {
      const acknowledgement = command === "identify" ? null : new Promise<CommandResult>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          pendingCommandsRef.current.delete(requestId);
          reject(new Error("No acknowledgement received for " + label + " within 8 seconds. The controller may not implement this command."));
        }, 8000);
        pendingCommandsRef.current.set(requestId, { resolve, reject, timeout });
      });

      writer = port.writable.getWriter();
      const packet = {
        type: "command",
        request_id: requestId,
        command,
        params,
      };
      await writer.write(new TextEncoder().encode(JSON.stringify(packet) + "\n"));
      writer.releaseLock();
      writer = null;

      if (command === "identify") {
        setNotice("Identification request sent. Waiting for a hello message.");
        return;
      }

      if (!acknowledgement) throw new Error("Command acknowledgement was not initialised.");
      const result = await acknowledgement;
      setNotice(result.message || label + " acknowledged by the controller.");
    } catch (cause) {
      const pending = pendingCommandsRef.current.get(requestId);
      if (pending) {
        window.clearTimeout(pending.timeout);
        pendingCommandsRef.current.delete(requestId);
      }
      setCommandResult(cause instanceof Error ? cause.message : "The controller did not acknowledge the command.");
      setError(cause instanceof Error ? cause.message : "The controller did not acknowledge the command.");
    } finally {
      writer?.releaseLock();
      setCommandBusy("");
    }
  }

  function rejectPendingCommands(reason: string) {
    for (const [requestId, pending] of pendingCommandsRef.current.entries()) {
      window.clearTimeout(pending.timeout);
      pendingCommandsRef.current.delete(requestId);
      pending.reject(new Error(reason));
    }
  }

  async function requestIdentification() {
    await sendHardwareCommand("identify", {}, "Identify device");
  }

  async function setRelay(value: boolean) {
    const channel = Number(relayChannel);
    if (!Number.isInteger(channel) || channel < 0 || channel > 31) {
      setError("Relay channel must be an integer from 0 to 31.");
      return;
    }
    await sendHardwareCommand("relay.write", { channel, value }, value ? "Relay ON" : "Relay OFF");
  }

  async function setGpio(value: boolean) {
    const pin = Number(gpioPin);
    if (!Number.isInteger(pin) || pin < 0 || pin > 255) {
      setError("GPIO pin must be an integer from 0 to 255.");
      return;
    }
    await sendHardwareCommand("gpio.write", { pin, value }, "GPIO " + pin + (value ? " HIGH" : " LOW"));
  }

  async function applyServoAngle() {
    const channel = Number(servoChannel);
    const angle = Number(servoAngle);
    if (!Number.isInteger(channel) || channel < 0 || channel > 31 || !Number.isFinite(angle) || angle < 0 || angle > 180) {
      setError("Servo channel must be 0–31 and angle must be 0–180 degrees.");
      return;
    }
    await sendHardwareCommand("servo.set_angle", { channel, angle }, "Servo position");
  }

  async function captureCameraFrame() {
    const seconds = Number(exposureSeconds);
    if (!Number.isFinite(seconds) || seconds < 0.05 || seconds > 120) {
      setError("Exposure must be between 0.05 and 120 seconds.");
      return;
    }
    await sendHardwareCommand("camera.capture", { exposure_seconds: seconds }, "Camera capture");
  }

  async function slewMount() {
    const ra = Number(slewRa);
    const dec = Number(slewDec);
    if (!Number.isFinite(ra) || ra < 0 || ra >= 24 || !Number.isFinite(dec) || dec < -90 || dec > 90) {
      setError("Right ascension must be 0–24 hours and declination −90° to +90°.");
      return;
    }
    if (!movementConfirmed) {
      setError("Confirm that the mount travel path is clear before slewing.");
      return;
    }
    await sendHardwareCommand("mount.slew_equatorial", {
      right_ascension_hours: ra,
      declination_degrees: dec,
      operator_confirmed: true,
    }, "Telescope slew");
  }

  useEffect(() => {
    let active = true;

    async function refreshFromDatabase() {
      try {
        const response = await fetch("/api/device/telemetry?limit=300", { cache: "no-store" });
        const payload = await response.json() as {
          devices?: Device[];
          readings?: SensorReading[];
          error?: string;
        };
        if (!response.ok) throw new Error(payload.error || "Device status refresh failed.");
        if (!active) return;
        if (Array.isArray(payload.devices)) setDeviceRecords(payload.devices);
        if (Array.isArray(payload.readings)) setReadings(payload.readings);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not refresh device records.");
      }
    }

    const initialRefresh = window.setTimeout(() => { void refreshFromDatabase(); }, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshFromDatabase();
    }, 10000);
    return () => {
      active = false;
      window.clearTimeout(initialRefresh);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setSerialSupported(Boolean((navigator as Navigator & { serial?: SerialApiLike }).serial));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    return () => {
      stopRequestedRef.current = true;
      void readerRef.current?.cancel();
    };
  }, []);

  const connectionLabel = !portOpen
    ? "NOT CONNECTED"
    : handshake
      ? "DEVICE RESPONDING"
      : "PORT OPEN · WAITING";

  return (
    <main className="st-device-page">
      <header className="st-device-hero">
        <div className="st-device-hero__top">
          <span>SKYTRACE / INSTRUMENTATION / HARDWARE LINK</span>
          <span className="st-device-hero__mode"><i /> SERIAL PROTOCOL / JSON-LINES</span>
        </div>
        <div className="st-device-hero__body">
          <div>
            <p className="st-device-kicker">OBSERVATORY CONTROL · 01</p>
            <h1>Connect to<br /><em>the instrument.</em></h1>
            <p className="st-device-hero__description">
              Establish a direct USB serial connection to your controller, inspect incoming measurements
              and store genuine sensor telemetry in your SKYTRACE research account.
            </p>
          </div>
          <div className="st-device-orbit" aria-hidden="true">
            <span /><span /><span /><div><Cpu size={30} /></div>
          </div>
        </div>
        <div className="st-device-hero__footer">
          <span>DIRECT LOCAL HARDWARE SESSION</span>
          <span>NO SIMULATED SENSOR VALUES</span>
        </div>
      </header>

      {queryError && <p className="st-device-warning" role="status">{queryError}</p>}

      {!serialSupported && (
        <div className="st-device-warning">
          Web Serial is not available in this browser. Use desktop Chrome or Edge over HTTPS, or localhost during development.
        </div>
      )}

      {devices.length === 0 ? (
        <section className="st-device-empty">
          <Cpu size={25} />
          <span>NO CONTROLLERS REGISTERED</span>
          <h2>Register your instrument first.</h2>
          <p>Create a device record in the Observatory Network. Then return here to open a physical USB serial connection.</p>
          <Link href="/research/observatory">Open Observatory Network <ArrowUpRight size={14} /></Link>
        </section>
      ) : (
        <>
          <section className="st-device-link-panel">
            <div className="st-device-section-heading">
              <div>
                <span>01 / PHYSICAL CONNECTION</span>
                <h2>Hardware link <em>configuration.</em></h2>
                <p>Connect a USB cable from your controller to this computer. Select the registered instrument and matching serial speed.</p>
              </div>
              <Cable size={23} />
            </div>

            <div className="st-device-link-grid">
              <label>
                <span>REGISTERED INSTRUMENT</span>
                <select value={selectedDeviceId} onChange={(event) => setSelectedDeviceId(event.target.value)} disabled={portOpen || connecting}>
                  {devices.map((device) => (
                    <option key={device.id} value={device.id}>{device.name} · {device.device_type.replaceAll("_", " ")}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>SERIAL BAUD RATE</span>
                <select value={baudRate} onChange={(event) => setBaudRate(event.target.value)} disabled={portOpen || connecting}>
                  {BAUD_RATES.map((rate) => <option key={rate} value={String(rate)}>{rate.toLocaleString()} baud</option>)}
                </select>
              </label>
              <div className="st-device-link-actions">
                {!portOpen ? (
                  <button type="button" onClick={() => void connectSerial()} disabled={connecting || !selectedDevice}>
                    {connecting ? <RefreshCw className="st-device-spin" size={15} /> : <Cable size={15} />}
                    {connecting ? "OPENING PORT…" : "CONNECT HARDWARE"}
                  </button>
                ) : (
                  <>
                    <button type="button" onClick={() => void requestIdentification()}><Radio size={15} /> IDENTIFY DEVICE</button>
                    <button type="button" className="is-secondary" onClick={() => void disconnectSerial()}><Unplug size={15} /> DISCONNECT</button>
                  </>
                )}
              </div>
            </div>

            <div className="st-device-connection-state">
              <span className={"st-device-status-dot" + (portOpen ? " is-connected" : "")} />
              <strong>{connectionLabel}</strong>
              <span>{selectedDevice?.hardware_id || "Hardware ID not registered"}</span>
              <span className="st-device-state-time">{lastPacketAt ? "LAST PACKET " + formatTime(lastPacketAt) : "NO PACKET RECEIVED IN THIS SESSION"}</span>
            </div>
            {notice && <p className="st-device-notice" role="status"><CheckCircle2 size={14} /> {notice}</p>}
            {error && <p className="st-device-error" role="alert"><AlertTriangle size={14} /> {error}</p>}
          </section>

          <section className="st-device-telemetry">
            <div className="st-device-section-heading">
              <div>
                <span>02 / LIVE INSTRUMENT DATA</span>
                <h2>Incoming <em>measurements.</em></h2>
                <p>Values below come from the selected device&apos;s actual serial packets or previously stored records.</p>
              </div>
              <Activity size={23} />
            </div>

            <div className="st-device-metrics">
              <article><span><Thermometer size={14} /> TEMPERATURE</span><strong>{formatValue(latest?.temperature_c, "°C")}</strong><small>Ambient sensor</small></article>
              <article><span><Waves size={14} /> HUMIDITY</span><strong>{formatValue(latest?.humidity_percent, "%")}</strong><small>Relative humidity</small></article>
              <article><span><Gauge size={14} /> PRESSURE</span><strong>{formatValue(latest?.pressure_hpa, " hPa")}</strong><small>Barometric pressure</small></article>
              <article><span><Zap size={14} /> BATTERY</span><strong>{formatValue(latest?.battery_voltage, " V", 2)}</strong><small>Controller supply</small></article>
            </div>

            <div className="st-device-trends">
              <Trend rows={selectedReadings} field="temperature_c" label="TEMPERATURE TREND" unit="°C" />
              <Trend rows={selectedReadings} field="humidity_percent" label="HUMIDITY TREND" unit="%" />
            </div>

            <div className="st-device-extra-grid">
              <div><span>LIGHT LEVEL</span><strong>{formatValue(latest?.light_lux, " lux", 0)}</strong></div>
              <div><span>SKY BRIGHTNESS</span><strong>{formatValue(latest?.sky_brightness, "")}</strong></div>
              <div><span>CLOUD ESTIMATE</span><strong>{formatValue(latest?.cloud_estimate_percent, "%")}</strong></div>
              <div><span>WIND SPEED</span><strong>{formatValue(latest?.wind_speed_ms, " m/s")}</strong></div>
              <div><span>RAIN SENSOR</span><strong>{latest?.rain_detected === null || latest?.rain_detected === undefined ? "—" : latest.rain_detected ? "DETECTED" : "CLEAR"}</strong></div>
              <div><span>DATABASE-SAVED PACKETS</span><strong>{savedCount}</strong></div>
            </div>
          </section>

          <section className="st-device-protocol">
            <div className="st-device-section-heading">
              <div>
                <span>03 / CONTROLLER PROTOCOL</span>
                <h2>Speak <em>JSON lines.</em></h2>
                <p>Send one JSON object followed by a newline. The firmware can identify itself, send heartbeats and publish telemetry.</p>
              </div>
              <CircleDot size={22} />
            </div>
            <div className="st-device-protocol-grid">
              <article>
                <span>IDENTIFICATION</span>
                <pre>{"{\"type\":\"hello\",\"hardware_id\":\"STATION-01\",\"firmware_version\":\"1.0.0\"}"}</pre>
              </article>
              <article>
                <span>HEARTBEAT</span>
                <pre>{"{\"type\":\"heartbeat\",\"hardware_id\":\"STATION-01\"}"}</pre>
              </article>
              <article>
                <span>TELEMETRY</span>
                <pre>{"{\"type\":\"telemetry\",\"temperature_c\":24.6,\"humidity_percent\":58.2,\"pressure_hpa\":1008.4,\"battery_voltage\":4.08}"}</pre>
              </article>
            </div>
            <div className="st-device-protocol-note">
              <strong>Hardware requirements</strong>
              <p>USB serial at the selected baud rate; newline-delimited UTF-8 JSON; one registered SKYTRACE device per connection. Supported telemetry keys are temperature_c, humidity_percent, pressure_hpa, light_lux, sky_brightness, cloud_estimate_percent, wind_speed_ms, rain_detected and battery_voltage.</p>
            </div>
          </section>

          <section className="st-device-receive-log">
            <div className="st-device-section-heading">
              <div>
                <span>04 / SESSION DIAGNOSTICS</span>
                <h2>Connection <em>record.</em></h2>
              </div>
              <span className="st-device-packet-count">{packetCount} PACKETS SEEN · {savedCount} STORED</span>
            </div>
            <div className="st-device-log-row">
              <span>LAST RECEIVED LINE</span>
              <code>{lastLine || "Waiting for a controller message…"}</code>
            </div>
            <div className="st-device-log-row">
              <span>DATABASE STATUS</span>
              <code>{savedCount > 0 ? "Telemetry stored through authenticated SKYTRACE ingestion." : "No new telemetry has been stored during this session."}</code>
            </div>
          </section>
        </>
      )}

      <p className="st-device-disclaimer">
        This page currently implements direct USB serial connectivity. It does not claim remote internet control, telescope mount movement, camera exposure control or actuator support. Those capabilities require a defined device protocol and authenticated command channel.
      </p>
    </main>
  );
}
