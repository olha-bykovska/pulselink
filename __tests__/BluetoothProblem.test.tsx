import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { BluetoothProblem } from '../src/components/BluetoothProblem';
import { State } from 'react-native-ble-plx';

describe('BluetoothProblem', () => {
  it('should render checking message when state is null', async () => {
    await render(<BluetoothProblem bluetoothState={null} />);
    expect(screen.getByText('Checking Bluetooth...')).toBeVisible();
  });

  it('should render checking message when state is Unknown', async () => {
    await render(<BluetoothProblem bluetoothState={State.Unknown} />);
    expect(screen.getByText('Checking Bluetooth...')).toBeVisible();
  });

  it('should render checking message when state is Resetting', async () => {
    await render(<BluetoothProblem bluetoothState={State.Resetting} />);
    expect(screen.getByText('Checking Bluetooth...')).toBeVisible();
  });

  it('should render turn on message when state is PoweredOff', async () => {
    await render(<BluetoothProblem bluetoothState={State.PoweredOff} />);
    expect(screen.getByText('Please turn Bluetooth on')).toBeVisible();
  });

  it('should render permission message when state is Unauthorized', async () => {
    await render(<BluetoothProblem bluetoothState={State.Unauthorized} />);
    expect(screen.getByText('Bluetooth permission is required')).toBeVisible();
  });

  it('should render unsupported message when state is Unsupported', async () => {
    await render(<BluetoothProblem bluetoothState={State.Unsupported} />);
    expect(
      screen.getByText('This device does not support Bluetooth LE'),
    ).toBeVisible();
  });
});
