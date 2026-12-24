/*
 * SKYTRACE ESP32-S3 USB Serial Bridge
 * Firmware: 0.3.0
 *
 * Board-agnostic first-stage firmware for ESP32-S3 boards supported by
 * the Espressif Arduino core, when a working USB CDC or USB-to-UART
 * serial interface is exposed.
 *
 * No board-specific GPIO, camera, PSRAM or flash-size assumptions.
 * Only status.read is implemented and advertised.
 *
 * Register this hardware ID in SKYTRACE:
 * SKYTRACE-ESP32S3-01
 *
 * Arduino IDE:
 * - Select the exact board profile when available.
 * - Use ESP32S3 Dev Module only if appropriate for your board.
 * - Native USB CDC: enable USB CDC On Boot and use the board's USB mode.
 * - USB-to-UART bridge: use the board's UART port and upload settings.
 * - Serial protocol baud rate: 115200.
 */

#include <Arduino.h>

static const char* HARDWARE_ID = "SKYTRACE-ESP32S3-01";
static const char* FIRMWARE_VERSION = "0.3.0";
static const unsigned long HEARTBEAT_INTERVAL_MS = 5000;
static const size_t MAX_COMMAND_LENGTH = 1024;

unsigned long lastHeartbeatAt = 0;
String commandBuffer;

String readJsonString(const String& json, const char* key) {
  const String token = String("\\\"") + key + "\\\"";
  const int keyPosition = json.indexOf(token);
  if (keyPosition < 0) return "";

  const int colonPosition = json.indexOf(':', keyPosition + token.length());
  if (colonPosition < 0) return "";

  const int quoteStart = json.indexOf('"', colonPosition + 1);
  if (quoteStart < 0) return "";

  const int quoteEnd = json.indexOf('"', quoteStart + 1);
  if (quoteEnd < 0) return "";

  return json.substring(quoteStart + 1, quoteEnd);
}

void sendHello() {
  Serial.print("{\\\"type\\\":\\\"hello\\\",\\\"hardware_id\\\":\\\"");
  Serial.print(HARDWARE_ID);
  Serial.print("\\\",\\\"firmware_version\\\":\\\"");
  Serial.print(FIRMWARE_VERSION);
  Serial.println("\\\",\\\"board\\\":\\\"ESP32-S3\\\",\\\"transport\\\":\\\"USB-Serial\\\",\\\"capabilities\\\":[\\\"status.read\\\"]}");
}

void sendHeartbeat() {
  Serial.print("{\\\"type\\\":\\\"heartbeat\\\",\\\"hardware_id\\\":\\\"");
  Serial.print(HARDWARE_ID);
  Serial.print("\\\",\\\"firmware_version\\\":\\\"");
  Serial.print(FIRMWARE_VERSION);
  Serial.print("\\\",\\\"uptime_ms\\\":");
  Serial.print(millis());
  Serial.println("}");
}

void sendStatusResult(const String& requestId) {
  Serial.print("{\\\"type\\\":\\\"command_result\\\",\\\"request_id\\\":\\\"");
  Serial.print(requestId);
  Serial.print("\\\",\\\"success\\\":true,\\\"message\\\":\\\"ESP32-S3 is responding\\\",\\\"data\\\":{\\\"uptime_ms\\\":");
  Serial.print(millis());
  Serial.print(",\\\"free_heap_bytes\\\":");
  Serial.print(ESP.getFreeHeap());
  Serial.println("}}");
}

void sendCommandError(const String& requestId, const char* message) {
  Serial.print("{\\\"type\\\":\\\"command_result\\\",\\\"request_id\\\":\\\"");
  Serial.print(requestId);
  Serial.print("\\\",\\\"success\\\":false,\\\"error\\\":\\\"");
  Serial.print(message);
  Serial.println("\\"}");
}

void handleCommand(const String& line) {
  const String messageType = readJsonString(line, "type");
  if (messageType != "command") return;

  const String command = readJsonString(line, "command");
  const String requestId = readJsonString(line, "request_id");

  if (command == "identify") {
    sendHello();
    return;
  }

  if (requestId.length() == 0) return;

  if (command == "status.read") {
    sendStatusResult(requestId);
    return;
  }

  sendCommandError(requestId, "Command is not implemented by this firmware");
}

void setup() {
  Serial.begin(115200);

  // Allow native USB CDC to enumerate, without blocking indefinitely.
  const unsigned long start = millis();
  while (!Serial && millis() - start < 3000) {
    delay(10);
  }

  commandBuffer.reserve(MAX_COMMAND_LENGTH);
  sendHello();
  sendHeartbeat();
  lastHeartbeatAt = millis();
}

void loop() {
  while (Serial.available() > 0) {
    const char incoming = static_cast<char>(Serial.read());

    if (incoming == '\\n') {
      commandBuffer.trim();
      if (commandBuffer.length() > 0) handleCommand(commandBuffer);
      commandBuffer = "";
    } else if (incoming != '\\r') {
      if (commandBuffer.length() < MAX_COMMAND_LENGTH) {
        commandBuffer += incoming;
      } else {
        commandBuffer = "";
        sendCommandError("", "Command line exceeded 1024 bytes");
      }
    }
  }

  if (millis() - lastHeartbeatAt >= HEARTBEAT_INTERVAL_MS) {
    lastHeartbeatAt = millis();
    sendHeartbeat();
  }

  delay(2);
}
