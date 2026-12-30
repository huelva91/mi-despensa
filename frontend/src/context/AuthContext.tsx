import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getSavedToken, getServerUrl, saveServerUrl, saveToken } from "../api";
import type { AuthConfig, User } from "../types";

interface AuthContextValue {
  user: User | null;
  authConfig: AuthConfig | null;
  loading: boolean;
  serverUrl: string;
  setServerUrl: (url: string) => void;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, displayName?: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverUrl, setServerUrlState] = useState<string>(() => getServerUrl());

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await api.getAuthConfig().catch(() => null);
      setAuthConfig(cfg);
      if (getSavedToken()) {
        const me = await api.getMe();
        setUser(me);
      } else {
        setUser(null);
      }
    } catch {
      saveToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession, serverUrl]);

  const setServerUrl = useCallback((url: string) => {
    saveServerUrl(url);
    setServerUrlState(getServerUrl());
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.login(username, password);
    saveToken(res.access_token);
    setUser(res.user);
  }, []);

  const register = useCallback(
    async (username: string, password: string, displayName?: string) => {
      const res = await api.register(username, password, displayName);
      saveToken(res.access_token);
      setUser(res.user);
    },
    []
  );

  const loginWithGoogle = useCallback(async (idToken: string) => {
    const res = await api.loginWithGoogle(idToken);
    saveToken(res.access_token);
    setUser(res.user);
  }, []);

  const logout = useCallback(() => {
    saveToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authConfig,
        loading,
        serverUrl,
        setServerUrl,
        login,
        register,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return ctx;
}
