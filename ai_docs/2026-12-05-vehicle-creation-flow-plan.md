# Vehicle Creation Flow — Implementation Plan

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Add a full Vehicle Creation flow to the Senna app menu, with two entry paths: (1) scan the Argentine DNRPA Cédula de Identificación de Vehículos card using the camera + mock OCR, and (2) manual cascading-form entry with mock catalog data.

**Architecture:** New `vehicle` feature folder parallel to existing `camera`, `recording`, `gallery`. A `vehicleStore` (zustand) holds the form draft across screens. Four new expo-router screens (`create-vehicle`, `vehicle-scan`, `vehicle-manual`, `vehicle-confirm`) compose the flow. No new native dependencies — card scan reuses VisionCamera (already installed); manual form uses RN core Modal + FlatList for pickers.

**Tech Stack:** React Native 0.88 + Expo SDK 58, expo-router ~58, zustand ^5, VisionCamera ^4.7 (card scan), RN `Modal` + `FlatList` (picker UI), tokens.ts design system.

**Wiring Manifest:**
- `vehicleStore` → imported in all 4 screens to read/write draft
- `catalogService` → consumed by `useVehicleCatalog` hook → used in `ManualEntryScreen`
- `cardScanService` → called by `CardScanScreen` after photo capture
- `PickerModal` → used by `ManualEntryScreen` for each cascading field
- `app/(app)/_layout.tsx` → registers 4 new screens
- `app/(app)/menu.tsx` → "New Vehicle" card routes to `create-vehicle`

**Regression Hotspots:**
- `app/(app)/menu.tsx:16-47` — existing cards array; we're adding one entry without touching others
- `app/(app)/_layout.tsx:4-11` — Stack screens; we're adding 4 new screens
- `src/store/index.ts` — exports vehicleStore; must not break existing cameraStore/sessionStore exports

---

## DNRPA Card OCR — Technical Context

The Argentine **Cédula Verde** (DNRPA) contains these parseable fields, all printed as labeled text on the card face:

| Card Label | Field | Example |
|------------|-------|---------|
| DOMINIO | licensePlate | AF619NL |
| MARCA | make | PEUGEOT |
| MODELO | model | 208 FELINE TIPTRONIC 1.6L AM23 |
| TIPO | bodyType | SEDAN 5 PUERTAS |
| USO | use | PRIVADO |
| CHASIS | chassisNumber | BADUWNFPVPG541757 |
| MOTOR | engineNumber | 10PRAQ0009437 |

**QR Code on the physical card — researched and corrected:**

No public DNRPA technical spec exists for the QR payload on the old physical plastic card.
The "QR updates every 24 hours" documentation refers exclusively to the **new digital cédula** (Mi Argentina app) — not the physical plastic card in the user's photo.
The physical card's QR is static and most likely encodes only a short verification URL with plate + cédula number:
`https://www.dnrpa.gov.ar/portal_dnrpa/cedula/controlCedula.php?dom=AF619NL&nro=ASU95565`

**Conclusion:** The QR does NOT contain the full vehicle data (make, model, chassis, motor). All that information exists only as printed labeled text on the card face. **OCR on the printed text is the correct extraction strategy**, not QR scanning.

**Recommended future real implementation — ranked by reliability:**

| Option | Type | Effort | Quality |
|--------|------|--------|---------|
| LLM Vision (GPT-4o / Claude claude-sonnet-4-6) | Cloud API | Low — single structured prompt | Best: understands label→value layout without custom parsing |
| Google Vision API (Document Text Detection) | Cloud API | Medium — needs field mapping | Very good for structured printed text |
| `@react-native-ml-kit/text-recognition` | On-device, free | High — needs regex per field | Good offline fallback |
| QR → DNRPA URL fetch + HTML parse | Unofficial scraping | Medium | Fragile: only gives plate + cédula number, not full vehicle data |

**Recommended path:** Send the captured card photo to an LLM Vision API with a prompt:
> "Extract the following fields from this Argentine DNRPA Cédula de Identificación de Vehículos and return JSON: licensePlate (DOMINIO), make (MARCA), model (MODELO), bodyType (TIPO), use (USO), chassisNumber (CHASIS), engineNumber (MOTOR), cedula (the number printed at the top of the card)."

**For this mockup:** `cardScanService.ts` returns hardcoded fields after a 1.5 s simulated delay. Architecture is designed so the real implementation is a one-file swap in `cardScanService.ts`.

---

## Task 1: VehicleFormData types + vehicleStore

**Spec:**
- Define `VehicleFormData` interface covering all card fields + manual-only fields (year, color, km)
- Create `vehicleStore` with `draft`, `setDraft`, `clearDraft`
- Single source of truth for form data across all 4 screens

**Files:**
- Create: `src/features/vehicle/types.ts`
- Create: `src/store/vehicleStore.ts`
- Modify: `src/store/index.ts`

**Step 1: Create types**

`src/features/vehicle/types.ts`:
```typescript
export interface VehicleFormData {
  // Identification
  licensePlate: string;
  make: string;
  model: string;
  year?: number;
  trim?: string;

  // Physical
  bodyType?: string;    // SEDAN 5 PUERTAS (from card)
  color?: string;       // Manual only

  // Technical
  chassisNumber?: string;
  engineNumber?: string;

  // Admin
  use?: string;         // PRIVADO / COMERCIAL
  cedula?: string;      // Card number, e.g. ASU95565
  odometer?: number;    // km, manual only

  // Meta
  entryMethod: 'card_scan' | 'manual';
}

// tsconfig has exactOptionalPropertyTypes: true, which means Partial<VehicleFormData>
// does NOT allow passing `field: undefined` explicitly — only omitting the key.
// This mapped type explicitly allows undefined values, safe to use with spread merges
// where variables may hold `undefined` at call sites (e.g. reset cascades in ManualEntryScreen).
export type VehicleDraft = { [K in keyof VehicleFormData]?: VehicleFormData[K] | undefined };
```

**Step 2: Create vehicleStore**

`src/store/vehicleStore.ts`:
```typescript
import { create } from 'zustand';
import type { VehicleDraft } from '@features/vehicle/types';

interface VehicleState {
  draft: VehicleDraft;
  setDraft: (fields: VehicleDraft) => void;
  clearDraft: () => void;
}

export const useVehicleStore = create<VehicleState>()((set) => ({
  draft: {},
  setDraft: (fields) => set((s) => ({ draft: { ...s.draft, ...fields } })),
  clearDraft: () => set({ draft: {} }),
}));
```

> **Why `VehicleDraft` instead of `Partial<VehicleFormData>`:** `exactOptionalPropertyTypes: true` in tsconfig means `Partial<T>` only allows *omitting* optional keys, not passing them as `undefined`. ManualEntryScreen resets cascading fields by passing `make: undefined`, which would fail type-checking with plain `Partial`. The mapped type with `| undefined` is the idiomatic fix.

**Step 3: Export from store index**

Add to `src/store/index.ts`:
```typescript
export { useVehicleStore } from './vehicleStore';
```

**Step 4: Verify**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```
Expected: no errors

**Step 5: Commit**
```bash
git add src/features/vehicle/types.ts src/store/vehicleStore.ts src/store/index.ts
git commit -m "feat(vehicle): add VehicleFormData types and vehicleStore"
```

---

## Task 2: Catalog mock service + hook

**Spec:**
- Cascading catalog: Year → Make → Model → Trim
- Each level filtered by prior selections
- Async API shape (easy to swap for real HTTP later)
- Color list covering common Argentine market colors

**Files:**
- Create: `src/features/vehicle/services/catalogService.ts`
- Create: `src/features/vehicle/hooks/useVehicleCatalog.ts`

**Step 1: Create catalogService**

`src/features/vehicle/services/catalogService.ts`:
```typescript
// Mock Argentine vehicle catalog.
// Real implementation: replace each function body with fetch() to your catalog microservice.

const YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015];

const ALL_MAKES = [
  'Chevrolet', 'Citroën', 'Fiat', 'Ford', 'Honda',
  'Nissan', 'Peugeot', 'Renault', 'Toyota', 'Volkswagen',
];

const MODELS_BY_MAKE: Record<string, string[]> = {
  Chevrolet:  ['Cruze', 'Onix', 'S10', 'Tracker'],
  Citroën:    ['Berlingo', 'C3', 'C4', 'C5 Aircross'],
  Fiat:       ['Cronos', 'Palio', 'Pulse', 'Strada', 'Uno'],
  Ford:       ['EcoSport', 'Focus', 'Ka', 'Ranger'],
  Honda:      ['City', 'Civic', 'CR-V', 'HR-V'],
  Nissan:     ['Frontier', 'Kicks', 'March', 'Versa'],
  Peugeot:    ['208', '2008', '308', '3008', '408'],
  Renault:    ['Clio', 'Duster', 'Kangoo', 'Logan', 'Sandero'],
  Toyota:     ['Corolla', 'Etios', 'Hilux', 'RAV4', 'Yaris'],
  Volkswagen: ['Amarok', 'Gol', 'Polo', 'Tiguan', 'Vento'],
};

const TRIMS_BY_MODEL: Record<string, string[]> = {
  '208':     ['Active', 'Allure', 'Feline', 'GT Line'],
  '2008':    ['Active', 'Allure', 'GT Line'],
  '308':     ['Active', 'Allure', 'GT'],
  '3008':    ['Active', 'Allure', 'GT'],
  '408':     ['Active', 'Allure'],
  Gol:       ['Comfortline', 'Highline', 'Trend'],
  Polo:      ['Comfortline', 'Highline', 'TSI'],
  Vento:     ['Comfortline', 'Highline'],
  Onix:      ['Joy', 'LT', 'LTZ', 'Premier'],
  Cruze:     ['LT', 'LTZ', 'Premier'],
  Corolla:   ['Base', 'SE-G', 'XEI', 'XLi'],
  Hilux:     ['DX', 'SRV', 'SRX'],
  Clio:      ['Authentique', 'Expression', 'Mío'],
  Logan:     ['Authentique', 'Expression'],
  Duster:    ['Authentique', 'Expression', 'Iconic'],
  Tracker:   ['LT', 'LTZ', 'Premier'],
  EcoSport:  ['S', 'SE', 'Titanium', 'Storm'],
  Kicks:     ['Advance', 'Exclusive', 'Sense'],
  'HR-V':    ['LX', 'EX', 'EXL', 'Touring'],
  Sandero:   ['Authentique', 'Expression', 'Stepway'],
  Yaris:     ['XS', 'XLS', 'XLS Pack'],
  Cronos:    ['Drive', 'Like', 'Precision'],
  Strada:    ['Endurance', 'Freedom', 'Volcano'],
  Civic:     ['i-Style', 'Sport', 'Turbo'],
  Frontier:  ['S', 'X-Gear', 'LE'],
};

export const COLORS = [
  'Blanco', 'Negro', 'Gris', 'Plata', 'Rojo',
  'Azul', 'Verde', 'Beige', 'Naranja', 'Marrón',
];

export async function fetchYears(): Promise<number[]> {
  return YEARS;
}

export async function fetchMakes(_year: number): Promise<string[]> {
  return ALL_MAKES;
}

export async function fetchModels(make: string, _year: number): Promise<string[]> {
  return MODELS_BY_MAKE[make] ?? [];
}

export async function fetchTrims(make: string, model: string, _year: number): Promise<string[]> {
  return TRIMS_BY_MODEL[model] ?? TRIMS_BY_MODEL[`${make}-${model}`] ?? [];
}
```

**Step 2: Create useVehicleCatalog hook**

`src/features/vehicle/hooks/useVehicleCatalog.ts`:
```typescript
import { useState, useEffect } from 'react';
import * as catalog from '../services/catalogService';

export function useVehicleCatalog(year?: number, make?: string, model?: string) {
  const [years, setYears] = useState<number[]>([]);
  const [makes, setMakes] = useState<string[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [trims, setTrims] = useState<string[]>([]);

  useEffect(() => {
    catalog.fetchYears().then(setYears);
  }, []);

  useEffect(() => {
    if (year == null) { setMakes([]); return; }
    catalog.fetchMakes(year).then(setMakes);
  }, [year]);

  useEffect(() => {
    if (year == null || make == null) { setModels([]); return; }
    catalog.fetchModels(make, year).then(setModels);
  }, [year, make]);

  useEffect(() => {
    if (year == null || make == null || model == null) { setTrims([]); return; }
    catalog.fetchTrims(make, model, year).then(setTrims);
  }, [year, make, model]);

  return { years, makes, models, trims, colors: catalog.COLORS };
}
```

**Step 3: Verify TS**
```bash
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```
Expected: no errors

**Step 4: Commit**
```bash
git add src/features/vehicle/services/catalogService.ts src/features/vehicle/hooks/useVehicleCatalog.ts
git commit -m "feat(vehicle): add mock catalog service and useVehicleCatalog hook"
```

---

## Task 3: Mock OCR card scan service

**Spec:**
- Takes a photo file path, simulates OCR processing with a 1.5 s delay
- Returns `Partial<VehicleFormData>` matching the DNRPA card fields
- Architecture: replace body with real ML Kit / QR scan when ready

**Files:**
- Create: `src/features/vehicle/services/cardScanService.ts`

**Step 1: Create cardScanService**

`src/features/vehicle/services/cardScanService.ts`:
```typescript
import type { VehicleFormData } from '../types';

/**
 * Mock OCR extraction from an Argentine DNRPA Cédula de Identificación de Vehículos.
 *
 * FUTURE REAL IMPLEMENTATION — recommended path:
 *   The QR on the physical card encodes only a short verification URL (plate + cédula number).
 *   It does NOT contain make/model/chassis/motor. All full vehicle data is printed text on the card.
 *
 *   Best: Send the captured photo to an LLM Vision API (GPT-4o or Claude) with a structured prompt:
 *   "Extract: licensePlate(DOMINIO), make(MARCA), model(MODELO), bodyType(TIPO), use(USO),
 *    chassisNumber(CHASIS), engineNumber(MOTOR), cedula(number at top). Return JSON."
 *
 *   Fallback: @react-native-ml-kit/text-recognition (on-device OCR) + regex per labeled field.
 *
 * @param _photoPath Local file URI of the captured card photo (unused in mock)
 */
export async function extractFromCard(
  _photoPath: string,
): Promise<Partial<VehicleFormData>> {
  // Simulate ML / network latency
  await new Promise<void>((resolve) => setTimeout(resolve, 1500));

  // Mock result — replace with real extraction logic
  return {
    licensePlate: 'AF619NL',
    make: 'PEUGEOT',
    model: '208 FELINE TIPTRONIC 1.6L AM23',
    bodyType: 'SEDAN 5 PUERTAS',
    use: 'PRIVADO',
    chassisNumber: 'BADUWNFPVPG541757',
    engineNumber: '10PRAQ0009437',
    cedula: 'ASU95565',
    entryMethod: 'card_scan',
  };
}
```

**Step 2: Commit**
```bash
git add src/features/vehicle/services/cardScanService.ts
git commit -m "feat(vehicle): add mock card scan OCR service (DNRPA Cédula stub)"
```

---

## Task 4: PickerModal component

**Spec:**
- Generic reusable `PickerModal<T>` for single-value selection from a list
- Renders a touchable row; when pressed opens a bottom-sheet `Modal` with `FlatList`
- `disabled` prop locks the field when prerequisite hasn't been selected yet
- Shows a placeholder message indicating which prior field is needed

**Files:**
- Create: `src/features/vehicle/components/PickerModal.tsx`

**Step 1: Create PickerModal**

`src/features/vehicle/components/PickerModal.tsx`:
```tsx
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, Modal, FlatList,
  StyleSheet, SafeAreaView,
} from 'react-native';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

interface Props<T extends string | number> {
  label: string;
  value: T | undefined;
  options: T[];
  onSelect: (value: T) => void;
  disabled?: boolean;
  placeholder?: string;
  formatOption?: (opt: T) => string;
}

export function PickerModal<T extends string | number>({
  label,
  value,
  options,
  onSelect,
  disabled,
  placeholder = 'Seleccionar',
  formatOption = (o) => String(o),
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const isLocked = disabled || options.length === 0;

  return (
    <>
      <View style={styles.field}>
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        <TouchableOpacity
          style={[styles.selector, isLocked && styles.selectorDisabled]}
          onPress={() => setOpen(true)}
          disabled={isLocked}
          activeOpacity={0.7}
        >
          <Text style={[styles.selectorText, value == null && styles.placeholder]}>
            {value != null ? formatOption(value) : placeholder}
          </Text>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={styles.overlay}>
          <TouchableOpacity style={styles.backdrop} onPress={() => setOpen(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.sheetClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={options}
              keyExtractor={(item) => String(item)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.option, item === value && styles.optionSelected]}
                  onPress={() => { onSelect(item); setOpen(false); }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.optionText, item === value && styles.optionTextSelected]}>
                    {formatOption(item)}
                  </Text>
                  {item === value && <Text style={styles.optionCheck}>✓</Text>}
                </TouchableOpacity>
              )}
              contentContainerStyle={{ paddingBottom: Spacing['2xl'] }}
            />
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: Spacing.base },
  label: { ...TextStyle.label, color: Colors.textMuted, marginBottom: Spacing.xs },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  selectorDisabled: { opacity: 0.4 },
  selectorText: { ...TextStyle.body, color: Colors.textPrimary, flex: 1 },
  placeholder: { color: Colors.textMuted },
  chevron: { color: Colors.textMuted, fontSize: 20, marginLeft: Spacing.sm },

  overlay: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: Colors.overlayDark },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    maxHeight: '70%',
    paddingTop: Spacing.lg,
    ...Shadow.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  sheetTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  sheetClose: {
    ...TextStyle.bodyLarge,
    color: Colors.textMuted,
    padding: Spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  optionSelected: { backgroundColor: Colors.accentLight },
  optionText: { ...TextStyle.body, color: Colors.textPrimary, flex: 1 },
  optionTextSelected: { color: Colors.accent },
  optionCheck: { color: Colors.accent, fontSize: 16 },
});
```

**Step 2: Commit**
```bash
git add src/features/vehicle/components/PickerModal.tsx
git commit -m "feat(vehicle): add generic PickerModal for cascading form fields"
```

---

## Task 5: CreateVehicleScreen — method selection

**Spec:**
- Entry point for the flow; clears vehicleStore draft on mount
- Two large cards: "Escanear Cédula" and "Carga Manual"
- Back button returns to menu

**Files:**
- Create: `src/features/vehicle/components/CreateVehicleScreen.tsx`
- Create: `app/(app)/create-vehicle.tsx`

**Step 1: Create the screen component**

`src/features/vehicle/components/CreateVehicleScreen.tsx`:
```tsx
import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native';
import { router } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

export function CreateVehicleScreen() {
  const clearDraft = useVehicleStore((s) => s.clearDraft);

  useEffect(() => {
    clearDraft();
  }, [clearDraft]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Menú</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Nuevo Vehículo</Text>
          <Text style={styles.subtitle}>¿Cómo querés cargar los datos?</Text>
        </View>

        <View style={styles.cards}>
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push('/(app)/vehicle-scan')}
            activeOpacity={0.7}
          >
            <Text style={styles.cardIcon}>⬛</Text>
            <Text style={styles.cardTitle}>Escanear Cédula</Text>
            <Text style={styles.cardSubtitle}>
              Fotografiá la Cédula Verde del vehículo y extraemos los datos automáticamente
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push('/(app)/vehicle-manual')}
            activeOpacity={0.7}
          >
            <Text style={styles.cardIcon}>✎</Text>
            <Text style={styles.cardTitle}>Carga Manual</Text>
            <Text style={styles.cardSubtitle}>
              Ingresá el año, marca, modelo y versión seleccionando de nuestro catálogo
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  container: { flex: 1, paddingHorizontal: Spacing.xl, paddingTop: Spacing.base },
  back: { paddingVertical: Spacing.sm, marginBottom: Spacing.lg },
  backText: { ...TextStyle.body, color: Colors.accent },
  header: { marginBottom: Spacing['3xl'] },
  title: { ...TextStyle.heading1, color: Colors.textPrimary },
  subtitle: { ...TextStyle.body, color: Colors.textSecondary, marginTop: Spacing.sm },
  cards: { gap: Spacing.base },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.xl,
    ...Shadow.card,
  },
  cardIcon: { fontSize: 28, marginBottom: Spacing.md },
  cardTitle: { ...TextStyle.heading3, color: Colors.textPrimary, marginBottom: Spacing.sm },
  cardSubtitle: { ...TextStyle.body, color: Colors.textSecondary },
});
```

**Step 2: Create route file**

`app/(app)/create-vehicle.tsx`:
```tsx
import { CreateVehicleScreen } from '@features/vehicle/components/CreateVehicleScreen';
export default CreateVehicleScreen;
```

**Step 3: Commit**
```bash
git add src/features/vehicle/components/CreateVehicleScreen.tsx app/(app)/create-vehicle.tsx
git commit -m "feat(vehicle): add CreateVehicleScreen method-selection entry point"
```

---

## Task 6: ManualEntryScreen — cascading form

**Spec:**
- Cascading PickerModals: Year → Make → Model → Trim
- When Year changes: reset Make, Model, Trim
- When Make changes: reset Model, Trim
- When Model changes: reset Trim
- Text inputs for License Plate (required) and Odometer (optional)
- Color PickerModal (optional, independent)
- "Continuar" enabled only when Year + Make + Model + Plate are filled
- Saves to vehicleStore, navigates to `vehicle-confirm`

**Files:**
- Create: `src/features/vehicle/components/ManualEntryScreen.tsx`
- Create: `app/(app)/vehicle-manual.tsx`

**Step 1: Create ManualEntryScreen**

`src/features/vehicle/components/ManualEntryScreen.tsx`:
```tsx
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  SafeAreaView, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { router } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { useVehicleCatalog } from '../hooks/useVehicleCatalog';
import { PickerModal } from './PickerModal';
import { COLORS } from '../services/catalogService';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

export function ManualEntryScreen() {
  const setDraft = useVehicleStore((s) => s.setDraft);

  const [year, setYear] = useState<number | undefined>();
  const [make, setMake] = useState<string | undefined>();
  const [model, setModel] = useState<string | undefined>();
  const [trim, setTrim] = useState<string | undefined>();
  const [color, setColor] = useState<string | undefined>();
  const [licensePlate, setLicensePlate] = useState('');
  const [odometer, setOdometer] = useState('');

  const { years, makes, models, trims } = useVehicleCatalog(year, make, model);

  const canContinue =
    year != null && make != null && model != null && licensePlate.trim().length > 0;

  function handleYearSelect(y: number) {
    setYear(y);
    setMake(undefined);
    setModel(undefined);
    setTrim(undefined);
  }

  function handleMakeSelect(m: string) {
    setMake(m);
    setModel(undefined);
    setTrim(undefined);
  }

  function handleModelSelect(m: string) {
    setModel(m);
    setTrim(undefined);
  }

  function handleContinue() {
    setDraft({
      year,
      make,
      model,
      trim,
      color,
      licensePlate: licensePlate.trim().toUpperCase(),
      odometer: odometer ? parseInt(odometer, 10) : undefined,
      entryMethod: 'manual',
    });
    router.push('/(app)/vehicle-confirm');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.backText}>‹ Volver</Text>
          </TouchableOpacity>
          <Text style={styles.screenTitle}>Carga Manual</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
        >
          <PickerModal
            label="Año"
            value={year}
            options={years}
            onSelect={handleYearSelect}
            placeholder="Seleccioná el año"
          />
          <PickerModal
            label="Marca"
            value={make}
            options={makes}
            onSelect={handleMakeSelect}
            disabled={year == null}
            placeholder={year == null ? 'Primero seleccioná el año' : 'Seleccioná la marca'}
          />
          <PickerModal
            label="Modelo"
            value={model}
            options={models}
            onSelect={handleModelSelect}
            disabled={make == null}
            placeholder={make == null ? 'Primero seleccioná la marca' : 'Seleccioná el modelo'}
          />
          <PickerModal
            label="Versión"
            value={trim}
            options={trims}
            onSelect={setTrim}
            disabled={model == null}
            placeholder={
              model == null
                ? 'Primero seleccioná el modelo'
                : trims.length === 0
                ? 'Sin versiones disponibles'
                : 'Seleccioná la versión (opcional)'
            }
          />
          <PickerModal
            label="Color"
            value={color}
            options={COLORS}
            onSelect={setColor}
            placeholder="Seleccioná el color (opcional)"
          />

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>PATENTE *</Text>
            <TextInput
              style={styles.input}
              value={licensePlate}
              onChangeText={setLicensePlate}
              placeholder="Ej: AF619NL"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="characters"
              maxLength={10}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>ODÓMETRO (km) — opcional</Text>
            <TextInput
              style={styles.input}
              value={odometer}
              onChangeText={setOdometer}
              placeholder="Ej: 45000"
              placeholderTextColor={Colors.textMuted}
              keyboardType="numeric"
            />
          </View>

          <TouchableOpacity
            style={[styles.cta, !canContinue && styles.ctaDisabled]}
            onPress={handleContinue}
            disabled={!canContinue}
            activeOpacity={0.8}
          >
            <Text style={styles.ctaText}>Continuar →</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  backText: { ...TextStyle.body, color: Colors.accent, width: 60 },
  screenTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  form: { padding: Spacing.xl, paddingBottom: Spacing['5xl'] },
  field: { marginBottom: Spacing.base },
  fieldLabel: { ...TextStyle.label, color: Colors.textMuted, marginBottom: Spacing.xs },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    ...TextStyle.body,
    color: Colors.textPrimary,
  },
  cta: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginTop: Spacing.xl,
    ...Shadow.md,
  },
  ctaDisabled: { backgroundColor: Colors.border },
  ctaText: { ...TextStyle.ctaLarge, color: Colors.white },
});
```

**Step 2: Create route file**

`app/(app)/vehicle-manual.tsx`:
```tsx
import { ManualEntryScreen } from '@features/vehicle/components/ManualEntryScreen';
export default ManualEntryScreen;
```

**Step 3: Manual cascade smoke test**

Navigate: Menu → New Vehicle → Carga Manual
- Year picker shows 2025–2015 ✓
- Select 2023 → Make picker unlocks ✓
- Select Peugeot → Model shows ['208', '2008', '308', '3008', '408'] ✓
- Select 208 → Trim shows ['Active', 'Allure', 'Feline', 'GT Line'] ✓
- Continuar stays disabled until plate is filled ✓

**Step 4: Commit**
```bash
git add src/features/vehicle/components/ManualEntryScreen.tsx app/(app)/vehicle-manual.tsx
git commit -m "feat(vehicle): add ManualEntryScreen with cascading catalog pickers"
```

---

## Task 7: CardScanScreen

**Spec:**
- Reuses existing `useCameraDevice` / `useCameraFormat` hooks (no new native deps)
- Note: `useCameraDevice` reads `activeLens` from `cameraStore`, so the card scan inherits whatever lens the user last set in the recording screen. Acceptable for the mockup. Future improvement: a dedicated `useSimpleCameraDevice()` that always returns the default wide back camera.
- Shows VisionCamera in photo mode with a card-shaped frame overlay (ISO 7810 ID-1 aspect ratio: 1.586)
- "Capturar" button → `takePhoto()` → `extractFromCard()` → navigate to confirm
- Loading spinner during the 1.5 s mock OCR
- Error banner with "Reintentar" if takePhoto fails

**Files:**
- Create: `src/features/vehicle/components/CardScanScreen.tsx`
- Create: `app/(app)/vehicle-scan.tsx`

**Step 1: Create CardScanScreen**

`src/features/vehicle/components/CardScanScreen.tsx`:
```tsx
import React, { useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, ActivityIndicator,
} from 'react-native';
import { Camera } from 'react-native-vision-camera';
import { router } from 'expo-router';
import { useCameraDevice } from '@features/camera/hooks/useCameraDevice';
import { useCameraFormat } from '@features/camera/hooks/useCameraFormat';
import { useVehicleStore } from '@store/index';
import { extractFromCard } from '../services/cardScanService';
import { Colors, TextStyle, Spacing, Radius } from '@shared/ui';

type ScreenState = 'idle' | 'processing' | 'error';

export function CardScanScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice();
  const format = useCameraFormat(device);
  const setDraft = useVehicleStore((s) => s.setDraft);
  const [screenState, setScreenState] = useState<ScreenState>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleCapture() {
    if (cameraRef.current == null || screenState === 'processing') return;
    setScreenState('processing');
    try {
      const photo = await cameraRef.current.takePhoto({ flash: 'off' });
      const extracted = await extractFromCard(photo.path);
      setDraft(extracted);
      router.push('/(app)/vehicle-confirm');
    } catch {
      setErrorMsg('No se pudo procesar la imagen. Intentá de nuevo.');
      setScreenState('error');
    }
  }

  if (device == null) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <TouchableOpacity style={styles.backFallback} onPress={() => router.back()}>
          <Text style={styles.backFallbackText}>‹ Volver</Text>
        </TouchableOpacity>
        <Text style={styles.noCamera}>Cámara no disponible</Text>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        {...(format != null && { format })}
        isActive={screenState !== 'processing'}
        photo={true}
      />

      {/* Top bar */}
      <SafeAreaView style={styles.topBar} pointerEvents="box-none">
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Escanear Cédula</Text>
        <View style={{ width: 44 }} />
      </SafeAreaView>

      {/* Card frame overlay */}
      <View style={styles.frameWrapper} pointerEvents="none">
        <View style={styles.cardFrame} />
        <Text style={styles.frameHint}>Encuadrá la Cédula Verde</Text>
      </View>

      {/* Processing overlay */}
      {screenState === 'processing' && (
        <View style={styles.processingOverlay}>
          <ActivityIndicator size="large" color={Colors.accent} />
          <Text style={styles.processingText}>Procesando…</Text>
        </View>
      )}

      {/* Error banner */}
      {screenState === 'error' && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => setScreenState('idle')}>
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Capture button */}
      {screenState === 'idle' && (
        <View style={styles.captureBar}>
          <TouchableOpacity
            style={styles.captureBtn}
            onPress={handleCapture}
            activeOpacity={0.8}
          >
            <Text style={styles.captureBtnText}>Capturar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.black },
  container: { flex: 1, backgroundColor: Colors.black },
  center: { justifyContent: 'center', alignItems: 'center' },
  backFallback: { position: 'absolute', top: 60, left: Spacing.xl },
  backFallbackText: { ...TextStyle.body, color: Colors.accent },
  noCamera: { ...TextStyle.body, color: Colors.white },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    backgroundColor: 'transparent',
  },
  closeBtn: {
    width: 44, height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.overlayMedium,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: { color: Colors.white, fontSize: 18 },
  topTitle: { ...TextStyle.heading3, color: Colors.white },

  frameWrapper: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardFrame: {
    width: '85%',
    aspectRatio: 1.586, // ISO 7810 ID-1: 85.6 × 54 mm
    borderWidth: 2,
    borderColor: Colors.accent,
    borderRadius: Radius.md,
    backgroundColor: 'transparent',
  },
  frameHint: {
    ...TextStyle.body,
    color: Colors.white,
    marginTop: Spacing.base,
    backgroundColor: Colors.overlayMedium,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },

  processingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.overlayDark,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.base,
  },
  processingText: { ...TextStyle.body, color: Colors.white },

  errorBanner: {
    position: 'absolute',
    bottom: 120,
    left: Spacing.xl,
    right: Spacing.xl,
    backgroundColor: Colors.dangerLight,
    borderRadius: Radius.md,
    padding: Spacing.base,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  errorBannerText: { ...TextStyle.body, color: Colors.dangerText },
  retryText: { ...TextStyle.cta, color: Colors.accent },

  captureBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingBottom: Spacing['3xl'],
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
  },
  captureBtn: {
    backgroundColor: Colors.accent,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing['4xl'],
    borderRadius: Radius.full,
  },
  captureBtnText: { ...TextStyle.ctaLarge, color: Colors.white },
});
```

**Step 2: Create route**

`app/(app)/vehicle-scan.tsx`:
```tsx
import { CardScanScreen } from '@features/vehicle/components/CardScanScreen';
export default CardScanScreen;
```

**Step 3: Commit**
```bash
git add src/features/vehicle/components/CardScanScreen.tsx app/(app)/vehicle-scan.tsx
git commit -m "feat(vehicle): add CardScanScreen with VisionCamera + mock OCR"
```

---

## Task 8: VehicleConfirmScreen — review and mock submit

**Spec:**
- Displays all filled fields from `vehicleStore.draft` in labelled sections
- Badge shows entry method (card scan vs manual)
- "Crear Vehículo" → 1 s mock submit → success screen → `router.replace('/(app)/menu')`
- "‹ Editar" navigates back (stack pops to scan or manual screen)
- `clearDraft()` called after success navigation

**Files:**
- Create: `src/features/vehicle/components/VehicleConfirmScreen.tsx`
- Create: `app/(app)/vehicle-confirm.tsx`

**Step 1: Create VehicleConfirmScreen**

`src/features/vehicle/components/VehicleConfirmScreen.tsx`:
```tsx
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView,
  ScrollView, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

type SubmitState = 'idle' | 'submitting' | 'success';

function FieldRow({ label, value }: { label: string; value?: string | number }) {
  if (value == null || value === '') return null;
  return (
    <View style={rowStyles.row}>
      <Text style={rowStyles.label}>{label}</Text>
      <Text style={rowStyles.value}>{String(value)}</Text>
    </View>
  );
}
const rowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  label: { ...TextStyle.body, color: Colors.textSecondary, flex: 1 },
  value: { ...TextStyle.body, color: Colors.textPrimary, flex: 2, textAlign: 'right' },
});

export function VehicleConfirmScreen() {
  const draft = useVehicleStore((s) => s.draft);
  const clearDraft = useVehicleStore((s) => s.clearDraft);
  const [submitState, setSubmitState] = useState<SubmitState>('idle');

  async function handleCreate() {
    setSubmitState('submitting');
    // TODO: replace with real API call
    console.log('[VehicleConfirm] Creating vehicle (mock):', JSON.stringify(draft, null, 2));
    await new Promise<void>((r) => setTimeout(r, 1000));
    setSubmitState('success');
    setTimeout(() => {
      clearDraft();
      router.replace('/(app)/menu');
    }, 1500);
  }

  if (submitState === 'success') {
    return (
      <SafeAreaView style={[styles.safe, styles.successContainer]}>
        <Text style={styles.successIcon}>✓</Text>
        <Text style={styles.successTitle}>Vehículo creado</Text>
        <Text style={styles.successSubtitle}>Redirigiendo al menú…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Editar</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Confirmar Datos</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.methodBadge}>
          <Text style={styles.methodText}>
            {draft.entryMethod === 'card_scan'
              ? '◉ Escaneado desde Cédula'
              : '✎ Carga manual'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>IDENTIFICACIÓN</Text>
          <FieldRow label="Patente" value={draft.licensePlate} />
          <FieldRow label="Cédula" value={draft.cedula} />
          <FieldRow label="Chasis" value={draft.chassisNumber} />
          <FieldRow label="Motor" value={draft.engineNumber} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>VEHÍCULO</Text>
          <FieldRow label="Año" value={draft.year} />
          <FieldRow label="Marca" value={draft.make} />
          <FieldRow label="Modelo" value={draft.model} />
          <FieldRow label="Versión" value={draft.trim} />
          <FieldRow label="Carrocería" value={draft.bodyType} />
          <FieldRow label="Color" value={draft.color} />
          <FieldRow label="Uso" value={draft.use} />
        </View>

        {draft.odometer != null && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ESTADO</Text>
            <FieldRow
              label="Odómetro"
              value={`${draft.odometer.toLocaleString('es-AR')} km`}
            />
          </View>
        )}

        <TouchableOpacity
          style={[styles.cta, submitState === 'submitting' && styles.ctaSubmitting]}
          onPress={handleCreate}
          disabled={submitState === 'submitting'}
          activeOpacity={0.8}
        >
          {submitState === 'submitting' ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.ctaText}>Crear Vehículo</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  backText: { ...TextStyle.body, color: Colors.accent, width: 60 },
  screenTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  scroll: { padding: Spacing.xl, paddingBottom: Spacing['5xl'] },
  methodBadge: {
    backgroundColor: Colors.accentLight,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
    alignSelf: 'flex-start',
    marginBottom: Spacing.xl,
  },
  methodText: { ...TextStyle.bodySmall, color: Colors.accent },
  section: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    marginBottom: Spacing.base,
    ...Shadow.sm,
  },
  sectionTitle: { ...TextStyle.label, color: Colors.textMuted, marginBottom: Spacing.sm },
  cta: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginTop: Spacing.xl,
    ...Shadow.md,
  },
  ctaSubmitting: { backgroundColor: Colors.accentLight },
  ctaText: { ...TextStyle.ctaLarge, color: Colors.white },

  successContainer: { justifyContent: 'center', alignItems: 'center', gap: Spacing.base },
  successIcon: { fontSize: 72, color: Colors.success },
  successTitle: { ...TextStyle.heading1, color: Colors.textPrimary },
  successSubtitle: { ...TextStyle.body, color: Colors.textSecondary },
});
```

**Step 2: Create route**

`app/(app)/vehicle-confirm.tsx`:
```tsx
import { VehicleConfirmScreen } from '@features/vehicle/components/VehicleConfirmScreen';
export default VehicleConfirmScreen;
```

**Step 3: Commit**
```bash
git add src/features/vehicle/components/VehicleConfirmScreen.tsx app/(app)/vehicle-confirm.tsx
git commit -m "feat(vehicle): add VehicleConfirmScreen with mock submit and success state"
```

---

## Task 9: Wire routing + menu + alias

**Spec:**
- Register 4 new screens in `app/(app)/_layout.tsx`
- Add "New Vehicle" card to `app/(app)/menu.tsx`
- Create feature barrel `src/features/vehicle/index.ts`
- Full end-to-end smoke test of both paths

**Files:**
- Modify: `app/(app)/_layout.tsx`
- Modify: `app/(app)/menu.tsx`
- Create: `src/features/vehicle/index.ts`

**Step 1: Confirm path alias (no change needed)**

`tsconfig.json` already has `"@features/*": ["./src/features/*"]` — a wildcard that automatically
covers `@features/vehicle/*`. Do NOT add a redundant specific entry.
`babel.config.js` has no `module-resolver` plugin; Expo SDK 58 handles tsconfig paths natively via
Metro. No babel change is needed.

**Step 2: Register screens in layout**

Add to `app/(app)/_layout.tsx` inside the `<Stack>`:
```tsx
<Stack.Screen name="create-vehicle" />
<Stack.Screen name="vehicle-scan" options={{ animation: 'fade', gestureEnabled: false }} />
<Stack.Screen name="vehicle-manual" />
<Stack.Screen name="vehicle-confirm" />
```

**Step 3: Add "New Vehicle" to menu**

In `app/(app)/menu.tsx`, insert before the disabled "reports" card:
```typescript
{
  id: 'new-vehicle',
  title: 'New Vehicle',
  subtitle: 'Register a vehicle',
  icon: '◉',
  onPress: () => router.push('/(app)/create-vehicle'),
},
```

**Step 4: Create feature barrel**

`src/features/vehicle/index.ts`:
```typescript
export type { VehicleFormData } from './types';
export { CreateVehicleScreen } from './components/CreateVehicleScreen';
export { ManualEntryScreen } from './components/ManualEntryScreen';
export { CardScanScreen } from './components/CardScanScreen';
export { VehicleConfirmScreen } from './components/VehicleConfirmScreen';
export { PickerModal } from './components/PickerModal';
```

**Step 5: TypeScript check**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```
Expected: no errors

**Step 6: Hot reload and full smoke test**
```bash
# Force-stop + re-open to pick up store and routing changes
/Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

Manual path checklist:
- [ ] Menu shows "New Vehicle" card (◉)
- [ ] → Create Vehicle: two method cards visible
- [ ] → Carga Manual: year/make/model cascade works, locked fields show hints
- [ ] Fill plate → Continuar unlocks → Confirm shows all sections
- [ ] Crear Vehículo → spinner → success screen → returns to menu

Scan path checklist:
- [ ] → Escanear Cédula: camera opens with sky-blue card frame
- [ ] Capturar → spinner "Procesando…" for ~1.5 s
- [ ] → Confirm shows Peugeot AF619NL / ASU95565 data from mock OCR
- [ ] Crear Vehículo → success → menu

**Step 7: Commit**
```bash
git add app/(app)/_layout.tsx app/(app)/menu.tsx src/features/vehicle/index.ts
git commit -m "feat(vehicle): wire vehicle creation flow into routing and menu"
```

---

## Plan Verification Checklist

Run `/essentials-execute @ai_docs/2026-12-05-vehicle-creation-flow-plan.md` to implement this plan.

After execution, run `/essentials-check @ai_docs/2026-12-05-vehicle-creation-flow-plan.md` to verify.

### Wiring Manifest
| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| `VehicleFormData` type | `src/features/vehicle/types.ts` | `vehicleStore`, `cardScanService` | Task 1 |
| `useVehicleStore` | `src/store/vehicleStore.ts` | `src/store/index.ts` | Task 1 |
| Cascading catalog | `catalogService.ts` | `useVehicleCatalog` hook | Task 2 |
| `useVehicleCatalog` hook | `hooks/useVehicleCatalog.ts` | `ManualEntryScreen` | Task 2 |
| Mock OCR | `services/cardScanService.ts` | `CardScanScreen.handleCapture` | Task 3 |
| `PickerModal` | `components/PickerModal.tsx` | `ManualEntryScreen` (5× fields) | Task 4 |
| `CreateVehicleScreen` | `components/CreateVehicleScreen.tsx` | `app/(app)/create-vehicle.tsx` | Task 5 |
| `ManualEntryScreen` | `components/ManualEntryScreen.tsx` | `app/(app)/vehicle-manual.tsx` | Task 6 |
| `CardScanScreen` | `components/CardScanScreen.tsx` | `app/(app)/vehicle-scan.tsx` | Task 7 |
| `VehicleConfirmScreen` | `components/VehicleConfirmScreen.tsx` | `app/(app)/vehicle-confirm.tsx` | Task 8 |
| All 4 routes | `app/(app)/*.tsx` | `app/(app)/_layout.tsx` | Task 9 |
| Menu entry | `app/(app)/menu.tsx` card array | routes to `create-vehicle` | Task 9 |
| Path alias `@features/vehicle` | `tsconfig.json` + `babel.config.js` | TypeScript + Metro | Task 9 |

### Regression Hotspots
| # | Behavior | Old Location | New Location | Plan Task | Verified |
|---|----------|-------------|-------------|-----------|----------|
| 1 | Existing menu cards (Record, Review, Reports, Settings) | `menu.tsx:16-47` | unchanged, new card inserted before Reports | Task 9 | [ ] |
| 2 | Stack navigation animations (record fade, preview fade) | `_layout.tsx:4-11` | unchanged, 4 new screens appended | Task 9 | [ ] |
| 3 | `useSessionStore` / `useCameraStore` exports | `store/index.ts` | unchanged, new export appended | Task 1 | [ ] |

### Contract Matrix
| Endpoint | Old Shape | New Shape | Breaking? | Plan Task |
|----------|-----------|-----------|-----------|-----------|
| `vehicleStore.setDraft` | — (new) | `(fields: Partial<VehicleFormData>) => void` | No | Task 1 |
| `extractFromCard(path)` | — (new) | `Promise<Partial<VehicleFormData>>` | No | Task 3 |
| `fetchModels(make, year)` | — (new) | `Promise<string[]>` | No | Task 2 |
| `takePhoto()` | existing VisionCamera API | unchanged (reused in CardScanScreen) | No | Task 7 |

### External Dependencies (Runtime)
| Dependency | Type | Endpoint | Auth | Integration Test | Verified? |
|------------|------|----------|------|-----------------|-----------|
| Catalog API | Mock only | — | — | Manual smoke test via UI | N/A |
| OCR API | Mock only | — | — | Manual smoke test via UI | N/A |

*(No real external deps in this mockup phase — all integration points are stubbed and ready to be replaced.)*

### Credential Source Inventory
*(None — mockup phase only, no external API calls)*
