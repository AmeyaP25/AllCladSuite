"use client";

import { AlertCircle, ClipboardList, Eye, EyeOff, GraduationCap, Lock, Mail, Moon, Sun, UserRound } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/components/shell/AppContext";
import { supabase } from "@/lib/supabase";

export function LoginScreen({ onGuest, blocked }: { onGuest: () => void; blocked?: string | null }) {
  const app = useApp();
  const [mode, setMode] = useState<"signin" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(blocked ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setError(error.message === "Invalid login credentials" ? "Incorrect email or password." : error.message);
    } else {
      const { error } = await supabase.rpc("request_password_reset", { p_email: email.trim() });
      if (error) setError(error.message);
      else setNotice("If that email is an account, a manager will see the request on the training dashboard and can give you a temporary password. Sign in with it, then choose your own.");
    }
    setBusy(false);
  }

  return (
    <div className="steel-texture fixed inset-0 flex items-center justify-center overflow-auto p-6">
      <div className="animate-pop flex w-[880px] max-w-full overflow-hidden rounded-[5px] border border-black bg-white shadow-[0_30px_80px_rgba(0,0,0,0.55)]">
        <div className="relative hidden w-[380px] shrink-0 flex-col bg-chrome-800 text-white md:flex">
          <div className="h-[3px] bg-ac-red" />
          <div className="flex flex-1 flex-col px-9 pt-10 pb-7">
            <img src="/brand/logo-white.png" alt="All-Clad" className="h-[70px] w-auto self-start" />
            <div className="mt-7 text-[18px] font-semibold tracking-[0.14em] uppercase">Operations Suite</div>
            <div className="mt-1 text-[12px] text-steel-400">All-Clad Metalcrafters  |  Canonsburg, PA</div>
            <div className="mt-8 space-y-3">
              <BrandItem icon={GraduationCap} title="Training & Development" text="Tenure-based curriculum, ILUO skills matrix and compliance tracking." />
              <BrandItem icon={ClipboardList} title="Cut Sheet Tracking" text="Clad department restock inventory, usage, scrap and reporting." />
            </div>
            <div className="mt-auto pt-8 text-[10.5px] leading-relaxed text-steel-500">
              Accounts are issued by the plant administrator. Sign in with the email and password you were given.
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-10 items-center border-b border-steel-200 bg-steel-50 px-6 text-[12px] text-steel-600">
            <Lock size={13} className="mr-2 text-ac-red" />
            <span className="flex-1">{mode === "reset" ? "Reset password" : "Sign in to continue"}</span>
            <button
              type="button"
              onClick={() => app.setTheme(app.theme === "dark" ? "light" : "dark")}
              className="flex items-center gap-1.5 rounded-[3px] px-2 py-1 text-[11.5px] hover:bg-steel-150 hover:text-ink"
              title="Toggle dark mode"
            >
              {app.theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              {app.theme === "dark" ? "Light" : "Dark"}
            </button>
          </div>
          <form onSubmit={submit} className="flex flex-1 flex-col px-9 pt-7 pb-6">
            <div className="mb-1 text-[16px] font-semibold">{mode === "reset" ? "Forgot your password?" : "Sign in"}</div>
            <p className="mb-5 text-[12px] text-steel-600">
              {mode === "reset"
                ? "Enter your email. A manager sets a temporary password for you. You choose a new one after you sign in with it."
                : "Use the email and password you were given. The first time you sign in, you choose your own password."}
            </p>
            <label className="mb-3 block">
              <span className="field-label">Email</span>
              <div className="relative">
                <Mail size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-steel-400" />
                <input className="input !h-9 !pl-8" type="email" autoFocus required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </label>
            {mode === "signin" && (
              <div className="mb-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="field-label !mb-0">Password</span>
                  <button type="button" onClick={() => { setMode("reset"); setError(null); setNotice(null); }} className="text-[11px] text-ac-red hover:underline">
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-steel-400" />
                  <input className="input !h-9 !pr-9 !pl-8" type={show ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" onClick={() => setShow(!show)} className="absolute top-1/2 right-2 -translate-y-1/2 text-steel-400 hover:text-ink" title={show ? "Hide password" : "Show password"}>
                    {show ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            )}
            {error && (
              <div className="mb-3 flex items-start gap-2 rounded-[3px] border border-ac-red/30 bg-ac-red-50 px-3 py-2 text-[12px] text-ac-red-700">
                <AlertCircle size={14} className="mt-px shrink-0" />
                {error}
              </div>
            )}
            {notice && <div className="mb-3 rounded-[3px] border border-emerald-300 bg-emerald-50 px-3 py-2 text-[12px] text-emerald-800">{notice}</div>}
            <button type="submit" disabled={busy} className="btn btn-primary !h-9 w-full !text-[13px]">
              {busy ? "Please wait..." : mode === "signin" ? "Sign In" : "Tell my manager"}
            </button>
            {mode === "reset" && (
              <button type="button" onClick={() => { setMode("signin"); setError(null); }} className="mt-2 w-full text-center text-[12px] text-steel-600 hover:text-ink">
                Back to sign in
              </button>
            )}
            <div className="mt-auto border-t border-steel-200 pt-4">
              <button type="button" onClick={onGuest} className="btn !h-9 w-full !text-[13px]">
                <UserRound size={15} />
                Continue as Guest
              </button>
              <div className="mt-1.5 text-center text-[11px] text-steel-500">Guest access follows the Worker sections and cannot change records.</div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function BrandItem({ icon: Icon, title, text }: { icon: typeof Mail; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-[3px] border border-white/10 bg-white/[0.03] p-3">
      <Icon size={18} className="mt-0.5 shrink-0 text-ac-red" />
      <div>
        <div className="text-[12.5px] font-semibold">{title}</div>
        <div className="mt-0.5 text-[11.5px] leading-snug text-steel-400">{text}</div>
      </div>
    </div>
  );
}
