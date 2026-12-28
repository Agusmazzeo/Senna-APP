import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { GestureHandlerRootView, State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { SpinViewer } from '../SpinViewer';

// The @shared/ui barrel pulls in native modules; the viewer only needs the tokens
jest.mock('@shared/ui', () => jest.requireActual('../../../../shared/ui/tokens'));
jest.mock('expo-image', () => {
  const Image = (p: { source: { uri: string } }) => {
    const { Text } = require('react-native');
    return require('react').createElement(Text, null, p.source.uri);
  };
  Image.prefetch = jest.fn(() => Promise.resolve(true));
  return { Image };
});

const URLS = Array.from({ length: 64 }, (_, i) => `frame-${i}`);
const tick = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

async function renderSpinning() {
  const view = render(<GestureHandlerRootView><SpinViewer urls={URLS} /></GestureHandlerRootView>);
  fireEvent(view.getByLabelText('Vista 360 del vehículo'), 'layout', { nativeEvent: { layout: { width: 360 } } });
  await tick(10);
  await tick(600);
  return view;
}

const shownFrame = (view: ReturnType<typeof render>) => view.getByText(/^frame-/).props.children as string;

it('keeps spinning when a touch does not become a drag', async () => {
  const view = await renderSpinning();
  const before = shownFrame(view);
  // Finger down only: fireGestureHandler always inserts an activation, so call the callback directly
  const pan = getByGestureTestId('spin-pan') as unknown as { handlers: { onBegin?: () => void } };
  act(() => { pan.handlers.onBegin?.(); });
  await tick(300);
  expect(shownFrame(view)).not.toBe(before);
  view.getByText('Desliza para girar');
});

it('drags from the frame shown when the pan activates', async () => {
  const view = await renderSpinning();
  const before = shownFrame(view);
  act(() => {
    fireGestureHandler(getByGestureTestId('spin-pan'), [
      { state: State.BEGAN, translationX: 0 },
      { state: State.ACTIVE, translationX: 10 },
      { state: State.ACTIVE, translationX: 10 },
      { state: State.END, translationX: 10 },
    ]);
  });
  await tick(300);
  expect(shownFrame(view)).toBe(before);
  expect(view.queryByText('Desliza para girar')).toBeNull();
});

it('turns by the distance dragged after activation', async () => {
  const view = await renderSpinning();
  const start = Number(shownFrame(view).split('-')[1]);
  act(() => {
    fireGestureHandler(getByGestureTestId('spin-pan'), [
      { state: State.BEGAN, translationX: 0 },
      { state: State.ACTIVE, translationX: 10 },
      { state: State.ACTIVE, translationX: 100 },
      { state: State.END, translationX: 100 },
    ]);
  });
  await tick(300);
  expect(shownFrame(view)).toBe(`frame-${(start + 16) % 64}`);
});

it.each([
  [90, 100, 16],
  [-90, -100, 16],
] as const)('sideways (%i°), turns with the drag along the screen vertical', async (rotation, to, turned) => {
  const view = render(<GestureHandlerRootView><SpinViewer urls={URLS} rotation={rotation} /></GestureHandlerRootView>);
  fireEvent(view.getByLabelText('Vista 360 del vehículo'), 'layout', {
    nativeEvent: { layout: { width: 200, height: 360 } },
  });
  await tick(10);
  await tick(600);
  const start = Number(shownFrame(view).split('-')[1]);
  act(() => {
    fireGestureHandler(getByGestureTestId('spin-pan'), [
      { state: State.BEGAN, translationY: 0 },
      { state: State.ACTIVE, translationY: to / 10 },
      { state: State.ACTIVE, translationY: to },
      { state: State.END, translationY: to },
    ]);
  });
  await tick(300);
  expect(shownFrame(view)).toBe(`frame-${(start + turned) % 64}`);
});

it('offers a close button when given onClose', () => {
  const onClose = jest.fn();
  const view = render(<GestureHandlerRootView><SpinViewer urls={URLS} rotation={90} onClose={onClose} /></GestureHandlerRootView>);
  fireEvent.press(view.getByLabelText('Cerrar vista 360'));
  expect(onClose).toHaveBeenCalled();
});

it('offers a full-screen button when given onExpand', () => {
  const onExpand = jest.fn();
  const view = render(<GestureHandlerRootView><SpinViewer urls={URLS} onExpand={onExpand} /></GestureHandlerRootView>);
  fireEvent.press(view.getByLabelText('Pantalla completa'));
  expect(onExpand).toHaveBeenCalled();
});

const pinchBy = (scale: number) => act(() => {
  fireGestureHandler(getByGestureTestId('spin-pinch'), [
    { state: State.BEGAN, scale: 1 },
    { state: State.ACTIVE, scale: 1 },
    { state: State.ACTIVE, scale },
    { state: State.END, scale },
  ]);
});
const dragBy = (to: number) => act(() => {
  fireGestureHandler(getByGestureTestId('spin-pan'), [
    { state: State.BEGAN, translationX: 0 },
    { state: State.ACTIVE, translationX: 0 },
    { state: State.ACTIVE, translationX: to },
    { state: State.END, translationX: to },
  ]);
});
const transform = (view: ReturnType<typeof render>) => view.getByTestId('spin-zoom').props.style[1].transform;

it('pinches to zoom, then drags move the picture instead of turning', async () => {
  const view = await renderSpinning();
  await act(async () => { pinchBy(2); });
  const before = shownFrame(view);
  await act(async () => { dragBy(100); });
  await tick(300);
  expect(shownFrame(view)).toBe(before);
  expect(transform(view)).toEqual([{ translateX: 100 }, { translateY: 0 }, { scale: 2 }]);
});

it('turns again once pinched back out', async () => {
  const view = await renderSpinning();
  await act(async () => { pinchBy(2); });
  await act(async () => { pinchBy(0.5); });
  const start = Number(shownFrame(view).split('-')[1]);
  await act(async () => { dragBy(90); });
  expect(shownFrame(view)).toBe(`frame-${(start + 16) % 64}`);
});
