import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { Colors, FontFamily, Radius, Spacing, TextStyle } from '@shared/ui';

const ORBIT_MS = 1600;
const ORBIT_SIZE = 112;

export type ProcessingAction = 'submit' | 'stop' | 'retry';

interface Props {
  /** Processing has run long enough that a retry is offered */
  stuck: boolean;
  /** The request in flight, if any */
  busy: ProcessingAction | null;
  onStop: () => void;
  onRetry: () => void;
}

/** A car with an arc circling it. Loops: the API reports no percentage. */
function OrbitAnimation() {
  const turn = useSharedValue(0);

  useEffect(() => {
    turn.value = withRepeat(withTiming(360, { duration: ORBIT_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [turn]);

  const arcStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));

  return (
    <View
      style={styles.orbit}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.track} />
      <Animated.View style={[styles.arc, arcStyle]} />
      {/* Side view of a car */}
      <View style={styles.car}>
        <View style={styles.carRoof} />
        <View style={styles.carBody} />
        <View style={[styles.wheel, styles.wheelLeft]} />
        <View style={[styles.wheel, styles.wheelRight]} />
      </View>
    </View>
  );
}

export function VideoProcessingPanel({ stuck, busy, onStop, onRetry }: Props) {
  const disabled = busy != null;

  return (
    <View style={styles.panel}>
      <OrbitAnimation />
      <View style={styles.message} accessibilityLiveRegion="polite">
        <Text style={styles.title}>
          {stuck ? 'Está tardando más de lo normal' : 'Creando tu vista 360'}
        </Text>
        <Text style={styles.subtitle}>
          Puedes salir de esta pantalla; el proceso continúa en el servidor.
        </Text>
      </View>

      {stuck && (
        <TouchableOpacity
          style={[styles.button, styles.retryButton, disabled && styles.disabled]}
          onPress={onRetry}
          disabled={disabled}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Reintentar"
          accessibilityState={{ disabled, busy: busy === 'retry' }}
        >
          {busy === 'retry'
            ? <ActivityIndicator color={Colors.white} />
            : <Text style={[styles.buttonText, styles.retryText]}>Reintentar</Text>}
        </TouchableOpacity>
      )}
      <TouchableOpacity
        style={[styles.button, styles.stopButton, disabled && styles.disabled]}
        onPress={onStop}
        disabled={disabled}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel="Detener procesamiento"
        accessibilityState={{ disabled, busy: busy === 'stop' }}
      >
        {busy === 'stop'
          ? <ActivityIndicator color={Colors.textSecondary} />
          : <Text style={[styles.buttonText, styles.stopText]}>Detener procesamiento</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: Spacing.base, gap: Spacing.sm },

  orbit: {
    width: ORBIT_SIZE,
    height: ORBIT_SIZE,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.sm,
  },
  track: {
    ...StyleSheet.absoluteFill,
    borderRadius: ORBIT_SIZE / 2,
    borderWidth: 4,
    borderColor: Colors.accentLight,
  },
  arc: {
    ...StyleSheet.absoluteFill,
    borderRadius: ORBIT_SIZE / 2,
    borderWidth: 4,
    borderColor: Colors.transparent,
    borderTopColor: Colors.accent,
  },

  car: { width: 60, height: 30 },
  carRoof: {
    position: 'absolute',
    top: 0,
    left: 13,
    width: 32,
    height: 14,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    backgroundColor: Colors.textPrimary,
  },
  carBody: {
    position: 'absolute',
    top: 11,
    left: 0,
    right: 0,
    height: 13,
    borderRadius: 6,
    backgroundColor: Colors.textPrimary,
  },
  wheel: {
    position: 'absolute',
    bottom: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Colors.surface,
    backgroundColor: Colors.textPrimary,
  },
  wheelLeft: { left: 8 },
  wheelRight: { right: 8 },

  message: { gap: Spacing.xs, marginBottom: Spacing.sm },
  title: { ...TextStyle.heading3, color: Colors.textPrimary, textAlign: 'center' },
  subtitle: { ...TextStyle.body, color: Colors.textSecondary, textAlign: 'center' },

  button: {
    minHeight: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.base,
  },
  retryButton: { backgroundColor: Colors.accent },
  stopButton: { borderWidth: 1, borderColor: Colors.border },
  disabled: { opacity: 0.6 },
  buttonText: { fontFamily: FontFamily.sansSemiBold, fontSize: 15 },
  retryText: { color: Colors.white },
  stopText: { color: Colors.textSecondary },
});
