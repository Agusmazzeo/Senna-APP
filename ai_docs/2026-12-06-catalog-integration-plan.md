# Senna APP — Implementation Plan: Catalog-Lite Integration, Configurable APIs & Full Vehicle Configuration

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Replace hardcoded catalog mock data with live Catalog-Lite GraphQL calls, make all API base URLs configurable at runtime via persisted settings, and send the full vehicle catalog configuration to SennaAPI on vehicle creation.

**Architecture:** A new `apiConfigStore` (Zustand + MMKV) holds both API base URLs and is read at request time by the existing `apiFetch` helper and a new `catalogGql` client. The manual vehicle entry flow fetches the full `VehicleConfiguration` from Catalog-Lite when the user selects a trim, stores it in the draft, and `createVehicle` conditionally includes it as `catalog_config` in the POST body.

**Tech Stack:** React Native + Expo, TypeScript (`exactOptionalPropertyTypes: true`), Zustand, MMKV, Expo Router, plain `fetch`, Jest.

**Wiring Manifest:**

| Producer (file) | Export | Consumer(s) |
|---|---|---|
| `src/store/apiConfigStore.ts` | `useApiConfigStore` | `src/shared/api/config.ts`, `src/features/vehicle/services/catalogGraphqlClient.ts`, `app/(app)/api-settings.tsx` |
| `src/shared/api/config.ts` | `getSennaApiUrl()` | `src/shared/api/client.ts` |
| `src/features/vehicle/services/catalogGraphqlClient.ts` | `catalogGql<T>()` | `src/features/vehicle/services/catalogService.ts` |
| `src/features/vehicle/services/catalogService.ts` | `fetchVehicleConfiguration()` | `src/features/vehicle/components/ManualEntryScreen.tsx` |
| `src/features/vehicle/types.ts` | `CatalogVehicleConfig`, updated `VehicleDraft` | `ManualEntryScreen.tsx`, `vehicleApiService.ts`, `VehicleConfirmScreen.tsx` |
| `src/features/vehicle/services/vehicleApiService.ts` | `createVehicle(draft)` (updated) | `VehicleConfirmScreen.tsx` |
| `src/store/index.ts` | re-export `useApiConfigStore` | any consumer |

**Regression Hotspots:**

| File | Risk | Mitigation |
|---|---|---|
| `src/shared/api/client.ts` | Changing URL resolution affects every API call in the app | Unit test `apiFetch` with mocked store; verify default URL unchanged |
| `src/features/vehicle/services/catalogService.ts` | Replacing mocks with live GraphQL breaks all cascading dropdowns if service is down | Graceful error handling; fallback messaging in UI |
| `src/features/vehicle/types.ts` | `exactOptionalPropertyTypes` violations when adding `catalogConfig` | Never assign `undefined`; use key omission via spread/conditional |
| `src/features/vehicle/services/vehicleApiService.ts` | POST body shape change may be rejected by SennaAPI if it doesn't expect `catalog_config` | Conditionally include field only when present |
| `ManualEntryScreen.tsx` | Async fetch on trim select may cause race conditions or state issues | Abort controller pattern; guard against stale state |

---

## Task 0: Local Dev & Auth Setup

### Spec

Confirm both backend services are reachable before writing any code. This is a manual verification step — no files are changed.

### Steps

1. **Start SennaAPI** on `http://localhost:8080`. Verify with:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/health
   ```
   Expected: `200` (or appropriate health endpoint — adjust path if needed).

2. **Start Catalog-Lite** on `http://localhost:8000`. Verify with:
   ```bash
   curl -s -X POST http://localhost:8000/graphql \
     -H "Content-Type: application/json" \
     -d '{"query":"{ listVehicleConfigurations(input: { limit: 1 }) { total items { make model year } } }"}' \
     | python3 -m json.tool
   ```
   Expected: JSON response with `data.listVehicleConfigurations.items` array.

3. **Run existing project checks:**
   ```bash
   cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
   npx tsc --noEmit
   npx expo lint
   npx jest
   ```
   All must pass green before proceeding. Record any pre-existing failures.

### Verification Checklist

- [ ] SennaAPI responds on `:8080`
- [ ] Catalog-Lite responds on `:8000/graphql` with valid GraphQL data
- [ ] `npx tsc --noEmit` passes
- [ ] `npx jest` passes
- [ ] `npx expo lint` passes (or only pre-existing warnings)

> GATE: Do not start Task 1 until all checklist items are confirmed.

### Git

No commit for this task.

---

## Task 1: API Config Store & Dynamic URL Resolution

### Spec (what to build)

- **Purpose:** Persist two API base URLs (Senna API, Catalog API) in MMKV. Expose `getSennaApiUrl()` so `apiFetch` reads the current URL at call time — enabling live URL switching without an app restart.
- **Inputs:** None at construction; `setSennaApiUrl(url)` / `setCatalogApiUrl(url)` setters.
- **Outputs:** `useApiConfigStore` Zustand hook; `getSennaApiUrl()` function.
- **Error cases:** No special error handling — MMKV read failures default to the initial store values.
- **Invariants:** Default URLs match existing hardcoded values so existing behavior is preserved.

### Files

- Create: `src/store/apiConfigStore.ts`
- Create: `src/store/__tests__/apiConfigStore.test.ts`
- Create: `src/shared/api/__tests__/config.test.ts`
- Modify: `src/store/index.ts`
- Modify: `src/shared/api/config.ts`
- Modify: `src/shared/api/client.ts`

### Step 1: Write the failing test

**`src/store/__tests__/apiConfigStore.test.ts`:**
```ts
import { useApiConfigStore } from '../apiConfigStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: {
    getString: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('apiConfigStore', () => {
  beforeEach(() => {
    useApiConfigStore.setState({
      sennaApiUrl: 'http://localhost:8080',
      catalogApiUrl: 'http://localhost:8000/graphql',
    });
  });

  it('has correct defaults', () => {
    const state = useApiConfigStore.getState();
    expect(state.sennaApiUrl).toBe('http://localhost:8080');
    expect(state.catalogApiUrl).toBe('http://localhost:8000/graphql');
  });

  it('updates sennaApiUrl', () => {
    useApiConfigStore.getState().setSennaApiUrl('https://api.senna.cloud');
    expect(useApiConfigStore.getState().sennaApiUrl).toBe('https://api.senna.cloud');
  });

  it('updates catalogApiUrl', () => {
    useApiConfigStore.getState().setCatalogApiUrl('https://catalog.senna.cloud/graphql');
    expect(useApiConfigStore.getState().catalogApiUrl).toBe('https://catalog.senna.cloud/graphql');
  });

  it('resets to defaults', () => {
    useApiConfigStore.getState().setSennaApiUrl('https://custom.url');
    useApiConfigStore.getState().setCatalogApiUrl('https://custom.catalog');
    useApiConfigStore.getState().resetToDefaults();
    const state = useApiConfigStore.getState();
    expect(state.sennaApiUrl).toBe('http://localhost:8080');
    expect(state.catalogApiUrl).toBe('http://localhost:8000/graphql');
  });
});
```

**`src/shared/api/__tests__/config.test.ts`:**
```ts
import { getSennaApiUrl } from '../config';
import { useApiConfigStore } from '@store/apiConfigStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

describe('getSennaApiUrl', () => {
  it('returns the store value', () => {
    useApiConfigStore.setState({ sennaApiUrl: 'https://prod.api.com' });
    expect(getSennaApiUrl()).toBe('https://prod.api.com');
  });

  it('returns default when store is at defaults', () => {
    useApiConfigStore.getState().resetToDefaults();
    expect(getSennaApiUrl()).toBe('http://localhost:8080');
  });
});
```

### Step 2: Verify it fails

```bash
npx jest src/store/__tests__/apiConfigStore.test.ts
npx jest src/shared/api/__tests__/config.test.ts
```
Expected: **FAIL** (module does not exist yet)

### Step 3: Write minimal implementation

**`src/store/apiConfigStore.ts`:**
```ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from '@shared/native-config/storage';

const mmkvStorage = {
  getItem: (name: string) => {
    const value = storage.getString(name);
    return value ?? null;
  },
  setItem: (name: string, value: string) => {
    storage.set(name, value);
  },
  removeItem: (name: string) => {
    storage.delete(name);
  },
};

interface ApiConfigState {
  sennaApiUrl: string;
  catalogApiUrl: string;
  setSennaApiUrl: (url: string) => void;
  setCatalogApiUrl: (url: string) => void;
  resetToDefaults: () => void;
}

const DEFAULT_SENNA_API_URL = 'http://localhost:8080';
const DEFAULT_CATALOG_API_URL = 'http://localhost:8000/graphql';

export const useApiConfigStore = create<ApiConfigState>()(
  persist(
    (set) => ({
      sennaApiUrl: DEFAULT_SENNA_API_URL,
      catalogApiUrl: DEFAULT_CATALOG_API_URL,
      setSennaApiUrl: (url: string) => set({ sennaApiUrl: url }),
      setCatalogApiUrl: (url: string) => set({ catalogApiUrl: url }),
      resetToDefaults: () =>
        set({
          sennaApiUrl: DEFAULT_SENNA_API_URL,
          catalogApiUrl: DEFAULT_CATALOG_API_URL,
        }),
    }),
    {
      name: 'api-config-storage',
      storage: createJSONStorage(() => mmkvStorage),
    },
  ),
);
```

**`src/store/index.ts`** — add:
```ts
export { useApiConfigStore } from './apiConfigStore';
```

**`src/shared/api/config.ts`** — replace entire file:
```ts
import { useApiConfigStore } from '@store/apiConfigStore';

/** @deprecated Use getSennaApiUrl() — the constant does not update when settings change */
export const API_BASE_URL = 'http://localhost:8080';

export function getSennaApiUrl(): string {
  return useApiConfigStore.getState().sennaApiUrl;
}
```

**`src/shared/api/client.ts`** — change two lines:
- Replace: `import { API_BASE_URL } from './config';`
- With: `import { getSennaApiUrl } from './config';`
- Replace: `` `${API_BASE_URL}${path}` ``
- With: `` `${getSennaApiUrl()}${path}` ``

### Step 4: Verify it passes

```bash
npx jest src/store/__tests__/apiConfigStore.test.ts
npx jest src/shared/api/__tests__/config.test.ts
npx tsc --noEmit
npx expo lint
```
Expected: **PASS**

### Step 7: Commit

```bash
git add src/store/apiConfigStore.ts src/store/index.ts src/shared/api/config.ts src/shared/api/client.ts src/store/__tests__/apiConfigStore.test.ts src/shared/api/__tests__/config.test.ts
git commit -m "feat: add apiConfigStore with MMKV persistence, dynamic URL resolution for apiFetch"
```

---

## Task 2: Catalog GraphQL Client

### Spec (what to build)

- **Purpose:** Thin HTTP client for the Catalog-Lite GraphQL endpoint. Reads endpoint URL from `apiConfigStore` at call time.
- **Inputs:** `query: string`, optional `variables: Record<string, unknown>`
- **Outputs:** Generic `T` (the `data` field of the GraphQL response)
- **Error cases:** HTTP non-200 → throws `Error`; GraphQL `errors` array → throws `CatalogGqlError`; missing `data` → throws `Error`
- **Invariants:** Endpoint URL is always read fresh from the store (not cached)

### Files

- Create: `src/features/vehicle/services/catalogGraphqlClient.ts`
- Create: `src/features/vehicle/services/__tests__/catalogGraphqlClient.test.ts`

### Step 1: Write the failing test

**`src/features/vehicle/services/__tests__/catalogGraphqlClient.test.ts`:**
```ts
import { catalogGql, CatalogGqlError } from '../catalogGraphqlClient';
import { useApiConfigStore } from '@store/apiConfigStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
  useApiConfigStore.setState({ catalogApiUrl: 'http://localhost:8000/graphql' });
});

describe('catalogGql', () => {
  it('sends POST with query and variables to configured URL', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ data: { result: 42 } }),
    });

    const data = await catalogGql<{ result: number }>('{ test }', { id: '1' });

    expect(mockFetch).toHaveBeenCalledWith('http://localhost:8000/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ test }', variables: { id: '1' } }),
    });
    expect(data).toEqual({ result: 42 });
  });

  it('uses the URL from apiConfigStore', async () => {
    useApiConfigStore.setState({ catalogApiUrl: 'https://cloud.catalog/graphql' });
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ data: {} }),
    });

    await catalogGql('{ test }');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://cloud.catalog/graphql',
      expect.any(Object),
    );
  });

  it('throws CatalogGqlError on GraphQL errors', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        errors: [{ message: 'Field not found' }],
      }),
    });

    await expect(catalogGql('{ bad }')).rejects.toThrow(CatalogGqlError);
  });

  it('throws on HTTP error', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    });

    await expect(catalogGql('{ test }')).rejects.toThrow('Catalog API HTTP 500');
  });

  it('throws when data is missing', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });

    await expect(catalogGql('{ test }')).rejects.toThrow('Catalog API returned no data');
  });
});
```

### Step 2: Verify it fails

```bash
npx jest src/features/vehicle/services/__tests__/catalogGraphqlClient.test.ts
```
Expected: **FAIL**

### Step 3: Write minimal implementation

**`src/features/vehicle/services/catalogGraphqlClient.ts`:**
```ts
import { useApiConfigStore } from '@store/apiConfigStore';

export class CatalogGqlError extends Error {
  constructor(
    public errors: ReadonlyArray<{ message: string; path?: ReadonlyArray<string> }>,
  ) {
    super(errors.map((e) => e.message).join('; '));
    this.name = 'CatalogGqlError';
  }
}

interface GqlResponse<T> {
  data?: T;
  errors?: Array<{ message: string; path?: string[] }>;
}

export async function catalogGql<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const url = useApiConfigStore.getState().catalogApiUrl;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`Catalog API HTTP ${res.status}: ${res.statusText}`);
  }

  const json: GqlResponse<T> = await res.json();

  if (json.errors && json.errors.length > 0) {
    throw new CatalogGqlError(json.errors);
  }

  if (!json.data) {
    throw new Error('Catalog API returned no data');
  }

  return json.data;
}
```

### Step 4: Verify it passes

```bash
npx jest src/features/vehicle/services/__tests__/catalogGraphqlClient.test.ts
npx tsc --noEmit
```
Expected: **PASS**

### Step 7: Commit

```bash
git add src/features/vehicle/services/catalogGraphqlClient.ts src/features/vehicle/services/__tests__/catalogGraphqlClient.test.ts
git commit -m "feat: add catalogGql GraphQL client backed by apiConfigStore URL"
```

---

## Task 3: Rewrite catalogService to Use Real GraphQL

### Spec (what to build)

- **Purpose:** Replace all hardcoded mock data with live Catalog-Lite GraphQL queries. Retain static `COLORS` / `COLOR_HEX_MAP` (UI-only). Add `fetchVehicleConfiguration`.
- **Inputs:** Same function signatures as before — no callers need to change.
- **Outputs:** Same return types as before for `fetchYears/Makes/Models/Trims`. New: `fetchVehicleConfiguration` returns `GqlVehicleConfig | null`.
- **Error cases:** Let errors propagate — UI callers handle them.
- **Invariants:** `COLORS` and `COLOR_HEX_MAP` remain static exports; function signatures are unchanged.

### Files

- Modify: `src/features/vehicle/services/catalogService.ts` (full rewrite)
- Create: `src/features/vehicle/services/__tests__/catalogService.test.ts`

### Step 1: Write the failing test

**`src/features/vehicle/services/__tests__/catalogService.test.ts`:**
```ts
import {
  fetchYears,
  fetchMakes,
  fetchModels,
  fetchTrims,
  fetchVehicleConfiguration,
  COLORS,
  COLOR_HEX_MAP,
} from '../catalogService';
import { catalogGql } from '../catalogGraphqlClient';

jest.mock('../catalogGraphqlClient');

const mockCatalogGql = catalogGql as jest.MockedFunction<typeof catalogGql>;

function makeItem(overrides: Partial<{ make: string; model: string; trim: string; year: number }>) {
  return {
    id: '1',
    sourceCode: 'SC',
    source: 'test',
    country: 'DO',
    make: 'Toyota',
    model: 'Corolla',
    trim: 'LE',
    year: 2024,
    description: null,
    features: [],
    powertrain: null,
    body: null,
    chassis: null,
    performance: null,
    manufacturing: null,
    ...overrides,
  };
}

function mockResponse(items: ReturnType<typeof makeItem>[]) {
  mockCatalogGql.mockResolvedValue({
    listVehicleConfigurations: { items, total: items.length },
  });
}

beforeEach(() => mockCatalogGql.mockReset());

describe('catalogService', () => {
  it('COLORS and COLOR_HEX_MAP are static', () => {
    expect(COLORS.length).toBeGreaterThan(0);
    expect(typeof COLOR_HEX_MAP[COLORS[0]]).toBe('string');
  });

  it('fetchYears returns sorted unique years descending', async () => {
    mockResponse([
      makeItem({ year: 2022 }),
      makeItem({ year: 2024 }),
      makeItem({ year: 2024 }),
      makeItem({ year: 2023 }),
    ]);
    const years = await fetchYears();
    expect(years).toEqual([2024, 2023, 2022]);
  });

  it('fetchMakes returns sorted unique makes', async () => {
    mockResponse([
      makeItem({ make: 'Toyota' }),
      makeItem({ make: 'Honda' }),
      makeItem({ make: 'Toyota' }),
    ]);
    const makes = await fetchMakes(2024);
    expect(makes).toEqual(['Honda', 'Toyota']);
  });

  it('fetchModels returns sorted unique models', async () => {
    mockResponse([
      makeItem({ model: 'Corolla' }),
      makeItem({ model: 'Camry' }),
    ]);
    const models = await fetchModels('Toyota', 2024);
    expect(models).toEqual(['Camry', 'Corolla']);
  });

  it('fetchTrims returns sorted unique trims', async () => {
    mockResponse([
      makeItem({ trim: 'LE' }),
      makeItem({ trim: 'XLE' }),
      makeItem({ trim: 'LE' }),
    ]);
    const trims = await fetchTrims('Toyota', 'Corolla', 2024);
    expect(trims).toEqual(['LE', 'XLE']);
  });

  it('fetchVehicleConfiguration returns matching item with mapped types', async () => {
    const item = makeItem({ trim: 'LE' });
    mockResponse([item, makeItem({ trim: 'XLE' })]);
    const result = await fetchVehicleConfiguration('Toyota', 'Corolla', 'LE', 2024);
    expect(result?.trim).toBe('LE');
    expect(result?.id).toBe('1');
  });

  it('fetchVehicleConfiguration returns null when no match', async () => {
    mockResponse([makeItem({ trim: 'XLE' })]);
    const result = await fetchVehicleConfiguration('Toyota', 'Corolla', 'SE', 2024);
    expect(result).toBeNull();
  });
});
```

### Step 2: Verify it fails

```bash
npx jest src/features/vehicle/services/__tests__/catalogService.test.ts
```
Expected: **FAIL**

### Step 3: Write minimal implementation

**`src/features/vehicle/services/catalogService.ts`** — full replacement:
```ts
import { catalogGql } from './catalogGraphqlClient';
import type { CatalogVehicleConfig, PowertrainConfig, BodyConfig, ChassisConfig, PerformanceConfig, ManufacturingConfig } from '@features/vehicle/types';

// UI-only color data — not sourced from Catalog API
export const COLORS: string[] = [
  'Blanco', 'Negro', 'Gris', 'Plata', 'Rojo',
  'Azul', 'Verde', 'Beige', 'Naranja', 'Marrón',
];

export const COLOR_HEX_MAP: Record<string, string> = {
  Blanco: '#F5F5F5',
  Negro: '#1A1A1A',
  Gris: '#808080',
  Plata: '#C0C0C0',
  Rojo: '#DC2626',
  Azul: '#2563EB',
  Verde: '#16A34A',
  Beige: '#D4B896',
  Naranja: '#EA580C',
  Marrón: '#92400E',
};

const LIST_CONFIGS_QUERY = `
  query ListConfigs($input: ListVehicleConfigurationsInput!) {
    listVehicleConfigurations(input: $input) {
      items {
        id
        sourceCode
        source
        country
        make
        model
        trim
        year
        description
        features
        powertrain {
          engineFuelType
          engineHp
          transmissionType
          drivetrain
        }
        body {
          bodyStyle
          doorCount
          seatCount
          heightMm
          widthMm
        }
        chassis {
          tireSize
          rimSize
          suspensionFront
          suspensionRear
          brakesFront
          brakesRear
        }
        performance {
          topSpeedKmh
          acceleration0100Sec
          consumptionMixedL100km
        }
        manufacturing {
          manufacturingCountry
          manufacturingYears
          platform
        }
      }
      total
    }
  }
`;

export interface GqlVehicleConfig {
  id: string;
  sourceCode: string;
  source: string;
  country: string;
  make: string;
  model: string;
  trim: string;
  year: number;
  description: string | null;
  features: string[];
  powertrain: Record<string, unknown> | null;
  body: Record<string, unknown> | null;
  chassis: Record<string, unknown> | null;
  performance: Record<string, unknown> | null;
  manufacturing: Record<string, unknown> | null;
}

interface ListResult {
  listVehicleConfigurations: {
    items: GqlVehicleConfig[];
    total: number;
  };
}

async function queryConfigs(input: Record<string, unknown>): Promise<GqlVehicleConfig[]> {
  const data = await catalogGql<ListResult>(LIST_CONFIGS_QUERY, { input });
  return data.listVehicleConfigurations.items;
}

export async function fetchYears(): Promise<number[]> {
  const items = await queryConfigs({ limit: 5000 });
  const years = [...new Set(items.map((i) => i.year))];
  return years.sort((a, b) => b - a);
}

export async function fetchMakes(year: number): Promise<string[]> {
  const items = await queryConfigs({ yearFrom: year, yearTo: year, limit: 5000 });
  return [...new Set(items.map((i) => i.make))].sort();
}

export async function fetchModels(make: string, year: number): Promise<string[]> {
  const items = await queryConfigs({ make, yearFrom: year, yearTo: year, limit: 5000 });
  return [...new Set(items.map((i) => i.model))].sort();
}

export async function fetchTrims(make: string, model: string, year: number): Promise<string[]> {
  const items = await queryConfigs({ make, model, yearFrom: year, yearTo: year, limit: 5000 });
  return [...new Set(items.map((i) => i.trim))].sort();
}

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

export async function fetchVehicleConfiguration(
  make: string,
  model: string,
  trim: string,
  year: number,
): Promise<CatalogVehicleConfig | null> {
  const items = await queryConfigs({ make, model, yearFrom: year, yearTo: year, limit: 100 });
  const raw = items.find((i) => i.trim === trim) ?? null;
  return raw != null ? mapToCatalogConfig(raw) : null;
}
```

### Step 4: Verify it passes

```bash
npx jest src/features/vehicle/services/__tests__/catalogService.test.ts
npx tsc --noEmit
```
Expected: **PASS**

### Step 7: Commit

```bash
git add src/features/vehicle/services/catalogService.ts src/features/vehicle/services/__tests__/catalogService.test.ts
git commit -m "feat: rewrite catalogService to use Catalog-Lite GraphQL, add fetchVehicleConfiguration"
```

---

## Task 4: Add CatalogVehicleConfig Type & Extend VehicleDraft

### Spec (what to build)

- **Purpose:** Define TypeScript types matching the Catalog-Lite GraphQL schema. Extend `VehicleFormData` and `SavedVehicle` with optional `catalogConfig`.
- **Invariants:** `exactOptionalPropertyTypes: true` — never assign `field: undefined` explicitly; always omit the key.

### Files

- Modify: `src/features/vehicle/types.ts`

### Step 3: Write minimal implementation

Add these types **above** the existing `VehicleFormData` interface in `src/features/vehicle/types.ts`:

```ts
// ---- Catalog-Lite configuration types ----

export interface PowertrainConfig {
  engineFuelType?: string;
  engineHp?: number;
  transmissionType?: string;
  drivetrain?: string;
}

export interface BodyConfig {
  bodyStyle?: string;
  doorCount?: number;
  seatCount?: number;
  heightMm?: number;
  widthMm?: number;
}

export interface ChassisConfig {
  tireSize?: string;
  rimSize?: number;
  suspensionFront?: string;
  suspensionRear?: string;
  brakesFront?: string;
  brakesRear?: string;
}

export interface PerformanceConfig {
  topSpeedKmh?: number;
  acceleration0100Sec?: number;
  consumptionMixedL100km?: number;
}

export interface ManufacturingConfig {
  manufacturingCountry?: string;
  manufacturingYears?: string;
  platform?: string;
}

export interface CatalogVehicleConfig {
  id: string;
  sourceCode: string;
  source: string;
  country: string;
  make: string;
  model: string;
  trim: string;
  year: number;
  description?: string;
  features: string[];
  powertrain?: PowertrainConfig;
  body?: BodyConfig;
  chassis?: ChassisConfig;
  performance?: PerformanceConfig;
  manufacturing?: ManufacturingConfig;
}
```

Add `catalogConfig?: CatalogVehicleConfig;` to `VehicleFormData`.

Add `catalogConfig?: CatalogVehicleConfig;` to `SavedVehicle`.

**Also Modify: `src/store/vehicleStore.ts`**

Add to the `VehicleState` interface:
```ts
removeCatalogConfig: () => void;
```

Add to the store implementation inside `create`:
```ts
removeCatalogConfig: () =>
  set((s) => {
    const { catalogConfig: _removed, ...rest } = s.draft;
    return { draft: rest };
  }),
```

### Step 4: Verify it passes

```bash
npx tsc --noEmit
npx jest
```
Expected: **PASS** (no type errors, no test regressions)

### Step 7: Commit

```bash
git add src/features/vehicle/types.ts
git commit -m "feat: add CatalogVehicleConfig type, extend VehicleDraft and SavedVehicle"
```

---

## Task 5: Fetch Configuration on Trim Selection in ManualEntryScreen

### Spec (what to build)

- **Purpose:** When the user selects a trim, fetch the full VehicleConfiguration from Catalog-Lite and store it in the draft. Non-blocking — UI proceeds even if fetch fails.
- **Inputs:** Selected `trim`, current `make`, `model`, `year` from component state.
- **Outputs:** `draft.catalogConfig` populated in vehicle store.
- **Error cases:** Catch and log — do NOT block navigation or show error UI for a catalog lookup failure.
- **Invariants:** Stale responses are discarded (use a ref to track the latest selection).

### Files

- Modify: `src/features/vehicle/components/ManualEntryScreen.tsx`

### Step 3: Write minimal implementation

Add to imports:
```ts
import { useRef } from 'react';
import { ActivityIndicator } from 'react-native'; // already imported from react-native — just add ActivityIndicator
import { fetchVehicleConfiguration } from '../services/catalogService';
```

Add state:
```ts
const [configLoading, setConfigLoading] = useState(false);
const latestTrimRef = useRef<string | null>(null);
```

Replace the `setTrim` call in `handleModelSelect`'s downstream — the `PickerModal` for "Versión" currently calls `onSelect={setTrim}` directly. Rename to `handleTrimSelect`:

```ts
async function handleTrimSelect(value: string) {
  setTrim(value);
  latestTrimRef.current = value;

  if (!year || !make || !model) return;

  setConfigLoading(true);
  try {
    const config = await fetchVehicleConfiguration(make, model, value, year);
    if (latestTrimRef.current !== value) return;
    if (config) {
      setDraft({ trim: value, catalogConfig: config });
    } else {
      setDraft({ trim: value });
    }
  } catch (err) {
    console.warn('Failed to fetch vehicle configuration:', err);
    setDraft({ trim: value });
  } finally {
    if (latestTrimRef.current === value) {
      setConfigLoading(false);
    }
  }
}
```

Change the trim PickerModal prop from `onSelect={setTrim}` to `onSelect={handleTrimSelect}`.

Add loading indicator below the trim picker:
```tsx
{configLoading && (
  <ActivityIndicator size="small" style={{ marginTop: 4 }} color="#666" />
)}
```

Also update the store destructuring to include `removeCatalogConfig`:
```ts
const removeCatalogConfig = useVehicleStore((s) => s.removeCatalogConfig);
```

Update the three cascade-reset handlers to call `removeCatalogConfig()`:

```ts
function handleYearSelect(y: number) {
  setYear(y);
  setMake(undefined);
  setModel(undefined);
  setTrim(undefined);
  removeCatalogConfig();
}

function handleMakeSelect(m: string) {
  setMake(m);
  setModel(undefined);
  setTrim(undefined);
  removeCatalogConfig();
}

function handleModelSelect(m: string) {
  setModel(m);
  setTrim(undefined);
  removeCatalogConfig();
}
```

### Step 4: Verify it passes

```bash
npx tsc --noEmit
npx expo lint
```
Expected: **PASS**

### Step 7: Commit

```bash
git add src/features/vehicle/components/ManualEntryScreen.tsx
git commit -m "feat: fetch vehicle configuration from Catalog-Lite on trim selection"
```

---

## Task 6: Send catalog_config in createVehicle POST

### Spec (what to build)

- **Purpose:** Include `catalog_config` in the SennaAPI POST body when it is available on the draft.
- **Inputs:** `VehicleDraft` (may or may not have `catalogConfig`)
- **Outputs:** POST body with optional `catalog_config` object
- **Invariants:** Field is omitted entirely when `catalogConfig` is absent — never `catalog_config: undefined`.

### Files

- Modify: `src/features/vehicle/services/vehicleApiService.ts`
- Modify: `src/features/vehicle/services/__tests__/vehicleApiService.test.ts`

### Step 1: Write the failing test

Add to `vehicleApiService.test.ts`:

```ts
beforeEach(() => {
  mockApiFetch.mockReset();
});

it('createVehicle includes catalog_config when present in draft', async () => {
  const catalogConfig = {
    id: 'cfg-1',
    sourceCode: 'SC001',
    source: 'catalog-lite',
    country: 'DO',
    make: 'Toyota',
    model: 'Corolla',
    trim: 'LE',
    year: 2024,
    features: ['ABS', 'AC'],
    powertrain: { engineFuelType: 'gasoline', engineHp: 139 },
    body: { bodyStyle: 'sedan', doorCount: 4 },
    chassis: null,
    performance: null,
    manufacturing: null,
  };

  mockApiFetch.mockResolvedValueOnce(fakeApiVehicle);
  await createVehicle({
    make: 'Toyota',
    model: 'Corolla',
    trim: 'LE',
    year: 2024,
    licensePlate: 'A123456',
    entryMethod: 'manual',
    catalogConfig,
  });

  const callBody = JSON.parse(mockApiFetch.mock.calls[0][1].body);
  expect(callBody.catalog_config).toBeDefined();
  expect(callBody.catalog_config.id).toBe('cfg-1');
  expect(callBody.catalog_config.powertrain.engineHp).toBe(139);
});

it('createVehicle omits catalog_config when not in draft', async () => {
  mockApiFetch.mockResolvedValueOnce(fakeApiVehicle);
  await createVehicle({
    make: 'Honda',
    model: 'Civic',
    year: 2023,
    entryMethod: 'manual',
  });

  const callBody = JSON.parse(mockApiFetch.mock.calls[0][1].body);
  expect(callBody.catalog_config).toBeUndefined();
});
```

### Step 2: Verify it fails

```bash
npx jest src/features/vehicle/services/__tests__/vehicleApiService.test.ts
```
Expected: **FAIL**

### Step 3: Write minimal implementation

Replace the body in `createVehicle`:

```ts
export async function createVehicle(draft: VehicleDraft): Promise<ApiVehicle> {
  const body: Record<string, unknown> = {
    make: draft.make ?? '',
    model: draft.model ?? '',
    trim: draft.trim ?? '',
    year: draft.year ?? 0,
    plate: draft.licensePlate ?? '',
    vin: draft.chassisNumber ?? '',
    exterior_color: draft.color ?? '',
    odometer: draft.odometer ?? 0,
  };

  if (draft.catalogConfig) {
    body.catalog_config = {
      id: draft.catalogConfig.id,
      source_code: draft.catalogConfig.sourceCode,
      source: draft.catalogConfig.source,
      country: draft.catalogConfig.country,
      description: draft.catalogConfig.description,
      features: draft.catalogConfig.features,
      powertrain: draft.catalogConfig.powertrain,
      body: draft.catalogConfig.body,
      chassis: draft.catalogConfig.chassis,
      performance: draft.catalogConfig.performance,
      manufacturing: draft.catalogConfig.manufacturing,
    };
  }

  return apiFetch<ApiVehicle>('/api/v1/my/vehicles', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}
```

### Step 4: Verify it passes

```bash
npx jest src/features/vehicle/services/__tests__/vehicleApiService.test.ts
npx tsc --noEmit
```
Expected: **PASS**

### Step 7: Commit

```bash
git add src/features/vehicle/services/vehicleApiService.ts src/features/vehicle/services/__tests__/vehicleApiService.test.ts
git commit -m "feat: send catalog_config in createVehicle POST body when available"
```

---

## Task 7: API Settings Screen

### Spec (what to build)

- **Purpose:** Give users a UI to view and change API endpoint URLs at runtime.
- **Inputs:** Reads/writes `useApiConfigStore`.
- **Outputs:** Persists URL changes via MMKV; changes take effect on next API call.
- **Error cases:** Validate non-empty URLs before saving.

### Files

- Create: `app/(app)/api-settings.tsx`
- Modify: `app/(app)/menu.tsx`

### Step 3: Write minimal implementation

**`app/(app)/api-settings.tsx`:**
```tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useApiConfigStore } from '@store/apiConfigStore';

export default function ApiSettingsScreen() {
  const router = useRouter();
  const { sennaApiUrl, catalogApiUrl, setSennaApiUrl, setCatalogApiUrl, resetToDefaults } =
    useApiConfigStore();

  const [localSennaUrl, setLocalSennaUrl] = useState(sennaApiUrl);
  const [localCatalogUrl, setLocalCatalogUrl] = useState(catalogApiUrl);

  const hasChanges = localSennaUrl !== sennaApiUrl || localCatalogUrl !== catalogApiUrl;

  function handleSave() {
    const trimmedSenna = localSennaUrl.trim();
    const trimmedCatalog = localCatalogUrl.trim();
    if (!trimmedSenna || !trimmedCatalog) {
      Alert.alert('Error', 'Both URLs are required.');
      return;
    }
    setSennaApiUrl(trimmedSenna);
    setCatalogApiUrl(trimmedCatalog);
    Alert.alert('Saved', 'API endpoints updated.');
  }

  function handleReset() {
    Alert.alert('Reset to Defaults', 'Restore default local development URLs?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: () => {
          resetToDefaults();
          const defaults = useApiConfigStore.getState();
          setLocalSennaUrl(defaults.sennaApiUrl);
          setLocalCatalogUrl(defaults.catalogApiUrl);
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.title}>API Settings</Text>
          <View style={{ width: 60 }} />
        </View>

        <Text style={styles.label}>Senna API Base URL</Text>
        <TextInput
          style={styles.input}
          value={localSennaUrl}
          onChangeText={setLocalSennaUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://localhost:8080"
          placeholderTextColor="#999"
        />

        <Text style={styles.label}>Catalog GraphQL URL</Text>
        <TextInput
          style={styles.input}
          value={localCatalogUrl}
          onChangeText={setLocalCatalogUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://localhost:8000/graphql"
          placeholderTextColor="#999"
        />

        <Pressable
          style={[styles.btn, styles.saveBtn, !hasChanges && styles.btnDisabled]}
          onPress={handleSave}
          disabled={!hasChanges}
        >
          <Text style={styles.btnText}>Save</Text>
        </Pressable>

        <Pressable style={[styles.btn, styles.resetBtn]} onPress={handleReset}>
          <Text style={[styles.btnText, styles.resetBtnText]}>Reset to Defaults</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  scroll: { padding: 20 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  backText: { color: '#007AFF', fontSize: 16, width: 60 },
  title: { fontSize: 18, fontWeight: '700', color: '#111' },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 13,
    color: '#111',
    backgroundColor: '#f9f9f9',
    marginBottom: 20,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  btn: { borderRadius: 8, paddingVertical: 14, alignItems: 'center', marginBottom: 12 },
  saveBtn: { backgroundColor: '#007AFF' },
  resetBtn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#FF3B30' },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  resetBtnText: { color: '#FF3B30' },
});
```

**`app/(app)/menu.tsx`** — read the file first, then add a menu item that navigates to `/(app)/api-settings`. Adapt to whatever menu item pattern already exists in the file. Example addition after the last menu item:

```tsx
<TouchableOpacity
  onPress={() => router.push('/(app)/api-settings')}
  activeOpacity={0.7}
>
  <Text style={styles.menuItemText}>⚙ API Settings</Text>
  <Text style={styles.menuItemSubtext}>Configure server endpoints</Text>
</TouchableOpacity>
```

Use the existing `TouchableOpacity` and style pattern from other interactive elements in the file — do not introduce new styles.

### Step 4: Verify it passes

```bash
npx tsc --noEmit
npx expo lint
```
Expected: **PASS**

Manual verification:
1. Open app - go to API Settings
2. Both URLs shown with current values
3. Edit a URL - Save - Alert shown
4. Tap Reset - confirm - URLs revert to defaults
5. Kill and reopen app - verify persistence

### Step 7: Commit

```bash
git add app/(app)/api-settings.tsx app/(app)/menu.tsx
git commit -m "feat: add API Settings screen with configurable endpoints, link from menu"
```

---

## Final Verification

```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
npx tsc --noEmit
npx expo lint
npx jest
```

All must pass.

**End-to-end smoke test:**
1. Open app, go to API Settings - confirm default URLs are shown
2. Go to manual vehicle creation: select year - make - model - trim
3. Confirm brief loading indicator appears after trim selection
4. Proceed to confirm screen and submit - verify in Senna API logs that `catalog_config` is in the POST body
5. Change Catalog API URL to a non-existent URL - verify graceful failure (no crash) during trim selection
6. Reset to defaults - verify catalog data loads again

---

## Plan Verification Checklist

Run `/essentials-execute @plan.md` to implement this plan. Pre-flight verification runs automatically before implementation begins.

After execution, run `/essentials-check @plan.md` to verify the implementation matches this plan.

### Wiring Manifest

| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| `getSennaApiUrl()` | reads `useApiConfigStore.getState().sennaApiUrl` | imported in `client.ts` | Task 1 |
| `catalogGql<T>()` | `catalogGraphqlClient.ts` | imported in `catalogService.ts` | Task 2 |
| `fetchVehicleConfiguration()` | `catalogService.ts` | imported in `ManualEntryScreen.tsx` | Task 3 |
| `CatalogVehicleConfig` type | `types.ts` | used in `ManualEntryScreen.tsx`, `vehicleApiService.ts` | Task 4 |
| `useApiConfigStore` | `apiConfigStore.ts` | exported from `store/index.ts` | Task 1 |

### Regression Hotspots

| # | Behavior | Old Location | New Location | Plan Task | Verified |
|---|----------|-------------|-------------|-----------|----------|
| 1 | `apiFetch` uses `http://localhost:8080` by default | `config.ts:1` (const) | `apiConfigStore.ts` (store default) | Task 1 | [ ] |
| 2 | Catalog cascading dropdowns (year→make→model→trim) | `catalogService.ts` (mocks) | `catalogService.ts` (GraphQL) | Task 3 | [ ] |
| 3 | `createVehicle` POST body shape | `vehicleApiService.ts:7-16` | `vehicleApiService.ts` (new body builder) | Task 6 | [ ] |

### Contract Matrix

| Endpoint | Old Shape | New Shape | Breaking? | Plan Task |
|----------|-----------|-----------|-----------|-----------|
| `POST /api/v1/my/vehicles` | `{ make, model, trim, year, plate, vin, exterior_color, odometer }` | Same + optional `catalog_config` object | No (additive) | Task 6 |
| `POST /graphql` (Catalog-Lite) | None (mocked) | `{ query, variables }` → `{ data }` | N/A | Task 2 |

### External Dependencies (Runtime)

| Dependency | Type | Endpoint/Connection | Auth Method | Integration Test Script | Verified? |
|------------|------|---------------------|-------------|-------------------------|-----------|
| SennaAPI | REST HTTP | `useApiConfigStore().sennaApiUrl` (default `:8080`) | Bearer token from `useAuthStore` | `curl http://localhost:8080/api/v1/health` | [ ] |
| Catalog-Lite | GraphQL HTTP | `useApiConfigStore().catalogApiUrl` (default `:8000/graphql`) | None | `curl -X POST http://localhost:8000/graphql -d '{"query":"{ listVehicleConfigurations(input:{limit:1}) { total } }"}'` | [ ] |

*(Plan is marked INCOMPLETE if any external dependency lacks a dedicated integration test.)*

### Credential Source Inventory

| Credential | Runtime Source | Path/Key | Rotation? | Verified in New Code |
|------------|---------------|----------|-----------|----------------------|
| Senna API Bearer token | `useAuthStore.getState().token` | MMKV `auth-store` key | Via login flow | Unchanged — `client.ts` unchanged |
| Catalog-Lite API | None required | N/A | N/A | N/A |