#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>

// --- WIFI & EMQX CREDENTIALS ---
const char* WIFI_SSID     = "";
const char* WIFI_PASSWORD = "";
const char* MQTT_HOST     = "w78f8271.aka.us-east-1.emqxsl.com";
const int   MQTT_PORT     = 8883;
const char* MQTT_USERNAME = "admin";
const char* MQTT_PASSWORD = "Admin123+";
const String TOPIC_BASE   = "pup/cpe/underpass";

String topicTelemetry = TOPIC_BASE + "/telemetry";
String topicCommand   = TOPIC_BASE + "/command";
String topicStatus    = TOPIC_BASE + "/status";

// --- PIN DEFINITIONS (ESP32-WROOM-32U) ---
// Sensors
const int LDR_PIN  = 34; // Analog input-only pin (0 - 4095)
const int TRIG_PIN = 18;
const int ECHO_PIN = 19; // Via 1k/2k voltage divider

// Servos
const int SERVO1_PIN = 25;
const int SERVO2_PIN = 26;

// Underpass Interior Lights (2x LEDs)
const int LED_LIGHT_1 = 23; // LED 1
const int LED_LIGHT_2 = 22; // LED 2

// Water Level Indicators (6x LEDs - 3 per side)
const int LED_SIDE_A_LOW  = 21; // LED 3
const int LED_SIDE_A_MED  = 17; // LED 4
const int LED_SIDE_A_HIGH = 16; // LED 5

const int LED_SIDE_B_LOW  = 13; // LED 6
const int LED_SIDE_B_MED  = 14; // LED 7
const int LED_SIDE_B_HIGH = 27; // LED 8

const int WATER_LED_PINS[2][3] = {
  { LED_SIDE_A_LOW, LED_SIDE_A_MED, LED_SIDE_A_HIGH },
  { LED_SIDE_B_LOW, LED_SIDE_B_MED, LED_SIDE_B_HIGH },
};

// Manual Override Buttons (Wired directly between GPIO and GND)
const int BTN_GATE_PIN  = 32; // Button 1: Manual Gate Toggle
const int BTN_LIGHT_PIN = 33; // Button 2: Manual Underpass Light Toggle
const int BTN_WATER_PIN = 4;  // Button 3: Cycle Water Level Demo

// --- CALIBRATION THRESHOLDS ---
// Ultrasonic distance from sensor to water surface (in cm)
// >= 12 cm : Level 0 (No water, 0 LEDs, gates open)
// == 11 cm : Level 1 (Low water, 1 LED per side, gates open)
// == 10 cm : Level 2 (Pass with caution, 2 LEDs per side, gates open)
// <=  9 cm : Level 3 (Critical flood, 3 LEDs per side, gates closed)
const int DIST_LEVEL_1 = 11; // cm
const int DIST_LEVEL_2 = 10; // cm
const int DIST_LEVEL_3 = 9;  // cm (9, 8, or lower triggers critical flood)

const int LDR_DARK_THRESHOLD = 1500; // 0-4095 (Lower = darker)

// Servo Angles (Mirrored mounting)
const int GATE1_OPEN_ANGLE   = 180;
const int GATE1_CLOSED_ANGLE = 90;

const int GATE2_OPEN_ANGLE   = 0;
const int GATE2_CLOSED_ANGLE = 90;

// Timing Constants
const unsigned long PUBLISH_INTERVAL = 2000;
const unsigned long DEBOUNCE_MS      = 200;

// --- STRUCTS ---
struct Button {
  int pin;
  bool lastState;
  unsigned long lastPressMs;
};

// Explicit prototype avoids Arduino IDE auto-prototype ordering errors with custom structs
bool buttonPressed(Button& btn);

// --- OBJECTS & VARIABLES ---
WiFiClientSecure espClient;
PubSubClient mqttClient(espClient);
Servo gate1;
Servo gate2;

bool manualGateClosed = false;
bool manualLightsOn   = false;
int  manualWaterDemo  = 0; // 0 = Auto Sensor, 1 = Low, 2 = Med, 3 = High

// Resting state is HIGH due to internal pull-up resistors (Pressed = LOW)
Button btnGate  = { BTN_GATE_PIN,  HIGH, 0 };
Button btnLight = { BTN_LIGHT_PIN, HIGH, 0 };
Button btnWater = { BTN_WATER_PIN, HIGH, 0 };
Button* allButtons[] = { &btnGate, &btnLight, &btnWater };

unsigned long lastPublishMs = 0;

void setup() {
  Serial.begin(115200);

  // Ultrasonic Pins
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  // Underpass Light Pins
  pinMode(LED_LIGHT_1, OUTPUT);
  pinMode(LED_LIGHT_2, OUTPUT);

  // Water Level LED Pins (Side A & Side B)
  for (int side = 0; side < 2; side++) {
    for (int lvl = 0; lvl < 3; lvl++) {
      pinMode(WATER_LED_PINS[side][lvl], OUTPUT);
    }
  }

  // Buttons with internal pull-up resistors (Unpressed = HIGH, Pressed = LOW)
  for (Button* btn : allButtons) {
    pinMode(btn->pin, INPUT_PULLUP);
  }

  // Attach both servos
  gate1.attach(SERVO1_PIN);
  gate2.attach(SERVO2_PIN);

  // Start with both gates open
  setGates(false);

  connectWiFi();
  espClient.setInsecure();
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setBufferSize(512);
  mqttClient.setCallback(onMqttMessage);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (!mqttClient.connected()) reconnectMqtt();
  mqttClient.loop();
  handleButtons();

  // Always read physical ultrasonic distance so telemetry stays live even in demo mode
  long distance = getUltrasonicDistance();

  // 1. DETERMINE WATER LEVEL (0 = Dry, 1 = Low, 2 = Med, 3 = High)
  int currentWaterLevel = 0;

  if (manualWaterDemo > 0) {
    currentWaterLevel = manualWaterDemo;
  } else {
    if (distance > 0 && distance <= DIST_LEVEL_3) {
      currentWaterLevel = 3; // 9 cm, 8 cm, or lower -> 3 lights, gates closed
    } else if (distance == DIST_LEVEL_2) {
      currentWaterLevel = 2; // 10 cm -> 2 lights, gates open
    } else if (distance == DIST_LEVEL_1) {
      currentWaterLevel = 1; // 11 cm -> 1 light, gates open
    } else {
      currentWaterLevel = 0; // 12 cm or higher (or out of range) -> 0 lights, gates open
    }
  }

  updateWaterLEDs(currentWaterLevel);

  // 2. CONTROL GATES (Close on Level 3 [<= 9cm] OR Manual Gate Button)
  bool shouldCloseGates = (currentWaterLevel == 3) || manualGateClosed;
  setGates(shouldCloseGates);

  // 3. CONTROL UNDERPASS LIGHTS (Turn on when Dark OR Manual Light Button)
  int ldrValue = analogRead(LDR_PIN);
  bool isDark = (ldrValue < LDR_DARK_THRESHOLD);
  bool lightsOn = isDark || manualLightsOn;

  digitalWrite(LED_LIGHT_1, lightsOn ? HIGH : LOW);
  digitalWrite(LED_LIGHT_2, lightsOn ? HIGH : LOW);

  // 4. PUBLISH TELEMETRY EVERY 2 SECONDS
  unsigned long now = millis();
  if (now - lastPublishMs >= PUBLISH_INTERVAL) {
    lastPublishMs = now;
    publishTelemetry(distance, currentWaterLevel, shouldCloseGates, ldrValue, lightsOn);
  }

  delay(25);
}

// --- MQTT FUNCTIONS ---

void connectWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi connected: " + WiFi.localIP().toString());
}

void reconnectMqtt() {
  while (!mqttClient.connected()) {
    String clientId = "esp32-underpass-" + String(random(0xffff), HEX);
    if (mqttClient.connect(clientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD,
                           topicStatus.c_str(), 1, true, "offline")) {
      Serial.println("Connected to EMQX broker!");
      mqttClient.publish(topicStatus.c_str(), "online", true);
      mqttClient.subscribe(topicCommand.c_str(), 1);
    } else {
      Serial.print("MQTT failed, rc=");
      Serial.println(mqttClient.state());
      delay(2000);
    }
  }
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) return;

  if (!doc["manualGateClosed"].isNull()) {
    manualGateClosed = doc["manualGateClosed"].as<bool>();
  }
  if (!doc["manualLightsOn"].isNull()) {
    manualLightsOn = doc["manualLightsOn"].as<bool>();
  }
  if (!doc["manualWaterDemo"].isNull()) {
    int mode = doc["manualWaterDemo"].as<int>();
    if (mode >= 0 && mode <= 3) manualWaterDemo = mode;
  }
  Serial.println("Remote command applied from web app.");
}

void publishTelemetry(long distance, int waterLevel, bool gatesClosed, int ldr, bool lightsOn) {
  JsonDocument doc;
  doc["distanceCm"]       = distance;
  doc["waterLevel"]       = waterLevel;
  doc["gatesClosed"]      = gatesClosed;
  doc["manualGateClosed"] = manualGateClosed;
  doc["ldrValue"]         = ldr;
  doc["lightsOn"]         = lightsOn;
  doc["manualLightsOn"]   = manualLightsOn;
  doc["manualWaterDemo"]  = manualWaterDemo;

  char buffer[256];
  size_t len = serializeJson(doc, buffer);
  bool ok = mqttClient.publish(topicTelemetry.c_str(), (const uint8_t*)buffer, len, true);

  Serial.print(ok ? "Telemetry sent: " : "Telemetry FAILED: ");
  Serial.println(buffer);
}

// --- HELPER FUNCTIONS ---

void setGates(bool close) {
  if (close) {
    gate1.write(GATE1_CLOSED_ANGLE); // 90 deg
    gate2.write(GATE2_CLOSED_ANGLE); // 90 deg
  } else {
    gate1.write(GATE1_OPEN_ANGLE);   // 180 deg
    gate2.write(GATE2_OPEN_ANGLE);   // 0 deg
  }
}

bool buttonPressed(Button& btn) {
  bool current = digitalRead(btn.pin);
  unsigned long now = millis();
  bool triggered = (current == LOW && btn.lastState == HIGH &&
                    (now - btn.lastPressMs >= DEBOUNCE_MS));
  if (triggered) btn.lastPressMs = now;
  btn.lastState = current;
  return triggered;
}

void handleButtons() {
  if (buttonPressed(btnGate)) {
    manualGateClosed = !manualGateClosed;
    Serial.println(manualGateClosed ? "Gate: Manual CLOSED" : "Gate: AUTO");
  }

  if (buttonPressed(btnLight)) {
    manualLightsOn = !manualLightsOn;
    Serial.println(manualLightsOn ? "Lights: Manual ON" : "Lights: AUTO");
  }

  if (buttonPressed(btnWater)) {
    manualWaterDemo = (manualWaterDemo + 1) % 4;
    Serial.print("Water Demo Mode: ");
    Serial.println(manualWaterDemo);
  }
}

void updateWaterLEDs(int level) {
  for (int side = 0; side < 2; side++) {
    for (int lvl = 0; lvl < 3; lvl++) {
      digitalWrite(WATER_LED_PINS[side][lvl], level >= (lvl + 1) ? HIGH : LOW);
    }
  }
}

// Takes 5 readings spaced 5ms apart and averages only valid pings
long getUltrasonicDistance() {
  const int NUM_SAMPLES = 5;
  long totalDistance = 0;
  int validSamples = 0;

  for (int i = 0; i < NUM_SAMPLES; i++) {
    digitalWrite(TRIG_PIN, LOW);
    delayMicroseconds(2);
    digitalWrite(TRIG_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(TRIG_PIN, LOW);

    long duration = pulseIn(ECHO_PIN, HIGH, 30000);
    if (duration > 0) {
      totalDistance += (duration * 0.034 / 2);
      validSamples++;
    }
    delay(5);
  }

  if (validSamples == 0) return -1;
  return totalDistance / validSamples;
}
