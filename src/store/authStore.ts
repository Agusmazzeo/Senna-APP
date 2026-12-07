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
