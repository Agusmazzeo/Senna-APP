import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { StatusBanner } from './StatusBanner';
import { Spacing, ZIndex } from './tokens';
import type { BannerVariantKey } from './tokens';

interface DropdownBannerProps {
  visible: boolean;
  variant: BannerVariantKey;
  message: string;
  onHide: () => void;
  duration?: number;
}

export function DropdownBanner({
  visible,
  variant,
  message,
  onHide,
  duration = 2500,
}: DropdownBannerProps) {
  const translateY = useSharedValue(-120);

  useEffect(() => {
    if (visible) {
      translateY.value = withSpring(0, { damping: 18, stiffness: 200 });
      const timer = setTimeout(() => {
        translateY.value = withTiming(-120, { duration: 300 }, (finished) => {
          if (finished) runOnJS(onHide)();
        });
      }, duration);
      return () => clearTimeout(timer);
    } else {
      translateY.value = withTiming(-120, { duration: 300 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      style={[styles.wrap, animStyle]}
      pointerEvents={visible ? 'box-none' : 'none'}
    >
      <StatusBanner variant={variant} message={message} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: ZIndex.toast,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
  },
});
