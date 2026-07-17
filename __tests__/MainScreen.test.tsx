import React from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Device } from 'react-native-ble-plx';

import { MainScreen } from '../src/screens/MainScreen';
import { PulseBleClient } from '../src/ble/PulseBleClient';

jest.mock('../src/ble/bleManager', () => ({
  bleManager: {
    onStateChange: jest.fn((callback: (state: string) => void) => {
      callback('PoweredOn');

      return {
        remove: jest.fn(),
      };
    }),
  },
}));

jest.mock('../src/ble/PulseBleClient', () => ({
  PulseBleClient: jest.fn().mockImplementation(() => ({
    ensureBluetoothReady: jest.fn(),
    scan: jest.fn(),
    connect: jest.fn(),
    onDisconnected: jest.fn(),
    monitor: jest.fn(),
    dispose: jest.fn(),
  })),
}));

type PulseBleClientMock = {
  ensureBluetoothReady: jest.Mock;
  scan: jest.Mock;
  connect: jest.Mock;
  onDisconnected: jest.Mock;
  monitor: jest.Mock;
  dispose: jest.Mock;
};

const getBleClientMock = (): PulseBleClientMock => {
  const mockedConstructor = PulseBleClient as jest.MockedClass<
    typeof PulseBleClient
  >;

  const lastResult = mockedConstructor.mock.results.at(-1);

  if (!lastResult?.value) {
    throw new Error('PulseBleClient has not been created');
  }

  return lastResult.value as PulseBleClientMock;
};

const testDevice = {
  id: 'test-device-id',
  name: 'TestPulse',
} as Device;

describe('MainScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the search button when Bluetooth is powered on', async () => {
    await render(<MainScreen />);

    expect(
      await screen.findByText('Search for TestPulse device'),
    ).toBeVisible();

    expect(screen.getByText('Pulselink status: idle')).toBeVisible();

    expect(screen.getByText('Bluetooth status: PoweredOn')).toBeVisible();
  });

  it('shows the Connect button after finding TestPulse', async () => {
    await render(<MainScreen />);

    const bleClient = getBleClientMock();

    bleClient.ensureBluetoothReady.mockResolvedValue(undefined);
    bleClient.scan.mockResolvedValue(testDevice);

    await fireEvent.press(screen.getByText('Search for TestPulse device'));

    await waitFor(() => {
      expect(bleClient.ensureBluetoothReady).toHaveBeenCalledTimes(1);
      expect(bleClient.scan).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText('Device found!')).toBeVisible();

    expect(screen.getByText('Connect')).toBeVisible();
    expect(screen.getByText('Pulselink status: deviceFound')).toBeVisible();
  });

  it('shows pulse and SpO2 after connecting and receiving a measurement', async () => {
    await render(<MainScreen />);

    const bleClient = getBleClientMock();

    bleClient.ensureBluetoothReady.mockResolvedValue(undefined);
    bleClient.scan.mockResolvedValue(testDevice);
    bleClient.connect.mockResolvedValue(testDevice);

    bleClient.onDisconnected.mockImplementation(() => {});

    bleClient.monitor.mockImplementation(
      (
        _device: Device,
        _onError: (error: Error) => void,
        onSuccess: (measurement: { heartRate: number; spo2: number }) => void,
      ) => {
        onSuccess({
          heartRate: 72,
          spo2: 98,
        });
      },
    );

    await fireEvent.press(screen.getByText('Search for TestPulse device'));

    const connectButton = await screen.findByText('Connect');
    await fireEvent.press(connectButton);

    await waitFor(() => {
      expect(bleClient.connect).toHaveBeenCalledWith(testDevice);
      expect(bleClient.monitor).toHaveBeenCalled();
    });

    expect(await screen.findByText('Device is connected')).toBeVisible();

    expect(screen.getByText('Heart rate: 72')).toBeVisible();
    expect(screen.getByText('SPO2: 98')).toBeVisible();
  });

  it('shows an error when scanning fails', async () => {
    await render(<MainScreen />);

    const bleClient = getBleClientMock();

    bleClient.ensureBluetoothReady.mockResolvedValue(undefined);
    bleClient.scan.mockRejectedValue(new Error('TestPulse was not found'));

    await fireEvent.press(screen.getByText('Search for TestPulse device'));

    expect(await screen.findByText('TestPulse was not found')).toBeVisible();

    expect(screen.getByText('Pulselink status: error')).toBeVisible();
  });
});
