import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { useVideoUploadActivity, useVideoUploadStore, type VideoUploadEntry } from '@store/videoUploadStore';
import { VideoUploadLabel } from '../VideoUploadLabel';
import { VideoUploadPanel } from '../VideoUploadPanel';

// The @shared/ui barrel pulls in native modules; these only need the tokens
jest.mock('@shared/ui', () => jest.requireActual('../../../../shared/ui/tokens'));

const entry = (changes: Partial<VideoUploadEntry> = {}): VideoUploadEntry => ({
  vehicleId: 'car',
  videoPath: 'recordings/a.mp4',
  sensorLogPath: null,
  durationSeconds: 39,
  state: 'queued',
  videoId: null,
  errorMessage: null,
  ...changes,
});
const onCancel = jest.fn();
const onRetry = jest.fn();
const onDelete = jest.fn();
const panel = (changes: Partial<VideoUploadEntry>) => render(
  <VideoUploadPanel entry={entry(changes)} onCancel={onCancel} onRetry={onRetry} onDelete={onDelete} />,
);

beforeEach(() => {
  jest.clearAllMocks();
  useVideoUploadActivity.setState({ progress: 0.42 });
});

describe('VideoUploadPanel', () => {
  it('shows a queued video with cancel', () => {
    const view = panel({ state: 'queued' });
    view.getByText('En cola');
    fireEvent.press(view.getByText('Cancelar'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it.each(['uploading', 'confirming'] as const)('shows progress and cancel while %s', (state) => {
    const view = panel({ state });
    view.getByText('Subiendo video · 42%');
    expect(view.getByRole('progressbar').props.accessibilityValue.now).toBe(42);
    fireEvent.press(view.getByText('Cancelar'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('shows why it failed, with retry and delete', () => {
    const view = panel({ state: 'failed', errorMessage: 'No se encontró el vehículo.' });
    view.getByText('No se encontró el vehículo.');
    expect(view.queryByText('Cancelar')).toBeNull();
    fireEvent.press(view.getByText('Reintentar'));
    fireEvent.press(view.getByText('Eliminar grabación'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});

it('VideoUploadLabel follows the state of its vehicle', () => {
  useVideoUploadStore.setState({ entries: [] });
  const view = render(<VideoUploadLabel vehicleId="car" />);
  expect(view.toJSON()).toBeNull();
  const show = (changes: Partial<VideoUploadEntry>) =>
    act(() => { useVideoUploadStore.setState({ entries: [entry(changes)] }); });
  show({ state: 'queued' });
  view.getByText('En cola');
  show({ state: 'uploading' });
  view.getByText('Subiendo 42%');
  show({ state: 'failed' });
  view.getByText('Error al subir');
  show({ vehicleId: 'other' });
  expect(view.toJSON()).toBeNull();
});
