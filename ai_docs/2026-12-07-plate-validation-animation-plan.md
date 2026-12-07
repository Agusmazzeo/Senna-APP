# Argentine Plate Validation & Animation Implementation Plan

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Add Argentine license plate format validation to vehicle create forms and display an animated plate preview that visually matches the detected plate type (old black style vs. new Mercosur style).

**Architecture:** Pure utility functions detect and format plates; a `LicensePlate` component renders the correct plate style with a Y-axis flip animation driven by Reanimated; `ManualEntryScreen` integrates both for live feedback. `VehicleConfirmScreen` also displays the plate preview.

**Tech Stack:** React Native, react-native-reanimated 4.7.1, TypeScript strict, design tokens from `src/shared/ui/tokens.ts`

**Wiring Manifest:**
| Interface | Implementation | Registration |
|-----------|----------------|--------------|
| `plateUtils` | `src/features/vehicle/utils/plateUtils.ts` | Imported directly by components |
| `LicensePlate` component | `src/features/vehicle/components/LicensePlate.tsx` | Imported by ManualEntryScreen, VehicleConfirmScreen |
| Validation in ManualEntryScreen | Modify `canContinue` + `onChangeText` | Local state |

**Regression Hotspots:**
- `ManualEntryScreen.tsx:40-41` — `canContinue` check must keep requiring `licensePlate.trim().length > 0`; we're only adding format validation on top
- `ManualEntryScreen.tsx:96` — `licensePlate.trim().toUpperCase()` stored in draft; raw stored value must remain without spaces (the display-only component handles formatting)
- `VehicleConfirmScreen.tsx:169` — `FieldRow` for `Patente` must remain functional; we are adding a visual complement, not replacing the data row

---

## Plate Format Reference

| Type | Pattern | Example | Regex (normalized, no spaces) |
|------|---------|---------|-------------------------------|
| Old (pre-1994) | `AAA 123` | `NVZ 087` | `/^[A-Z]{3}\d{3}$/` |
| Mercosur (1994+) | `AA 123 BB` | `AB 123 CD` | `/^[A-Z]{2}\d{3}[A-Z]{2}$/` |

Stored value: normalized, no spaces (e.g., `NVZ087` or `AB123CD`). The LicensePlate component formats for display.

---

## Task 1: Plate Utility Functions

**Spec:**
- `detectPlateFormat(raw: string): 'old' | 'mercosur' | null` — strips spaces, uppercases, matches regex
- `isValidPlate(raw: string): boolean` — returns true if format is 'old' or 'mercosur'
- `normalizePlateInput(raw: string): string` — strips spaces + non-alphanumeric, uppercases, limits to 7 chars

**Files:**
- Create: `src/features/vehicle/utils/plateUtils.ts`

**Step 1: Write the failing test**

Create `src/features/vehicle/utils/__tests__/plateUtils.test.ts`:

```ts
import { detectPlateFormat, isValidPlate, normalizePlateInput } from '../plateUtils';

describe('detectPlateFormat', () => {
  // Old format
  it('detects old format without spaces', () => {
    expect(detectPlateFormat('NVZ087')).toBe('old');
  });
  it('detects old format with space', () => {
    expect(detectPlateFormat('NVZ 087')).toBe('old');
  });
  it('detects old format lowercase input', () => {
    expect(detectPlateFormat('nvz087')).toBe('old');
  });

  // Mercosur format
  it('detects mercosur format without spaces', () => {
    expect(detectPlateFormat('AB123CD')).toBe('mercosur');
  });
  it('detects mercosur format with spaces', () => {
    expect(detectPlateFormat('AB 123 CD')).toBe('mercosur');
  });

  // Invalid
  it('returns null for empty string', () => {
    expect(detectPlateFormat('')).toBeNull();
  });
  it('returns null for partial input', () => {
    expect(detectPlateFormat('AB12')).toBeNull();
  });
  it('returns null for all letters', () => {
    expect(detectPlateFormat('ABCDEF')).toBeNull();
  });
  it('returns null for wrong letter count in old', () => {
    expect(detectPlateFormat('AB123')).toBeNull(); // 2 letters + 3 digits — not valid
  });
  it('returns null for Mercosur with 1 trailing letter', () => {
    expect(detectPlateFormat('AB123C')).toBeNull();
  });
});

describe('isValidPlate', () => {
  it('returns true for valid old format', () => {
    expect(isValidPlate('NVZ087')).toBe(true);
  });
  it('returns true for valid Mercosur format', () => {
    expect(isValidPlate('AB123CD')).toBe(true);
  });
  it('returns false for empty', () => {
    expect(isValidPlate('')).toBe(false);
  });
  it('returns false for partial', () => {
    expect(isValidPlate('AB12')).toBe(false);
  });
});

describe('normalizePlateInput', () => {
  it('strips spaces', () => {
    expect(normalizePlateInput('AB 123 CD')).toBe('AB123CD');
  });
  it('uppercases', () => {
    expect(normalizePlateInput('ab123cd')).toBe('AB123CD');
  });
  it('strips non-alphanumeric', () => {
    expect(normalizePlateInput('AB-123-CD')).toBe('AB123CD');
  });
  it('limits to 7 chars', () => {
    expect(normalizePlateInput('AB123CDEXTRA')).toBe('AB123CD');
  });
  it('handles empty string', () => {
    expect(normalizePlateInput('')).toBe('');
  });
});
```

**Step 2: Verify it fails**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx jest plateUtils --no-coverage
```
Expected: FAIL (module not found)

**Step 3: Write implementation**

Create `src/features/vehicle/utils/plateUtils.ts`:

```ts
// Argentine license plate formats:
//   Old (pre-1994): AAA 123  — 3 letters + 3 digits
//   Mercosur (1994+): AA 123 BB — 2 letters + 3 digits + 2 letters
const OLD_PLATE_RE = /^[A-Z]{3}\d{3}$/;
const MERCOSUR_PLATE_RE = /^[A-Z]{2}\d{3}[A-Z]{2}$/;

export function detectPlateFormat(raw: string): 'old' | 'mercosur' | null {
  const normalized = raw.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (OLD_PLATE_RE.test(normalized)) return 'old';
  if (MERCOSUR_PLATE_RE.test(normalized)) return 'mercosur';
  return null;
}

export function isValidPlate(raw: string): boolean {
  return detectPlateFormat(raw) !== null;
}

// Strips spaces and non-alphanumeric, uppercases, limits to 7 chars (max mercosur length).
export function normalizePlateInput(raw: string): string {
  return raw.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 7);
}
```

**Step 4: Verify tests pass**
```bash
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx jest plateUtils --no-coverage
```
Expected: PASS (all tests green)

**Step 5: Commit**
```bash
git add src/features/vehicle/utils/plateUtils.ts src/features/vehicle/utils/__tests__/plateUtils.test.ts
git commit -m "feat: add Argentine plate format detection and normalization utils"
```

---

## Task 2: LicensePlate Component

**Source reference:** patente.ar CSS (`c34ab63ff5b21155.css`) — extracted exact colors and structure.

**How patente.ar's animation actually works:** `data-plate-format` attribute switches value as the user types; CSS attribute selectors apply the new styles with `transition: none` (instant). No flip, no slide. The "animation" is the visual swap. We replicate this with a **180ms opacity fade-in** on format change — slightly more polished than instant, faithful to the spirit.

**Exact colors from patente.ar source:**

| Token | Value | Usage |
|-------|-------|-------|
| `outerBorder` | `#0b1530` | plate border (both formats) |
| `mercosurHeaderBg` | `#1340a8` | Mercosur blue top bar |
| `mercosurHeaderText` | `#ffffff` | "REPÚBLICA ARGENTINA" |
| `mercosurBodyBg` | `#ffffff` | white body |
| `mercosurBodyText` | `#101a2b` | near-black plate digits |
| `oldHeaderBg` | `#f6f6f1` | cream top bar |
| `oldHeaderText` | `#6fa9bd` | cyan "ARGENTINA" |
| `oldBodyBg` | `#000000` | black body |
| `oldBodyFrame` | `#f6f6f1` | cream inset frame (L/R/B 4px) |
| `oldBodyText` | `#ffffff` | white plate digits |

**Old plate inset frame note:** patente.ar uses `box-shadow: inset 4px 0 #f6f6f1, inset -4px 0 #f6f6f1, inset 0 -4px #f6f6f1` on the black input. In React Native (no inset shadows), replicated with: outer View `backgroundColor: #f6f6f1`, padding L/R/B = 4, inner View `backgroundColor: #000`.

**Spec:**
- `LicensePlate` accepts `plate: string` (raw, normalized — no spaces)
- Calls `detectPlateFormat` to pick which plate to render
- When `format === null` (still typing, unrecognized pattern): renders a neutral placeholder matching plate outer shape
- When format changes (`'old'` ↔ `'mercosur'`): opacity snaps to 0 immediately, then `withTiming(1, 180ms)` fades it back in — matching patente.ar's instant switch with a subtle polish

**Files:**
- Create: `src/features/vehicle/components/LicensePlate.tsx`

**Step 1: No test for a pure visual component** — visual output verified manually. Logic is covered by Task 1 tests.

**Step 2: Write the component**

Create `src/features/vehicle/components/LicensePlate.tsx`:

```tsx
import React, { useEffect } from 'react';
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
  oldBodyFrame:       '#f6f6f1',  // simulates inset box-shadow L/R/B 4px
  oldBodyText:        '#ffffff',
} as const;

function formatForDisplay(plate: string, format: 'old' | 'mercosur'): string {
  const n = plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (format === 'old') return `${n.slice(0, 3)} ${n.slice(3, 6)}`;
  return `${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5, 7)}`;
}

function OldPlate({ plate }: { plate: string }) {
  return (
    <View style={s.container}>
      {/* Top bar: cream bg, cyan "ARGENTINA" */}
      <View style={s.oldHeader}>
        <Text style={s.oldHeaderText}>ARGENTINA</Text>
      </View>
      {/* Body: cream outer (frame) + black inner — replicates inset box-shadow */}
      <View style={s.oldBody}>
        <View style={s.oldInner}>
          <Text style={s.oldText}>{formatForDisplay(plate, 'old')}</Text>
        </View>
      </View>
    </View>
  );
}

function MercosurPlate({ plate }: { plate: string }) {
  return (
    <View style={s.container}>
      {/* Top bar: dark blue, "REPÚBLICA ARGENTINA" centered */}
      <View style={s.mercosurHeader}>
        <Text style={s.mercosurHeaderText}>REPÚBLICA ARGENTINA</Text>
      </View>
      {/* Body: white, dark near-black text */}
      <View style={s.mercosurBody}>
        <Text style={s.mercosurText}>{formatForDisplay(plate, 'mercosur')}</Text>
      </View>
    </View>
  );
}

function PlaceholderPlate() {
  return (
    <View style={[s.container, s.placeholderContainer]}>
      <View style={s.placeholderHeader} />
      <View style={s.placeholderBody}>
        <Text style={s.placeholderText}>· · · · ·</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // Shared outer shell — matches patente.ar: border 2px #0b1530, radius 9px, overflow hidden
  container: {
    borderWidth: 2,
    borderColor: P.outerBorder,
    borderRadius: 9,
    overflow: 'hidden',
    alignSelf: 'center',
    minWidth: 220,
  },

  // ── Old plate ──────────────────────────────────────────────────────────────
  oldHeader: {
    height: 18,
    backgroundColor: P.oldHeaderBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  oldHeaderText: {
    fontFamily: FontFamily.sansBold,
    fontSize: 8,
    letterSpacing: 4,
    color: P.oldHeaderText,
    lineHeight: 18,
  },
  // Cream outer = visible as 4px frame on L/R/B; black inner = plate surface
  oldBody: {
    backgroundColor: P.oldBodyFrame,
    paddingLeft: 4,
    paddingRight: 4,
    paddingBottom: 4,
  },
  oldInner: {
    backgroundColor: P.oldBodyBg,
    paddingHorizontal: 20,
    paddingVertical: 8,
    alignItems: 'center',
  },
  oldText: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 40,
    letterSpacing: 4,
    color: P.oldBodyText,
    lineHeight: 50,
  },

  // ── Mercosur plate ─────────────────────────────────────────────────────────
  mercosurHeader: {
    height: 18,
    backgroundColor: P.mercosurHeaderBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mercosurHeaderText: {
    fontFamily: FontFamily.sansBold,
    fontSize: 7,
    letterSpacing: 3,
    color: P.mercosurHeaderText,
    lineHeight: 18,
  },
  mercosurBody: {
    backgroundColor: P.mercosurBodyBg,
    paddingHorizontal: 20,
    paddingVertical: 8,
    alignItems: 'center',
  },
  mercosurText: {
    fontFamily: FontFamily.sansBold,
    fontSize: 40,
    letterSpacing: 2,
    color: P.mercosurBodyText,
    lineHeight: 50,
  },

  // ── Placeholder ────────────────────────────────────────────────────────────
  placeholderContainer: {
    borderColor: '#CCCCCC',
    borderStyle: 'dashed',
  },
  placeholderHeader: {
    height: 18,
    backgroundColor: '#EBEBEB',
  },
  placeholderBody: {
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 20,
    paddingVertical: 8,
    alignItems: 'center',
  },
  placeholderText: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 40,
    letterSpacing: 8,
    color: '#CCCCCC',
    lineHeight: 50,
  },
});

export function LicensePlate({ plate }: { plate: string }) {
  const format = detectPlateFormat(plate);
  const opacity = useSharedValue(1);

  useEffect(() => {
    // Snap to invisible, then fade in — replicates patente.ar's instant format switch
    // with a subtle 180ms polish instead of a hard cut.
    opacity.value = 0;
    opacity.value = withTiming(1, { duration: 180 });
  }, [format]); // eslint-disable-line react-hooks/exhaustive-deps

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (format === null) {
    return (
      <Animated.View style={animStyle}>
        <PlaceholderPlate />
      </Animated.View>
    );
  }

  return (
    <Animated.View style={animStyle}>
      {format === 'old' ? (
        <OldPlate plate={plate} />
      ) : (
        <MercosurPlate plate={plate} />
      )}
    </Animated.View>
  );
}
```

**Step 3: Verify wiring**

`FontFamily` is exported from `src/shared/ui/index.ts:2`. ✓

**Step 4: Commit**
```bash
git add src/features/vehicle/components/LicensePlate.tsx
git commit -m "feat: add LicensePlate component matching patente.ar design — old/Mercosur styles with fade-in on format switch"
```

---

## Task 3: Integrate Validation into ManualEntryScreen

**Spec:**
- Replace `maxLength={10}` with `normalizePlateInput` in `onChangeText`
- Add `plateError: string | null` state — set when user blurs and plate is invalid
- Update `canContinue` to require `isValidPlate(licensePlate)`
- Show error message below the input when `plateError` is set
- Add `LicensePlate` preview below the plate field (live, updates as user types)
- Update placeholder to show both format examples

**Files:**
- Modify: `src/features/vehicle/components/ManualEntryScreen.tsx`

**Step 1: Write the failing test for canContinue behavior**

This component doesn't have unit tests, so we verify manually in Step 4. The logic change is guarded by the utility tests in Task 1.

**Step 2: Apply changes to ManualEntryScreen.tsx**

Change these sections:

**Imports** — add at the top (after existing imports):
```tsx
import { isValidPlate, normalizePlateInput } from '../utils/plateUtils';
import { LicensePlate } from './LicensePlate';
```

**State** — add after `const [odometer, setOdometer] = useState('');`:
```tsx
const [plateError, setPlateError] = useState<string | null>(null);
```

**canContinue** — replace line 40-41:
```tsx
const canContinue =
  year != null && make != null && model != null &&
  licensePlate.trim().length > 0 && isValidPlate(licensePlate);
```

**TextInput for patente** — replace the entire `<View style={styles.field}>` block for PATENTE (lines 170-181):
```tsx
<View style={styles.field}>
  <Text style={styles.fieldLabel}>PATENTE *</Text>
  <TextInput
    style={[styles.input, plateError != null && styles.inputError]}
    value={licensePlate}
    onChangeText={(text) => {
      const normalized = normalizePlateInput(text);
      setLicensePlate(normalized);
      setPlateError(null);
    }}
    onBlur={() => {
      if (licensePlate.length > 0 && !isValidPlate(licensePlate)) {
        setPlateError('Formato inválido. Usá AAA 123 (vieja) o AA 123 BB (Mercosur)');
      }
    }}
    placeholder="AA123BB"
    placeholderTextColor={Colors.textMuted}
    autoCapitalize="characters"
    autoCorrect={false}
  />
  {plateError != null && (
    <Text style={styles.fieldError}>{plateError}</Text>
  )}
  {licensePlate.length > 0 && (
    <View style={styles.platePreview}>
      <LicensePlate plate={licensePlate} />
    </View>
  )}
</View>
```

**StyleSheet additions** — add inside `StyleSheet.create({...})`:
```tsx
inputError: {
  borderColor: Colors.danger,
},
fieldError: {
  ...TextStyle.bodySmall,
  color: Colors.danger,
  marginTop: Spacing.xs,
},
platePreview: {
  marginTop: Spacing.base,
  alignItems: 'center',
},
```

**Step 3: Verify manually on device**
1. Open ManualEntryScreen
2. Type `NVZ087` → old plate preview appears, no error
3. Clear and type `AB123CD` → Mercosur plate appears with flip animation
4. Type `INVALID` → blur → error message appears, Continuar button stays disabled
5. Type a valid plate → Continuar button enables

**Step 4: Commit**
```bash
git add src/features/vehicle/components/ManualEntryScreen.tsx
git commit -m "feat: add plate format validation and live animated preview to ManualEntryScreen"
```

---

## Task 4: Show Plate in VehicleConfirmScreen

**Spec:**
- In the IDENTIFICACION section of `VehicleConfirmScreen`, add a `LicensePlate` component above the `FieldRow` for Patente
- Only show if `display.licensePlate` is non-empty and not in edit mode
- Keep the existing `FieldRow` for Patente (text value)

**Files:**
- Modify: `src/features/vehicle/components/VehicleConfirmScreen.tsx`

**Step 1: Add import**

Add after existing imports:
```tsx
import { LicensePlate } from './LicensePlate';
```

**Step 2: Add plate preview in IDENTIFICACION section**

In `VehicleConfirmScreen`, locate the IDENTIFICACION section (line 167-172). Add the plate preview between the section title and the first FieldRow:

```tsx
<View style={styles.section}>
  <Text style={styles.sectionTitle}>IDENTIFICACIÓN</Text>
  {!isEditing && display.licensePlate ? (
    <View style={styles.platePreview}>
      <LicensePlate plate={display.licensePlate} />
    </View>
  ) : null}
  <FieldRow label="Patente" value={display.licensePlate} isEditing={isEditing} onChangeText={(v) => set('licensePlate', v)} />
  <FieldRow label="Cédula" value={display.cedula} isEditing={isEditing} onChangeText={(v) => set('cedula', v)} />
  <FieldRow label="Chasis" value={display.chassisNumber} isEditing={isEditing} onChangeText={(v) => set('chassisNumber', v)} />
  <FieldRow label="Motor" value={display.engineNumber} isEditing={isEditing} onChangeText={(v) => set('engineNumber', v)} />
</View>
```

**Step 3: Add style in VehicleConfirmScreen stylesheet**
```tsx
platePreview: {
  alignItems: 'center',
  paddingVertical: Spacing.base,
},
```

**Step 4: Commit**
```bash
git add src/features/vehicle/components/VehicleConfirmScreen.tsx
git commit -m "feat: show animated license plate preview in VehicleConfirmScreen"
```

---

## Plan Verification Checklist

Run `/essentials-execute @ai_docs/2026-12-07-plate-validation-animation-plan.md` to implement this plan.

After execution, run `/essentials-check @ai_docs/2026-12-07-plate-validation-animation-plan.md` to verify the implementation matches this plan.

### Wiring Manifest
| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| `detectPlateFormat` | `plateUtils.ts` | Imported by LicensePlate, ManualEntryScreen | Task 1 |
| `isValidPlate` | `plateUtils.ts` | Imported by ManualEntryScreen | Task 1 |
| `normalizePlateInput` | `plateUtils.ts` | Imported by ManualEntryScreen | Task 1 |
| `LicensePlate` component | `LicensePlate.tsx` | Imported by ManualEntryScreen, VehicleConfirmScreen | Task 2 |
| `OldPlate` (internal) | `LicensePlate.tsx` | Used by LicensePlate wrapper | Task 2 |
| `MercosurPlate` (internal) | `LicensePlate.tsx` | Used by LicensePlate wrapper | Task 2 |

### Regression Hotspots
| # | Behavior | Old Location | New Location | Plan Task | Verified |
|---|----------|-------------|-------------|-----------|----------|
| 1 | `canContinue` requires plate non-empty | `ManualEntryScreen.tsx:40-41` | Same file, updated | Task 3 | - |
| 2 | Plate stored as `.trim().toUpperCase()` | `ManualEntryScreen.tsx:96` | Same file, unchanged | Task 3 | - |
| 3 | Patente FieldRow in confirm screen | `VehicleConfirmScreen.tsx:169` | Same file, row kept | Task 4 | - |

### Contract Matrix
| Endpoint | Old Shape | New Shape | Breaking? | Plan Task |
|----------|-----------|-----------|-----------|-----------|
| `draft.licensePlate` stored | any string, max 10 chars | 6-7 alphanumeric chars (no spaces) | No — read sites handle both | Task 3 |

### External Dependencies (Runtime)
*None — pure local validation and UI rendering.*

### Credential Source Inventory
*None.*
