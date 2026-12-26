-- SKYTRACE / Device telemetry ingestion
-- Serial telemetry is accepted only for devices owned by the signed-in user.
-- Client applications cannot write directly to sensor_readings.

ALTER TABLE public.devices
  DROP CONSTRAINT IF EXISTS devices_connection_type_check;

ALTER TABLE public.devices
  ADD CONSTRAINT devices_connection_type_check
  CHECK (connection_type IN ('wifi', 'bluetooth', 'ethernet', 'serial', 'other'));

CREATE OR REPLACE FUNCTION public.ingest_device_telemetry(
  p_device_id uuid,
  p_recorded_at timestamptz,
  p_temperature_c double precision DEFAULT NULL,
  p_humidity_percent double precision DEFAULT NULL,
  p_pressure_hpa double precision DEFAULT NULL,
  p_light_lux double precision DEFAULT NULL,
  p_sky_brightness double precision DEFAULT NULL,
  p_cloud_estimate_percent double precision DEFAULT NULL,
  p_wind_speed_ms double precision DEFAULT NULL,
  p_rain_detected boolean DEFAULT NULL,
  p_battery_voltage double precision DEFAULT NULL,
  p_firmware_version text DEFAULT NULL,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_reading_id bigint;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.devices AS d
    WHERE d.id = p_device_id
      AND d.owner_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Device not found or not owned by the signed-in user'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.sensor_readings (
    device_id,
    recorded_at,
    temperature_c,
    humidity_percent,
    pressure_hpa,
    light_lux,
    sky_brightness,
    cloud_estimate_percent,
    wind_speed_ms,
    rain_detected,
    battery_voltage,
    payload
  )
  VALUES (
    p_device_id,
    COALESCE(p_recorded_at, now()),
    p_temperature_c,
    p_humidity_percent,
    p_pressure_hpa,
    p_light_lux,
    p_sky_brightness,
    p_cloud_estimate_percent,
    p_wind_speed_ms,
    p_rain_detected,
    p_battery_voltage,
    COALESCE(p_payload, '{}'::jsonb)
  )
  RETURNING id INTO v_reading_id;

  UPDATE public.devices
  SET
    status = 'online',
    connection_type = 'serial',
    last_seen_at = now(),
    firmware_version = COALESCE(NULLIF(BTRIM(p_firmware_version), ''), firmware_version),
    updated_at = now()
  WHERE id = p_device_id
    AND owner_id = v_user_id;

  RETURN v_reading_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ingest_device_telemetry(
  uuid, timestamptz, double precision, double precision, double precision,
  double precision, double precision, double precision, double precision,
  boolean, double precision, text, jsonb
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.ingest_device_telemetry(
  uuid, timestamptz, double precision, double precision, double precision,
  double precision, double precision, double precision, double precision,
  boolean, double precision, text, jsonb
) TO authenticated;
