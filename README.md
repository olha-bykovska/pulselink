# PulseLink application

    MAX30102
       │ I²C
       ▼
    ESP32 (BLE Peripheral)
       │ BLE
       ▼
    React Native App


## Installation
Make sure that your emulator is running or a device is connected.
### Install dependencies:
```sh
npm install
```
### Start Metro:
```sh
npm start
# or
yarn start
```
### Build and run your app
#### Android
```sh
npm run android
# or
yarn android
```
#### iOS
Install pods first:
```sh
bundle exec pod install
```
```sh

npm run ios
# or
yarn ios
```
Test the application on a physical device only, not on an emulator.

## Device photo
MAX30102 is on top and ESP32 is on bottom.  
Connect the device to the computer via USB.
Both LEDs must be lit up.  
![Device photo](doc/device.png)

## Pins connection
| MAX30102 | ESP32 |
|----------|-------|
| 3V3      | 3V3   |
| GND      | GND   |
| SDA      | 21    |
| SCL      | 22    |
