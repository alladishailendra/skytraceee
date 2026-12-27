/*
  SKYTRACE Serial Bridge — ESP32 starter template
  Serial speed: 115200 baud
  Protocol: one UTF-8 JSON object per line

  This firmware verifies the USB serial connection and heartbeat.
  Replace sendTelemetryExample() with real readings from your sensors.
  Do not publish placeholder or fabricated sensor values as measurements.
*/

#include <Arduino.h>

static const char* HARDWARE_ID = "STATION-01";
static const char* FIRMWARE_VERSION = "0.1.0";
static const unsigned long HEARTBEAT_INTERVAL_MS = 5000;
static unsigned long lastHeartbeatAt = 0;

void sendHello() {
  Serial.print("{\"type\":\"hello\",\"hardware_id\":\"");
  Serial.print(HARDWARE_ID);
  Serial.print("\",\"firmware_version\":\"");
  Serial.print(FIRMWARE_VERSION);
  Serial.println("\"}");
}

void sendHeartbeat() {
  Serial.print("{\"type\":\"heartbeat\",\"hardware_id\":\"");
  Serial.print(HARDWARE_ID);
  Serial.println("\"}");
}

/*
  Call this only after reading actual sensor values.

  Example:
    sendTelemetry(
      readTemperatureC(),
      readHumidityPercent(),
      readPressureHpa(),
      readBatteryVoltage()
    );
*/
void sendTelemetry(
  float temperatureC,
  float humidityPercent,
  float pressureHpa,
  float batteryVoltage
) {
  Serial.print("{\"type\":\"telemetry\",\"hardware_id\":\"");
  Serial.print(HARDWARE_ID);
  Serial.print("\",\"firmware_version\":\"");
  Serial.print(FIRMWARE_VERSION);
  Serial.print("\",\"temperature_c\":");
  Serial.print(temperatureC, 2);
  Serial.print(",\"humidity_percent\":");
  Serial.print(humidityPercent, 2);
  Serial.print(",\"pressure_hpa\":");
  Serial.print(pressureHpa, 2);
  Serial.print(",\"battery_voltage\":");
  Serial.print(batteryVoltage, 3);
  Serial.println("}");
}

void handleCommand(const String& line) {
  if (line.indexOf("\"identify\"") >= 0) {
    sendHello();
  } else if (line.indexOf("\"ping\"") >= 0) {
    sendHeartbeat();
  }
}

void setup() {
  Serial.begin(115200);
  delay(300);
  sendHello();
  lastHeartbeatAt = millis();
}

void loop() {
  static String commandLine;

  while (Serial.available() > 0) {
    const char incoming = static_cast<char>(Serial.read());
    if (incoming == '\n') {
      handleCommand(commandLine);
      commandLine = "";
    } else if (incoming != '\r' && commandLine.length() < 256) {
      commandLine += incoming;
    }
  }

  if (millis() - lastHeartbeatAt >= HEARTBEAT_INTERVAL_MS) {
    lastHeartbeatAt = millis();
    sendHeartbeat();
  }

  // Add your actual sensor reads here and call sendTelemetry(...).
  delay(10);
}
