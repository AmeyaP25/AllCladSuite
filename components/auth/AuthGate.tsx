"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/shell/AppContext";
import { Splash } from "@/components/shell/Splash";
import type { AppRole } from "@/lib/access";
import { supabase } from "@/lib/supabase";
import { LoginScreen } from "./LoginScreen";
import { SetPasswordScreen } from "./SetPasswordScreen";

type Profile = { full_name: string; role: "admin" | "manager" | "worker"; active: boolean; must_change_password: boolean };
type AccessRow = { role: string; section: string };

type AuthCtx = {
  session: Session | null;
  userId: string | null;
  guest: boolean;
  role: AppRole;
  displayName: string;
  email: string | null;
  canManage: boolean;
  canWrite: boolean;
  can: (section: string) => boolean;
  signOut: () => Promise<void>;
  reloadAccess: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthGate");
  return c;
};

const GUEST_KEY = "ac.guest";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const app = useApp();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [access, setAccess] = useState<AccessRow[]>([]);
  const [guest, setGuest] = useState(false);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);

  const loadAccess = useCallback(async () => {
    const { data } = await supabase.from("role_access").select("role, section");
    if (data) setAccess(data);
  }, []);

  const resolve = useCallback(async (s: Session) => {
    setChecking(true);
    const { data, error } = await supabase.from("profiles").select("full_name, role, active, must_change_password").eq("id", s.user.id).maybeSingle();
    if (error || !data) {
      setBlocked("This sign-in is not an account issued by the administrator.");
      setProfile(null);
      await supabase.auth.signOut();
      setChecking(false);
      return;
    }
    if (!data.active) {
      setBlocked("This account is disabled. Contact an administrator.");
      setProfile(null);
      await supabase.auth.signOut();
      setChecking(false);
      return;
    }
    setBlocked(null);
    await supabase.rpc("ensure_my_employee");
    setProfile(data as Profile);
    app.setUser(data.full_name, false);
    setChecking(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setGuest(localStorage.getItem(GUEST_KEY) === "1");
    loadAccess();
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (data.session) await resolve(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (s) {
        localStorage.removeItem(GUEST_KEY);
        setGuest(false);
        resolve(s);
      } else {
        setProfile(null);
        setChecking(false);
      }
    });
    const refresh = () => loadAccess();
    window.addEventListener("ac:access", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("ac:access", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [loadAccess, resolve]);

  useEffect(() => {
    if (!session && guest) app.setUser(localStorage.getItem("ac.operator") || "Guest");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, guest]);

  const continueAsGuest = useCallback(() => {
    localStorage.setItem(GUEST_KEY, "1");
    setGuest(true);
    setBlocked(null);
  }, []);

  const signOut = useCallback(async () => {
    localStorage.removeItem(GUEST_KEY);
    setGuest(false);
    setProfile(null);
    await supabase.auth.signOut();
    setSession(null);
  }, []);

  const role: AppRole = profile?.role ?? "guest";
  const can = useCallback(
    (section: string) => {
      if (profile?.role === "admin") return true;
      const as = profile?.role ?? (guest ? "worker" : null);
      return !!as && access.some((a) => a.role === as && a.section === section);
    },
    [profile, guest, access],
  );

  const value = useMemo<AuthCtx>(
    () => ({
      session,
      userId: session?.user.id ?? null,
      guest: !session && guest,
      role: session ? role : "guest",
      displayName: profile?.full_name ?? app.user,
      email: session?.user.email ?? null,
      canManage: profile?.role === "admin" || profile?.role === "manager",
      canWrite: !!session,
      can,
      signOut,
      reloadAccess: loadAccess,
    }),
    [session, guest, role, profile, app.user, can, signOut, loadAccess],
  );

  if (!ready || (session && checking && !profile)) return <Splash text={session ? "Checking account..." : "Connecting to plant database..."} />;
  if (session && profile?.must_change_password) {
    return (
      <SetPasswordScreen
        name={profile.full_name}
        onDone={() => setProfile({ ...profile, must_change_password: false })}
        onSignOut={() => { void signOut(); }}
      />
    );
  }
  if (!session && !guest) return <LoginScreen onGuest={continueAsGuest} blocked={blocked} />;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
