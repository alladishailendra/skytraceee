# SKYTRACE Device Control Protocol

This protocol is used by the Device Control page over a browser's local USB serial connection. It is newline-delimited UTF-8 JSON (one complete JSON object per line). It is not an internet command channel.

## 1. Controller identity and capability discovery

After opening the serial port, the controller should send:

```json
{"type":"hello","hardware_id":"STATION-01","firmware_version":"1.0.0","capabilities":["status.read","relay.write","servo.set_angle"]}
```

The `hardware_id` must match the registered SKYTRACE device when a hardware ID has been configured. The `capabilities` array is an explicit allow-list. SKYTRACE displays controls only for capabilities reported by the connected firmware.

Supported capability names:

| Capability | Command parameters |
|---|---|
| `status.read` | no parameters |
| `gpio.write` | `pin` integer, `value` boolean |
| `relay.write` | `channel` integer, `value` boolean |
| `servo.set_angle` | `channel` integer, `angle` number from 0 to 180 |
| `camera.capture` | `exposure_seconds` number from 0.05 to 120 |
| `camera.set_exposure` | `exposure_seconds` number from 0.05 to 120 |
| `mount.slew_equatorial` | `right_ascension_hours` from 0 to less than 24, `declination_degrees` from -90 to 90, `operator_confirmed` true |
| `mount.abort` | no parameters |
| `mount.park` | no parameters |
| `mount.set_tracking` | `enabled` boolean |

Do not advertise a capability unless the firmware actually implements it and its electrical/mechanical hardware is installed and validated.

## 2. Heartbeat and telemetry

Send a heartbeat periodically (for example every 5 seconds):

```json
{"type":"heartbeat","hardware_id":"STATION-01"}
```

Send measurements when a sensor reading is available:

```json
{"type":"telemetry","hardware_id":"STATION-01","temperature_c":24.6,"humidity_percent":58.2,"pressure_hpa":1008.4,"battery_voltage":4.08}
```

Supported telemetry fields: `temperature_c`, `humidity_percent`, `pressure_hpa`, `light_lux`, `sky_brightness`, `cloud_estimate_percent`, `wind_speed_ms`, `rain_detected`, and `battery_voltage`. Values are validated by the server before storage.

## 3. Commands from SKYTRACE

Commands use a request ID so the browser can match the physical controller's response:

```json
{"type":"command","request_id":"the-request-id","command":"relay.write","params":{"channel":1,"value":true}}
```

The browser UI sends only the command names listed in the capability table. It does not send arbitrary shell commands or arbitrary serial text.

## 4. Required acknowledgement

After executing or rejecting a command, send a line with the same request ID:

```json
{"type":"command_result","request_id":"the-request-id","success":true,"message":"Relay 1 switched ON"}
```

For a rejected command:

```json
{"type":"command_result","request_id":"the-request-id","success":false,"error":"Relay channel 1 is disabled by a hardware interlock"}
```

SKYTRACE reports success only after a matching successful acknowledgement. If no acknowledgement arrives within 8 seconds, the command is reported as unconfirmed. A timeout does not prove that the hardware did not act; check the physical instrument before retrying.

## 5. Safety

- Use appropriate motor drivers, relay modules, flyback protection, fuses, electrical isolation and supply ratings. Do not drive motors or high-current loads directly from MCU GPIO pins.
- Enforce hard limits, homing, travel limits, emergency stop behaviour and collision checks in firmware and the instrument controller. Browser confirmations are not physical interlocks.
- Require local firmware validation for mount motion, servo travel and camera exposure limits.
- A USB serial session is local to the browser computer. It is not remote internet control.
- For astronomy telescope mounts and cameras, prefer the separate Observatory Remote Control room using an authorised ASCOM Alpaca device/driver. It reports mount and camera state from the instrument rather than guessing from a generic MCU command.
