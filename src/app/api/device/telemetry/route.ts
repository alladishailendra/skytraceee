import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type UnknownRecord = Record<string, unknown>;
type MessageType = "hello" | "heartbeat" | "telemetry" | "disconnect";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalNumber(record: UnknownRecord, key: string): number | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(key + " must be a finite number.");
  }
  return value;
}

function optionalBoolean(record: UnknownRecord, key: string): boolean | null {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "boolean") throw new Error(key + " must be true or false.");
  return value;
}

function validateRange(value: number | null, key: string, min: number, max: number) {
  if (value !== null && (value < min || value > max)) {
    throw new Error(key + " must be between " + min + " and " + max + ".");
  }
}

function recordedAt(message: UnknownRecord) {
  const candidate = typeof message.timestamp === "string"
    ? message.timestamp
    : typeof message.recorded_at === "string"
      ? message.recorded_at
      : null;

  if (!candidate) return new Date().toISOString();
  const parsed = new Date(candidate);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();

  const difference = Math.abs(Date.now() - parsed.getTime());
  if (difference > 7 * 24 * 60 * 60 * 1000) return new Date().toISOString();
  return parsed.toISOString();
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!isRecord(body) || typeof body.deviceId !== "string" || !UUID_PATTERN.test(body.deviceId) || !isRecord(body.message)) {
    return NextResponse.json({ error: "A valid deviceId and protocol message are required." }, { status: 400 });
  }

  const message = body.message;
  const type = message.type;
  if (type !== "hello" && type !== "heartbeat" && type !== "telemetry" && type !== "disconnect") {
    return NextResponse.json({ error: "Unsupported SKYTRACE device message type." }, { status: 400 });
  }

  const { data: device, error: deviceError } = await supabase
    .from("devices")
    .select("id,hardware_id")
    .eq("id", body.deviceId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (deviceError || !device) {
    return NextResponse.json({ error: "Device not found in your account." }, { status: 404 });
  }

  if (typeof message.hardware_id === "string" && device.hardware_id &&
      message.hardware_id.trim() !== device.hardware_id) {
    return NextResponse.json({ error: "The connected hardware ID does not match the selected SKYTRACE device." }, { status: 409 });
  }

  const firmwareVersion = typeof message.firmware_version === "string"
    ? message.firmware_version.trim().slice(0, 80)
    : null;

  if (type === "disconnect") {
    const { error } = await supabase
      .from("devices")
      .update({ status: "offline", updated_at: new Date().toISOString() })
      .eq("id", device.id)
      .eq("owner_id", user.id);

    if (error) return NextResponse.json({ error: "Could not update device connection state." }, { status: 500 });
    return NextResponse.json({ success: true, status: "offline" });
  }

  if (type === "hello" || type === "heartbeat") {
    const { error } = await supabase
      .from("devices")
      .update({
        status: "online",
        connection_type: "serial",
        last_seen_at: new Date().toISOString(),
        firmware_version: firmwareVersion || undefined,
        updated_at: new Date().toISOString(),
      })
      .eq("id", device.id)
      .eq("owner_id", user.id);

    if (error) return NextResponse.json({ error: "Could not update device heartbeat." }, { status: 500 });
    return NextResponse.json({ success: true, status: "online", stored: false });
  }

  try {
    const temperature = optionalNumber(message, "temperature_c");
    const humidity = optionalNumber(message, "humidity_percent");
    const pressure = optionalNumber(message, "pressure_hpa");
    const light = optionalNumber(message, "light_lux");
    const skyBrightness = optionalNumber(message, "sky_brightness");
    const cloud = optionalNumber(message, "cloud_estimate_percent");
    const wind = optionalNumber(message, "wind_speed_ms");
    const battery = optionalNumber(message, "battery_voltage");
    const rain = optionalBoolean(message, "rain_detected");

    validateRange(temperature, "temperature_c", -100, 100);
    validateRange(humidity, "humidity_percent", 0, 100);
    validateRange(pressure, "pressure_hpa", 100, 1200);
    validateRange(light, "light_lux", 0, 200000);
    validateRange(skyBrightness, "sky_brightness", 0, 100000);
    validateRange(cloud, "cloud_estimate_percent", 0, 100);
    validateRange(wind, "wind_speed_ms", 0, 150);
    validateRange(battery, "battery_voltage", 0, 100);

    const hasMeasurement = [
      temperature, humidity, pressure, light, skyBrightness,
      cloud, wind, battery, rain === null ? null : Number(rain),
    ].some((value) => value !== null);

    if (!hasMeasurement) {
      return NextResponse.json({ error: "Telemetry must contain at least one supported sensor measurement." }, { status: 400 });
    }

    const payloadSize = JSON.stringify(message).length;
    if (payloadSize > 8192) {
      return NextResponse.json({ error: "Telemetry packet exceeds the 8 KB limit." }, { status: 413 });
    }

    const { data, error } = await supabase.rpc("ingest_device_telemetry", {
      p_device_id: device.id,
      p_recorded_at: recordedAt(message),
      p_temperature_c: temperature,
      p_humidity_percent: humidity,
      p_pressure_hpa: pressure,
      p_light_lux: light,
      p_sky_brightness: skyBrightness,
      p_cloud_estimate_percent: cloud,
      p_wind_speed_ms: wind,
      p_rain_detected: rain,
      p_battery_voltage: battery,
      p_firmware_version: firmwareVersion,
      p_payload: message,
    });

    if (error) {
      console.error("SKYTRACE telemetry ingest:", error);
      return NextResponse.json({
        error: "The device message was received but could not be stored. Apply the device telemetry database migration and retry.",
      }, { status: 503 });
    }

    return NextResponse.json({
      success: true,
      status: "online",
      stored: true,
      readingId: data,
      receivedAt: new Date().toISOString(),
    });
  } catch (cause) {
    return NextResponse.json({
      error: cause instanceof Error ? cause.message : "Invalid telemetry packet.",
    }, { status: 400 });
  }
}
