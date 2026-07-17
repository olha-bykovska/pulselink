export enum State {
  Unknown = 'Unknown',
  Resetting = 'Resetting',
  Unsupported = 'Unsupported',
  Unauthorized = 'Unauthorized',
  PoweredOff = 'PoweredOff',
  PoweredOn = 'PoweredOn',
}

export class BleManager {
  state = jest.fn().mockResolvedValue(State.PoweredOn);

  onStateChange = jest.fn((callback: (state: State) => void) => {
    callback(State.PoweredOn);

    return {
      remove: jest.fn(),
    };
  });

  stopDeviceScan = jest.fn();
}

export class Device {}
