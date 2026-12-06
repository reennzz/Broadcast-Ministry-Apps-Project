"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ApiError, api } from "@/lib/api";

type AuthValue = {
  username: string | null;
  role: string | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [username, setUsername] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<{ username: string; role: string }>("/auth/me")
      .then((me) => {
        if (!cancelled) {
          setUsername(me.username);
          setRole(me.role);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUsername(null);
          setRole(null);
        }
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      username,
      role,
      ready,
      login: async (user, password) => {
        const result = await api<{ username: string; role: string }>(
          "/auth/login",
          {
            method: "POST",
            body: JSON.stringify({ username: user, password }),
          },
        );
        setUsername(result.username);
        setRole(result.role);
      },
      logout: async () => {
        await api("/auth/logout", { method: "POST" });
        setUsername(null);
        setRole(null);
      },
    }),
    [username, role, ready],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider tidak tersedia");
  return value;
}

export function useGuard() {
  const router = useRouter();
  const pathname = usePathname();
  return (error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return true;
    }
    return false;
  };
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan";
}
