import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useSennaFonts } from '@shared/ui/useSennaFonts';
import { cleanUpRecordingsOnce } from '@features/recording/services/recordingsCleanup';
import { startVideoUploadRunner } from '@features/recording/services/videoUploadRunner';
import { Colors } from '@shared/ui/tokens';

// Keep the splash screen visible while fonts load
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { fontsLoaded, fontError } = useSennaFonts();

  useEffect(() => {
    if (fontsLoaded || fontError != null) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    cleanUpRecordingsOnce();
    startVideoUploadRunner();
  }, []);

  // Throw so Expo error boundary catches it — avoids silent blank screen
  if (fontError != null) throw fontError;

  // Don't render anything until fonts are ready (splash still showing)
  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(app)" />
      </Stack>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.canvas },
});
