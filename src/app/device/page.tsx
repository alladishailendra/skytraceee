import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DeviceConsole } from "@/components/device/device-console";
import { Esp32S3Setup } from "@/components/device/esp32-s3-setup";

export default async function DevicePage() {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/auth?next=%2Fdevice");
  }

  const devicesResult = await supabase
    .from("devices")
    .select("id,name,device_type,hardware_id,firmware_version,status,last_seen_at,connection_type,observatory_id")
    .order("updated_at", { ascending: false })
    .limit(50);

  const devices = devicesResult.data ?? [];
  const deviceIds = devices.map((device) => device.id);

  const readingsResult = deviceIds.length
    ? await supabase
        .from("sensor_readings")
        .select("id,device_id,recorded_at,temperature_c,humidity_percent,pressure_hpa,light_lux,sky_brightness,cloud_estimate_percent,wind_speed_ms,rain_detected,battery_voltage,payload")
        .in("device_id", deviceIds)
        .order("recorded_at", { ascending: false })
        .limit(300)
    : { data: [], error: null };

  const queryError = devicesResult.error
    ? "Registered instruments could not be loaded. Check your database permissions."
    : readingsResult.error
      ? "Instrument records loaded, but stored telemetry history could not be retrieved."
      : null;

  return (
    <>
      <Esp32S3Setup />
      <DeviceConsole
        devices={devices}
        initialReadings={readingsResult.data ?? []}
        queryError={queryError}
      />
    </>
  );
}
