import { create } from 'zustand';
import { api, ApiError, NetworkError, setApiToken } from '../services/api';
import { localLogin, localRegister } from '../features/auth/localAuth';

export type AuthMode = 'online' | 'offline';

export interface User {
  /** Storage key for saves: "u<id>" online, "local:<name>" offline. */
  key: string;
  id?: number;
  username: string;
  email?: string | null;
  isGuest: boolean;
  mode: AuthMode;
}

interface Session {
  user: User;
  token?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  restore: () => Promise<User | null>;
  login: (identifier: string, password: string, remember: boolean) => Promise<User>;
  register: (username: string, email: string, password: string) => Promise<User>;
  guest: () => Promise<User>;
  logout: () => Promise<void>;
}

const SESSION_KEY = 'lastone.session';

interface ServerAuth {
  token: string;
  user: { id: number; username: string; email: string | null; is_guest: boolean };
}

function fromServer(r: ServerAuth): Session {
  return {
    token: r.token,
    user: {
      key: `u${r.user.id}`,
      id: r.user.id,
      username: r.user.username,
      email: r.user.email,
      isGuest: r.user.is_guest,
      mode: 'online',
    },
  };
}

function persist(s: Session | null, remember = true) {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  if (s) (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(s));
}

export const useAuth = create<AuthState>((set, get) => {
  const accept = (s: Session, remember = true) => {
    persist(s, remember);
    setApiToken(s.token ?? null);
    set({ user: s.user, token: s.token ?? null });
    return s.user;
  };

  return {
    user: null,
    token: null,

    restore: async () => {
      const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      try {
        const s = JSON.parse(raw) as Session;
        if (s.user.mode === 'online' && s.token) {
          setApiToken(s.token);
          try {
            await api('/api/auth/me', { timeoutMs: 4000 });
          } catch (e) {
            if (e instanceof ApiError && e.status === 401) {
              persist(null);
              setApiToken(null);
              return null;
            }
            // Backend temporarily down: keep the session and play from the local save.
          }
        }
        set({ user: s.user, token: s.token ?? null });
        return s.user;
      } catch {
        persist(null);
        return null;
      }
    },

    login: async (identifier, password, remember) => {
      try {
        const r = await api<ServerAuth>('/api/auth/login', { method: 'POST', body: { identifier, password, remember } });
        return accept(fromServer(r), remember);
      } catch (e) {
        if (!(e instanceof NetworkError)) throw e;
        const acc = await localLogin(identifier, password);
        return accept(
          { user: { key: `local:${acc.username.toLowerCase()}`, username: acc.username, email: acc.email, isGuest: false, mode: 'offline' } },
          remember,
        );
      }
    },

    register: async (username, email, password) => {
      try {
        const r = await api<ServerAuth>('/api/auth/register', { method: 'POST', body: { username, email, password } });
        return accept(fromServer(r));
      } catch (e) {
        if (!(e instanceof NetworkError)) throw e;
        const acc = await localRegister(username, email, password);
        return accept({
          user: { key: `local:${acc.username.toLowerCase()}`, username: acc.username, email: acc.email, isGuest: false, mode: 'offline' },
        });
      }
    },

    guest: async () => {
      try {
        const r = await api<ServerAuth>('/api/auth/guest', { method: 'POST' });
        return accept(fromServer(r));
      } catch (e) {
        if (!(e instanceof NetworkError)) throw e;
        const name = `guest-${Math.random().toString(16).slice(2, 8)}`;
        return accept({ user: { key: `local:${name}`, username: name, isGuest: true, mode: 'offline' } });
      }
    },

    logout: async () => {
      if (get().token) {
        try {
          await api('/api/auth/logout', { method: 'POST', timeoutMs: 3000 });
        } catch {
          /* ignore — session is dropped locally anyway */
        }
      }
      persist(null);
      setApiToken(null);
      set({ user: null, token: null });
    },
  };
});
