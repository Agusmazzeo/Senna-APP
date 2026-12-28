import React, { useEffect, useState } from 'react';
import { Modal, StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useDeviceOrientation } from '@features/recording/hooks/useDeviceOrientation';
import { SpinViewer } from './SpinViewer';

/** The 360 view over the whole screen, to be watched with the phone held sideways. */
export function SpinViewerFullscreen({ urls, onClose }: { urls: string[]; onClose: () => void }) {
  const orientation = useDeviceOrientation();
  const [rotation, setRotation] = useState<90 | -90>(90);

  // Follows the side the phone is tilted to (same angles as the record screen).
  // Held upright or flat, it keeps the last one.
  useEffect(() => {
    if (orientation !== 'portrait') setRotation(orientation === 'landscape-left' ? -90 : 90);
  }, [orientation]);

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <StatusBar hidden />
      {/* A Modal is its own window on Android, so gestures need a root of their own */}
      <GestureHandlerRootView style={styles.root}>
        <SpinViewer urls={urls} rotation={rotation} onClose={onClose} />
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
});
