import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  ConnectionStatus,
  MeasurementError,
  PulseMeasurement,
} from '../types.ts';
import { Device, State } from 'react-native-ble-plx';
import { bleManager } from '../ble/bleManager.ts';
import { PulseBleClient } from '../ble/PulseBleClient.ts';
import { BluetoothProblem } from "../components/BluetoothProblem.tsx";

type AppState = {
  bluetoothState: State | null;
  connectionStatus: ConnectionStatus;
  device: Device | null;
  errorMessage: string | null;
  measurement: PulseMeasurement;
};
export const MainScreen = () => {
  const [appState, setAppState] = useState<AppState>({
    bluetoothState: null,
    connectionStatus: 'idle',
    device: null,
    errorMessage: null,
    measurement: {heartRate: -1, spo2: -1},
  });
  const bleClient = useMemo(() => new PulseBleClient(bleManager), []);

  /**
   * Searches for the device.
   */
  const searchForDevice = async function() {
    try {
      await bleClient.ensureBluetoothReady();
      setAppState(prevState => ({
        ...prevState,
        connectionStatus: 'scanning',
        device: null,
        errorMessage: null,
        measurement: {heartRate: -1, spo2: -1},
      }));
      const device = await bleClient.scan();
      setAppState(prevState => ({
        ...prevState,
        connectionStatus: 'deviceFound',
        device,
        errorMessage: null,
      }));
    } catch (error: unknown) {
      setAppState(prevState => ({
        ...prevState,
        connectionStatus: 'error',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      }));
    }
  };

  /**
   * Connects to the device and starts monitoring heart rate and SpO2.
   */
  const connect = async () => {
    const {device} = appState;

    if (!device) {
      setAppState(prev => ({
        ...prev,
        connectionStatus: 'error',
        errorMessage: 'Device not found',
      }));
      return;
    }

    setAppState(prev => ({
      ...prev,
      connectionStatus: 'connecting',
      errorMessage: null,
    }));

    try {
      const connectedDevice = await bleClient.connect(device);

      setAppState(prev => ({
        ...prev,
        connectionStatus: 'connected',
        device: connectedDevice,
        errorMessage: null,
        measurement: {heartRate: -1, spo2: -1},
      }));

      bleClient.onDisconnected(connectedDevice, error => {
        setAppState(prev => ({
          ...prev,
          connectionStatus: 'disconnected',
          device: null,
          measurement: {heartRate: -1, spo2: -1},
          errorMessage: error?.message ?? null,
        }));
      });

      bleClient.monitor(
          connectedDevice,
          error => {
            if (!(error instanceof MeasurementError)) {
              setAppState(prev => ({
                ...prev,
                connectionStatus: 'error',
                errorMessage: error.message,
              }));
            }
          },
          measurement => {
            setAppState(prev => ({
              ...prev,
              measurement,
            }));
          },
      );
    } catch (error: unknown) {
      setAppState(prev => ({
        ...prev,
        connectionStatus: 'error',
        errorMessage:
            error instanceof Error ? error.message : 'Connection failed',
      }));
    }
  };

  useEffect(() => {
    const subscription = bleManager.onStateChange(state => {
      setAppState(prevState => ({
        ...prevState,
        bluetoothState: state
      }));
    }, true);

    return () => {
      subscription.remove();
      bleClient.dispose();
    };
  }, [bleClient]);

  if (appState.bluetoothState !== State.PoweredOn) {
    return <BluetoothProblem bluetoothState={appState.bluetoothState} />;
  }

  const showSearch = ['idle', 'error', 'disconnected'].includes(
    appState.connectionStatus,
  );
  const {heartRate, spo2} = appState.measurement;
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Device, measuring pulse and spo2</Text>
      <Text style={styles.text}>
        Pulselink status: {appState.connectionStatus}
      </Text>
      <Text style={styles.text}>
        Bluetooth status: {appState.bluetoothState ?? 'Checking...'}
      </Text>
      {showSearch && (
        <Pressable onPress={searchForDevice} style={styles.button}>
          <Text style={styles.buttonText}>Search for TestPulse device</Text>
        </Pressable>
      )}
      {appState.connectionStatus === 'scanning' && (
        <Text style={styles.text}>Scanning...</Text>
      )}
      {appState.connectionStatus === 'error' ? (
        <Text style={styles.errorText}>
          {appState.errorMessage
            ? appState.errorMessage
            : 'Make sure TestPulse is powered on and nearby'}
        </Text>
      ) : null}
      {appState.connectionStatus === 'deviceFound' && (
        <View>
          <Text style={styles.text}>Device found!</Text>
          <Pressable onPress={connect} style={styles.button}>
            <Text style={styles.buttonText}>Connect</Text>
          </Pressable>
        </View>
      )}
      {appState.connectionStatus === 'connecting' && (
        <Text style={styles.text}>Connecting...</Text>
      )}
      {appState.connectionStatus === 'disconnected' && (
        <Text style={styles.text}>Device disconnected</Text>
      )}
      {appState.connectionStatus === 'connected' && (
        <View>
          <Text style={styles.text}>Device is connected</Text>
          {heartRate < 0 && spo2 < 0 ? (
            <Text style={styles.text}>
              Put your finger on the sensor and wait
            </Text>
          ) : (
            <View>
              <Text style={styles.text}>Heart rate: {heartRate > 0 ? heartRate : 'Checking...'}</Text>
              <Text style={styles.text}>SPO2: {spo2 > 0 ? spo2 : 'Checking...'}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'black',
    padding: 16,
    margin: 16,
    borderRadius: 4,
  },
  button: {
    padding: 16,
    borderWidth: 1,
    borderColor: 'black',
    borderRadius: 4,
    marginBottom: 8,
    alignItems: 'center',
    alignSelf: 'center',
  },
  buttonText: {
    fontSize: 16,
  },
  errorText: {
    fontSize: 16,
    marginBottom: 8,
    color: 'red',
  },
  heading: {
    fontSize: 24,
    marginBottom: 16,
    alignSelf: 'center',
    fontWeight: 'bold',
  },
  text: {
    fontSize: 16,
    marginBottom: 8,
  },
});
