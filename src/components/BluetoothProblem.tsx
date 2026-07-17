import { State } from 'react-native-ble-plx';
import { Text } from 'react-native';

/**
 * Component that displays a message based on the Bluetooth state.
 *
 * @param bluetoothState The current Bluetooth state.
 */
export const BluetoothProblem = (
  {bluetoothState}: {bluetoothState: State | null}
) => {
  switch (bluetoothState) {
    case null:
    case State.Unknown:
    case State.Resetting:
      return <Text>Checking Bluetooth...</Text>;
    case State.PoweredOff:
      return <Text>Please turn Bluetooth on</Text>;
    case State.Unauthorized:
      return <Text>Bluetooth permission is required</Text>;
    case State.Unsupported:
      return <Text>This device does not support Bluetooth LE</Text>;
    default:
      return null;
  }
}
