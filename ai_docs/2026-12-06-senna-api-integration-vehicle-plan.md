# Senna API Integration — Vehicle Creation & Loading

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Wire the Senna APP to the Senna API for vehicle creation (`POST /api/v1/my/vehicles`) and vehicle loading (`GET /api/v1/my/vehicles`), replacing the current local-only mock.

**Architecture:** A thin API client layer (`src/shared/api/`) wraps `fetch` with auth headers. A new `authStore` persists the JWT in MMKV. `vehicleApiService.ts` owns all vehicle HTTP calls. `VehicleConfirmScreen` replaces its mock with a real API call. The vehicle list screen loads from the API on mount, hydrating `vehicleStore`.

**Tech Stack:** React Native 0.81, Expo SDK 54, expo-router 5, zustand 5, react-native-mmkv 3, TypeScript strict. API: Go + chi + PostgreSQL on port 8080. Transport: JSON over HTTP. Auth: Bearer JWT (individual user, obtained via `/api/v1/auth/register` + `/api/v1/auth/login`).

**Wiring Manifest:**
| Interface | Implementation | Registration |
|-----------|----------------|--------------|
| API base URL | `src/shared/api/config.ts` | Imported by `client.ts` |
| Fetch wrapper | `src/shared/api/client.ts` | Imported by `vehicleApiService.ts` |
| Auth token store | `src/store/authStore.ts` | Imported by `client.ts` + `VehicleConfirmScreen` |
| Vehicle API calls | `src/features/vehicle/services/vehicleApiService.ts` | Called by `VehicleConfirmScreen`, `vehicleStore` |
| Vehicle store hydration | `vehicleStore.ts` → `fetchFromApi` action | Called by vehicle list screen on mount |

**Regression Hotspots:**
| Behavior | Location |
|----------|----------|
| `addVehicle` writes to MMKV | `src/store/vehicleStore.ts:30-35` |
| `VehicleConfirmScreen.handleCreate` mock delay + local save | `src/features/vehicle/components/VehicleConfirmScreen.tsx:88-103` |
| `VehicleDetailScreen` reads `savedVehicles.find(v.id === id)` | `src/features/vehicle/components/VehicleDetailScreen.tsx:31` |
| `SavedVehicle.id` is currently `vehicle-${Date.now()}` | `src/features/vehicle/components/VehicleConfirmScreen.tsx:92` |

---

## Task 0: Local Dev Setup — Run API + DB + Get a JWT Token

> **GATE:** Complete this task and verify every step before proceeding to Task 1.

### 0a. Start infrastructure (Postgres + OpenSearch)

```bash
cd /Users/E67244/Documents/Senna/Senna-API
make local-setup
```

This runs `docker compose up -d postgres opensearch`, waits for health checks, runs migrations, and sets up the OpenSearch index. Only needed the first time. For subsequent runs:

```bash
make dev-up
```

Expected: `All services ready.` with no errors.

### 0b. Create a `.env` file for the API

The API reads from env vars. Create `/Users/E67244/Documents/Senna/Senna-API/.env`:

```bash
DATABASE_URL=postgres://senna:senna@localhost:5433/senna_api?sslmode=disable
JWT_SECRET=dev-local-jwt-secret-must-be-32-chars-min
APP_ENV=development
SERVER_PORT=8080
SERVER_HOST=0.0.0.0
```

> `JWT_SECRET` must be at least 32 characters (enforced by `app/config/config.go:87`).

### 0c. Start the API

```bash
cd /Users/E67244/Documents/Senna/Senna-API
go run main.go
```

Expected output:
```
Starting server on 0.0.0.0:8080
```

### 0d. Smoke test

```bash
curl -s http://localhost:8080/health
```

Expected: `{"status":"ok"}`

### 0e. Register a dev user and capture the JWT

```bash
curl -s -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"dev@senna.local","username":"devuser","password":"devpass123","first_name":"Dev","last_name":"User"}' | jq .
```

Expected: `{"token":"eyJ..."}`

Save the token — you'll need it in Task 0f and later in Task 1 for local testing.

> If you get a 409 (email already registered), use the login endpoint instead:
> ```bash
> curl -s -X POST http://localhost:8080/api/v1/auth/login \
>   -H "Content-Type: application/json" \
>   -d '{"email":"dev@senna.local","password":"devpass123"}' | jq .
> ```

### 0f. Test vehicle creation directly (verify API works before touching app)

```bash
TOKEN="<paste token here>"
curl -s -X POST http://localhost:8080/api/v1/my/vehicles \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "make": "Toyota",
    "model": "Corolla",
    "trim": "XEI",
    "year": 2022,
    "plate": "AA123BB",
    "vin": "1HGBH41JXMN109186",
    "exterior_color": "Blanco",
    "odometer": 45000
  }' | jq .
```

Expected: HTTP 201 with a JSON body containing an `id` UUID.

### 0g. Bridge the Android device to localhost

The Samsung Galaxy S24 (ADB serial `RFCX11DEFAX`) needs to reach port 8080 on your Mac:

```bash
/Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8080 tcp:8080
```

Expected: no output (success). After this, `http://localhost:8080` inside the app reaches your Mac's port 8080.

> Re-run this whenever you reconnect the device or restart ADB.

### 0h. Save a helper script

Create `/Users/E67244/Documents/Senna/Senna-API/scripts/dev-token.sh`:

```bash
#!/bin/bash
# Usage: ./scripts/dev-token.sh
# Logs in as dev@senna.local and prints the JWT token.
set -e
RESPONSE=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"dev@senna.local","password":"devpass123"}')
TOKEN=$(echo "$RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")
echo "Token: $TOKEN"
```

```bash
chmod +x /Users/E67244/Documents/Senna/Senna-API/scripts/dev-token.sh
```

---

## Task 1: API Client Infrastructure

**Spec:**
- `src/shared/api/config.ts` — exports `API_BASE_URL`. On Android the device reaches the Mac via `adb reverse`, so `localhost:8080` works.
- `src/shared/api/client.ts` — a typed `apiFetch` wrapper that injects `Authorization: Bearer <token>` from `authStore`, sets `Content-Type: application/json`, and throws a typed `ApiError` on non-2xx responses.
- `src/shared/api/index.ts` — re-exports `apiFetch` and `ApiError`.

**Files:**
- Create: `src/shared/api/config.ts`
- Create: `src/shared/api/client.ts`
- Create: `src/shared/api/index.ts`

### Step 1: Write failing test

Create `src/shared/api/__tests__/client.test.ts`:

```ts
import { apiFetch, ApiError } from '../client';

// Minimal mock for authStore — no token
jest.mock('@store/authStore', () => ({
  useAuthStore: { getState: () => ({ token: null }) },
}));

describe('apiFetch', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it('throws ApiError on non-2xx response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ error: 'unauthorized' }),
    });
    await expect(apiFetch('/health')).rejects.toBeInstanceOf(ApiError);
  });

  it('returns parsed JSON on 2xx response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok' }),
    });
    const result = await apiFetch('/health');
    expect(result).toEqual({ status: 'ok' });
  });

  it('injects Authorization header when token exists', async () => {
    jest.resetModules();
    jest.mock('@store/authStore', () => ({
      useAuthStore: { getState: () => ({ token: 'test-jwt' }) },
    }));
    const { apiFetch: apiFetchWithToken } = await import('../client');
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
    await apiFetchWithToken('/health');
    expect((global.fetch as jest.Mock).mock.calls[0][1].headers['Authorization']).toBe('Bearer test-jwt');
  });
});
```

### Step 2: Verify test fails

```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx jest src/shared/api/__tests__/client.test.ts
```

Expected: FAIL (modules don't exist yet)

### Step 3: Implement

**`src/shared/api/config.ts`:**
```ts
export const API_BASE_URL = 'http://localhost:8080';
```

**`src/shared/api/client.ts`:**
```ts
import { API_BASE_URL } from './config';
import { useAuthStore } from '@store/authStore';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`API error ${status}`);
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = useAuthStore.getState().token;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, body);
  }

  return body as T;
}
```

**`src/shared/api/index.ts`:**
```ts
export { apiFetch, ApiError } from './client';
```

### Step 4: Verify tests pass

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/shared/api/__tests__/client.test.ts
```

Expected: PASS

### Step 5: Commit

```bash
git add src/shared/api/
git commit -m "feat: add API client infrastructure with typed apiFetch and ApiError"
```

---

## Task 2: Auth Token Store

**Spec:**
- `src/store/authStore.ts` — zustand store that persists a JWT `token` in MMKV. Exposes `setToken(token)` and `clearToken()`. Used by `client.ts` via `getState()` (not a hook) so it works outside React components.
- Includes a dev-only `devLogin(email, password)` async function that calls `/api/v1/auth/login` and stores the token. Called from a temporary dev button (Task 2c).

**Files:**
- Create: `src/store/authStore.ts`
- Modify: `src/store/index.ts` — re-export `useAuthStore`
- Modify: `app/(app)/menu.tsx` — add temporary "Dev Login" button (remove after real auth is built)

### Step 1: Write failing test

Create `src/store/__tests__/authStore.test.ts`:

```ts
import { useAuthStore } from '../authStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

describe('authStore', () => {
  it('starts with null token', () => {
    expect(useAuthStore.getState().token).toBeNull();
  });

  it('setToken persists the token', () => {
    useAuthStore.getState().setToken('abc.def.ghi');
    expect(useAuthStore.getState().token).toBe('abc.def.ghi');
  });

  it('clearToken removes the token', () => {
    useAuthStore.getState().setToken('abc.def.ghi');
    useAuthStore.getState().clearToken();
    expect(useAuthStore.getState().token).toBeNull();
  });
});
```

### Step 2: Verify test fails

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/store/__tests__/authStore.test.ts
```

Expected: FAIL

### Step 3: Implement

**`src/store/authStore.ts`:**
```ts
import { create } from 'zustand';
import { storage } from '@shared/native-config/storage';
import { API_BASE_URL } from '@shared/api/config';

const TOKEN_KEY = 'auth_token';

interface AuthState {
  token: string | null;
  setToken: (token: string) => void;
  clearToken: () => void;
  devLogin: (email: string, password: string) => Promise<void>;
}

function loadToken(): string | null {
  try {
    return storage.getString(TOKEN_KEY) ?? null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>()((set) => ({
  token: loadToken(),
  setToken: (token) => {
    storage.set(TOKEN_KEY, token);
    set({ token });
  },
  clearToken: () => {
    storage.delete(TOKEN_KEY);
    set({ token: null });
  },
  devLogin: async (email, password) => {
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) throw new Error('dev login failed');
    const { token } = await response.json() as { token: string };
    storage.set(TOKEN_KEY, token);
    set({ token });
  },
}));
```

**Modify `src/store/index.ts`** — add this export:
```ts
export { useAuthStore } from './authStore';
```

**Modify `app/(app)/menu.tsx`** — read the current file first, then add a "Dev Login" section at the bottom of the screen (inside a `__DEV__` guard so it never ships to production):

```tsx
// Add near other imports:
import { useAuthStore } from '@store/index';

// Inside the component, add:
const devLogin = useAuthStore((s) => s.devLogin);
const token = useAuthStore((s) => s.token);

// Add at the bottom of the returned JSX (before closing SafeAreaView), wrapped in a __DEV__ guard:
{__DEV__ && (
  <TouchableOpacity
    style={styles.devBtn}
    onPress={() => devLogin('dev@senna.local', 'devpass123').then(() => alert('Dev login OK')).catch(() => alert('Dev login FAILED — is the API running?'))}
  >
    <Text style={styles.devBtnText}>
      {token ? 'Auth OK (dev)' : 'Dev Login'}
    </Text>
  </TouchableOpacity>
)}

// Add to StyleSheet:
devBtn: {
  margin: Spacing.xl,
  padding: Spacing.base,
  backgroundColor: token ? Colors.success : Colors.textMuted,
  borderRadius: Radius.md,
  alignItems: 'center',
},
devBtnText: { ...TextStyle.bodySmall, color: Colors.white },
```

> Note: `token` referenced in `StyleSheet.create` must be hoisted to component scope before `StyleSheet.create`. Move the `token` selector above the styles or use an inline style.

### Step 4: Verify tests pass

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/store/__tests__/authStore.test.ts
```

Expected: PASS

### Step 5: Manual test on device

1. Ensure API is running (`go run main.go` in Senna-API)
2. Ensure ADB bridge is active: `adb -s RFCX11DEFAX reverse tcp:8080 tcp:8080`
3. Hot-reload the app:
   ```bash
   /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8080 tcp:8080 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
   ```
4. Navigate to menu → tap "Dev Login" → expect alert "Dev login OK"
5. Verify token stored: button text changes to "Auth OK (dev)"

### Step 6: Commit

```bash
git add src/store/authStore.ts src/store/index.ts app/\(app\)/menu.tsx
git commit -m "feat: add authStore with JWT persistence and dev login shortcut"
```

---

## Task 3: Vehicle API Service

**Spec:** `src/features/vehicle/services/vehicleApiService.ts` owns all API calls for vehicles. Exports:
- `createVehicle(draft: VehicleDraft): Promise<ApiVehicle>` — maps app draft fields to the API request shape and calls `POST /api/v1/my/vehicles`
- `listMyVehicles(): Promise<ApiVehicle[]>` — calls `GET /api/v1/my/vehicles`

Also adds `ApiVehicle` type to `src/features/vehicle/types.ts` and a `toSavedVehicle(v: ApiVehicle)` mapper.

**Field mapping (app → API):**
| App field (`VehicleDraft`) | API field (`createIndividualVehicleRequest`) |
|---------------------------|----------------------------------------------|
| `licensePlate` | `plate` |
| `chassisNumber` | `vin` (Argentina's cédula verde chasis number is the VIN) |
| `color` | `exterior_color` |
| `year` | `year` |
| `make` | `make` |
| `model` | `model` |
| `trim` | `trim` |
| `odometer` | `odometer` |
| *(not in app)* | `interior_color` — omit |
| *(not in app)* | `price` — omit |
| *(hardcoded server-side)* | `listing_type_id: 2` (INDIVIDUAL) |
| *(default server-side)* | `status_id: 1` (AVAILABLE) |

**Files:**
- Modify: `src/features/vehicle/types.ts` — add `ApiVehicle`, `toSavedVehicle`
- Create: `src/features/vehicle/services/vehicleApiService.ts`

### Step 1: Write failing test

Create `src/features/vehicle/services/__tests__/vehicleApiService.test.ts`:

```ts
import { createVehicle, listMyVehicles } from '../vehicleApiService';

jest.mock('@shared/api', () => ({
  apiFetch: jest.fn(),
  ApiError: class ApiError extends Error {
    constructor(public status: number, public body: unknown) { super(); }
  },
}));

const mockApiFetch = require('@shared/api').apiFetch as jest.Mock;

const fakeApiVehicle = {
  id: 'uuid-123',
  make: 'Toyota',
  model: 'Corolla',
  trim: 'XEI',
  year: 2022,
  plate: 'AA123BB',
  vin: null,
  exterior_color: 'Blanco',
  odometer: 45000,
  status_id: 1,
  listing_type_id: 2,
  created_at: '2026-12-06T00:00:00Z',
  listing_type: 'INDIVIDUAL',
  status: 'AVAILABLE',
};

describe('createVehicle', () => {
  it('calls POST /api/v1/my/vehicles with mapped fields', async () => {
    mockApiFetch.mockResolvedValueOnce(fakeApiVehicle);
    const result = await createVehicle({
      make: 'Toyota',
      model: 'Corolla',
      trim: 'XEI',
      year: 2022,
      licensePlate: 'AA123BB',
      color: 'Blanco',
      odometer: 45000,
      entryMethod: 'manual',
    });
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/my/vehicles', expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining('"plate":"AA123BB"'),
    }));
    expect(result.id).toBe('uuid-123');
  });
});

describe('listMyVehicles', () => {
  it('calls GET /api/v1/my/vehicles', async () => {
    mockApiFetch.mockResolvedValueOnce([fakeApiVehicle]);
    const result = await listMyVehicles();
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/my/vehicles');
    expect(result).toHaveLength(1);
  });
});
```

### Step 2: Verify test fails

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/features/vehicle/services/__tests__/vehicleApiService.test.ts
```

Expected: FAIL

### Step 3: Implement

**Add to `src/features/vehicle/types.ts`:**
```ts
// API response shape from GET /api/v1/my/vehicles and POST /api/v1/my/vehicles
export interface ApiVehicle {
  id: string;
  make: string | null;
  model: string | null;
  trim: string | null;
  year: number | null;
  vin: string | null;
  plate: string | null;
  exterior_color: string | null;
  interior_color: string | null;
  odometer: number | null;
  price: string | null;
  status_id: number;
  listing_type_id: number;
  created_at: string;
  updated_at: string;
  listing_type: string;
  status: string;
  hero_image?: { id: string; cdn_url: string } | null;
}

export function toSavedVehicle(v: ApiVehicle): SavedVehicle {
  return {
    id: v.id,
    licensePlate: v.plate ?? '',
    make: v.make ?? '',
    model: v.model ?? '',
    year: v.year ?? undefined,
    trim: v.trim ?? undefined,
    chassisNumber: v.vin ?? undefined,
    color: v.exterior_color ?? undefined,
    odometer: v.odometer ?? undefined,
    entryMethod: 'manual',
    createdAt: new Date(v.created_at).getTime(),
  };
}
```

**`src/features/vehicle/services/vehicleApiService.ts`:**
```ts
import { apiFetch } from '@shared/api';
import type { VehicleDraft, ApiVehicle } from '../types';

export async function createVehicle(draft: VehicleDraft): Promise<ApiVehicle> {
  return apiFetch<ApiVehicle>('/api/v1/my/vehicles', {
    method: 'POST',
    body: JSON.stringify({
      make: draft.make ?? '',
      model: draft.model ?? '',
      trim: draft.trim ?? '',
      year: draft.year ?? 0,
      plate: draft.licensePlate ?? '',
      vin: draft.chassisNumber ?? '',
      exterior_color: draft.color ?? '',
      odometer: draft.odometer ?? 0,
    }),
  });
}

export async function listMyVehicles(): Promise<ApiVehicle[]> {
  return apiFetch<ApiVehicle[]>('/api/v1/my/vehicles');
}
```

### Step 4: Verify tests pass

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/features/vehicle/services/__tests__/vehicleApiService.test.ts
```

Expected: PASS

### Step 5: Commit

```bash
git add src/features/vehicle/types.ts src/features/vehicle/services/vehicleApiService.ts
git commit -m "feat: add vehicleApiService with createVehicle and listMyVehicles"
```

---

## Task 4: Wire VehicleConfirmScreen to API

**Spec:** Replace the mock `handleCreate` in `VehicleConfirmScreen.tsx` with a real `createVehicle` API call. On success, map the API response to `SavedVehicle` via `toSavedVehicle` and call `addVehicle`. On `ApiError` with status 401, alert the user to log in. On other errors, show an error state.

**Current mock (to replace):** `VehicleConfirmScreen.tsx:88-103`
```ts
// OLD (mock):
async function handleCreate() {
  setSubmitState('submitting');
  console.log('[VehicleConfirm] Creating vehicle (mock):', JSON.stringify(draft, null, 2));
  await new Promise<void>((r) => setTimeout(r, 800));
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

**Files:**
- Modify: `src/features/vehicle/components/VehicleConfirmScreen.tsx`

### Step 1: Write failing test

Create `src/features/vehicle/components/__tests__/VehicleConfirmScreen.test.tsx`:

```tsx
import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { VehicleConfirmScreen } from '../VehicleConfirmScreen';

jest.mock('@store/index', () => ({
  useVehicleStore: (sel: (s: any) => any) => sel({
    draft: { make: 'Toyota', model: 'Corolla', year: 2022, licensePlate: 'AA123BB', entryMethod: 'manual' },
    setDraft: jest.fn(),
    clearDraft: jest.fn(),
    addVehicle: jest.fn(),
  }),
}));

jest.mock('@features/vehicle/services/vehicleApiService', () => ({
  createVehicle: jest.fn().mockResolvedValue({
    id: 'uuid-456',
    make: 'Toyota',
    model: 'Corolla',
    trim: null,
    year: 2022,
    plate: 'AA123BB',
    vin: null,
    exterior_color: null,
    interior_color: null,
    odometer: null,
    price: null,
    status_id: 1,
    listing_type_id: 2,
    created_at: '2026-12-06T00:00:00Z',
    updated_at: '2026-12-06T00:00:00Z',
    listing_type: 'INDIVIDUAL',
    status: 'AVAILABLE',
  }),
}));

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), push: jest.fn() } }));

describe('VehicleConfirmScreen', () => {
  it('calls createVehicle on submit', async () => {
    const { createVehicle } = require('@features/vehicle/services/vehicleApiService');
    const { getByText } = render(<VehicleConfirmScreen />);
    fireEvent.press(getByText('Crear Vehículo'));
    await waitFor(() => expect(createVehicle).toHaveBeenCalled());
  });
});
```

### Step 2: Verify test fails

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/features/vehicle/components/__tests__/VehicleConfirmScreen.test.tsx
```

Expected: FAIL (createVehicle not called, mock implementation runs instead)

### Step 3: Implement

Modify `src/features/vehicle/components/VehicleConfirmScreen.tsx`.

Replace the import block to add:
```ts
import { createVehicle } from '../services/vehicleApiService';
import { toSavedVehicle } from '../types';
import { ApiError } from '@shared/api';
```

Add `'error'` to the `SubmitState` type:
```ts
type SubmitState = 'idle' | 'submitting' | 'success' | 'error';
```

Add error state storage after the existing `useState` calls:
```ts
const [errorMessage, setErrorMessage] = useState<string | null>(null);
```

Replace `handleCreate` entirely:
```ts
async function handleCreate() {
  setSubmitState('submitting');
  setErrorMessage(null);
  try {
    const apiVehicle = await createVehicle(draft);
    const saved = toSavedVehicle(apiVehicle);
    addVehicle(saved);
    clearDraft();
    setSubmitState('success');
    setTimeout(() => {
      router.replace('/(app)/vehicle-capture-choice');
    }, 800);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      setErrorMessage('Sesión expirada. Iniciá sesión nuevamente.');
    } else {
      setErrorMessage('No se pudo crear el vehículo. Intentá de nuevo.');
    }
    setSubmitState('error');
  }
}
```

Add error UI above the CTA button (inside the `!isEditing` block, before the `TouchableOpacity`):
```tsx
{submitState === 'error' && errorMessage && (
  <View style={styles.errorBanner}>
    <Text style={styles.errorText}>{errorMessage}</Text>
  </View>
)}
```

Add to `StyleSheet.create`:
```ts
errorBanner: {
  backgroundColor: Colors.errorLight ?? '#FEE2E2',
  borderRadius: Radius.md,
  padding: Spacing.base,
  marginTop: Spacing.base,
},
errorText: { ...TextStyle.body, color: Colors.error ?? Colors.textPrimary },
```

> Check `src/shared/ui/tokens.ts` for exact error color names before writing. Use whatever is defined there.

### Step 4: Verify tests pass

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/features/vehicle/components/__tests__/VehicleConfirmScreen.test.tsx
```

Expected: PASS

### Step 5: Manual end-to-end test on device

1. Ensure API running, ADB bridge active (port 8080)
2. Dev Login from menu (Task 2)
3. Navigate: Menu → Nuevo Vehículo → Carga Manual → fill in year/make/model → Confirmar Datos → tap "Crear Vehículo"
4. Expected: spinner → "Vehículo creado" success screen
5. Verify in API:
   ```bash
   TOKEN=$(./scripts/dev-token.sh | awk '{print $2}')
   curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/my/vehicles | jq '.[].make'
   ```
   Expected: `"Toyota"` (or whatever make you entered)

### Step 6: Commit

```bash
git add src/features/vehicle/components/VehicleConfirmScreen.tsx
git commit -m "feat: wire VehicleConfirmScreen to API, replace mock with real vehicle creation"
```

---

## Task 5: Load Vehicles from API

**Spec:** Add `fetchFromApi` action to `vehicleStore` that calls `listMyVehicles()`, maps results with `toSavedVehicle`, and replaces `savedVehicles` in state + MMKV cache. Add a loading/error flag. Call `fetchFromApi` on mount in the vehicle list screen (the existing menu screen that shows saved vehicles).

**Files:**
- Modify: `src/store/vehicleStore.ts` — add `fetchFromApi`, `isFetching`, `fetchError`
- Identify and modify the screen that renders the `savedVehicles` list (check `app/(app)/menu.tsx`)

### Step 1: Check the menu screen for the vehicle list

Read `app/(app)/menu.tsx` before modifying. It likely renders `savedVehicles` in a list. Identify the component and confirm where `savedVehicles` is displayed.

```bash
grep -n "savedVehicles\|useVehicleStore" /Users/E67244/Documents/Senna/Senna-APP/senna-app/app/\(app\)/menu.tsx
```

### Step 2: Write failing test

Add to `src/store/__tests__/vehicleStore.test.ts`:

```ts
import { useVehicleStore } from '../vehicleStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(() => null), set: jest.fn() },
}));

jest.mock('@features/vehicle/services/vehicleApiService', () => ({
  listMyVehicles: jest.fn().mockResolvedValue([
    {
      id: 'uuid-789',
      make: 'Ford',
      model: 'Ranger',
      trim: 'XL',
      year: 2021,
      plate: 'AB001CD',
      vin: null,
      exterior_color: 'Negro',
      interior_color: null,
      odometer: 60000,
      price: null,
      status_id: 1,
      listing_type_id: 2,
      created_at: '2026-12-06T00:00:00Z',
      updated_at: '2026-12-06T00:00:00Z',
      listing_type: 'INDIVIDUAL',
      status: 'AVAILABLE',
    },
  ]),
}));

describe('vehicleStore.fetchFromApi', () => {
  it('populates savedVehicles from API response', async () => {
    await useVehicleStore.getState().fetchFromApi();
    const vehicles = useVehicleStore.getState().savedVehicles;
    expect(vehicles).toHaveLength(1);
    expect(vehicles[0].id).toBe('uuid-789');
    expect(vehicles[0].make).toBe('Ford');
  });
});
```

### Step 3: Verify test fails

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/store/__tests__/vehicleStore.test.ts
```

Expected: FAIL (`fetchFromApi` doesn't exist)

### Step 4: Implement

**Modify `src/store/vehicleStore.ts`:**

Add imports at the top:
```ts
import { listMyVehicles } from '@features/vehicle/services/vehicleApiService';
import { toSavedVehicle } from '@features/vehicle/types';
```

Add to `VehicleState` interface:
```ts
isFetching: boolean;
fetchError: string | null;
fetchFromApi: () => Promise<void>;
```

Add to the store implementation (alongside existing actions):
```ts
isFetching: false,
fetchError: null,
fetchFromApi: async () => {
  set({ isFetching: true, fetchError: null });
  try {
    const apiVehicles = await listMyVehicles();
    const mapped = apiVehicles.map(toSavedVehicle);
    storage.set(STORAGE_KEY, JSON.stringify(mapped));
    set({ savedVehicles: mapped, isFetching: false });
  } catch {
    set({ isFetching: false, fetchError: 'No se pudieron cargar los vehículos.' });
  }
},
```

### Step 5: Wire fetchFromApi to the menu screen

After reading `app/(app)/menu.tsx`, add a `useEffect` that calls `fetchFromApi` when the screen is focused:

```tsx
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

// Inside the component:
const fetchFromApi = useVehicleStore((s) => s.fetchFromApi);
const isFetching = useVehicleStore((s) => s.isFetching);

useFocusEffect(
  useCallback(() => {
    fetchFromApi();
  }, [fetchFromApi]),
);
```

Add a subtle loading indicator if `isFetching` is true (optional — just an `ActivityIndicator` near the list header).

### Step 6: Verify tests pass

```bash
~/.nvm/versions/node/v22.15.0/bin/npx jest src/store/__tests__/vehicleStore.test.ts
```

Expected: PASS

### Step 7: Manual end-to-end test on device

1. Ensure API running, ADB bridge active (port 8080), token set via Dev Login
2. Use curl to seed a second vehicle directly:
   ```bash
   TOKEN=$(cd /Users/E67244/Documents/Senna/Senna-API && ./scripts/dev-token.sh | awk '{print $2}')
   curl -s -X POST http://localhost:8080/api/v1/my/vehicles \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"make":"Ford","model":"Ranger","trim":"XL","year":2021,"plate":"AB001CD","odometer":60000}' | jq .id
   ```
3. Hot-reload app, navigate to menu (vehicle list)
4. Expected: both the seed vehicle and any previously created vehicles appear in the list
5. Tap a vehicle → `VehicleDetailScreen` opens with correct data (fields populated from API response)

### Step 8: Commit

```bash
git add src/store/vehicleStore.ts app/\(app\)/menu.tsx
git commit -m "feat: load vehicles from API on menu focus, replace local-only cache"
```

---

## Task 6: Cleanup and Integration Smoke Test

**Spec:** Verify the full end-to-end flow works in one shot and remove any dead code introduced during development.

### Step 1: Full flow test

With the API running and ADB bridge active:

```bash
# From Senna-API directory:
TOKEN=$(./scripts/dev-token.sh | awk '{print $2}')

# 1. Create a vehicle via app (manual or card scan flow on device)

# 2. Verify it appears in API:
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/my/vehicles | jq 'length'
# Expected: > 0

# 3. Verify it loads back in app:
# Navigate to menu — vehicle should appear without force-closing

# 4. Verify GET by ID works (optional, the app doesn't use it yet):
VID=$(curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/my/vehicles | jq -r '.[0].id')
curl -s http://localhost:8080/api/v1/vehicles/$VID | jq .make
```

### Step 2: Remove dead code

The original mock in `VehicleConfirmScreen` logged `[VehicleConfirm] Creating vehicle (mock)`. Remove any remaining `console.log` mock-era comments.

Verify `SavedVehicle.id` is now always a UUID (never `vehicle-${Date.now()}`). Grep:
```bash
grep -r "vehicle-\${Date.now()}" src/
```
Expected: no results.

### Step 3: Run all unit tests

```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx jest --passWithNoTests
```

Expected: all pass, no failures.

### Step 4: Commit

```bash
git add -A
git commit -m "chore: cleanup mock remnants, verify integration smoke test passes"
```

---

## Plan Verification Checklist

Run `/essentials-execute @ai_docs/2026-12-06-senna-api-integration-vehicle-plan.md` to implement this plan.

After execution, run `/essentials-check @ai_docs/2026-12-06-senna-api-integration-vehicle-plan.md` to verify the implementation matches this plan.

### Wiring Manifest
| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| API base URL | `src/shared/api/config.ts` | Imported by `client.ts` | Task 1 |
| Fetch wrapper | `src/shared/api/client.ts` | Imported by `vehicleApiService.ts` | Task 1 |
| Auth token store | `src/store/authStore.ts` | Imported by `client.ts` via `getState()` | Task 2 |
| Vehicle API calls | `src/features/vehicle/services/vehicleApiService.ts` | Called by `VehicleConfirmScreen`, `vehicleStore` | Task 3 |
| Vehicle store hydration | `vehicleStore.ts:fetchFromApi` | Called by menu screen `useFocusEffect` | Task 5 |

### Regression Hotspots
| # | Behavior | Old Location | New Location | Plan Task | Verified |
|---|----------|-------------|-------------|-----------|----------|
| 1 | `addVehicle` writes to MMKV | `vehicleStore.ts:30-35` | Unchanged | Task 4 | [ ] |
| 2 | `handleCreate` creates vehicle | `VehicleConfirmScreen.tsx:88-103` | Replaced with API call | Task 4 | [ ] |
| 3 | `VehicleDetailScreen` reads by ID | `VehicleDetailScreen.tsx:31` | Still reads from `savedVehicles` (now populated from API) | Task 5 | [ ] |
| 4 | `SavedVehicle.id` format | `vehicle-${Date.now()}` | UUID from API | Task 4 | [ ] |

### Contract Matrix
| Endpoint | Shape | Auth | Plan Task |
|----------|-------|------|-----------|
| `POST /api/v1/my/vehicles` | `createIndividualVehicleRequest` → `db.Vehicle` (201) | Bearer JWT, user_type=individual | Task 3-4 |
| `GET /api/v1/my/vehicles` | `[]VehicleListItemResponse` (200) | Bearer JWT, user_type=individual | Task 3-5 |
| `POST /api/v1/auth/login` | `{email,password}` → `{token}` (200) | None | Task 0, Task 2 |

### External Dependencies (Runtime)
| Dependency | Type | Endpoint/Connection | Auth Method | Integration Test | Verified? |
|------------|------|---------------------|-------------|-----------------|-----------|
| Senna API | HTTP REST | `http://localhost:8080` | Bearer JWT | Task 0f curl tests | [ ] |
| PostgreSQL | DB (via API) | `localhost:5433` (docker) | password | `make dc-db-up` + migration | [ ] |
| ADB reverse | Network bridge | `adb reverse tcp:8080 tcp:8080` | n/a | `curl http://localhost:8080/health` from device | [ ] |

*(Plan is marked INCOMPLETE if any external dependency lacks a dedicated integration test.)*

### Credential Source Inventory
| Credential | Runtime Source | Path/Key | Rotation? | Verified in New Code |
|------------|---------------|----------|-----------|----------------------|
| JWT token | MMKV storage | `auth_token` key | Manual (devLogin) | `authStore.ts` |
| API JWT_SECRET | `.env` file | `JWT_SECRET` env var | Never in dev | `app/config/config.go` |
| DB password | `.env` / docker-compose | `DATABASE_URL` | Never in dev | `docker-compose.yml` |
