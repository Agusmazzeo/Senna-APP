import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { detectPlateFormat } from '../utils/plateUtils';
import { FontFamily } from '@shared/ui';

// Exact colors from patente.ar source (c34ab63ff5b21155.css)
const P = {
  outerBorder:        '#0b1530',
  mercosurHeaderBg:   '#1340a8',
  mercosurHeaderText: '#ffffff',
  mercosurBodyBg:     '#ffffff',
  mercosurBodyText:   '#101a2b',
  oldHeaderBg:        '#f6f6f1',
  oldHeaderText:      '#6fa9bd',
  oldBodyBg:          '#000000',
  oldBodyFrame:       '#f6f6f1',
  oldBodyText:        '#ffffff',
} as const;

type Sz = {
  width: number;
  headerH: number;
  headerFontOld: number;
  headerLetterOld: number;
  headerFontMercosur: number;
  headerLetterMercosur: number;
  textFont: number;
  textLine: number;
  textLetterOld: number;
  textLetterMercosur: number;
  bodyPadH: number;
  bodyPadV: number;
  framePad: number;
};

const NORMAL: Sz = {
  width: 240, headerH: 18,
  headerFontOld: 8, headerLetterOld: 3,
  headerFontMercosur: 7, headerLetterMercosur: 2,
  textFont: 40, textLine: 50,
  textLetterOld: 3, textLetterMercosur: 2,
  bodyPadH: 16, bodyPadV: 8, framePad: 3,
};

const COMPACT: Sz = {
  width: 180, headerH: 12,
  headerFontOld: 6, headerLetterOld: 2,
  headerFontMercosur: 5, headerLetterMercosur: 1,
  textFont: 24, textLine: 30,
  textLetterOld: 2, textLetterMercosur: 1,
  bodyPadH: 10, bodyPadV: 5, framePad: 2,
};

const MINI: Sz = {
  width: 120, headerH: 9,
  headerFontOld: 4, headerLetterOld: 1,
  headerFontMercosur: 4, headerLetterMercosur: 1,
  textFont: 18, textLine: 22,
  textLetterOld: 1, textLetterMercosur: 0,
  bodyPadH: 6, bodyPadV: 3, framePad: 2,
};

// Always returns a format — Mercosur by default, switches to old when
// 3rd character is a letter. Never returns null.
function resolveDisplayFormat(plate: string): 'old' | 'mercosur' {
  const complete = detectPlateFormat(plate);
  if (complete !== null) return complete;
  if (plate.length >= 3 && /[A-Z]/i.test(plate.charAt(2))) return 'old';
  return 'mercosur';
}

// Format partial or complete plate for display (no trailing spaces).
// Returns non-breaking space for empty input so Text keeps its line height.
function formatForDisplay(plate: string, format: 'old' | 'mercosur'): string {
  const n = plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (n.length === 0) return '\u00A0';
  if (format === 'old') {
    const a = n.slice(0, 3);
    const b = n.slice(3, 6);
    return b.length ? `${a} ${b}` : a;
  }
  const a = n.slice(0, 2);
  const b = n.slice(2, 5);
  const c = n.slice(5, 7);
  if (c.length) return `${a} ${b} ${c}`;
  if (b.length) return `${a} ${b}`;
  return a;
}

function OldPlate({ plate, sz }: { plate: string; sz: Sz }) {
  return (
    <View style={[s.container, { width: sz.width }]}>
      <View style={[s.oldHeader, { height: sz.headerH }]}>
        <Text style={[s.oldHeaderText, { fontSize: sz.headerFontOld, letterSpacing: sz.headerLetterOld, lineHeight: sz.headerH }]}>
          ARGENTINA
        </Text>
      </View>
      <View style={[s.oldBody, { paddingLeft: sz.framePad, paddingRight: sz.framePad, paddingBottom: sz.framePad }]}>
        <View style={[s.oldInner, { paddingHorizontal: sz.bodyPadH, paddingVertical: sz.bodyPadV }]}>
          <Text numberOfLines={1} style={[s.oldText, { fontSize: sz.textFont, letterSpacing: sz.textLetterOld, lineHeight: sz.textLine }]}>
            {formatForDisplay(plate, 'old')}
          </Text>
        </View>
      </View>
    </View>
  );
}

function MercosurPlate({ plate, sz }: { plate: string; sz: Sz }) {
  return (
    <View style={[s.container, { width: sz.width }]}>
      <View style={[s.mercosurHeader, { height: sz.headerH }]}>
        <Text style={[s.mercosurHeaderText, { fontSize: sz.headerFontMercosur, letterSpacing: sz.headerLetterMercosur, lineHeight: sz.headerH }]}>
          REPÚBLICA ARGENTINA
        </Text>
      </View>
      <View style={[s.mercosurBody, { paddingHorizontal: sz.bodyPadH, paddingVertical: sz.bodyPadV }]}>
        <Text numberOfLines={1} style={[s.mercosurText, { fontSize: sz.textFont, letterSpacing: sz.textLetterMercosur, lineHeight: sz.textLine }]}>
          {formatForDisplay(plate, 'mercosur')}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    borderWidth: 2,
    borderColor: P.outerBorder,
    borderRadius: 9,
    overflow: 'hidden',
    alignSelf: 'center',
  },
  oldHeader: {
    backgroundColor: P.oldHeaderBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  oldHeaderText: {
    fontFamily: FontFamily.sansBold,
    color: P.oldHeaderText,
  },
  oldBody: {
    backgroundColor: P.oldBodyFrame,
  },
  oldInner: {
    backgroundColor: P.oldBodyBg,
    alignItems: 'center',
  },
  oldText: {
    fontFamily: FontFamily.monoMedium,
    color: P.oldBodyText,
  },
  mercosurHeader: {
    backgroundColor: P.mercosurHeaderBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mercosurHeaderText: {
    fontFamily: FontFamily.sansBold,
    color: P.mercosurHeaderText,
  },
  mercosurBody: {
    backgroundColor: P.mercosurBodyBg,
    alignItems: 'center',
  },
  mercosurText: {
    fontFamily: FontFamily.sansBold,
    color: P.mercosurBodyText,
  },
});

export function LicensePlate({ plate, compact = false, mini = false }: { plate: string; compact?: boolean; mini?: boolean }) {
  const sz = mini ? MINI : compact ? COMPACT : NORMAL;
  const displayFormat = resolveDisplayFormat(plate);

  const opacity = useSharedValue(1);
  const prevFormat = useRef(displayFormat);

  // Animate only when the displayed format style actually switches
  useEffect(() => {
    if (prevFormat.current !== displayFormat) {
      opacity.value = 0;
      opacity.value = withTiming(1, { duration: 180 });
      prevFormat.current = displayFormat;
    }
  });

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={animStyle}>
      {displayFormat === 'old' ? (
        <OldPlate plate={plate} sz={sz} />
      ) : (
        <MercosurPlate plate={plate} sz={sz} />
      )}
    </Animated.View>
  );
}
