import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, FontFamily, Spacing, Radius } from '@shared/ui/tokens';
import type { RecordingStatus } from '@features/recording';

interface Props {
  status: RecordingStatus;
  detectionConfidence: number;
  lateralFitScoreJS: number;
}

function getInstructionText(
  status: RecordingStatus,
  confidence: number,
  lateralFit: number,
): string | null {
  if (status !== 'idle') return null;

  const alignmentScore = confidence * lateralFit;
  if (alignmentScore > 0.4)  return 'ALIGNED \u2014 TAP START RECORDING';
  if (confidence > 0.3)       return 'ADJUST ANGLE \u2014 SHOW FULL SIDE';
  return 'POSITION VEHICLE SIDE IN FRAME';
}

function getInstructionColor(confidence: number, lateralFit: number): string {
  const s = confidence * lateralFit;
  if (s > 0.4)  return Colors.success;
  if (s > 0.15) return Colors.warning;
  return Colors.textInverse;
}

export function RecordingGuidanceText({ status, detectionConfidence, lateralFitScoreJS }: Props) {
  const text = getInstructionText(status, detectionConfidence, lateralFitScoreJS);
  if (text == null) return null;

  return (
    <View style={styles.container}>
      <View style={styles.pill}>
        <Text
          style={[
            styles.text,
            { color: getInstructionColor(detectionConfidence, lateralFitScoreJS) },
          ]}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 22,
  },
  pill: {
    backgroundColor: Colors.overlayDark,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
  },
  text: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 1.5,
  },
});
