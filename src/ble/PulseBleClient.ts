import { BleManager, Device, State, Subscription } from 'react-native-ble-plx';
import { PermissionsAndroid, Platform } from 'react-native';
import {
  CHARACTERISTIC_UUID,
  DEVICE_NAME,
  SCAN_TIMEOUT_MS,
  SERVICE_UUID,
} from '../constants.ts';
import { decode } from "base-64";
import { MeasurementError, PulseMeasurement, PulsePayload } from '../types.ts';

/**
 * Client for interacting with the Pulselink device.
 */
export class PulseBleClient {
  /**
   * Subscription for monitoring the characteristic value changes.
   *
   * @private
   */
  private monitorSubscription: Subscription | null = null;

  /**
   * Subscription for handling device disconnection.
   *
   * @private
   */
  private disconnectSubscription: Subscription | null = null;

  /**
   * Constructor for PulseBleClient.
   *
   * @param bleManager The BleManager instance.
   */
  constructor(private readonly bleManager: BleManager) {}

  /**
   * Ensures that Bluetooth is ready and the app has the necessary permissions.
   */
  async ensureBluetoothReady(): Promise<void> {
    const hasPermission = await this.requestBluetoothPermission();
    if (!hasPermission) {
      throw new Error('Bluetooth permission denied');
    }
    const state = await this.bleManager.state();
    if (state !== State.PoweredOn) {
      throw new Error(`Bluetooth is ${state}`);
    }
  }

  /**
   * Scans for the target device.
   *
   * @returns A promise resolving to the found device.
   */
  scan(): Promise<Device> {
    this.bleManager.stopDeviceScan();

    return new Promise((resolve, reject) => {
      let settled = false;

      const finish = (result: { device: Device } | { error: Error }): void => {
        if (settled) {
          return;
        }

        settled = true;
        clearTimeout(timeoutId);
        this.bleManager.stopDeviceScan();

        if ('device' in result) {
          resolve(result.device);
        } else {
          reject(result.error);
        }
      };

      const timeoutId = setTimeout(() => {
        finish({ error: new Error(`${DEVICE_NAME} was not found`) });
      }, SCAN_TIMEOUT_MS);

      this.bleManager.startDeviceScan(null, null, (error, device) => {
        if (error) {
          finish({ error: new Error(`Scan error: ${error.message}`) });
          return;
        }

        const detectedName = device?.name ?? device?.localName;

        if (device && detectedName === DEVICE_NAME) {
          finish({ device });
        }
      });
    });
  }

  /**
   * Connects to the device and discovers all services and characteristics.
   *
   * @param device The device to connect to.
   * @returns A promise resolving to the connected device.
   */
  async connect(device: Device): Promise<Device> {
    const connectedDevice = await device.connect();
    return connectedDevice.discoverAllServicesAndCharacteristics();
  }

  /**
   * Monitors the characteristic value changes and calls the provided callbacks.
   *
   * @param device The device to monitor.
   * @param onError The callback to call on error.
   * @param onSuccess The callback to call on success.
   */
  monitor(
    device: Device,
    onError: (error: Error) => void,
    onSuccess: (measurement: PulseMeasurement) => void,
  ): void {
    this.monitorSubscription?.remove();

    this.monitorSubscription = device.monitorCharacteristicForService(
      SERVICE_UUID,
      CHARACTERISTIC_UUID,
      (bleError, characteristic) => {
        if (bleError) {
          onError(new Error(bleError.message));
          return;
        }

        if (!characteristic?.value) {
          return;
        }

        try {
          const payload = JSON.parse(
            decode(characteristic.value),
          ) as PulsePayload;

          const heartRate = Number(payload.hr);
          const spo2 = Number(payload.spo2);

          if (!Number.isFinite(heartRate) || !Number.isFinite(spo2)) {
            throw new MeasurementError('Invalid measurement received');
          }

          onSuccess({ heartRate, spo2 });
        } catch (error: unknown) {
          onError(
            error instanceof Error
              ? error
              : new MeasurementError('Failed to decode measurement'),
          );
        }
      },
    );
  }

  /**
   * Subscribes to device disconnection events and calls the provided callback.
   *
   * @param device The device to subscribe to.
   * @param callback The callback to call on disconnection.
   */
  onDisconnected(
    device: Device,
    callback: (error: Error | null) => void,
  ): void {
    this.disconnectSubscription?.remove();
    this.disconnectSubscription = this.bleManager.onDeviceDisconnected(
      device.id,
      error => {
        callback(error ? new Error(error.message) : null);
      },
    );
  }

  /**
   * Disposes of the client by stopping the device scan and removing subscriptions.
   */
  dispose(): void {
    this.bleManager.stopDeviceScan();
    this.monitorSubscription?.remove();
    this.monitorSubscription = null;
    this.disconnectSubscription?.remove();
    this.disconnectSubscription = null;
  }

  /**
   * Requests Bluetooth permissions.
   */
  async requestBluetoothPermission(): Promise<boolean> {
    if (Platform.OS === 'ios') {
      return true;
    }
    if (Platform.OS !== 'android') {
      return false;
    }

    const apiLevel = parseInt(Platform.Version.toString(), 10);
    if (apiLevel < 31) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
      return result === PermissionsAndroid.RESULTS.GRANTED;
    }

    const result = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);

    return (
      result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
        PermissionsAndroid.RESULTS.GRANTED &&
      result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
        PermissionsAndroid.RESULTS.GRANTED
    );
  }
}
