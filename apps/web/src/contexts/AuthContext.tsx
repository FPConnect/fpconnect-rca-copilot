"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, RegisterPayload, UserProfile } from "@/services/api";
import { endSession, getAccessToken, keepSessionAlive, renewAccess, startSession } from "@/services/session";

type AuthContextValue = {
  token: string | null;
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterPayload) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    api.clearLegacyPreviewCredentials();
    let active = true;
    const clear = () => {
      if (!active) return;
      setToken(null);
      setUser(null);
    };
    const stop = keepSessionAlive(clear);
    // The cookie outlives reloads and is shared by every tab until the browser closes.
    renewAccess()
      .then(async (state) => {
        if (state === "ended" || !getAccessToken()) return;
        const profile = await api.getMe();
        if (!active) return;
        setToken(getAccessToken());
        setUser(profile);
      })
      .catch(clear)
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
      stop();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.login({ email, password });
    if (!(await startSession(result.access_token, result.refresh_token))) {
      throw new Error("Não foi possível validar a sessão no servidor.");
    }
    try {
      const profile = await api.getMe();
      setToken(result.access_token);
      setUser(profile);
    } catch (error) {
      await endSession();
      throw error;
    }
    router.push("/dashboard");
    router.refresh();
  }, [router]);

  const register = useCallback(async (data: RegisterPayload) => {
    await api.register(data);
    await login(data.email, data.password);
  }, [login]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    void endSession();
  }, []);

  const value = useMemo(
    () => ({ token, user, isAuthenticated: Boolean(token && user), isLoading, login, register, logout }),
    [token, user, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
