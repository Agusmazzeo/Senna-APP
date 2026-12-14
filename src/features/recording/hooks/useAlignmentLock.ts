import { useEffect, useState } from 'react';
import { useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

interface Params {
  /** [left, top, right, bottom, confidence] normalized 0-1 */
  detectionBBox: SharedValue<[number, number, number, number, number]>;
  rollDeg: SharedValue<number>;
}

export interface AlignmentQuality {
  /** 0.0–1.0 positioning quality score — drives bracket color in CalibrationOverlay */
  qualityScore: SharedValue<number>;
  /** Human-readable guidance string, polled at 300 ms */
  pillText: string;
}

/**
 * Computes a 0–1 positioning quality score from bbox + roll.
 * Does NOT drive any state transitions — recording is always allowed.
 */
export function useAlignmentLock({ detectionBBox, rollDeg }: Params): AlignmentQuality {
  const qualityScore = useSharedValue(0);
  const [pillText, setPillText] = useState('Posiciona el vehiculo en el encuadre');

  useEffect(() => {
    const intervalId = setInterval(() => {
      const [left, , right, , confidence] = detectionBBox.value;
      const roll = Math.abs(rollDeg.value);

      // Roll score: 1.0 at 0°, fades to 0 at 10°
      const rollScore = Math.max(0, 1 - roll / 10);

      if (confidence < 0.15) {
        // No vehicle detected — quality capped (can't reach green without detection)
        qualityScore.value = rollScore * 0.45;
        setPillText(roll > 5 ? 'Endereza el telefono' : 'Posiciona el vehiculo en el encuadre');
        return;
      }

      const bboxRatio = right - left;
      const centerOffset = Math.abs((left + right) / 2 - 0.5);

      // Size score: peaks at 0.55–0.75 width ratio, fades outside
      let sizeScore: number;
      if (bboxRatio >= 0.55 && bboxRatio <= 0.75) {
        sizeScore = 1.0;
      } else if (bboxRatio < 0.55) {
        sizeScore = Math.max(0, (bboxRatio - 0.35) / 0.20);
      } else {
        sizeScore = Math.max(0, (0.95 - bboxRatio) / 0.20);
      }

      // Center score: 1.0 when ≤0.08 offset, fades to 0 at 0.25
      const centerScore = Math.max(0, 1 - centerOffset / 0.25);

      // Weakest-link composite
      qualityScore.value = Math.min(rollScore, sizeScore, centerScore);

      // Guidance text
      if (roll > 5) {
        setPillText('Endereza el telefono');
      } else if (bboxRatio < 0.45) {
        setPillText('Alejate 2 pasos del vehiculo');
      } else if (bboxRatio > 0.85) {
        setPillText('Acercate un poco mas');
      } else if (centerOffset > 0.15) {
        setPillText('Centra el vehiculo en la pantalla');
      } else {
        setPillText('Buena posicion — listo para grabar');
      }
    }, 300);

    return () => clearInterval(intervalId);
  }, [detectionBBox, rollDeg, qualityScore]);

  return { qualityScore, pillText };
}
