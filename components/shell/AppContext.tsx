"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type Toast = { id: number; kind: "success" | "error" | "info"; text: string };

type Ctx = {
  user: string;
  setUser: (u: string, persist?: boolean) => void;
  status: string;
  setStatus: (s: string) => void;
  counts: { records?: number; selected?: number };
  setCounts: (c: { records?: number; selected?: number }) => void;
  online: boolean;
  setOnline: (b: boolean) => void;
  lastSync: Date | null;
  markSynced: () => void;
  toast: (kind: Toast["kind"], text: string) => void;
  toasts: Toast[];
  theme: "light" | "dark";
  setTheme: (t: "light" | "dark") => void;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState("Operator");
  const [status, setStatus] = useState("Ready");
  const [counts, setCounts] = useState<{ records?: number; selected?: number }>({});
  const [online, setOnline] = useState(true);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [theme, setThemeState] = useState<"light" | "dark">("light");

  useEffect(() => {
    const u = localStorage.getItem("ac.operator");
    if (u) setUserState(u);
    const t = localStorage.getItem("ac.theme") === "dark" ? "dark" : "light";
    setThemeState(t);
    document.documentElement.dataset.theme = t === "dark" ? "dark" : "";
  }, []);

  const setTheme = useCallback((t: "light" | "dark") => {
    setThemeState(t);
    localStorage.setItem("ac.theme", t);
    document.documentElement.dataset.theme = t === "dark" ? "dark" : "";
  }, []);

  const setUser = useCallback((u: string, persist = true) => {
    setUserState(u);
    if (persist) localStorage.setItem("ac.operator", u);
  }, []);

  const toast = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

  const markSynced = useCallback(() => {
    setLastSync(new Date());
    setOnline(true);
  }, []);

  const value = useMemo(
    () => ({ user, setUser, status, setStatus, counts, setCounts, online, setOnline, lastSync, markSynced, toast, toasts, theme, setTheme }),
    [user, setUser, status, counts, online, lastSync, markSynced, toast, toasts, theme, setTheme],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside provider");
  return c;
}
