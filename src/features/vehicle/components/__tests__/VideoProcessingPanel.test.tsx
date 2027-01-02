import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { VideoProcessingPanel } from '../VideoProcessingPanel';

// The @shared/ui barrel pulls in native modules; the panel only needs the tokens
jest.mock('@shared/ui', () => jest.requireActual('../../../../shared/ui/tokens'));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: require('react-native').View },
  Easing: { linear: (t: number) => t },
  useSharedValue: (value: number) => ({ value }),
  useAnimatedStyle: (style: () => object) => style(),
  withTiming: (value: number) => value,
  withRepeat: (value: number) => value,
  cancelAnimation: () => {},
}));

const onStop = jest.fn();
const onRetry = jest.fn();

beforeEach(() => jest.clearAllMocks());

it('offers only to stop while processing is on time', () => {
  const view = render(<VideoProcessingPanel stuck={false} busy={null} onStop={onStop} onRetry={onRetry} />);
  view.getByText('Creando tu vista 360');
  expect(view.queryByText('Reintentar')).toBeNull();
  fireEvent.press(view.getByText('Detener procesamiento'));
  expect(onStop).toHaveBeenCalledTimes(1);
});

it('offers a retry once processing looks stuck', () => {
  const view = render(<VideoProcessingPanel stuck busy={null} onStop={onStop} onRetry={onRetry} />);
  view.getByText('Está tardando más de lo normal');
  fireEvent.press(view.getByText('Reintentar'));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

it('blocks both actions while a request is in flight', () => {
  const view = render(<VideoProcessingPanel stuck busy="stop" onStop={onStop} onRetry={onRetry} />);
  expect(view.queryByText('Detener procesamiento')).toBeNull();
  fireEvent.press(view.getByLabelText('Detener procesamiento'));
  fireEvent.press(view.getByText('Reintentar'));
  expect(onStop).not.toHaveBeenCalled();
  expect(onRetry).not.toHaveBeenCalled();
});
