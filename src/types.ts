export type ConnectionStatus =
  | 'idle'
  | 'scanning'
  | 'deviceFound'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'error';

export type PulseMeasurement = {
  heartRate: number;
  spo2: number;
};

export type PulsePayload = {
  hr: unknown;
  spo2: unknown;
};

export class MeasurementError extends Error {}
