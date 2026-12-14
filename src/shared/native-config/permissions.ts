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
  const [cameraPermission, mediaPermission, locationPermission] = await Promise.all([
    Camera.requestCameraPermission(),
    MediaLibrary.requestPermissionsAsync(),
    Location.requestForegroundPermissionsAsync(),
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
