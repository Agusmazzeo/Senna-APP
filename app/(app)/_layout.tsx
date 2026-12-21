import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="menu" />
      <Stack.Screen name="record" options={{ animation: 'fade' }} />
      <Stack.Screen name="review" />
      <Stack.Screen name="preview" options={{ animation: 'fade' }} />
      <Stack.Screen name="create-vehicle" />
      <Stack.Screen name="vehicle-scan" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="vehicle-manual" />
      <Stack.Screen name="vehicle-confirm" />
      <Stack.Screen name="vehicle-capture-choice" />
      <Stack.Screen name="photo-shotlist" />
      <Stack.Screen name="vehicle-detail" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="api-settings" />
      <Stack.Screen name="photo-capture" />
      <Stack.Screen name="session-review" />
      <Stack.Screen name="session-upload" options={{ gestureEnabled: false }} />
      <Stack.Screen name="session-summary" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
