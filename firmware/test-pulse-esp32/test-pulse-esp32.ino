#include <Wire.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include "DFRobot_BloodOxygen_S.h"

#define I2C_ADDRESS 0x57
#define SERVICE_UUID        "12345678-1234-1234-1234-1234567890ab"
#define CHARACTERISTIC_UUID "abcd1234-5678-90ab-cdef-1234567890ab"
#define DEVICE_NAME         "TestPulse"
#define SDA_PIN 21
#define SCL_PIN 22
#define SERIAL_BAUD_RATE 115200
#define MEASUREMENT_INTERVAL_MS 4000
#define CONNECTION_INTERVAL_MS 1000

DFRobot_BloodOxygen_S_I2C MAX30102(&Wire, I2C_ADDRESS);
BLECharacteristic *pulseCharacteristic;
bool deviceConnected = false;

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer* server) {
    deviceConnected = true;
  }

  void onDisconnect(BLEServer* server) {
    deviceConnected = false;
    server->getAdvertising()->start();
  }
};

void setup() {
  Serial.begin(SERIAL_BAUD_RATE);
  Wire.begin(SDA_PIN, SCL_PIN);

  while (!MAX30102.begin()) {
    Serial.println("MAX30102 init fail!");
    delay(CONNECTION_INTERVAL_MS);
  }

  Serial.println("MAX30102 init success!");
  MAX30102.sensorStartCollect();

  BLEDevice::init(DEVICE_NAME);

  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());

  BLEService *service = server->createService(SERVICE_UUID);

  pulseCharacteristic = service->createCharacteristic(
    CHARACTERISTIC_UUID,
    BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY
  );

  pulseCharacteristic->addDescriptor(new BLE2902());
  pulseCharacteristic->setValue("{\"hr\":-1,\"spo2\":-1}");

  service->start();

  BLEAdvertising *advertising = BLEDevice::getAdvertising();
  advertising->addServiceUUID(SERVICE_UUID);
  advertising->start();

  Serial.printf("BLE started. Device name: %s\n", DEVICE_NAME);
}

void loop() {
  MAX30102.getHeartbeatSPO2();

  int spo2 = MAX30102._sHeartbeatSPO2.SPO2;
  int heartRate = MAX30102._sHeartbeatSPO2.Heartbeat;

  String payload = "{\"hr\":" + String(heartRate) + ",\"spo2\":" + String(spo2) + "}";

  Serial.println(payload);

  pulseCharacteristic->setValue(payload.c_str());

  if (deviceConnected) {
    pulseCharacteristic->notify();
  }

  delay(MEASUREMENT_INTERVAL_MS);
}