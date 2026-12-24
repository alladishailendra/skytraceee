# SKYTRACE ESP32-S3 quick start

This guide connects an ESP32-S3 to the authenticated SKYTRACE Device Control page over a direct USB serial session.

## 1. Register the controller

Open Observatory Network and create a device record for the board.

- Name: SKYTRACE ESP32-S3
- Hardware ID: `SKYTRACE-ESP32S3-01`
- Connection type: USB Serial
- Device type: select the closest controller/instrument type available in your installation

The hardware ID must match the firmware exactly.

## 2. Upload the firmware

Open `firmware/skytrace-esp32s3/skytrace-esp32s3.ino` in Arduino IDE.

1. Install Espressif's ESP32 board package.
2. Select the exact ESP32-S3 board variant, or `ESP32S3 Dev Module` if the board maker recommends it.
3. Connect the board with a USB data cable.
4. For the native ESP32-S3 USB connector, enable **USB CDC On Boot**. Select the matching USB mode/upload mode exposed by that board package.
5. If your board uses a separate USB-to-UART bridge, follow its board-specific UART upload and monitor settings instead.
6. Upload the sketch and use 115200 baud for the serial monitor.

The sketch advertises only `status.read`, because that is the only hardware command implemented in this first integration. It sends a hello packet at startup and a heartbeat every five seconds. It does not publish sensor readings until actual sensors are connected and their measurements are implemented.

## 3. Connect from SKYTRACE

1. Sign in to SKYTRACE and open **Device Control**.
2. Select the registered ESP32-S3 controller.
3. Set the serial speed to **115200 baud**.
4. Click **Connect Hardware** and select the ESP32-S3 serial port in the browser prompt.
5. Wait for **DEVICE RESPONDING** and confirm the hardware ID is `SKYTRACE-ESP32S3-01`.
6. In Hardware Commands, use **READ DEVICE STATUS**. SKYTRACE should report success only after the board returns the matching command acknowledgement.

Use desktop Chrome or Edge. Web Serial requires HTTPS or localhost.

## 4. First-stage protocol

The board sends newline-delimited JSON:

- `hello`: hardware identity, firmware version and capability allow-list
- `heartbeat`: every five seconds
- `command_result`: response to a command with the same request ID

The only advertised capability is `status.read`. The response includes uptime and free heap for diagnostics. No sensor values are fabricated.

## 5. What comes next

After the USB link is verified, integrate sensors one at a time and send only measured values. Camera capture and telescope mount movement require separate, tested camera/motor hardware, driver logic, limits and physical safety interlocks. Do not advertise those commands until the firmware actually implements them.

The browser's USB serial connection is local to the computer running the browser; it is not Wi-Fi or internet remote control. A later Wi-Fi/MQTT path needs a separately authenticated device-to-server transport.
