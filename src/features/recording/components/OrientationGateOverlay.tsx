import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { FontFamily } from '@shared/ui/tokens';

interface Props {
  visible: boolean; // false -> fades out
}

export function OrientationGateOverlay({ visible }: Props) {
  const opacity = useSharedValue(visible ? 1 : 0);
  const phoneRotate = useSharedValue(0); // 0 deg (portrait) -> -90 deg (landscape), repeating

  useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, { duration: 250 });
  }, [visible, opacity]);

  useEffect(() => {
    phoneRotate.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 400 }),      // hold portrait
        withTiming(-90, { duration: 700 }),     // rotate to landscape
        withTiming(-90, { duration: 600 }),     // hold landscape
        withTiming(0, { duration: 100 }),       // snap back
      ),
      -1,
      false,
    );
  }, [phoneRotate]);

  const containerStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const phoneStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${phoneRotate.value}deg` }],
  }));

  if (!visible && opacity.value === 0) return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, containerStyle]} pointerEvents={visible ? 'auto' : 'none'}>
      <View style={styles.card}>
        {/* Phone icon -- View-based, no emoji */}
        <Animated.View style={[styles.phoneWrapper, phoneStyle]}>
          <View style={styles.phoneBody}>
            <View style={styles.phoneScreen} />
            <View style={styles.phoneHome} />
          </View>
        </Animated.View>

        <Text style={styles.headline}>Gira tu telefono horizontalmente</Text>
        <Text style={styles.sub}>
          La captura 360 requiere modo horizontal para encuadrar todo el vehiculo.
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    backgroundColor: 'rgba(11,15,23,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  card: {
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 40,
  },
  phoneWrapper: {
    width: 56,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneBody: {
    width: 42,
    height: 76,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#3B82F6',
    backgroundColor: 'rgba(59,130,246,0.1)',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  phoneScreen: {
    width: 28,
    height: 44,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  phoneHome: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  headline: {
    color: '#FFFFFF',
    fontFamily: FontFamily.sansSemiBold,
    fontSize: 18,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  sub: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: FontFamily.sans,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
