import { useSharedValue, runOnJS } from 'react-native-reanimated';
import { Gesture } from 'react-native-gesture-handler';
import type { CameraDevice } from 'react-native-vision-camera';
import type { SharedValue } from 'react-native-reanimated';

export function usePinchZoom(
  device: CameraDevice | undefined,
  initialZoom: number,
  onZoomEnd: (zoom: number) => void,
): {
  zoom: SharedValue<number>;
  gesture: ReturnType<typeof Gesture.Pinch>;
} {
  const zoom = useSharedValue(initialZoom);
  const startZoom = useSharedValue(initialZoom);

  const minZoom = device?.minZoom ?? 1;
  const maxZoom = Math.min(device?.maxZoom ?? 10, 10); // cap at 10x for usability

  const gesture = Gesture.Pinch()
    .onStart(() => {
      startZoom.value = zoom.value;
    })
    .onUpdate((e) => {
      zoom.value = Math.min(
        Math.max(startZoom.value * e.scale, minZoom),
        maxZoom,
      );
    })
    .onEnd(() => {
      runOnJS(onZoomEnd)(zoom.value);
    });

  return { zoom, gesture };
}
