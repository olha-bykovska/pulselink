import { PulseBleClient } from '../src/ble/PulseBleClient';
import { BleError, BleManager, Device, State } from 'react-native-ble-plx';
import { DEVICE_NAME, SCAN_TIMEOUT_MS } from '../src/constants';

jest.mock('react-native', () => ({
  Platform: {
    OS: 'android',
    Version: 31,
  },
  PermissionsAndroid: {
    request: jest.fn(),
    requestMultiple: jest.fn(),
    PERMISSIONS: {
      ACCESS_FINE_LOCATION: 'android.permission.ACCESS_FINE_LOCATION',
      BLUETOOTH_SCAN: 'android.permission.BLUETOOTH_SCAN',
      BLUETOOTH_CONNECT: 'android.permission.BLUETOOTH_CONNECT',
    },
    RESULTS: {
      GRANTED: 'granted',
      DENIED: 'denied',
    },
  },
}));

describe('PulseBleClient', () => {
  let bleManager: jest.Mocked<BleManager>;
  let client: PulseBleClient;

  beforeEach(() => {
    bleManager = {
      state: jest.fn(),
      startDeviceScan: jest.fn(),
      stopDeviceScan: jest.fn(),
      onStateChange: jest.fn(),
      onDeviceDisconnected: jest.fn(),
    } as any;

    client = new PulseBleClient(bleManager);
    jest.clearAllMocks();
  });

  describe('ensureBluetoothReady', () => {
    it('should succeed when bluetooth is powered on and permission granted', async () => {
      jest.spyOn(client as any, 'requestBluetoothPermission').mockResolvedValue(true);
      bleManager.state.mockResolvedValue(State.PoweredOn);

      await client.ensureBluetoothReady();

      expect(bleManager.state).toHaveBeenCalledTimes(1);
    });

    it('should throw error when permission is denied', async () => {
      jest.spyOn(client as any, 'requestBluetoothPermission').mockResolvedValue(false);

      await expect(client.ensureBluetoothReady()).rejects.toThrow('Bluetooth permission denied');
    });

    it('should throw error when bluetooth is not powered on', async () => {
      jest.spyOn(client as any, 'requestBluetoothPermission').mockResolvedValue(true);
      bleManager.state.mockResolvedValue(State.PoweredOff);

      await expect(client.ensureBluetoothReady()).rejects.toThrow(/Bluetooth is/);
    });
  });

  describe('scan', () => {
    it('should find and return device when device name matches', async () => {
      const mockDevice: Device = {
        id: 'test-device-id',
        name: DEVICE_NAME,
        localName: undefined,
        isConnectable: true,
      } as any;

      bleManager.startDeviceScan.mockImplementation(async (_, __, listener) => {
        listener(null, mockDevice);
      });

      const result = await client.scan();

      expect(result).toBe(mockDevice);
      expect(bleManager.stopDeviceScan).toHaveBeenCalledTimes(2);
    });

    it('should find device by localName if name is not available', async () => {
      const mockDevice: Device = {
        id: 'test-device-id',
        name: undefined,
        localName: DEVICE_NAME,
        isConnectable: true,
      } as any;

      bleManager.startDeviceScan.mockImplementation(async (_, __, listener) => {
        listener(null, mockDevice);
      });

      const result = await client.scan();

      expect(result).toBe(mockDevice);
      expect(result.localName).toBe(DEVICE_NAME);
    });

    it('should timeout if device is not found', async () => {
      jest.useFakeTimers();
      bleManager.startDeviceScan.mockImplementation(async () => {});

      const scanPromise = client.scan();

      jest.advanceTimersByTime(SCAN_TIMEOUT_MS);

      await expect(scanPromise).rejects.toThrow(`${DEVICE_NAME} was not found`);

      jest.useRealTimers();
    });

    it('should reject on scan error', async () => {
      const scanError = new Error('Scan failed');
      bleManager.startDeviceScan.mockImplementation(async (_, __, listener) => {
        listener(scanError as BleError, null);
      });

      await expect(client.scan()).rejects.toThrow(/Scan error/);
    });

    it('should only settle once', async () => {
      jest.useFakeTimers();
      const mockDevice: Device = {
        id: 'test-device-id',
        name: DEVICE_NAME,
      } as any;

      let scanCallback: any;
      bleManager.startDeviceScan.mockImplementation(async (_, __, callback) => {
        scanCallback = callback;
      });

      const scanPromise = client.scan();

      scanCallback(null, mockDevice);
      scanCallback(null, mockDevice);

      const result = await scanPromise;
      expect(result).toBe(mockDevice);

      jest.useRealTimers();
    });
  });

  describe('connect', () => {
    it('should connect to device and discover services', async () => {
      const mockDevice: Device = {
        id: 'test-device-id',
        connect: jest.fn(),
      } as any;

      const connectedDevice: Device = {
        id: 'test-device-id',
        discoverAllServicesAndCharacteristics: jest.fn(),
      } as any;

      const discoveredDevice: Device = {
        id: 'test-device-id',
      } as any;

      (mockDevice.connect as jest.Mock).mockResolvedValue(connectedDevice);
      (connectedDevice.discoverAllServicesAndCharacteristics as jest.Mock).mockResolvedValue(discoveredDevice);

      const result = await client.connect(mockDevice);

      expect(mockDevice.connect).toHaveBeenCalled();
      expect(connectedDevice.discoverAllServicesAndCharacteristics).toHaveBeenCalled();
      expect(result).toBe(discoveredDevice);
    });

    it('should handle connection failure', async () => {
      const mockDevice: Device = {
        id: 'test-device-id',
        connect: jest.fn().mockRejectedValue(new Error('Connection failed')),
      } as any;

      await expect(client.connect(mockDevice)).rejects.toThrow('Connection failed');
    });
  });

  describe('monitor', () => {
    it('should call onSuccess with parsed measurement', () => {
      const mockDevice: Device = {
        monitorCharacteristicForService: jest.fn(),
      } as any;

      const onError = jest.fn();
      const onSuccess = jest.fn();

      const mockPayload = { hr: 75, spo2: 98 };
      const encodedValue = Buffer.from(JSON.stringify(mockPayload)).toString('base64');

      let characteristicCallback: any;
      (mockDevice.monitorCharacteristicForService as jest.Mock).mockImplementation((_, __, callback) => {
        characteristicCallback = callback;
        return { remove: jest.fn() } as any;
      });

      client.monitor(mockDevice, onError, onSuccess);

      characteristicCallback(null, { value: encodedValue });

      expect(onSuccess).toHaveBeenCalledWith({
        heartRate: 75,
        spo2: 98,
      });
      expect(onError).not.toHaveBeenCalled();
    });

    it('should call onError when BLE error occurs', () => {
      const mockDevice: Device = {
        monitorCharacteristicForService: jest.fn(),
      } as any;

      const onError = jest.fn();
      const onSuccess = jest.fn();

      let characteristicCallback: any;
      (mockDevice.monitorCharacteristicForService as jest.Mock).mockImplementation((_, __, callback) => {
        characteristicCallback = callback;
        return { remove: jest.fn() } as any;
      });

      client.monitor(mockDevice, onError, onSuccess);

      const bleError = { message: 'BLE read error' };
      characteristicCallback(bleError, null);

      expect(onError).toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
    });
  });

  describe('onDisconnected', () => {
    it('should set up disconnect callback', () => {
      const mockDevice: Device = {
        id: 'test-device-id',
      } as any;

      const mockSubscription = { remove: jest.fn() } as any;
      bleManager.onDeviceDisconnected.mockReturnValue(mockSubscription);

      const callback = jest.fn();
      client.onDisconnected(mockDevice, callback);

      expect(bleManager.onDeviceDisconnected).toHaveBeenCalledWith('test-device-id', expect.any(Function));
    });

    it('should handle disconnect event with error', () => {
      const mockDevice: Device = {
        id: 'test-device-id',
      } as any;

      let disconnectCallback: any;
      bleManager.onDeviceDisconnected.mockImplementation((__, callback) => {
        disconnectCallback = callback;
        return { remove: jest.fn() } as any;
      });

      const callback = jest.fn();
      client.onDisconnected(mockDevice, callback);

      const bleError = { message: 'Disconnected' };
      disconnectCallback(bleError);

      expect(callback).toHaveBeenCalledWith(expect.objectContaining({ message: 'Disconnected' }));
    });

    it('should handle clean disconnect', () => {
      const mockDevice: Device = {
        id: 'test-device-id',
      } as any;

      let disconnectCallback: any;
      bleManager.onDeviceDisconnected.mockImplementation((__, callback) => {
        disconnectCallback = callback;
        return { remove: jest.fn() } as any;
      });

      const callback = jest.fn();
      client.onDisconnected(mockDevice, callback);

      disconnectCallback(null);

      expect(callback).toHaveBeenCalledWith(null);
    });
  });

  describe('dispose', () => {
    it('should clean up all resources', () => {
      const mockSubscription = { remove: jest.fn() };

      const mockDevice: Device = {
        monitorCharacteristicForService: jest.fn(),
      } as any;
      (mockDevice.monitorCharacteristicForService as jest.Mock).mockReturnValue(mockSubscription);

      const onError = jest.fn();
      const onSuccess = jest.fn();
      client.monitor(mockDevice, onError, onSuccess);

      client.dispose();

      expect(bleManager.stopDeviceScan).toHaveBeenCalled();
      expect(mockSubscription.remove).toHaveBeenCalled();
    });

    it('should be idempotent', () => {
      client.dispose();
      client.dispose();

      expect(bleManager.stopDeviceScan).toHaveBeenCalledTimes(2);
    });
  });
});


