import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import {
  requestRequiredPermissions,
  checkRequiredPermissions,
  type PermissionStatus,
} from '@shared/native-config/permissions';
import { CameraScreen } from './CameraScreen';

type PermissionState = 'checking' | 'granted' | 'denied';
type DeniedPermission = 'camera' | 'mediaLibrary' | 'camera-and-library' | null;

export function PermissionGate({ children }: { children?: React.ReactNode }) {
  const [state, setState] = useState<PermissionState>('checking');
  const [deniedPermission, setDeniedPermission] = useState<DeniedPermission>(null);

  useEffect(() => {
    checkRequiredPermissions()
      .then((status) => {
        if (status.allGranted) {
          setState('granted');
          return;
        }
        return requestRequiredPermissions().then((result) => {
          if (result.allGranted) {
            setState('granted');
          } else {
            setState('denied');
            if (!result.camera && !result.mediaLibrary) {
              setDeniedPermission('camera-and-library');
            } else if (!result.camera) {
              setDeniedPermission('camera');
            } else if (!result.mediaLibrary) {
              setDeniedPermission('mediaLibrary');
            }
          }
        });
      })
      .catch(() => {
        setState('denied');
        setDeniedPermission('camera-and-library');
      });
  }, []);

  if (state === 'checking') {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>Requesting permissions…</Text>
      </View>
    );
  }

  if (state === 'denied') {
    const getPermissionMessage = () => {
      switch (deniedPermission) {
        case 'camera':
          return 'Senna needs camera access to capture vehicle photographs.';
        case 'mediaLibrary':
          return 'Senna needs photo library access to store vehicle images.';
        case 'camera-and-library':
          return 'Senna needs camera and photo library access to capture vehicle photographs.';
        default:
          return 'Senna needs camera and photo library access to capture vehicle photographs.';
      }
    };

    const getPermissionTitle = () => {
      switch (deniedPermission) {
        case 'camera':
          return 'Camera Access Required';
        case 'mediaLibrary':
          return 'Photo Library Access Required';
        case 'camera-and-library':
          return 'Camera & Photo Library Access Required';
        default:
          return 'Camera Access Required';
      }
    };

    return (
      <View style={styles.container}>
        <Text style={styles.title}>{getPermissionTitle()}</Text>
        <Text style={styles.text}>{getPermissionMessage()}</Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => Linking.openSettings()}
        >
          <Text style={styles.buttonText}>Open Settings</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return children != null ? <>{children}</> : <CameraScreen />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  title: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 12 },
  text: { color: '#aaa', fontSize: 15, textAlign: 'center', marginBottom: 24 },
  button: {
    backgroundColor: '#fff',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: { color: '#000', fontWeight: '700', fontSize: 16 },
});
