# Pre-Flight Report: Catalog-Lite Integration, Configurable APIs & Full Vehicle Configuration

## Prerequisites
- Runtime Discovery: PRESENT (plan notes existing mock service, real endpoint known)
- Local Dev Setup (Task 0): PRESENT
- External Dependencies Matrix: PRESENT

## Summary
- Wiring: 0 issues
- Behavioral: 3 regressions detected
- Contracts: 1 breaking change
- Configuration: 0 conflicts
- Domain: 2 assumptions violated
- Credentials: PASS

---

## A. Wiring

- [PASS] `useApiConfigStore` → `apiConfigStore.ts` → `store/index.ts` re-export
- [PASS] `getSennaApiUrl()` → `config.ts` → imported in `client.ts`
- [PASS] `catalogGql<T>()` → `catalogGraphqlClient.ts` → imported in `catalogService.ts`
- [PASS] `fetchVehicleConfiguration()` → `catalogService.ts` → imported in `ManualEntryScreen.tsx`
- [PASS] `CatalogVehicleConfig` → `types.ts` → used in `ManualEntryScreen.tsx`, `vehicleApiService.ts`
- [PASS] `api-settings.tsx` route → added via Expo Router file convention (no registration needed)

---

## B. Behavioral Preservation

### FAIL — Stale `catalogConfig` on cascade reset
`ManualEntryScreen.tsx` currently resets `trim` to `undefined` when make/model changes:
- `handleYearSelect` → `setTrim(undefined)`
- `handleMakeSelect` → `setTrim(undefined)`
- `handleModelSelect` → `setTrim(undefined)`

These reset the **local component state** only. The plan's `handleTrimSelect` writes `catalogConfig` to the **store draft** via `setDraft(...)`, but none of the cascade-reset handlers clear it from the draft.

**Result:** If user picks Year→Make→Model→Trim (config is fetched and stored), then changes Make, the stale `catalogConfig` from the previous trim remains in the draft and will be submitted to SennaAPI.

**Fix:** Each of `handleYearSelect`, `handleMakeSelect`, `handleModelSelect` must call `setDraft({ catalogConfig: undefined })` — but wait, `exactOptionalPropertyTypes: true` means you cannot set `catalogConfig: undefined` explicitly. The correct fix is to call `clearDraft()` on cascade resets, or add a `clearCatalogConfig` action to the store that uses `omit`.

**Recommended fix:** Add a `removeCatalogConfig` action to `vehicleStore` that uses object rest to remove the key:
```ts
removeCatalogConfig: () => set((s) => {
  const { catalogConfig: _removed, ...rest } = s.draft;
  return { draft: rest };
}),
```
Call it in `handleYearSelect`, `handleMakeSelect`, and `handleModelSelect` in `ManualEntryScreen.tsx`.

---

### WARN — COLORS language changed from Spanish to English
`catalogService.ts` current exports Spanish color names:
```ts
'Blanco', 'Negro', 'Gris', 'Plata', 'Rojo', 'Azul', 'Verde', 'Beige', 'Naranja', 'Marrón'
```

Plan replaces with English:
```ts
'White', 'Black', 'Silver', 'Gray', 'Red', 'Blue', 'Brown', 'Green', 'Beige', 'Orange', ...
```

The app UI is in Spanish. All picker labels, stored vehicle `color` fields (in MMKV), and existing color display in `menu.tsx` (`vehicle.color`) will show English names after the change. Vehicles saved before the update will still show their old Spanish color string but won't get a `ColorDot` (since the `COLOR_HEX_MAP` key won't match).

**Fix:** Preserve Spanish color names and their hex mappings in the rewrite. The implementer should not change `COLORS` or `COLOR_HEX_MAP` from the existing values.

---

### WARN — `createVehicle` removes default value coercion
Old body:
```ts
make: draft.make ?? '',
year: draft.year ?? 0,
plate: draft.licensePlate ?? '',
vin: draft.chassisNumber ?? '',
```

New body (plan Task 6):
```ts
make: draft.make,
year: draft.year,
plate: draft.licensePlate,
vin: draft.chassisNumber,
```

With `JSON.stringify`, `undefined` values are silently omitted from the POST body. SennaAPI may require `plate` and `make` as non-null strings. The old code sent empty strings as placeholders; the new code omits them entirely when missing.

This is **lower risk** because: (a) `canContinue` in `ManualEntryScreen` enforces `licensePlate` is non-empty before the user can proceed; (b) card scan flow sets `licensePlate` from the scanned card. But it is a behavior change in edge paths (e.g., card scan with no plate parsed).

**Recommendation:** Keep the `?? ''` / `?? 0` defaults for `plate`, `make`, `model`, `year` to preserve API contract. Only the new `catalog_config` field needs the conditional pattern.

---

## C. Contract Surface

### FAIL — `@/store/*` import alias does not exist
Several plan files use `@/store/apiConfigStore`:
- `src/features/vehicle/services/__tests__/catalogGraphqlClient.test.ts` — `import { useApiConfigStore } from '@/store/apiConfigStore'`
- `src/shared/api/__tests__/config.test.ts` — `import { useApiConfigStore } from '@/store/apiConfigStore'`

**`tsconfig.json` only defines:**
```json
"@features/*": ["./src/features/*"],
"@shared/*":   ["./src/shared/*"],
"@store/*":    ["./src/store/*"]
```

There is **no `@/` alias**. These imports will fail both TypeScript compilation and Jest resolution.

**Fix:** Replace every `@/store/` with `@store/` in all test files.

---

## D. Configuration

- [PASS] No competing auth configurations introduced
- [PASS] MMKV storage pattern matches existing `settingsStore.ts` exactly
- [PASS] Zustand persist storage key `api-config-storage` does not conflict with `user-settings` or `auth-store`

---

## E. Domain Assumptions

### WARN — `ChassisConfig.rimSize` typed as `string` but GraphQL schema defines `Int`
Plan Task 4 (`types.ts`):
```ts
export interface ChassisConfig {
  rimSize?: string;   // <-- typed as string
```

Catalog-Lite GraphQL schema (`vehicleConfiguration.graphql:44`):
```graphql
rimSize: Int
```

TypeScript will accept the cast in `GqlVehicleConfig` (which uses `Record<string, unknown>`) but `CatalogVehicleConfig.chassis.rimSize` will be typed as `string` while the actual runtime value is a `number`. **Fix:** Change to `rimSize?: number`.

---

### WARN — Type-unsafe cast `config as CatalogVehicleConfig` in Task 5
`GqlVehicleConfig` (Task 3) has:
```ts
powertrain: Record<string, unknown> | null;
body: Record<string, unknown> | null;
```

`CatalogVehicleConfig` (Task 4) has:
```ts
powertrain?: PowertrainConfig;
body?: BodyConfig;
```

The plan casts `config as CatalogVehicleConfig` in `ManualEntryScreen.tsx`. The plan notes: *"Once Task 4 is done, the return type of fetchVehicleConfiguration should be changed"* — but provides no concrete implementation step for this.

**Fix:** After Task 4, update `fetchVehicleConfiguration` in `catalogService.ts` to return `CatalogVehicleConfig | null` by mapping the raw GQL response to the typed shape:
```ts
function mapToCatalogConfig(raw: GqlVehicleConfig): CatalogVehicleConfig {
  return {
    id: raw.id,
    sourceCode: raw.sourceCode,
    source: raw.source,
    country: raw.country,
    make: raw.make,
    model: raw.model,
    trim: raw.trim,
    year: raw.year,
    ...(raw.description != null && { description: raw.description }),
    features: raw.features,
    ...(raw.powertrain != null && { powertrain: raw.powertrain as PowertrainConfig }),
    ...(raw.body != null && { body: raw.body as BodyConfig }),
    ...(raw.chassis != null && { chassis: raw.chassis as ChassisConfig }),
    ...(raw.performance != null && { performance: raw.performance as PerformanceConfig }),
    ...(raw.manufacturing != null && { manufacturing: raw.manufacturing as ManufacturingConfig }),
  };
}
```
Then `fetchVehicleConfiguration` returns `mapToCatalogConfig(match)` instead of `match`. Remove the `as CatalogVehicleConfig` cast in `ManualEntryScreen.tsx`.

---

### WARN — Test mock call index fragile without reset
Task 6 test additions use `mockApiFetch.mock.calls[0][1].body`. If these tests run in the same `describe` block after the existing test (which also calls `mockApiFetch`), `calls[0]` refers to the first call ever, not the first call in that test.

**Fix:** Add `beforeEach(() => { mockApiFetch.mockReset(); });` at the top of the existing `vehicleApiService.test.ts`, or add it to the describe block before the new tests are inserted.

---

### WARN — `menu.tsx` uses `TouchableOpacity`, not `Pressable`
The plan's `api-settings.tsx` Task 7 example shows adding a `Pressable` to `menu.tsx`. The existing `menu.tsx` uses `TouchableOpacity` for all interactive elements. The implementer must match the existing pattern.

---

## F. Credential Sources

| Credential | Source | Plan | Security Level | Status |
|---|---|---|---|---|
| Senna API Bearer token | `useAuthStore.getState().token` | Unchanged | Same | PASS |
| Catalog-Lite API | No auth required | No auth in plan | N/A | PASS |

---

## Critical Issues (Must Fix Before Executing)

1. **`@/` alias doesn't exist** — Tests in `catalogGraphqlClient.test.ts` and `config.test.ts` import `@/store/apiConfigStore`. This alias is not defined in `tsconfig.json`. Replace all `@/store/` with `@store/` in all test files in the plan. *(affects Tasks 1, 2)*

2. **Stale `catalogConfig` on cascade reset** — Changing year/make/model resets local `trim` state but does NOT clear `catalogConfig` from the draft. Add `removeCatalogConfig()` action to `vehicleStore` and call it in each cascade-reset handler in `ManualEntryScreen.tsx`. *(affects Tasks 4, 5)*

---

## Important Issues (Should Fix)

3. **Spanish color names must be preserved** — Do not change `COLORS`/`COLOR_HEX_MAP` from the existing Spanish values. *(Task 3)*

4. **`rimSize` should be `number`, not `string`** — Fix `ChassisConfig.rimSize` in `types.ts`. *(Task 4)*

5. **Replace `config as CatalogVehicleConfig` with a proper mapping function** — Add `mapToCatalogConfig()` in `catalogService.ts` after Task 4 types are defined. *(Task 3/5)*

6. **Keep `?? ''` / `?? 0` defaults in `createVehicle` body** — Or at minimum keep them for `plate` and `year`. *(Task 6)*

7. **Reset `mockApiFetch` between tests** in `vehicleApiService.test.ts`. *(Task 6)*

8. **Use `TouchableOpacity` in `menu.tsx`** — Match existing pattern. *(Task 7)*

---

## Verdict: HOLD — 2 critical issues to resolve

**Do not execute until Critical Issues 1 and 2 are addressed in the plan.** Important Issues 3–8 should also be fixed before execution to avoid regressions.

**Recommended action:** Update the plan to fix the two critical issues and five important issues, then re-run pre-flight.
