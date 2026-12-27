import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EnvironmentConsole } from "@/components/environment/environment-console";

export default async function EnvironmentPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/auth?next=%2Fenvironment");
  }

  const devicesResult = await supabase
    .from("devices")
    .select("id,name,device_type,hardware_id,status,last_seen_at,connection_type")
    .eq("owner_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  const devices = devicesResult.data ?? [];
  const deviceIds = devices.map((device) => device.id);
  const readingsResult = deviceIds.length
    ? await supabase
        .from("sensor_readings")
        .select("id,device_id,recorded_at,temperature_c,humidity_percent,pressure_hpa,light_lux,sky_brightness,cloud_estimate_percent,wind_speed_ms,rain_detected,battery_voltage")
        .in("device_id", deviceIds)
        .order("recorded_at", { ascending: false })
        .limit(180)
    : { data: [], error: null };

  const initialError = devicesResult.error
    ? "Registered devices could not be loaded."
    : readingsResult.error
      ? "Device records loaded, but sensor history is unavailable."
      : null;

  return (
    <EnvironmentConsole
      initialDevices={devices}
      initialReadings={readingsResult.data ?? []}
      initialError={initialError}
    />
  );
}
