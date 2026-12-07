"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ApiError, api } from "@/lib/api";

const MAINTENANCE_ALLOWED_USERNAMES = new Set(["admin", "darren"]);

function isMaintenanceManager(username: string | null): boolean {
  if (!username) return false;
  return MAINTENANCE_ALLOWED_USERNAMES.has(username.trim().toLowerCase());
}

type AuthValue = {
  username: string | null;
  role: string | null;
  ready: boolean;
  canManageMaintenance: boolean;
  maintenance: boolean;
  maintenanceReady: boolean;
  maintenanceBusy: boolean;
  toggleMaintenance: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [username, setUsername] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [maintenance, setMaintenance] = useState(false);
  const [maintenanceReady, setMaintenanceReady] = useState(false);
  const [maintenanceBusy, setMaintenanceBusy] = useState(false);

  const refreshMaintenance = useCallback(async () => {
    try {
      const status = await api<{ enabled: boolean }>("/maintenance");
      setMaintenance(Boolean(status.enabled));
    } catch {
      // Keep previous state if network check fails transiently.
    } finally {
      setMaintenanceReady(true);
    }
  }, []);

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

  useEffect(() => {
    void refreshMaintenance();
    const interval = window.setInterval(() => {
      void refreshMaintenance();
    }, 15_000);
    const onFocus = () => void refreshMaintenance();
    const onMaintenanceEvent = () => {
      setMaintenance(true);
      void refreshMaintenance();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("app:maintenance", onMaintenanceEvent);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("app:maintenance", onMaintenanceEvent);
    };
  }, [refreshMaintenance]);

  const canManage = useMemo(
    () => isMaintenanceManager(username),
    [username],
  );

  const value = useMemo<AuthValue>(
    () => ({
      username,
      role,
      ready,
      canManageMaintenance: canManage,
      maintenance,
      maintenanceReady,
      maintenanceBusy,
      toggleMaintenance: async () => {
        setMaintenanceBusy(true);
        try {
          const result = await api<{ enabled: boolean }>("/maintenance", {
            method: "POST",
            body: JSON.stringify({ enabled: !maintenance }),
          });
          setMaintenance(Boolean(result.enabled));
        } finally {
          setMaintenanceBusy(false);
        }
      },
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
        void refreshMaintenance();
      },
      logout: async () => {
        await api("/auth/logout", { method: "POST" });
        setUsername(null);
        setRole(null);
        void refreshMaintenance();
      },
    }),
    [
      username,
      role,
      ready,
      canManage,
      maintenance,
      maintenanceReady,
      maintenanceBusy,
      refreshMaintenance,
    ],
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
