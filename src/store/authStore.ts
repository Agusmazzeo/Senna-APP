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
