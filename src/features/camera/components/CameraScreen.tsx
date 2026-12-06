import React, { useRef, useState } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Camera } from 'react-native-vision-camera';
import { useCameraDevice } from '../hooks/useCameraDevice';
import { useCameraFormat } from '../hooks/useCameraFormat';
import { useHorizonLevel } from '../hooks/useHorizonLevel';
import { useCameraStore } from '@store/index';
import { VehicleOverlay } from '@features/vehicle-guides/components/VehicleOverlay';
import { VEHICLE_GUIDES } from '@features/vehicle-guides/data/angles';
import type { VehicleGuide } from '@features/vehicle-guides';

export function CameraScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice();
  const format = useCameraFormat(device);
  const flashMode = useCameraStore((s) => s.flashMode);
  const { pitch, roll } = useHorizonLevel();

  const [activeGuide] = useState<VehicleGuide>(VEHICLE_GUIDES['front-34']!);

  if (device == null) {
    return (
      <View style={styles.container}>
        <Text style={styles.error}>No camera device found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        {...(format != null && { format })}
        isActive={true}
        photo={true}
        torch={flashMode === 'on' ? 'on' : 'off'}
        enableZoomGesture={false}
      />
      <VehicleOverlay guide={activeGuide} pitch={pitch} roll={roll} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  error: { color: '#fff', textAlign: 'center', marginTop: 100 },
});
