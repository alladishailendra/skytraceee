# Connect physical hardware to SKYTRACE

The Device Control page currently connects a controller to the browser through USB serial. It receives real JSON-line packets and stores permitted sensor readings against the selected device record.

## What this first connection supports

- ESP32, Arduino-compatible boards and other controllers that expose a USB serial port.
- Browser-to-controller USB serial at a selected baud rate.
- Device identity (hello), heartbeat and sensor telemetry messages.
- Persistent environmental/sensor readings in the signed-in user's SKYTRACE account.
- A device status update when a real heartbeat or telemetry packet arrives.

This first release does **not** provide remote internet connectivity over Wi-Fi/MQTT, telescope mount movement, camera exposure control or actuator commands. Those need a separately designed and authenticated command channel.

## 1. Apply the Supabase migration

Before using the page, apply this migration once in your Supabase project's SQL Editor:

    supabase/migrations/004_device_telemetry_ingest.sql

The migration:
- Adds serial as a supported device connection type.
- Adds public.ingest_device_telemetry(...), a database function that verifies the signed-in user owns the device before inserting a sensor reading and updating its heartbeat.
- Does not add a direct browser insert policy to sensor_readings.

Use the SQL Editor to run the migration against the same Supabase project configured in .env.local.

## 2. Register the controller

1. Open **Observatory Network** in SKYTRACE.
2. Register the controller under the correct observatory.
3. Set its connection type to **USB Serial**.
4. Set a hardware ID, for example STATION-01.
5. Keep the device offline until it sends a real heartbeat.

The hardware ID must match HARDWARE_ID in the firmware sketch. If you change one, change the other too.

## 3. Upload the ESP32 starter sketch

Open firmware/skytrace-serial-bridge/skytrace-serial-bridge.ino in Arduino IDE, select the correct ESP32 board and port, and upload it.

The starter sketch uses **115200 baud** and sends:
- a hello message when it starts;
- a heartbeat message every five seconds.

That is enough to prove the USB link, device identity and heartbeat flow. The template intentionally sends no fabricated sensor measurements.

To publish measurements, connect your real sensors and call sendTelemetry(...) using values read from those sensors. Do not fill the fields with fixed demonstration values.

## 4. Connect in SKYTRACE

1. Use desktop Chrome or Edge.
2. Open SKYTRACE on HTTPS, or use http://localhost for local development.
3. Navigate to **Device Control** (/device).
4. Select the registered controller and matching baud rate.
5. Click **Connect Hardware** and choose the controller in the browser's serial-port picker.
6. Wait for DEVICE RESPONDING. The heartbeat should refresh the device status.
7. When firmware sends telemetry, the live measurements and saved packet count will update.

The Web Serial API requires a secure context and is not supported in every browser. The page checks for support and reports when it is unavailable.

## 5. JSON-line protocol

Each message must be one UTF-8 JSON object followed by a newline character.

Identification:

    {"type":"hello","hardware_id":"STATION-01","firmware_version":"0.1.0"}

Heartbeat:

    {"type":"heartbeat","hardware_id":"STATION-01"}

Telemetry example (replace these sample values with actual sensor measurements):

    {"type":"telemetry","hardware_id":"STATION-01","timestamp":"2026-12-22T10:00:00Z","temperature_c":24.6,"humidity_percent":58.2,"pressure_hpa":1008.4,"light_lux":120.0,"sky_brightness":19.2,"cloud_estimate_percent":12.0,"wind_speed_ms":1.4,"rain_detected":false,"battery_voltage":4.08}

Supported measurement keys:

| Key | Unit / type |
|---|---|
| temperature_c | °C |
| humidity_percent | % |
| pressure_hpa | hPa |
| light_lux | lux |
| sky_brightness | numeric value in your documented sensor scale |
| cloud_estimate_percent | % |
| wind_speed_ms | m/s |
| rain_detected | boolean |
| battery_voltage | V |

Telemetry is stored through an authenticated server route and a database function that checks device ownership. The API validates measurement types and safe ranges before writing the reading.

## Troubleshooting

- **No serial picker:** use desktop Chrome/Edge and confirm the page is served over HTTPS or localhost.
- **Port is missing:** check the USB cable supports data, not charging only, and that the operating system recognizes the board's USB-serial interface.
- **Port opens but no heartbeat:** confirm the selected baud rate matches Serial.begin(...) in the firmware and that the sketch is uploaded.
- **Hardware ID mismatch:** make the registered device hardware ID match HARDWARE_ID in the sketch.
- **Packets received but not stored:** confirm migration 004 was applied to the configured Supabase project and the browser is signed in.

Related firmware: firmware/skytrace-serial-bridge/skytrace-serial-bridge.ino
