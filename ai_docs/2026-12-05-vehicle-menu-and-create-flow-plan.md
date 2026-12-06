# Vehicle Menu & Create Flow Improvement Plan

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Redesign the menu to show a persisted vehicle list with an Add button, extend the creation flow with a capture choice step (360 video or photo shotlist), add color circles to the color picker, and translate all UI text to Spanish.

**Architecture:** Add `SavedVehicle` to the vehicle store (MMKV-persisted), rework the menu screen into a vehicle-list view, inject a post-creation "capture choice" screen before returning to menu, and add a photo shotlist screen driven by existing `VEHICLE_GUIDES` data.

**Tech Stack:** expo-router (Stack navigation), zustand + react-native-mmkv, React Native core components, existing design tokens (`@shared/ui`), `VEHICLE_GUIDES` from `@features/vehicle-guides`.

**Wiring Manifest:**
| Interface | Implementation | Registration |
|-----------|----------------|--------------|
| `SavedVehicle` type | `src/features/vehicle/types.ts` | imported by vehicleStore, MenuScreen |
| `addVehicle` store action | `src/store/vehicleStore.ts` | called in VehicleConfirmScreen after mock create |
| `vehicle-capture-choice` route | `app/(app)/vehicle-capture-choice.tsx` | `app/(app)/_layout.tsx` Stack.Screen |
| `photo-shotlist` route | `app/(app)/photo-shotlist.tsx` | `app/(app)/_layout.tsx` Stack.Screen |
| `COLOR_HEX_MAP` | `src/features/vehicle/services/catalogService.ts` | imported by ManualEntryScreen |

**Regression Hotspots:**
- `VehicleConfirmScreen` currently clears draft and goes to menu on success — after this plan it goes to `vehicle-capture-choice` instead (`src/features/vehicle/components/VehicleConfirmScreen.tsx:92-95`)
- `vehicleStore` currently only holds `draft` — adding `savedVehicles` must not change existing `draft` behavior (`src/store/vehicleStore.ts`)
- `PickerModal` is generic `<T extends string | number>` — adding `renderPrefix` must keep it fully backwards-compatible (`src/features/vehicle/components/PickerModal.tsx`)
- Babel plugin order (worklets-core first, reanimated last) must stay untouched

---

## Task 1: Add `SavedVehicle` type and extend vehicleStore with MMKV persistence

**Spec:**
- Add `SavedVehicle` interface: `VehicleFormData` fields + `id: string` + `createdAt: number`
- Add `savedVehicles: SavedVehicle[]` to store state
- Add `addVehicle(v: SavedVehicle): void` action
- Persist `savedVehicles` in MMKV under key `'saved_vehicles'`; hydrate on store creation

**Files:**
- Modify: `src/features/vehicle/types.ts`
- Modify: `src/store/vehicleStore.ts`

**Step 1: Update types**

Edit `src/features/vehicle/types.ts`, append after the existing exports:

```ts
export interface SavedVehicle extends VehicleFormData {
  id: string;
  createdAt: number;
}
```

**Step 2: Update vehicleStore**

Replace `src/store/vehicleStore.ts` with:

```ts
import { create } from 'zustand';
import type { VehicleDraft, SavedVehicle } from '@features/vehicle/types';
import { storage } from '@shared/native-config/storage';

const STORAGE_KEY = 'saved_vehicles';

function loadVehicles(): SavedVehicle[] {
  try {
    const raw = storage.getString(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SavedVehicle[];
  } catch {
    return [];
  }
}

interface VehicleState {
  draft: VehicleDraft;
  savedVehicles: SavedVehicle[];
  setDraft: (fields: VehicleDraft) => void;
  clearDraft: () => void;
  addVehicle: (vehicle: SavedVehicle) => void;
}

export const useVehicleStore = create<VehicleState>()((set) => ({
  draft: {},
  savedVehicles: loadVehicles(),
  setDraft: (fields) => set((s) => ({ draft: { ...s.draft, ...fields } })),
  clearDraft: () => set({ draft: {} }),
  addVehicle: (vehicle) =>
    set((s) => {
      const next = [vehicle, ...s.savedVehicles];
      storage.set(STORAGE_KEY, JSON.stringify(next));
      return { savedVehicles: next };
    }),
}));
```

**Step 3: Verify TypeScript compiles**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app && \
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit 2>&1 | head -40
```
Expected: no errors related to `SavedVehicle` or `vehicleStore`.

**Step 4: Commit**
```bash
git add src/features/vehicle/types.ts src/store/vehicleStore.ts
git commit -m "feat(vehicle): add SavedVehicle type and persist vehicle list in MMKV"
```

---

## Task 2: Translate login screen and menu to Spanish

**Spec:**
- `app/index.tsx`: "Sign In" → "Ingresar", placeholder "Password" → "Contraseña", bypass note → Spanish
- `app/(app)/menu.tsx`: All card titles/subtitles to Spanish; fix subtitle to "CAPTURA DE VEHÍCULOS"

**Files:**
- Modify: `app/index.tsx`
- Modify: `app/(app)/menu.tsx`

**Step 1: Update login screen**

In `app/index.tsx`, change:
- `<Text style={styles.inputPlaceholderText}>Password</Text>` → `Contraseña`
- `<Text style={styles.buttonText}>Sign In</Text>` → `Ingresar`
- `<Text style={styles.note}>PoC build — authentication is bypassed</Text>` → `PoC — autenticación omitida`
- `<Text style={styles.tagline}>VEHICLE CAPTURE</Text>` → `CAPTURA DE VEHÍCULOS`

**Step 2: Update menu screen cards**

In `app/(app)/menu.tsx`, update the `cards` array and header:
- `title: 'Record'` → `'Grabar'`, `subtitle: 'Walk-around video capture'` → `'Video walk-around del vehículo'`
- `title: 'Review'` → `'Revisar'`, `subtitle: 'Browse saved recordings'` → `'Ver grabaciones guardadas'`
- `title: 'New Vehicle'` → `'Nuevo Vehículo'`, `subtitle: 'Register a vehicle'` → `'Registrar un vehículo'`
- `title: 'Reports'` → `'Reportes'`, `subtitle: 'Coming soon'` → `'Próximamente'`
- `title: 'Settings'` → `'Configuración'`, `subtitle: 'Coming soon'` → `'Próximamente'`
- `<Text style={styles.subtitle}>VEHICLE CAPTURE</Text>` → `CAPTURA DE VEHÍCULOS`

**Step 3: Verify (hot-reload)**
Restart app, confirm all text renders in Spanish.

**Step 4: Commit**
```bash
git add app/index.tsx app/(app)/menu.tsx
git commit -m "i18n: translate login and main menu to Spanish"
```

---

## Task 3: Redesign Menu screen — vehicle list with Add button

**Spec:**
- Replace current 2-column grid layout with two sections:
  1. **Mis Vehículos** — `FlatList` of `SavedVehicle` cards (empty state if none)
  2. **Acciones rápidas** — small row: "Grabar", "Revisar" (existing routes)
- Sticky bottom "Nuevo Vehículo" button (navigates to `/(app)/create-vehicle`)
- Vehicle card shows: `year make model` as title, `licensePlate` as subtitle, entry method badge
- Keep `SENNA` / `CAPTURA DE VEHÍCULOS` header

**Files:**
- Modify: `app/(app)/menu.tsx`

**Step 1: Rewrite menu.tsx**

Replace the entire file content with:

```tsx
import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  FlatList, SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import type { SavedVehicle } from '@features/vehicle/types';

function VehicleCard({ vehicle }: { vehicle: SavedVehicle }) {
  const title = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ');
  const badge = vehicle.entryMethod === 'card_scan' ? 'Cédula' : 'Manual';
  return (
    <View style={styles.vehicleCard}>
      <View style={styles.vehicleCardBody}>
        <Text style={styles.vehicleTitle}>{title || 'Vehículo sin nombre'}</Text>
        <Text style={styles.vehiclePlate}>{vehicle.licensePlate}</Text>
        {vehicle.color ? <Text style={styles.vehicleDetail}>{vehicle.color}</Text> : null}
      </View>
      <View style={styles.vehicleBadge}>
        <Text style={styles.vehicleBadgeText}>{badge}</Text>
      </View>
    </View>
  );
}

function EmptyVehicles() {
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>◎</Text>
      <Text style={styles.emptyTitle}>Sin vehículos</Text>
      <Text style={styles.emptySubtitle}>
        Todavía no hay vehículos registrados.{'\n'}Presioná "Nuevo Vehículo" para comenzar.
      </Text>
    </View>
  );
}

export default function MenuScreen() {
  const savedVehicles = useVehicleStore((s) => s.savedVehicles);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.appName}>SENNA</Text>
          <Text style={styles.subtitle}>CAPTURA DE VEHÍCULOS</Text>
        </View>

        {/* Vehicle list */}
        <Text style={styles.sectionLabel}>MIS VEHÍCULOS</Text>
        <FlatList
          data={savedVehicles}
          keyExtractor={(v) => v.id}
          renderItem={({ item }) => <VehicleCard vehicle={item} />}
          ListEmptyComponent={<EmptyVehicles />}
          contentContainerStyle={styles.listContent}
          style={styles.list}
          showsVerticalScrollIndicator={false}
        />

        {/* Quick actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickBtn}
            onPress={() => router.push('/(app)/record')}
            activeOpacity={0.7}
          >
            <Text style={styles.quickBtnText}>⬤  Grabar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickBtn}
            onPress={() => router.push('/(app)/review')}
            activeOpacity={0.7}
          >
            <Text style={styles.quickBtnText}>▶  Revisar</Text>
          </TouchableOpacity>
        </View>

        {/* Add vehicle CTA */}
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push('/(app)/create-vehicle')}
          activeOpacity={0.8}
        >
          <Text style={styles.addBtnText}>+ Nuevo Vehículo</Text>
        </TouchableOpacity>

        <Text style={styles.version}>PoC v0.1.0</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  container: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing['2xl'],
    paddingBottom: Spacing.base,
  },
  header: { marginBottom: Spacing.xl },
  appName: { ...TextStyle.displayLogo, color: Colors.textPrimary },
  subtitle: {
    ...TextStyle.tagline,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
  sectionLabel: {
    ...TextStyle.label,
    color: Colors.textMuted,
    marginBottom: Spacing.sm,
  },
  list: { flex: 1 },
  listContent: { paddingBottom: Spacing.base, flexGrow: 1 },

  vehicleCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    ...Shadow.card,
  },
  vehicleCardBody: { flex: 1 },
  vehicleTitle: { ...TextStyle.cardTitle, color: Colors.textPrimary },
  vehiclePlate: {
    ...TextStyle.mono,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  vehicleDetail: {
    ...TextStyle.bodySmall,
    color: Colors.textMuted,
    marginTop: 2,
  },
  vehicleBadge: {
    backgroundColor: Colors.accentLight,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    marginLeft: Spacing.sm,
  },
  vehicleBadgeText: { ...TextStyle.bodySmall, color: Colors.accent },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing['4xl'],
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 40, color: Colors.border },
  emptyTitle: { ...TextStyle.heading3, color: Colors.textMuted },
  emptySubtitle: {
    ...TextStyle.body,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },

  quickActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.base,
    marginBottom: Spacing.sm,
  },
  quickBtn: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    ...Shadow.sm,
  },
  quickBtnText: { ...TextStyle.cta, color: Colors.textPrimary },

  addBtn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginTop: Spacing.sm,
    ...Shadow.md,
  },
  addBtnText: { ...TextStyle.ctaLarge, color: Colors.white },

  version: {
    ...TextStyle.caption,
    color: Colors.border,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
```

**Step 2: Verify**
Hot-reload. Menu should show SENNA header, empty vehicle state, quick-action row, and "+ Nuevo Vehículo" button.

**Step 3: Commit**
```bash
git add app/(app)/menu.tsx
git commit -m "feat(menu): redesign as vehicle list with add button"
```

---

## Task 4: Color circles in color PickerModal

**Spec:**
- Add `COLOR_HEX_MAP` to `catalogService.ts` mapping each Spanish color name to a hex string
- Add optional `renderPrefix?: (option: T) => React.ReactNode` prop to `PickerModal`
- Use `renderPrefix` in `ManualEntryScreen` for the color field to show a filled circle
- Also show color circle in the selector trigger when a color is selected

**Files:**
- Modify: `src/features/vehicle/services/catalogService.ts`
- Modify: `src/features/vehicle/components/PickerModal.tsx`
- Modify: `src/features/vehicle/components/ManualEntryScreen.tsx`

**Step 1: Add COLOR_HEX_MAP to catalogService.ts**

After the `COLORS` array in `src/features/vehicle/services/catalogService.ts`, append:

```ts
export const COLOR_HEX_MAP: Record<string, string> = {
  Blanco:  '#F5F5F5',
  Negro:   '#1A1A1A',
  Gris:    '#808080',
  Plata:   '#C0C0C0',
  Rojo:    '#DC2626',
  Azul:    '#2563EB',
  Verde:   '#16A34A',
  Beige:   '#D4B896',
  Naranja: '#EA580C',
  Marrón:  '#92400E',
};
```

**Step 2: Add `renderPrefix` prop to PickerModal**

In `src/features/vehicle/components/PickerModal.tsx`:

1. Add `renderPrefix?: (option: T) => React.ReactNode` to the `Props` interface.
2. Destructure it in the component function params.
3. In the selector trigger (line ~40), before the text, render `{renderPrefix && value != null ? renderPrefix(value) : null}`.
4. In each `FlatList` option row (line ~66), before `<Text style={...}>`, render `{renderPrefix ? renderPrefix(item) : null}`.

Full updated Props interface:
```ts
interface Props<T extends string | number> {
  label: string;
  value: T | undefined;
  options: T[];
  onSelect: (value: T) => void;
  disabled?: boolean;
  placeholder?: string;
  formatOption?: (opt: T) => string;
  renderPrefix?: (option: T) => React.ReactNode;
}
```

Updated selector block (replace existing TouchableOpacity children):
```tsx
<TouchableOpacity
  style={[styles.selector, isLocked && styles.selectorDisabled]}
  onPress={() => setOpen(true)}
  disabled={isLocked}
  activeOpacity={0.7}
>
  {renderPrefix && value != null ? renderPrefix(value) : null}
  <Text style={[styles.selectorText, value == null && styles.placeholder]}>
    {value != null ? formatOption(value) : placeholder}
  </Text>
  <Text style={styles.chevron}>›</Text>
</TouchableOpacity>
```

Updated FlatList renderItem (replace existing):
```tsx
renderItem={({ item }) => (
  <TouchableOpacity
    style={[styles.option, item === value && styles.optionSelected]}
    onPress={() => { onSelect(item); setOpen(false); }}
    activeOpacity={0.7}
  >
    {renderPrefix ? renderPrefix(item) : null}
    <Text style={[styles.optionText, item === value && styles.optionTextSelected]}>
      {formatOption(item)}
    </Text>
    {item === value && <Text style={styles.optionCheck}>✓</Text>}
  </TouchableOpacity>
)}
```

**Step 3: Use renderPrefix in ManualEntryScreen for color field**

In `src/features/vehicle/components/ManualEntryScreen.tsx`:

1. Import `COLOR_HEX_MAP` alongside `COLORS`:
```ts
import { COLORS, COLOR_HEX_MAP } from '../services/catalogService';
```

2. Add a helper function inside the component (before the return):
```tsx
function ColorDot({ colorName }: { colorName: string | number }) {
  const hex = COLOR_HEX_MAP[String(colorName)];
  if (!hex) return null;
  return (
    <View
      style={{
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: hex,
        borderWidth: 1,
        borderColor: Colors.border,
        marginRight: Spacing.sm,
      }}
    />
  );
}
```

3. Update the Color `<PickerModal>` to pass the prefix:
```tsx
<PickerModal
  label="Color"
  value={color}
  options={COLORS}
  onSelect={setColor}
  placeholder="Seleccioná el color (opcional)"
  renderPrefix={(opt) => <ColorDot colorName={opt} />}
/>
```

**Step 4: Verify**
Hot-reload. Open Manual Entry → Color picker should show colored circles next to each option, and the selected value should show a circle in the trigger row.

**Step 5: Commit**
```bash
git add src/features/vehicle/services/catalogService.ts \
        src/features/vehicle/components/PickerModal.tsx \
        src/features/vehicle/components/ManualEntryScreen.tsx
git commit -m "feat(vehicle): add color circles to color picker"
```

---

## Task 5: Vehicle capture choice screen (post-creation step)

**Spec:**
- New screen `VehicleCaptureChoiceScreen` appears after vehicle is successfully created
- Three options: "Video 360°" (→ `/(app)/record`), "Lista de Fotos" (→ `/(app)/photo-shotlist`), "Omitir por ahora" (→ `/(app)/menu`)
- `VehicleConfirmScreen.handleCreate` must: (a) call `addVehicle` to persist the new vehicle, (b) navigate to `vehicle-capture-choice` instead of `menu`
- Route must be registered in `app/(app)/_layout.tsx`

**Files:**
- Create: `src/features/vehicle/components/VehicleCaptureChoiceScreen.tsx`
- Create: `app/(app)/vehicle-capture-choice.tsx`
- Modify: `app/(app)/_layout.tsx`
- Modify: `src/features/vehicle/components/VehicleConfirmScreen.tsx`

**Step 1: Create VehicleCaptureChoiceScreen**

Create `src/features/vehicle/components/VehicleCaptureChoiceScreen.tsx`:

```tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

interface CaptureOption {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  onPress: () => void;
  primary?: boolean;
}

export function VehicleCaptureChoiceScreen() {
  const options: CaptureOption[] = [
    {
      id: 'video',
      icon: '⬤',
      title: 'Video 360°',
      subtitle: 'Grabá un recorrido completo del vehículo en video',
      onPress: () => router.replace('/(app)/record'),
      primary: true,
    },
    {
      id: 'shotlist',
      icon: '◈',
      title: 'Lista de Fotos',
      subtitle: 'Tomá fotos de cada ángulo según la lista de capturas',
      onPress: () => router.replace('/(app)/photo-shotlist'),
      primary: true,
    },
    {
      id: 'skip',
      icon: '◎',
      title: 'Omitir por ahora',
      subtitle: 'Podés capturar el vehículo más tarde desde el menú',
      onPress: () => router.replace('/(app)/menu'),
    },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.successIcon}>✓</Text>
          <Text style={styles.title}>¡Vehículo creado!</Text>
          <Text style={styles.subtitle}>
            ¿Querés capturarlo ahora?
          </Text>
        </View>

        <View style={styles.options}>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt.id}
              style={[styles.card, opt.primary && styles.cardPrimary]}
              onPress={opt.onPress}
              activeOpacity={0.7}
            >
              <Text style={[styles.cardIcon, opt.primary && styles.cardIconPrimary]}>
                {opt.icon}
              </Text>
              <View style={styles.cardText}>
                <Text style={[styles.cardTitle, opt.primary && styles.cardTitlePrimary]}>
                  {opt.title}
                </Text>
                <Text style={styles.cardSubtitle}>{opt.subtitle}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  container: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing['3xl'],
    paddingBottom: Spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing['3xl'],
  },
  successIcon: { fontSize: 56, color: Colors.success, marginBottom: Spacing.base },
  title: { ...TextStyle.heading1, color: Colors.textPrimary, marginBottom: Spacing.sm },
  subtitle: { ...TextStyle.body, color: Colors.textSecondary, textAlign: 'center' },

  options: { gap: Spacing.base },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    ...Shadow.card,
  },
  cardPrimary: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentLight,
  },
  cardIcon: { fontSize: 24, color: Colors.textMuted, width: 32, textAlign: 'center' },
  cardIconPrimary: { color: Colors.accent },
  cardText: { flex: 1 },
  cardTitle: { ...TextStyle.cardTitle, color: Colors.textPrimary, marginBottom: 2 },
  cardTitlePrimary: { color: Colors.accentDark },
  cardSubtitle: { ...TextStyle.bodySmall, color: Colors.textSecondary },
  chevron: { fontSize: 20, color: Colors.textMuted },
});
```

**Step 2: Create route file**

Create `app/(app)/vehicle-capture-choice.tsx`:
```ts
import { VehicleCaptureChoiceScreen } from '@features/vehicle/components/VehicleCaptureChoiceScreen';
export default VehicleCaptureChoiceScreen;
```

**Step 3: Register route in _layout.tsx**

In `app/(app)/_layout.tsx`, add inside the `<Stack>`:
```tsx
<Stack.Screen name="vehicle-capture-choice" />
```

**Step 4: Update VehicleConfirmScreen.handleCreate**

In `src/features/vehicle/components/VehicleConfirmScreen.tsx`:

1. Import `addVehicle` from store (line 8, add to destructuring) and `SavedVehicle` type:
```ts
import type { VehicleDraft, SavedVehicle } from '../types';
```
Add to store reads (around line 63-65):
```ts
const addVehicle = useVehicleStore((s) => s.addVehicle);
```

2. Replace `handleCreate` function (lines 87-96):
```ts
async function handleCreate() {
  setSubmitState('submitting');
  console.log('[VehicleConfirm] Creating vehicle (mock):', JSON.stringify(draft, null, 2));
  await new Promise<void>((r) => setTimeout(r, 800));

  // Persist to vehicle list
  const saved: SavedVehicle = {
    ...(draft as VehicleFormData),
    id: `vehicle-${Date.now()}`,
    createdAt: Date.now(),
  };
  addVehicle(saved);
  clearDraft();

  setSubmitState('success');
  setTimeout(() => {
    router.replace('/(app)/vehicle-capture-choice');
  }, 800);
}
```

Note: You'll also need to import `VehicleFormData` at the top of that file. Add to the existing types import:
```ts
import type { VehicleDraft, SavedVehicle } from '../types';
// also need VehicleFormData — add it:
import type { VehicleFormData, VehicleDraft, SavedVehicle } from '../types';
```

**Step 5: Update the success screen text** (since we navigate away automatically, simplify it):

The existing success state renders for 800ms then auto-navigates to capture-choice — that's fine as-is.

**Step 6: Verify**
Create a vehicle via manual entry → confirm → should see success flash → auto-navigate to VehicleCaptureChoiceScreen → go back to menu → vehicle should appear in list.

**Step 7: Commit**
```bash
git add src/features/vehicle/components/VehicleCaptureChoiceScreen.tsx \
        app/(app)/vehicle-capture-choice.tsx \
        app/(app)/_layout.tsx \
        src/features/vehicle/components/VehicleConfirmScreen.tsx
git commit -m "feat(vehicle): add capture choice screen after vehicle creation"
```

---

## Task 6: Photo shotlist screen

**Spec:**
- Shows all 8 `VEHICLE_GUIDES` angles as a vertical checklist in Spanish
- Each row: angle icon placeholder, Spanish label, instructions (collapsed), "Capturar" button
- Tapping "Capturar" navigates to `/(app)/record` (existing camera/recording screen)
- "Finalizar" button at bottom navigates to `/(app)/menu`
- Labels must be in Spanish (map from VEHICLE_GUIDES labels or override in this screen)
- No session tracking needed for this PoC step (checked state is UI-only, resets on mount)

**Files:**
- Create: `src/features/vehicle/components/PhotoShotlistScreen.tsx`
- Create: `app/(app)/photo-shotlist.tsx`
- Modify: `app/(app)/_layout.tsx` (already modified in Task 5 — add this screen too)

**Step 1: Create PhotoShotlistScreen**

Create `src/features/vehicle/components/PhotoShotlistScreen.tsx`:

```tsx
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { VEHICLE_GUIDES } from '@features/vehicle-guides/data/angles';
import type { VehicleAngle } from '@features/vehicle-guides';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

const ANGLE_LABELS_ES: Record<VehicleAngle, string> = {
  'front-34':       'Frente 3/4',
  'driver-side':    'Lateral conductor',
  'rear-34':        'Atrás 3/4',
  'passenger-side': 'Lateral acompañante',
  'front-straight': 'Frente derecho',
  'rear-straight':  'Atrás derecho',
  'dashboard':      'Tablero',
  'odometer':       'Odómetro',
  'vin':            'VIN / Chasis',
};

const ANGLE_INSTRUCTIONS_ES: Partial<Record<VehicleAngle, string>> = {
  'front-34':       'Posicioná el vehículo en 45°. Frente y lado conductor visibles.',
  'driver-side':    'Encuadrá el perfil lateral completo. Las cuatro ruedas visibles.',
  'rear-34':        'Posicioná el vehículo en 45°. Atrás y lado acompañante visibles.',
  'passenger-side': 'Espejo del lateral conductor.',
  'front-straight': 'Frente centrado. Parrilla al centro del cuadro.',
  'rear-straight':  'Atrás centrado. Insignia al centro.',
  'dashboard':      'Fotografiá el tablero desde el asiento del conductor.',
  'odometer':       'Acercate al odómetro. El kilometraje debe ser legible.',
  'vin':            'Fotografiá la placa del VIN o número de chasis.',
};

const SHOTLIST_ANGLES: VehicleAngle[] = [
  'front-34', 'driver-side', 'rear-34', 'passenger-side',
  'front-straight', 'rear-straight', 'dashboard', 'odometer',
];

interface ShotRow {
  angle: VehicleAngle;
  label: string;
  instructions: string;
}

const SHOT_ROWS: ShotRow[] = SHOTLIST_ANGLES.map((angle) => ({
  angle,
  label: ANGLE_LABELS_ES[angle] ?? angle,
  instructions: ANGLE_INSTRUCTIONS_ES[angle] ?? VEHICLE_GUIDES[angle]?.instructions ?? '',
}));

export function PhotoShotlistScreen() {
  const [captured, setCaptured] = useState<Set<VehicleAngle>>(new Set());

  function handleCapture(angle: VehicleAngle) {
    // Mark as captured (optimistic) and navigate to camera
    setCaptured((prev) => new Set([...prev, angle]));
    router.push('/(app)/record');
  }

  const capturedCount = captured.size;
  const totalCount = SHOT_ROWS.length;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.replace('/(app)/menu')}>
          <Text style={styles.backText}>✕ Salir</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Lista de Fotos</Text>
        <Text style={styles.counter}>{capturedCount}/{totalCount}</Text>
      </View>

      <FlatList
        data={SHOT_ROWS}
        keyExtractor={(item) => item.angle}
        renderItem={({ item }) => {
          const done = captured.has(item.angle);
          return (
            <View style={[styles.row, done && styles.rowDone]}>
              <View style={[styles.checkCircle, done && styles.checkCircleDone]}>
                {done && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <View style={styles.rowContent}>
                <Text style={[styles.rowLabel, done && styles.rowLabelDone]}>
                  {item.label}
                </Text>
                <Text style={styles.rowInstructions}>{item.instructions}</Text>
              </View>
              <TouchableOpacity
                style={[styles.captureBtn, done && styles.captureBtnDone]}
                onPress={() => handleCapture(item.angle)}
                activeOpacity={0.7}
              >
                <Text style={[styles.captureBtnText, done && styles.captureBtnTextDone]}>
                  {done ? 'Rehacer' : 'Capturar'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        }}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          <TouchableOpacity
            style={styles.finishBtn}
            onPress={() => router.replace('/(app)/menu')}
            activeOpacity={0.8}
          >
            <Text style={styles.finishBtnText}>
              {capturedCount === totalCount ? '¡Listo! Volver al menú' : 'Finalizar y volver al menú'}
            </Text>
          </TouchableOpacity>
        }
      />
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
  backText: { ...TextStyle.body, color: Colors.accent, width: 70 },
  screenTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  counter: { ...TextStyle.mono, color: Colors.textSecondary, width: 40, textAlign: 'right' },

  list: { padding: Spacing.base, paddingBottom: Spacing['5xl'] },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
    ...Shadow.sm,
  },
  rowDone: { borderColor: Colors.successBorder, backgroundColor: Colors.successLight },

  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkCircleDone: { borderColor: Colors.success, backgroundColor: Colors.success },
  checkMark: { color: Colors.white, fontSize: 14, fontWeight: 'bold' },

  rowContent: { flex: 1 },
  rowLabel: { ...TextStyle.cardTitle, color: Colors.textPrimary, marginBottom: 2 },
  rowLabelDone: { color: Colors.successText },
  rowInstructions: { ...TextStyle.bodySmall, color: Colors.textSecondary },

  captureBtn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    ...Shadow.sm,
  },
  captureBtnDone: { backgroundColor: Colors.border },
  captureBtnText: { ...TextStyle.cta, color: Colors.white },
  captureBtnTextDone: { color: Colors.textSecondary },

  finishBtn: {
    backgroundColor: Colors.textPrimary,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginTop: Spacing.base,
    ...Shadow.md,
  },
  finishBtnText: { ...TextStyle.ctaLarge, color: Colors.white },
});
```

**Step 2: Create route file**

Create `app/(app)/photo-shotlist.tsx`:
```ts
import { PhotoShotlistScreen } from '@features/vehicle/components/PhotoShotlistScreen';
export default PhotoShotlistScreen;
```

**Step 3: Add route to _layout.tsx**

In `app/(app)/_layout.tsx`, inside `<Stack>` add:
```tsx
<Stack.Screen name="photo-shotlist" />
```

(If you already modified `_layout.tsx` in Task 5, just add this line alongside the others.)

**Step 4: Verify**
Navigate: Create vehicle → Confirm → vehicle-capture-choice → "Lista de Fotos" → see shotlist. Tap "Capturar" on any row → goes to RecordScreen → back-navigate → row shows "Rehacer". "Finalizar" goes to menu.

**Step 5: Commit**
```bash
git add src/features/vehicle/components/PhotoShotlistScreen.tsx \
        app/(app)/photo-shotlist.tsx \
        app/(app)/_layout.tsx
git commit -m "feat(vehicle): add photo shotlist screen"
```

---

## Task 7: Export new components from vehicle feature index

**Spec:**
- `src/features/vehicle/index.ts` should export the two new screen components so they're accessible via `@features/vehicle`

**Files:**
- Modify: `src/features/vehicle/index.ts`

**Step 1: Check and update index**

Read `src/features/vehicle/index.ts` and add exports:
```ts
export { VehicleCaptureChoiceScreen } from './components/VehicleCaptureChoiceScreen';
export { PhotoShotlistScreen } from './components/PhotoShotlistScreen';
```

**Step 2: Final TypeScript check**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app && \
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit 2>&1 | head -60
```
Expected: 0 errors.

**Step 3: Full hot-reload smoke test**
Run the app, complete the full flow:
1. Login → menu (shows "Sin vehículos" empty state)
2. "Nuevo Vehículo" → Manual Entry → fill year/make/model/plate → color picker shows circles → Continue
3. Confirm → Create → VehicleCaptureChoiceScreen appears
4. Choose "Lista de Fotos" → shotlist shows 8 angles in Spanish
5. "Omitir" → back to menu → new vehicle card visible in list
6. "Video 360°" path → navigates to record screen

**Step 4: Commit**
```bash
git add src/features/vehicle/index.ts
git commit -m "feat(vehicle): export new capture choice and shotlist screens"
```

---

## Plan Verification Checklist

Run `/essentials-execute @ai_docs/2026-12-05-vehicle-menu-and-create-flow-plan.md` to implement this plan task-by-task.

After execution, run `/essentials-check @ai_docs/2026-12-05-vehicle-menu-and-create-flow-plan.md` to verify the implementation matches this plan.

### Wiring Manifest
| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| `SavedVehicle` | `src/features/vehicle/types.ts` | vehicleStore, MenuScreen | Task 1 |
| `addVehicle` store action | `src/store/vehicleStore.ts` | VehicleConfirmScreen | Task 1, 5 |
| MMKV persistence key `saved_vehicles` | `src/store/vehicleStore.ts` | auto-hydrate on import | Task 1 |
| `COLOR_HEX_MAP` | `src/features/vehicle/services/catalogService.ts` | ManualEntryScreen | Task 4 |
| `renderPrefix` prop | `src/features/vehicle/components/PickerModal.tsx` | ManualEntryScreen (color) | Task 4 |
| `vehicle-capture-choice` route | `app/(app)/vehicle-capture-choice.tsx` | `_layout.tsx` Stack | Task 5 |
| `photo-shotlist` route | `app/(app)/photo-shotlist.tsx` | `_layout.tsx` Stack | Task 6 |

### Regression Hotspots
| # | Behavior | Old Location | New Location | Plan Task | Verified |
|---|----------|-------------|-------------|-----------|----------|
| 1 | After create: clear draft + go to menu | `VehicleConfirmScreen.tsx:92-95` | go to `vehicle-capture-choice` + `addVehicle` first | Task 5 | [ ] |
| 2 | vehicleStore `draft` read/write | `vehicleStore.ts:10-14` | unchanged, new `savedVehicles` added alongside | Task 1 | [ ] |
| 3 | PickerModal generic type `<T>` | `PickerModal.tsx:8-16` | `renderPrefix` added as optional — existing calls unchanged | Task 4 | [ ] |
| 4 | Menu grid navigation to record/review | `menu.tsx:22-30` | moved to quick-action row buttons | Task 3 | [ ] |

### Contract Matrix
| Endpoint | Old Shape | New Shape | Breaking? | Plan Task |
|----------|-----------|-----------|-----------|-----------|
| `vehicleStore` | `{ draft, setDraft, clearDraft }` | adds `{ savedVehicles, addVehicle }` | No | Task 1 |
| `PickerModal` props | `Props<T>` without `renderPrefix` | adds optional `renderPrefix` | No | Task 4 |
| `VehicleConfirmScreen` post-create nav | `router.replace('/(app)/menu')` | `router.replace('/(app)/vehicle-capture-choice')` | Yes (intentional) | Task 5 |

### External Dependencies (Runtime)
| Dependency | Type | Endpoint/Connection | Auth Method | Integration Test Script | Verified? |
|------------|------|---------------------|-------------|-------------------------|-----------|
| react-native-mmkv | Local storage | `senna-app-storage` MMKV instance | n/a | manual: restart app, check vehicle list persists | [ ] |

### Credential Source Inventory
*(No new credentials introduced in this plan.)*
