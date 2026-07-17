/**
 * @format
 */

import React from 'react';
import { render } from '@testing-library/react-native';
import App from '../App';

jest.mock('react-native-ble-plx');

describe('App', () => {
  it('renders correctly without errors', () => {
    expect(() => {
      render(<App />);
    }).not.toThrow();
  });

  it('should render without crashing', () => {
    const result = render(<App />);
    expect(result).toBeDefined();
  });

  it('should not throw console errors', () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(<App />);

    expect(consoleErrorSpy).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});
