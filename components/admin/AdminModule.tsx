"use client";

import { KeyRound, Pencil, Shield, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Dialog, Field } from "@/components/shell/Dialog";
import { useApp } from "@/components/shell/AppContext";
import { SECTIONS, roleLabel } from "@/lib/access";
import { fmtDateTime } from "@/lib/format";
import { supabase } from "@/lib/supabase";

type Account = {
  id: string;
  full_name: string;
  role: string;
  active: boolean;
  email: string;
  last_sign_in_at: string | null;
  created_at: string;
  must_change_password?: boolean;
};

type Page = "accounts" | "access";

export function AdminModule() {
  const app = useApp();
  const [page, setPage] = useState<Page>("accounts");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [access, setAccess] = useState<Record<"manager" | "worker", Set<string>>>({ manager: new Set(), worker: new Set() });
  const [busy, setBusy] = useState(false);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);

  const loadAccounts = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_accounts");
    if (error) app.toast("error", error.message);
    else setAccounts((data ?? []) as Account[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadAccess = useCallback(async () => {
    const { data, error } = await supabase.from("role_access").select("role, section");
    if (error) return app.toast("error", error.message);
    const next = { manager: new Set<string>(), worker: new Set<string>() };
    for (const row of data ?? []) {
      const role = row.role as string;
      if (role === "manager" || role === "worker") next[role].add(row.section as string);
    }
    setAccess(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAccounts();
    loadAccess();
    supabase.from("departments").select("id, name").order("sort").then(({ data }) => {
      if (data) setDepartments(data);
    });
  }, [loadAccounts, loadAccess]);

  function toggle(role: "manager" | "worker", section: string) {
    setAccess((a) => {
      const n = new Set(a[role]);
      if (n.has(section)) n.delete(section);
      else n.add(section);
      return { ...a, [role]: n };
    });
  }

  async function saveAccess() {
    setBusy(true);
    const a = await supabase.rpc("admin_set_access", { p_role: "manager", p_sections: [...access.manager] });
    const b = await supabase.rpc("admin_set_access", { p_role: "worker", p_sections: [...access.worker] });
    setBusy(false);
    if (a.error || b.error) return app.toast("error", a.error?.message || b.error?.message || "Could not save");
    app.toast("success", "Section access saved. People see the change the next time the app refreshes.");
    window.dispatchEvent(new Event("ac:access"));
  }

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="no-print flex w-[228px] shrink-0 flex-col border-r border-steel-300 bg-steel-50">
        <div className="panel-title">Administration</div>
        <div className="flex flex-col gap-px p-1.5">
          <button className="nav-item" data-active={page === "accounts"} onClick={() => setPage("accounts")}>
            <UserPlus size={15} className={page === "accounts" ? "text-ac-red" : "text-steel-500"} /> Accounts
          </button>
          <button className="nav-item" data-active={page === "access"} onClick={() => setPage("access")}>
            <Shield size={15} className={page === "access" ? "text-ac-red" : "text-steel-500"} /> Section Access
          </button>
        </div>
        <div className="mt-auto border-t border-steel-200 p-3 text-[11px] leading-relaxed text-steel-500">
          Only this administrator account can create sign-ins. Choose Manager or Worker, then the person signs in with the email and password you set.
        </div>
      </aside>

      {page === "accounts" ? (
        <section className="flex min-w-0 flex-1 flex-col bg-white">
          <div className="flex h-12 shrink-0 items-center gap-3 border-b border-steel-200 bg-steel-50 px-4">
            <div>
              <div className="text-[14px] font-semibold">Accounts</div>
              <div className="text-[11.5px] text-steel-500">People cannot register themselves.</div>
            </div>
            <button className="btn btn-primary ml-auto" onClick={() => setEditing("new")}><UserPlus size={13} />New Account</button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-[12.5px]">
              <thead className="sticky top-0 bg-steel-50 text-left text-[11px] text-steel-600">
                <tr className="border-b border-steel-200">
                  <th className="px-4 py-2 font-semibold">Name</th>
                  <th className="py-2 font-semibold">Email</th>
                  <th className="py-2 font-semibold">Role</th>
                  <th className="py-2 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Last sign-in</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id} className="border-b border-steel-100 hover:bg-steel-50">
                    <td className="px-4 py-2 font-medium">{a.full_name}</td>
                    <td className="py-2 text-steel-600">{a.email}</td>
                    <td className="py-2">{roleLabel(a.role)}</td>
                    <td className="py-2">
                      {a.active ? <span className="text-emerald-700">Active</span> : <span className="text-ac-red">Disabled</span>}
                      {a.must_change_password && <span className="ml-2 text-amber-700">Must set a password</span>}
                    </td>
                    <td className="py-2 text-steel-500">{a.last_sign_in_at ? fmtDateTime(a.last_sign_in_at) : "Never"}</td>
                    <td className="px-4 py-2 text-right">
                      {a.role !== "admin" && (
                        <button className="btn !h-6" onClick={() => setEditing(a)}><Pencil size={12} />Edit</button>
                      )}
                    </td>
                  </tr>
                ))}
                {!accounts.length && <tr><td colSpan={6} className="p-8 text-center text-steel-500">No accounts yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="flex min-w-0 flex-1 flex-col bg-steel-100">
          <div className="flex h-12 shrink-0 items-center gap-3 border-b border-steel-200 bg-steel-50 px-4">
            <div>
              <div className="text-[14px] font-semibold">Section Access</div>
              <div className="text-[11.5px] text-steel-500">The administrator always sees every section. Choose what managers and workers can open.</div>
            </div>
            <button className="btn btn-primary ml-auto" disabled={busy} onClick={saveAccess}>{busy ? "Saving..." : "Save Access"}</button>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-auto p-3">
            {(["manager", "worker"] as const).map((role) => (
              <div key={role} className="rounded-[3px] border border-steel-200 bg-white">
                <div className="panel-title !bg-steel-50">
                  {roleLabel(role)}
                  <button className="ml-auto text-[11px] font-medium tracking-normal text-ac-red normal-case hover:underline" onClick={() => setAccess((a) => ({ ...a, [role]: new Set(SECTIONS.map((s) => s.id)) }))}>All</button>
                  <button className="text-[11px] font-medium tracking-normal text-steel-500 normal-case hover:underline" onClick={() => setAccess((a) => ({ ...a, [role]: new Set() }))}>None</button>
                </div>
                <div className="p-3">
                  {["training", "cutsheets"].map((group) => (
                    <div key={group} className="mb-3">
                      <div className="mb-1 text-[10.5px] font-semibold tracking-wider text-steel-500 uppercase">{group === "training" ? "Training & Development" : "Cut Sheet Tracking"}</div>
                      {SECTIONS.filter((s) => s.group === group).map((s) => (
                        <label key={s.id} className="flex h-7 items-center gap-2 text-[12.5px]">
                          <input type="checkbox" className="accent-ac-red" checked={access[role].has(s.id)} onChange={() => toggle(role, s.id)} />
                          {s.label}
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {editing && (
        <AccountDialog
          account={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          departments={departments}
          onDone={(msg) => { setEditing(null); app.toast("success", msg); loadAccounts(); }}
        />
      )}
    </div>
  );
}

function AccountDialog({ account, departments, onClose, onDone }: { account?: Account; departments: { id: string; name: string }[]; onClose: () => void; onDone: (m: string) => void }) {
  const app = useApp();
  const [name, setName] = useState(account?.full_name ?? "");
  const [email, setEmail] = useState(account?.email ?? "");
  const [role, setRole] = useState(account?.role === "worker" ? "worker" : "manager");
  const [active, setActive] = useState(account?.active ?? true);
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState(departments[0]?.id ?? "CLAD");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    if (!account) {
      const { error } = await supabase.rpc("admin_create_account", { p_email: email.trim(), p_password: password, p_name: name.trim(), p_role: role, p_department: department });
      setBusy(false);
      if (error) return app.toast("error", error.message);
      return onDone(`Account created for ${name.trim()}. They are on the roster and will choose their own password at first sign-in.`);
    }
    const upd = await supabase.rpc("admin_update_account", { p_id: account.id, p_name: name.trim(), p_role: role, p_active: active });
    if (upd.error) { setBusy(false); return app.toast("error", upd.error.message); }
    if (password) {
      const pw = await supabase.rpc("admin_set_password", { p_id: account.id, p_password: password });
      if (pw.error) { setBusy(false); return app.toast("error", pw.error.message); }
    }
    setBusy(false);
    onDone(`Updated ${name.trim()}`);
  }

  const valid = name.trim() && (account || (email.trim() && password.length >= 8)) && (!password || password.length >= 8);
  return (
    <Dialog
      title={account ? `Edit Account - ${account.full_name}` : "New Account"}
      icon={account ? <KeyRound size={15} /> : <UserPlus size={15} />}
      onClose={onClose}
      width={460}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!valid || busy} onClick={save}>{busy ? "Saving..." : account ? "Save" : "Create Account"}</button></>}
    >
      <div className="space-y-3">
        <Field label="Full name *"><input autoFocus className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Email *">
          <input className="input" type="email" value={email} disabled={!!account} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Role *">
          <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="manager">Manager</option>
            <option value="worker">Worker</option>
          </select>
        </Field>
        {!account && (
          <Field label="Department *">
            <select className="input" value={department} onChange={(e) => setDepartment(e.target.value)}>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
        )}
        <Field label={account ? "Temporary password (leave blank to keep)" : "Temporary password *"}>
          <input className="input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={account ? "Unchanged" : "At least 8 characters"} autoComplete="off" />
        </Field>
        {account && (
          <label className="flex items-center gap-2 text-[12.5px]">
            <input type="checkbox" className="accent-ac-red" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Account is active
          </label>
        )}
        <p className="text-[11.5px] text-steel-500">Give them this email and temporary password. The first time they sign in, and any time you set a new temporary password, they choose their own before they can use the suite. Creating the account also puts them on the employee roster.</p>
      </div>
    </Dialog>
  );
}
