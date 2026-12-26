# SKYTRACE ESP32-S3 family quick start

This integration is designed around a board-independent serial protocol, not one ESP32-S3 development-board model. The same starter sketch can be used across ESP32-S3 boards supported by the Espressif Arduino core, provided the selected board exposes a working USB CDC or USB-to-UART serial interface.

## Compatibility scope

Expected to work with ESP32-S3 development boards that:
- are supported by the installed Espressif Arduino board package;
- expose a data-capable USB connection through native USB CDC or a USB-to-UART bridge;
- can run the standard Arduino `Serial` interface at 115200 baud.

The exact Arduino board selection, USB mode, upload mode, connector and serial-port name depend on the board. Some boards have separate USB connectors for native USB and UART. A charge-only cable will not work. This is not a promise that every clone or custom board has identical setup steps.

The sketch deliberately uses no GPIO pin assignments, camera pins, PSRAM assumptions or board-specific peripherals. Camera, sensor and mount support must be implemented separately for the actual selected hardware.

## 1. Register the controller

Open Observatory Network and create a device record.

- Name: SKYTRACE ESP32-S3
- Hardware ID: `SKYTRACE-ESP32S3-01`
- Connection type: USB Serial
- Device type: choose the closest controller/instrument type available

The hardware ID must match the firmware exactly. Use one unique device record for each physical controller if you later build multiple units; update the firmware identity for each unit.

## 2. Upload the firmware

Open `firmware/skytrace-esp32s3/skytrace-esp32s3.ino` in Arduino IDE.

1. Install the Espressif ESP32 board package.
2. Select your exact ESP32-S3 board when available. Otherwise select `ESP32S3 Dev Module` only if the board documentation confirms that generic profile is appropriate.
3. Connect using a USB data cable.
4. If using the native USB connector, enable **USB CDC On Boot** and select the USB mode/upload mode appropriate to that board and installed core.
5. If using a USB-to-UART bridge, select the corresponding serial port and use the board maker's recommended upload settings.
6. Upload the sketch. The SKYTRACE serial protocol uses 115200 baud.

Do not copy menu settings blindly between boards: flash size, PSRAM, USB mode and partition settings are board-specific. The firmware itself does not require PSRAM.

## 3. Connect from SKYTRACE

1. Sign in and open **Device Control**.
2. Select the registered ESP32-S3 controller.
3. Set the serial speed to **115200 baud**.
4. Click **Connect Hardware** and choose the serial port exposed by the board.
5. Wait for **DEVICE RESPONDING** and confirm `SKYTRACE-ESP32S3-01`.
6. In Hardware Commands, use **READ DEVICE STATUS**. SKYTRACE reports success only after receiving the matching acknowledgement.

Use desktop Chrome or Edge. Web Serial requires HTTPS or localhost. Close Arduino Serial Monitor and other serial-terminal applications before connecting; a serial port is normally exclusive to one application at a time.

## 4. First-stage protocol

The board sends newline-delimited UTF-8 JSON:

- `hello`: hardware identity, firmware version and capability allow-list
- `heartbeat`: every five seconds
- `command_result`: response to a command with the same request ID

Only `status.read` is advertised and implemented. Its response reports uptime and free heap. No sensor values are fabricated.

## 5. What this does not mean

This is a USB connection to the computer running the SKYTRACE browser. It is not yet Wi-Fi, cloud or internet remote control. A later wireless transport needs its own authentication, device identity, reconnect strategy and server-side message path.

An ESP32-S3 board's camera connector and pinout are not standardized across all boards. Do not assume an OV2640, OV5640 or other camera can be connected to any S3 board. Camera capture and telescope mount movement need model-specific wiring, tested drivers, motor drivers, limits and physical safety interlocks. Do not advertise those capabilities until implemented and tested.
