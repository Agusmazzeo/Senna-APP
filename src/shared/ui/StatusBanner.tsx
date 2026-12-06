import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { BannerVariant, TextStyle, Spacing, Radius } from './tokens';
import type { BannerVariantKey } from './tokens';

interface StatusBannerProps {
  variant: BannerVariantKey;
  message: string;
  onDismiss?: () => void;
}

export function StatusBanner({ variant, message, onDismiss }: StatusBannerProps) {
  const theme = BannerVariant[variant];

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.background,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: theme.dot }]} />
      <Text style={[styles.text, { color: theme.text }]} numberOfLines={2}>
        {message}
      </Text>
      {onDismiss != null && (
        <TouchableOpacity onPress={onDismiss} hitSlop={8}>
          <Text style={[styles.dismiss, { color: theme.text }]}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
    flexShrink: 0,
  },
  text: {
    ...TextStyle.bannerText,
    flex: 1,
  },
  dismiss: {
    ...TextStyle.bannerText,
    paddingLeft: Spacing.xs,
  },
});
