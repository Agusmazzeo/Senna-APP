import { Platform } from 'react-native';

// ─── COLORS ───────────────────────────────────────────────────────────────────
// Design: Chalk B — off-white canvas, white cards, sky blue accent
export const Colors = {
  // Backgrounds
  canvas:        '#FAFAFA',   // page / screen background
  surface:       '#FFFFFF',   // cards, inputs, modals
  surfaceRaised: '#FFFFFF',   // elevated modals (same on light theme)

  // Borders & dividers
  border:        '#EBEBEB',
  borderFocus:   '#0EA5E9',   // focused input ring

  // Text
  textPrimary:   '#111111',
  textSecondary: '#707070',
  textMuted:     '#C0C0C0',   // placeholders, disabled
  textInverse:   '#FFFFFF',   // text on dark/accent backgrounds

  // Accent — sky blue
  accent:        '#0EA5E9',
  accentLight:   '#E0F2FE',   // tinted fills, chips
  accentDark:    '#0284C7',   // pressed state

  // Status: Danger (Red)
  danger:        '#F43F5E',
  dangerLight:   '#FFF1F2',   // banner background
  dangerBorder:  '#FECDD3',   // banner border
  dangerText:    '#BE123C',   // banner text

  // Status: Success (Green)
  success:       '#10B981',
  successLight:  '#F0FDF4',
  successBorder: '#BBF7D0',
  successText:   '#15803D',

  // Status: Warning (Yellow)
  warning:       '#F59E0B',
  warningLight:  '#FFFBEB',
  warningBorder: '#FDE68A',
  warningText:   '#92400E',

  // Camera overlay (always dark regardless of theme)
  overlayDark:   'rgba(0,0,0,0.50)',
  overlayMedium: 'rgba(0,0,0,0.30)',
  overlayLight:  'rgba(255,255,255,0.90)',

  // Primitives
  black:         '#000000',
  white:         '#FFFFFF',
  transparent:   'transparent',
} as const;

export type ColorKey = keyof typeof Colors;

// ─── TYPOGRAPHY ───────────────────────────────────────────────────────────────
// PostScript font family names loaded via useSennaFonts()
// In React Native, each weight variant IS a separate fontFamily string.
export const FontFamily = {
  // DM Sans — UI text
  sansLight:     'DMSans_300Light',
  sans:          'DMSans_400Regular',
  sansMedium:    'DMSans_500Medium',
  sansSemiBold:  'DMSans_600SemiBold',
  sansBold:      'DMSans_700Bold',
  sansExtraBold: 'DMSans_800ExtraBold',
  sansBlack:     'DMSans_900Black',

  // DM Mono — sensor data, metadata, timestamps, status banner text
  monoLight:     'DMMono_300Light',
  mono:          'DMMono_400Regular',
  monoMedium:    'DMMono_500Medium',
} as const;

export type FontFamilyKey = keyof typeof FontFamily;

// Named text style presets — combine fontFamily + fontSize + lineHeight
// Use these in StyleSheet.create() to keep components thin.
export const TextStyle = {
  // Display / Logo
  displayLogo: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 32,
    letterSpacing: 8,
    lineHeight: 38,
  },

  // Screen titles
  heading1: {
    fontFamily: FontFamily.sansBold,
    fontSize: 28,
    lineHeight: 34,
  },
  heading2: {
    fontFamily: FontFamily.sansBold,
    fontSize: 22,
    lineHeight: 28,
  },
  heading3: {
    fontFamily: FontFamily.sansSemiBold,
    fontSize: 18,
    lineHeight: 24,
  },

  // Card / section labels
  cardTitle: {
    fontFamily: FontFamily.sansBold,
    fontSize: 16,
    lineHeight: 22,
  },

  // Body
  bodyLarge: {
    fontFamily: FontFamily.sans,
    fontSize: 16,
    lineHeight: 24,
  },
  body: {
    fontFamily: FontFamily.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  bodySmall: {
    fontFamily: FontFamily.sans,
    fontSize: 12,
    lineHeight: 18,
  },

  // Labels / taglines / captions
  label: {
    fontFamily: FontFamily.sansMedium,
    fontSize: 12,
    letterSpacing: 2,
    lineHeight: 16,
  },
  caption: {
    fontFamily: FontFamily.sans,
    fontSize: 11,
    lineHeight: 16,
  },
  tagline: {
    fontFamily: FontFamily.sans,
    fontSize: 10,
    letterSpacing: 3,
    lineHeight: 14,
  },

  // CTA buttons
  ctaLarge: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 16,
    letterSpacing: 1,
    lineHeight: 20,
  },
  cta: {
    fontFamily: FontFamily.sansBold,
    fontSize: 14,
    letterSpacing: 1,
    lineHeight: 18,
  },

  // Monospace — sensor values, metadata
  monoLarge: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 16,
    lineHeight: 22,
  },
  mono: {
    fontFamily: FontFamily.mono,
    fontSize: 13,
    lineHeight: 18,
  },
  monoSmall: {
    fontFamily: FontFamily.mono,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.3,
  },

  // Banner text (monospace for precision instrument feel)
  bannerText: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 0.5,
    lineHeight: 16,
  },
} as const;

// ─── SPACING ──────────────────────────────────────────────────────────────────
// 8pt grid. Use Spacing.X everywhere — no raw numbers in components.
export const Spacing = {
  px:  1,
  xs:  4,
  sm:  8,
  md:  12,
  base: 16,
  lg:  20,
  xl:  24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
  '6xl': 80,
} as const;

export type SpacingKey = keyof typeof Spacing;

// ─── BORDER RADIUS ────────────────────────────────────────────────────────────
export const Radius = {
  xs:   4,
  sm:   8,
  md:   12,
  lg:   16,
  xl:   20,
  '2xl': 28,
  full: 9999,
} as const;

export type RadiusKey = keyof typeof Radius;

// ─── SHADOWS ──────────────────────────────────────────────────────────────────
// Cross-platform: shadowColor/Offset/Opacity/Radius for iOS, elevation for Android
export const Shadow = {
  none: {},
  sm: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
    },
    android: { elevation: 1 },
  }),
  md: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
    },
    android: { elevation: 3 },
  }),
  lg: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
    },
    android: { elevation: 6 },
  }),
  card: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.07,
      shadowRadius: 4,
    },
    android: { elevation: 2 },
  }),
} as const;

// ─── Z-INDEX ──────────────────────────────────────────────────────────────────
export const ZIndex = {
  base:    0,
  raised:  10,   // Skia overlay above camera
  overlay: 20,   // banners, recording status
  modal:   30,   // modals / sheets
  toast:   40,   // toasts / alerts on top of everything
} as const;

// ─── ANIMATION ────────────────────────────────────────────────────────────────
export const Duration = {
  instant: 100,
  fast:    150,
  normal:  250,
  slow:    400,
  xslow:   600,
} as const;

// ─── BANNER VARIANTS ──────────────────────────────────────────────────────────
// Used by StatusBanner component and RecordingOverlay banners.
export const BannerVariant = {
  success: {
    background: Colors.successLight,
    border:     Colors.successBorder,
    text:       Colors.successText,
    dot:        Colors.success,
  },
  warning: {
    background: Colors.warningLight,
    border:     Colors.warningBorder,
    text:       Colors.warningText,
    dot:        Colors.warning,
  },
  danger: {
    background: Colors.dangerLight,
    border:     Colors.dangerBorder,
    text:       Colors.dangerText,
    dot:        Colors.danger,
  },
} as const;

export type BannerVariantKey = keyof typeof BannerVariant;

// ─── CAMERA HUD ────────────────────────────────────────────────────────────────
// Colors, sizes, and timing for the full-screen recording overlay.
// These are always dark-on-dark regardless of app theme.
export const CameraHUD = {
  // Backgrounds
  glassBg:         'rgba(10,10,10,0.88)',
  glassHeavy:      'rgba(0,0,0,0.70)',

  // Icon / button chrome
  btnBg:           'rgba(0,0,0,0.55)',
  btnBorder:       'rgba(255,255,255,0.14)',
  btnBgActive:     'rgba(14,165,233,0.35)',
  btnBorderActive: '#0EA5E9',
  btnSize:         44,
  btnRadius:       22,

  // HUD text hierarchy
  textPrimary:     'rgba(255,255,255,0.90)',
  textDimmed:      'rgba(255,255,255,0.45)',
  textGhost:       'rgba(255,255,255,0.18)',

  // Skia track / fill
  trackBg:         'rgba(255,255,255,0.09)',
  meterWidth:      8,
  meterHeight:     150,
  meterX:          20,

  // CTA ring
  ctaOuterSize:    80,
  ctaOuterBorder:  2.5,
  ctaInnerIdle:    50,
  ctaInnerReady:   62,

  // Status colors (mirror tokens for use inside Skia)
  colorSuccess:    '#10B981',
  colorWarning:    '#F59E0B',
  colorDanger:     '#FF3B30',
  colorAccent:     '#0EA5E9',

  // Recording progress arc (60 s target walk-around)
  progressTarget:  60,
  progressArcRadius: 36,

  // Window spec glassmorphism (360 capture windows)
  glassBgSpec:     'rgba(18,22,28,0.72)',
  glassBorderSpec: 'rgba(255,255,255,0.14)',
  alertBg:         'rgba(180,83,9,0.85)',
  alertBorder:     '#F59E0B',
  successBg:       'rgba(21,128,61,0.85)',
  successBorder:   '#22C55E',

  // 360 color palette
  color360Green:    '#22C55E',
  color360Amber:    '#F59E0B',
  color360Red:      '#EF4444',
  color360Blue:     '#3B82F6',
  color360Inactive: 'rgba(255,255,255,0.22)',
} as const;
