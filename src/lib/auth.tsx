import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, authToken, type AuthUser } from './api';

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, confirmPassword: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authToken.get()) {
      setLoading(false);
      return;
    }
    api.me()
      .then((data) => setUser(data.user))
      .catch(() => authToken.clear())
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    login: async (username, password) => {
      const result = await api.login({ username, password });
      authToken.set(result.token);
      setUser(result.user);
    },
    register: async (username, password, confirmPassword) => {
      const result = await api.register({ username, password, confirmPassword });
      authToken.set(result.token);
      setUser(result.user);
    },
    logout: async () => {
      await api.logout().catch(() => undefined);
      authToken.clear();
      setUser(null);
    },
  }), [loading, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
