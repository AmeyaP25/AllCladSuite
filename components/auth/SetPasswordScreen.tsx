"use client";

import { AlertCircle, Lock } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

export function SetPasswordScreen({ name, onDone, onSignOut }: { name: string; onDone: () => void; onSignOut: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    const { error: authError } = await supabase.auth.updateUser({ password });
    if (authError) { setBusy(false); return setError(authError.message); }
    const cleared = await supabase.rpc("finish_password_change");
    setBusy(false);
    if (cleared.error) return setError(cleared.error.message);
    onDone();
  }

  return (
    <div className="steel-texture fixed inset-0 flex items-center justify-center p-6">
      <form onSubmit={save} className="w-[440px] max-w-full rounded-[5px] border border-black bg-white shadow-[0_30px_80px_rgba(0,0,0,0.55)]">
        <div className="h-[3px] bg-ac-red" />
        <div className="px-8 py-7">
          <div className="mb-1 flex items-center gap-2 text-[16px] font-semibold">
            <Lock size={16} className="text-ac-red" />
            Choose your password
          </div>
          <p className="mb-5 text-[12.5px] leading-relaxed text-steel-600">
            {name}, this sign-in is still using a temporary password. Choose the password you want to use from now on. You will use it the next time you sign in.
          </p>
          <label className="mb-3 block">
            <span className="field-label">New password</span>
            <input autoFocus className="input !h-9" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
          <label className="mb-3 block">
            <span className="field-label">Confirm password</span>
            <input className="input !h-9" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </label>
          {error && (
            <div className="mb-3 flex items-start gap-2 rounded-[3px] border border-ac-red/30 bg-ac-red-50 px-3 py-2 text-[12px] text-ac-red-700">
              <AlertCircle size={14} className="mt-px shrink-0" />
              {error}
            </div>
          )}
          <button type="submit" disabled={busy} className="btn btn-primary !h-9 w-full !text-[13px]">{busy ? "Saving..." : "Save password and continue"}</button>
          <button type="button" onClick={onSignOut} className="mt-2 w-full text-center text-[12px] text-steel-600 hover:text-ink">Sign out</button>
        </div>
      </form>
    </div>
  );
}
