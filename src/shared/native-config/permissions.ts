import { Camera } from 'react-native-vision-camera';
import * as MediaLibrary from 'expo-media-library';
import * as Location from 'expo-location';

export interface PermissionStatus {
  camera: boolean;
  mediaLibrary: boolean;
  location: boolean;
  allGranted: boolean;
}

export async function requestRequiredPermissions(): Promise<PermissionStatus> {
  // Android can only show one system dialog at a time — request sequentially.
  const cameraResult = await Camera.requestCameraPermission();
  const mediaResult = await MediaLibrary.requestPermissionsAsync();
  const locationResult = await Location.requestForegroundPermissionsAsync();

  const camera = cameraResult === 'granted';
  const mediaLibrary = mediaResult.granted;
  const location = locationResult.granted;

  return {
    camera,
    mediaLibrary,
    location,
    allGranted: camera && mediaLibrary,
  };
}

export async function checkRequiredPermissions(): Promise<PermissionStatus> {
  const [cameraPermission, mediaPermission, locationPermission] = await Promise.all([
    Camera.getCameraPermissionStatus(),
    MediaLibrary.getPermissionsAsync(),
    Location.getForegroundPermissionsAsync(),
  ]);

  const camera = cameraPermission === 'granted';
  const mediaLibrary = mediaPermission.granted;
  const location = locationPermission.granted;

  return {
    camera,
    mediaLibrary,
    location,
    allGranted: camera && mediaLibrary,
  };
}
