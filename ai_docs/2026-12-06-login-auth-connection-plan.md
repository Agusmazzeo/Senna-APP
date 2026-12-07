# Login Auth Connection Implementation Plan

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Wire the existing login screen to the real API, replace placeholder Views with working TextInput controls, remove the dev-only login button from the menu, and ensure logout clears the token.

**Architecture:** The `authStore` already has a working `devLogin` action that hits `POST /api/v1/auth/login` — rename it to `login`, fix it to use `getSennaApiUrl()` (not the deprecated constant), and add error classification. The `LoginScreen` (`app/index.tsx`) replaces its static placeholder Views with real `TextInput` fields, calls the store action, and auto-redirects if a token is already persisted. The dev button in `menu.tsx` is removed. The "Cerrar sesión" button in `profile.tsx` is wired to actually clear the token before navigating away.

**Tech Stack:** React Native TextInput, Zustand, expo-router, react-native-mmkv, fetch API

**Wiring Manifest:**
| Interface | Implementation | Registration |
|-----------|----------------|--------------|
| `login(email, password)` | `authStore.ts` | Consumed by `app/index.tsx` |
| `clearToken()` | `authStore.ts` (existing) | Consumed by `app/(app)/profile.tsx` |
| `token` selector | `authStore.ts` (existing) | Consumed by `app/index.tsx` auto-redirect |

**Regression Hotspots:**
- `menu.tsx:48-49` imports `devLogin` and `token` from authStore — removing `devLogin` without renaming will break the import
- `authStore.ts:33` uses deprecated `API_BASE_URL` — must switch to `getSennaApiUrl()`
- `profile.tsx:87` calls `router.replace('/')` without clearing token — currently a no-op since login has no auth check; after this plan, users who sign out must have their token cleared

---

## Task 0: Verify the API is reachable locally

**Spec:** Before implementing, confirm you can hit the login endpoint manually.

**Step 1: Health check**
```bash
curl http://localhost:8080/health
# Expected: {"status":"ok"}
```

**Step 2: Login smoke test**
```bash
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"dev@senna.local","password":"devpass123"}'
# Expected: {"token":"eyJ..."}
# If 401: credentials wrong. If connection refused: API not running.
```

> If the API is not running, start it before proceeding. The app changes are independent but cannot be tested end-to-end without it.

---

## Task 1: Upgrade authStore — rename `devLogin` → `login`, fix URL, classify errors

**Spec (what to build):**
- Rename `devLogin` to `login` — same behavior, cleaner name for production use
- Replace deprecated `API_BASE_URL` import with `getSennaApiUrl()` from `@shared/api/config`
- Throw a typed `LoginError` so the UI can distinguish 401 (bad credentials) from network failures
- Keep `setToken`, `clearToken`, and `token` unchanged — they are used by other parts of the app

**Files:**
- Modify: `senna-app/src/store/authStore.ts`
- Modify: `senna-app/src/store/__tests__/authStore.test.ts`

**Step 1: Write the failing test**

Replace `senna-app/src/store/__tests__/authStore.test.ts` with:

```typescript
import { useAuthStore } from '../authStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

jest.mock('@shared/api/config', () => ({
  getSennaApiUrl: () => 'http://localhost:8080',
}));

global.fetch = jest.fn();

describe('authStore', () => {
  beforeEach(() => {
    useAuthStore.setState({ token: null });
    jest.clearAllMocks();
  });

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

  describe('login', () => {
    it('stores token on success', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ token: 'jwt.token.here' }),
      });

      await useAuthStore.getState().login('user@example.com', 'password123');

      expect(useAuthStore.getState().token).toBe('jwt.token.here');
      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/v1/auth/login',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ email: 'user@example.com', password: 'password123' }),
        }),
      );
    });

    it('throws LoginError with invalid_credentials on 401', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: 'invalid credentials' }),
      });

      await expect(
        useAuthStore.getState().login('user@example.com', 'wrongpass'),
      ).rejects.toMatchObject({ code: 'invalid_credentials' });

      expect(useAuthStore.getState().token).toBeNull();
    });

    it('throws LoginError with network_error on fetch failure', async () => {
      (fetch as jest.Mock).mockRejectedValueOnce(new Error('Network request failed'));

      await expect(
        useAuthStore.getState().login('user@example.com', 'password123'),
      ).rejects.toMatchObject({ code: 'network_error' });

      expect(useAuthStore.getState().token).toBeNull();
    });
  });
});
```

**Step 2: Verify tests fail**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx jest src/store/__tests__/authStore.test.ts --no-coverage
# Expected: FAIL — login tests fail because devLogin doesn't exist yet as login
```

**Step 3: Implement**

Replace `senna-app/src/store/authStore.ts` with:

```typescript
import { create } from 'zustand';
import { storage } from '@shared/native-config/storage';
import { getSennaApiUrl } from '@shared/api/config';

const TOKEN_KEY = 'auth_token';

export class LoginError extends Error {
  constructor(
    public readonly code: 'invalid_credentials' | 'network_error',
    message: string,
  ) {
    super(message);
    this.name = 'LoginError';
  }
}

interface AuthState {
  token: string | null;
  setToken: (token: string) => void;
  clearToken: () => void;
  login: (email: string, password: string) => Promise<void>;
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
  login: async (email, password) => {
    let response: Response;
    try {
      response = await fetch(`${getSennaApiUrl()}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
    } catch {
      throw new LoginError('network_error', 'No se pudo conectar al servidor');
    }

    if (response.status === 401) {
      throw new LoginError('invalid_credentials', 'Email o contraseña incorrectos');
    }

    if (!response.ok) {
      throw new LoginError('network_error', 'Error del servidor. Intentá de nuevo.');
    }

    const { token } = (await response.json()) as { token: string };
    storage.set(TOKEN_KEY, token);
    set({ token });
  },
}));
```

**Step 4: Verify tests pass**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx jest src/store/__tests__/authStore.test.ts --no-coverage
# Expected: PASS — 6 tests pass
```

**Step 5: Commit**
```bash
git add src/store/authStore.ts src/store/__tests__/authStore.test.ts
git commit -m "feat: rename devLogin to login, classify errors, fix deprecated API_BASE_URL"
```

---

## Task 2: Wire up LoginScreen with real TextInput fields and auth logic

**Spec (what to build):**
- Replace the two static `View` placeholders with real `TextInput` controls for email and password
- Add `loading` state: button shows "Ingresando..." and is disabled while request is in flight
- Add `error` state: display a red error message below the form for invalid credentials or network errors
- Add `useEffect` auto-redirect: if a valid token already exists in MMKV (from a previous session), skip the login screen and navigate directly to `/(app)/menu`
- On successful login: `router.replace('/(app)/menu')` (replace so back doesn't return to login)
- Remove the PoC placeholder text

**Files:**
- Modify: `senna-app/app/index.tsx`

**Step 1: Write the failing test** *(skip — integration screen, covered by manual smoke test in Task 0)*

**Step 2: Implement**

Replace `senna-app/app/index.tsx` with:

```tsx
import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { router } from 'expo-router';

import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import { useAuthStore } from '@store/authStore';
import { LoginError } from '@store/authStore';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = useAuthStore((s) => s.login);
  const token = useAuthStore((s) => s.token);

  // Auto-redirect if already authenticated
  useEffect(() => {
    if (token) {
      router.replace('/(app)/menu');
    }
  }, [token]);

  async function handleLogin() {
    if (!email.trim() || !password) {
      setError('Ingresá tu email y contraseña');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace('/(app)/menu');
    } catch (err) {
      if (err instanceof LoginError) {
        setError(err.message);
      } else {
        setError('Ocurrió un error inesperado');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoContainer}>
          <Text style={styles.logoText}>SENNA</Text>
          <Text style={styles.tagline}>CAPTURA DE VEHÍCULOS</Text>
        </View>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={Colors.textMuted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="next"
            editable={!loading}
          />
          <TextInput
            style={styles.input}
            placeholder="Contraseña"
            placeholderTextColor={Colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleLogin}
            editable={!loading}
          />

          {error != null && (
            <Text style={styles.errorText}>{error}</Text>
          )}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            activeOpacity={0.8}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.textInverse} size="small" />
            ) : (
              <Text style={styles.buttonText}>Ingresar</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.canvas },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingVertical: Spacing['5xl'],
    paddingHorizontal: Spacing['2xl'],
  },
  logoContainer: { alignItems: 'center', marginTop: Spacing['3xl'] },
  logoText: {
    ...TextStyle.displayLogo,
    color: Colors.textPrimary,
    fontSize: 40,
    letterSpacing: 12,
  },
  tagline: {
    ...TextStyle.tagline,
    color: Colors.textMuted,
    marginTop: Spacing.sm,
  },
  form: { gap: Spacing.base },
  input: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.base,
    backgroundColor: Colors.surface,
    ...TextStyle.body,
    color: Colors.textPrimary,
    ...Shadow.sm,
  },
  errorText: {
    ...TextStyle.bodySmall,
    color: Colors.danger,
    textAlign: 'center',
    marginTop: -Spacing.xs,
  },
  button: {
    backgroundColor: Colors.textPrimary,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    ...TextStyle.ctaLarge,
    color: Colors.textInverse,
  },
});
```

**Step 3: Verify (manual smoke test)**
```bash
# Hot-reload — no rebuild needed; it's a TSX-only change
/Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

Expected behavior:
- If no token stored: login screen shows email + password TextInput
- Type wrong credentials → "Email o contraseña incorrectos" in red
- Type correct credentials → navigates to menu
- Restart app with token stored → auto-redirects to menu (no login screen)

**Step 4: Commit**
```bash
git add app/index.tsx
git commit -m "feat: wire LoginScreen with real TextInput, login action, auto-redirect"
```

---

## Task 3: Remove dev login button from menu.tsx

**Spec (what to build):**
- Remove the `__DEV__` dev login button (lines 120–129 in `menu.tsx`)
- Remove the unused `devLogin` selector (line 48) — the store no longer exports `devLogin`
- Remove the unused `token` selector (line 49) — only used by the dev button
- Keep all other menu behavior identical

**Files:**
- Modify: `senna-app/app/(app)/menu.tsx`
- Delete styles: `devBtn`, `devBtnText` (lines 231–237) are now dead code

**Step 1: Verify the dev button is gone from the import chain**

The `devLogin` action no longer exists in `authStore` after Task 1. If the menu file still references it, TypeScript will error. This task cleans that up.

**Step 2: Edit menu.tsx**

Remove these lines:
- Line 48: `const devLogin = useAuthStore((s) => s.devLogin);`
- Line 49: `const token = useAuthStore((s) => s.token);`
- Lines 120–129: the entire `{__DEV__ && ...}` dev login block
- Lines 231–237: `devBtn` and `devBtnText` style entries

The final `MenuScreen` component should have no reference to `devLogin` or the dev token display.

**Step 3: Verify TypeScript**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
# Expected: 0 errors
```

**Step 4: Commit**
```bash
git add app/(app)/menu.tsx
git commit -m "chore: remove dev login button from menu — login now on login screen"
```

---

## Task 4: Wire logout in profile.tsx to clear the token

**Spec (what to build):**
- The "Cerrar sesión" button already navigates to `/` but does NOT clear the token
- After this fix: clicking "Cerrar sesión" calls `clearToken()` first, then navigates to `/`
- Without this, users who sign out are auto-redirected back to menu on next launch (token still in MMKV)
- Replace mock user data with `token` existence (the profile data fetching is out of scope; keep the mock display but wire logout correctly)

**Files:**
- Modify: `senna-app/app/(app)/profile.tsx`

**Step 1: Edit the sign-out handler**

Change line 87 from:
```tsx
onPress={() => router.replace('/')}
```
to:
```tsx
onPress={() => {
  clearToken();
  router.replace('/');
}}
```

And add the `clearToken` selector near the top of `ProfileScreen`:
```tsx
const clearToken = useAuthStore((s) => s.clearToken);
```

And add the import at the top:
```tsx
import { useAuthStore } from '@store/index';
```

Also remove the PoC note at line 93:
```tsx
<Text style={styles.note}>PoC — autenticación omitida</Text>
```

**Step 2: Verify TypeScript**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
# Expected: 0 errors
```

**Step 3: Smoke test logout**
- Login with real credentials → navigate to Profile → tap "Cerrar sesión"
- Expected: lands on login screen, NOT auto-redirected back to menu
- Restart app → login screen shown (token cleared)

**Step 4: Commit**
```bash
git add app/(app)/profile.tsx
git commit -m "fix: wire logout to clearToken so sign-out actually invalidates session"
```

---

## Plan Verification Checklist

Run `/essentials-execute @ai_docs/2026-12-06-login-auth-connection-plan.md` to implement this plan task-by-task.

After execution, run `/essentials-check @ai_docs/2026-12-06-login-auth-connection-plan.md` to verify the implementation matches this plan.

### Wiring Manifest
| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| `login(email, password)` | `authStore.ts` | `app/index.tsx` | Task 1 + 2 |
| `clearToken()` | `authStore.ts` (existing) | `app/(app)/profile.tsx` | Task 4 |
| `LoginError` class | `authStore.ts` | `app/index.tsx` catch block | Task 1 + 2 |

### Regression Hotspots
| # | Behavior | Old Location | New Location | Plan Task | Verified |
|---|----------|-------------|-------------|-----------|----------|
| 1 | `devLogin` selector in menu | `menu.tsx:48` | Removed | Task 3 | [ ] |
| 2 | `API_BASE_URL` deprecated import | `authStore.ts:3` | `getSennaApiUrl()` | Task 1 | [ ] |
| 3 | Sign-out clears token | `profile.tsx:87` (missing) | `profile.tsx` with clearToken | Task 4 | [ ] |

### Contract Matrix
| Endpoint | Request | Response | Breaking? | Plan Task |
|----------|---------|----------|-----------|-----------|
| `POST /api/v1/auth/login` | `{email, password}` | `{token}` / 401 | No | Task 1 |

### External Dependencies (Runtime)
| Dependency | Type | Endpoint/Connection | Auth Method | Integration Test | Verified? |
|------------|------|---------------------|-------------|------------------|-----------|
| Senna API | HTTP REST | `getSennaApiUrl()/api/v1/auth/login` | None (public) | Task 0 curl test | [ ] |

### Credential Source Inventory
| Credential | Runtime Source | Path/Key | Rotation? | Verified in New Code |
|------------|---------------|----------|-----------|----------------------|
| JWT token | API response | MMKV `auth_token` | No (manual logout) | Task 1 `login()` |
