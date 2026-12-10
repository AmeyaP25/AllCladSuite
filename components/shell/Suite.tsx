"use client";

import { AlertCircle, CheckCircle2, ChevronDown, ClipboardList, GraduationCap, Info, Layers, Lock, Moon, Shield, Sun, UserCircle2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { SECTIONS, roleLabel } from "@/lib/access";
import { supabase } from "@/lib/supabase";
import { AdminModule } from "../admin/AdminModule";
import { AuthGate, useAuth } from "../auth/AuthGate";
import { TrainingModule } from "../training/TrainingModule";
import { CutSheetModule } from "../cutsheets/CutSheetModule";
import { AppProvider, useApp } from "./AppContext";
import { Dialog, Field } from "./Dialog";

type ModuleId = "training" | "cutsheets" | "admin";

const MODULES: { id: ModuleId; label: string; sub: string; icon: typeof GraduationCap }[] = [
  { id: "training", label: "Training & Development", sub: "Workforce", icon: GraduationCap },
  { id: "cutsheets", label: "Cut Sheet Tracking", sub: "Clad Dept.", icon: Layers },
  { id: "admin", label: "Administration", sub: "Accounts", icon: Shield },
];

export function Suite() {
  return (
    <AppProvider>
      <AuthGate>
        <Frame />
      </AuthGate>
    </AppProvider>
  );
}

function Frame() {
  const app = useApp();
  const auth = useAuth();
  const mods = MODULES.filter((m) => (m.id === "admin" ? auth.role === "admin" : SECTIONS.some((s) => s.group === m.id && auth.can(s.id))));
  const [active, setActive] = useState<ModuleId>(mods[0]?.id ?? "training");
  const [mounted, setMounted] = useState<Set<ModuleId>>(new Set(mods[0] ? [mods[0].id] : []));
  const [menu, setMenu] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"operator" | "about" | "shortcuts" | "password" | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("ac.module") as ModuleId | null;
    if (saved && mods.some((m) => m.id === saved)) open(saved);
    supabase
      .from("departments")
      .select("id", { head: true, count: "exact" })
      .then(({ error }) => (error ? app.setOnline(false) : app.markSynced()));
    if (auth.session) app.toast("success", `Signed in as ${auth.displayName}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = useCallback((id: ModuleId) => {
    setActive(id);
    setMounted((m) => new Set(m).add(id));
    localStorage.setItem("ac.module", id);
  }, []);

  useEffect(() => {
    if (mods.length && !mods.some((m) => m.id === active)) open(mods[0].id);
  }, [mods, active, open]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "1") { e.preventDefault(); open("training"); }
      if (e.ctrlKey && e.key === "2") { e.preventDefault(); open("cutsheets"); }
      if (e.key === "F5") { e.preventDefault(); window.dispatchEvent(new CustomEvent("ac:refresh")); }
      if (e.key === "F1") { e.preventDefault(); setDialog("shortcuts"); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-steel-100">
      {/* Title bar */}
      <header className="steel-texture no-print relative z-30 flex h-12 shrink-0 items-center border-b border-black/60 pl-3.5 text-white">
        <img src="/brand/logo-white.png" alt="All-Clad" className="h-[36px] w-auto select-none" draggable={false} />
        <div className="mx-3 h-5 w-px bg-white/15" />
        <div className="flex flex-col leading-none">
          <span className="text-[12.5px] font-semibold tracking-wide">Operations Suite</span>
          <span className="mt-0.5 text-[10px] tracking-wider text-steel-400 uppercase">Canonsburg Metalcrafters</span>
        </div>

        <nav className="ml-6 flex h-full items-center text-[12px] text-steel-300">
          <MenuRoot label="File" id="file" menu={menu} setMenu={setMenu}>
            {auth.guest && <MenuEntry label="Change Guest Name..." onClick={() => setDialog("operator")} />}
            <MenuEntry label="Refresh Data" shortcut="F5" onClick={() => window.dispatchEvent(new CustomEvent("ac:refresh"))} />
            <MenuSep />
            <MenuEntry label="Print Current View..." shortcut="Ctrl+P" onClick={() => window.print()} />
            <MenuSep />
            <MenuEntry label={auth.guest ? "Sign In" : "Sign Out"} onClick={auth.signOut} />
          </MenuRoot>
          <MenuRoot label="Modules" id="mod" menu={menu} setMenu={setMenu}>
            <MenuEntry label="Training & Development" shortcut="Ctrl+1" onClick={() => open("training")} />
            <MenuEntry label="Cut Sheet Tracking" shortcut="Ctrl+2" onClick={() => open("cutsheets")} />
          </MenuRoot>
          <MenuRoot label="Help" id="help" menu={menu} setMenu={setMenu}>
            <MenuEntry label="Keyboard Shortcuts" shortcut="F1" onClick={() => setDialog("shortcuts")} />
            <MenuSep />
            <MenuEntry label="About Operations Suite" onClick={() => setDialog("about")} />
          </MenuRoot>
        </nav>

        <div className="ml-auto flex h-full items-center">
          <button
            onClick={() => app.setTheme(app.theme === "dark" ? "light" : "dark")}
            className="flex h-full items-center px-2.5 text-steel-300 hover:bg-white/8 hover:text-white"
            title={app.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {app.theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <AccountMenu open={menu === "account"} setOpen={(o) => setMenu(o ? "account" : null)} onRename={() => setDialog("operator")} onPassword={() => setDialog("password")} />
          <div className="h-full w-[5px] bg-ac-red" />
        </div>
      </header>

      {/* Module tabs */}
      <div className="no-print flex h-[34px] shrink-0 items-end gap-px bg-chrome-800 px-2 pt-1">
        {mods.map((m) => {
          const isActive = active === m.id;
          return (
            <button
              key={m.id}
              onClick={() => open(m.id)}
              className={
                "relative flex h-full min-w-[220px] items-center gap-2 rounded-t-[4px] px-3.5 text-[12.5px] transition-colors " +
                (isActive
                  ? "bg-steel-50 font-semibold text-ink"
                  : "bg-chrome-700 text-steel-300 hover:bg-chrome-600 hover:text-white")
              }
            >
              {isActive && <span className="absolute inset-x-0 top-0 h-[2px] rounded-t-[4px] bg-ac-red" />}
              <m.icon size={15} className={isActive ? "text-ac-red" : ""} />
              <span>{m.label}</span>
              <span className={"ml-auto text-[10.5px] font-normal " + (isActive ? "text-steel-500" : "text-steel-500")}>{m.sub}</span>
            </button>
          );
        })}
      </div>

      {/* Module host */}
      <main className="relative min-h-0 flex-1">
        {mounted.has("training") && (
          <div className={"absolute inset-0 flex flex-col " + (active === "training" ? "" : "hidden")}>
            <TrainingModule active={active === "training"} />
          </div>
        )}
        {mounted.has("cutsheets") && (
          <div className={"absolute inset-0 flex flex-col " + (active === "cutsheets" ? "" : "hidden")}>
            <CutSheetModule active={active === "cutsheets"} />
          </div>
        )}
        {mounted.has("admin") && auth.role === "admin" && (
          <div className={"absolute inset-0 flex flex-col " + (active === "admin" ? "" : "hidden")}>
            <AdminModule />
          </div>
        )}
        {!mods.length && <div className="flex h-full items-center justify-center text-[13px] text-steel-500">No sections are assigned to your role. An administrator sets this under Administration.</div>}
      </main>

      <StatusBar module={mods.find((m) => m.id === active)?.label ?? "Operations"} />
      <Toasts />

      {dialog === "operator" && <OperatorDialog onClose={() => setDialog(null)} />}
      {dialog === "about" && <AboutDialog onClose={() => setDialog(null)} />}
      {dialog === "shortcuts" && <ShortcutsDialog onClose={() => setDialog(null)} />}
      {dialog === "password" && <PasswordDialog onClose={() => setDialog(null)} />}
    </div>
  );
}

function MenuRoot({ label, id, menu, setMenu, children }: { label: string; id: string; menu: string | null; setMenu: (s: string | null) => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (menu !== id) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setMenu(null);
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, [menu, id, setMenu]);
  return (
    <div ref={ref} className="relative h-full" onMouseEnter={() => menu && menu !== id && setMenu(id)}>
      <button
        className={"h-full px-2.5 hover:bg-white/8 hover:text-white " + (menu === id ? "bg-white/10 text-white" : "")}
        onClick={() => setMenu(menu === id ? null : id)}
      >
        {label}
      </button>
      {menu === id && (
        <div className="animate-pop absolute top-full left-0 z-50 min-w-[230px] rounded-b-[4px] border border-steel-300 bg-white py-1 text-ink shadow-[0_10px_28px_rgba(0,0,0,0.25)]" onClick={() => setMenu(null)}>
          {children}
        </div>
      )}
    </div>
  );
}
function MenuEntry({ label, shortcut, onClick }: { label: string; shortcut?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-[26px] w-full items-center px-3 text-left text-[12.5px] hover:bg-ac-red hover:text-white">
      <span className="flex-1">{label}</span>
      {shortcut && <span className="text-[10.5px] opacity-60">{shortcut}</span>}
    </button>
  );
}
const MenuSep = () => <div className="my-1 border-t border-steel-150" />;

function StatusBar({ module }: { module: string }) {
  const app = useApp();
  const [clock, setClock] = useState("");
  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }));
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, []);
  return (
    <footer className="no-print flex h-6 shrink-0 items-center gap-0 border-t border-black/50 bg-chrome-800 text-[11px] text-steel-300">
      <div className="flex h-full items-center gap-1.5 bg-ac-red px-3 font-semibold text-white">{app.status}</div>
      <Cell>
        <span className={"inline-block h-2 w-2 rounded-full " + (app.online ? "bg-emerald-400" : "bg-amber-400")} />
        {app.online ? "Connected - Supabase" : "Offline"}
      </Cell>
      <Cell>{module}</Cell>
      {app.counts.records != null && <Cell>{app.counts.records.toLocaleString()} records</Cell>}
      {!!app.counts.selected && <Cell>{app.counts.selected} selected</Cell>}
      <div className="flex-1" />
      {app.lastSync && <Cell>Synced {app.lastSync.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</Cell>}
      <Cell>Operator: {app.user}</Cell>
      <Cell>{clock}</Cell>
      <Cell>v1.0</Cell>
    </footer>
  );
}
const Cell = ({ children }: { children: React.ReactNode }) => (
  <div className="flex h-full items-center gap-1.5 border-l border-white/8 px-3 whitespace-nowrap">{children}</div>
);

function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="no-print pointer-events-none fixed right-4 bottom-9 z-[70] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="animate-pop pointer-events-auto flex w-[340px] items-start gap-2.5 rounded-[4px] border border-steel-300 bg-white px-3 py-2.5 text-[12.5px] shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
          style={{ borderLeft: `4px solid ${t.kind === "error" ? "#be0d3e" : t.kind === "success" ? "#16a34a" : "#5b636d"}` }}
        >
          {t.kind === "error" ? <AlertCircle size={16} className="mt-px text-ac-red" /> : t.kind === "success" ? <CheckCircle2 size={16} className="mt-px text-green-600" /> : <Info size={16} className="mt-px text-steel-600" />}
          <span className="flex-1">{t.text}</span>
        </div>
      ))}
    </div>
  );
}

function AccountMenu({ open, setOpen, onRename, onPassword }: { open: boolean; setOpen: (o: boolean) => void; onRename: () => void; onPassword: () => void }) {
  const auth = useAuth();
  const app = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", h);
    return () => window.removeEventListener("mousedown", h);
  }, [open, setOpen]);
  const initials = app.user.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const avatar = auth.session?.user.user_metadata?.avatar_url as string | undefined;
  return (
    <div ref={ref} className="relative h-full">
      <button
        onClick={() => setOpen(!open)}
        className={"flex h-full items-center gap-2 px-3 text-[12px] text-steel-300 hover:bg-white/8 hover:text-white " + (open ? "bg-white/10 text-white" : "")}
        title="Account"
      >
        {avatar ? (
          <img src={avatar} alt="" className="h-6 w-6 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <span className={"flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold " + (auth.guest ? "bg-steel-600 text-white" : "bg-ac-red text-white")}>
            {auth.guest ? <UserCircle2 size={14} /> : initials}
          </span>
        )}
        <span className="max-w-[160px] truncate">{app.user}</span>
        <span className="rounded-[2px] bg-white/10 px-1.5 py-px text-[9.5px] font-semibold tracking-wider uppercase">{roleLabel(auth.role)}</span>
        <ChevronDown size={13} />
      </button>
      {open && (
        <div className="animate-pop absolute top-full right-0 z-50 w-[280px] rounded-b-[4px] border border-steel-300 bg-white text-ink shadow-[0_10px_28px_rgba(0,0,0,0.25)]">
          <div className="border-b border-steel-150 px-3.5 py-3">
            <div className="text-[13px] font-semibold">{app.user}</div>
            <div className="mt-0.5 text-[11.5px] text-steel-500">
              {auth.guest ? "Guest session, view only" : `${roleLabel(auth.role)}  |  ${auth.email}`}
            </div>
          </div>
          <div className="py-1" onClick={() => setOpen(false)}>
            <MenuEntry label={app.theme === "dark" ? "Light Mode" : "Dark Mode"} onClick={() => app.setTheme(app.theme === "dark" ? "light" : "dark")} />
            {auth.guest ? (
              <>
                <MenuEntry label="Change Guest Name..." onClick={onRename} />
                <MenuEntry label="Sign In" onClick={auth.signOut} />
              </>
            ) : (
              <>
                <MenuEntry label="Change Password..." onClick={onPassword} />
                <MenuEntry label="Sign Out" onClick={auth.signOut} />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (password.length < 8) return app.toast("error", "Password must be at least 8 characters.");
    if (password !== confirm) return app.toast("error", "Passwords do not match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setBusy(false); return app.toast("error", error.message); }
    const cleared = await supabase.rpc("finish_password_change");
    setBusy(false);
    if (cleared.error) return app.toast("error", cleared.error.message);
    app.toast("success", "Password updated");
    onClose();
  }
  return (
    <Dialog title="Change Password" icon={<Lock size={15} />} onClose={onClose} width={400} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? "Saving..." : "Update"}</button></>}>
      <div className="space-y-3">
        <Field label="New password"><input autoFocus className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Field label="Confirm password"><input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
      </div>
    </Dialog>
  );
}

function OperatorDialog({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const [name, setName] = useState(app.user);
  return (
    <Dialog
      title="Guest Name"
      icon={<UserCircle2 size={15} />}
      onClose={onClose}
      width={400}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={() => {
              if (name.trim()) {
                app.setUser(name.trim());
                app.toast("info", `Operator set to ${name.trim()}`);
              }
              onClose();
            }}
          >
            Save
          </button>
        </>
      }
    >
      <p className="mb-3 text-[12px] text-steel-600">The operator name is recorded on every training sign-off and cut sheet transaction.</p>
      <Field label="Operator name">
        <input autoFocus className="input" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && (app.setUser(name.trim()), onClose())} />
      </Field>
    </Dialog>
  );
}

function AboutDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="About Operations Suite" icon={<Info size={15} />} onClose={onClose} width={460} footer={<button className="btn btn-primary" onClick={onClose}>OK</button>}>
      <div className="flex flex-col items-center py-2 text-center">
        <img src="/brand/logo-black.png" alt="All-Clad" className="h-16 w-auto" />
        <div className="mt-4 text-[14px] font-semibold">All-Clad Operations Suite  v1.0</div>
        <div className="mt-1 text-[12px] text-steel-600">All-Clad Metalcrafters, LLC  |  424 Morganza Road, Canonsburg, PA 15317</div>
        <div className="mt-4 grid w-full grid-cols-2 gap-2 text-left text-[12px]">
          <div className="rounded-[3px] border border-steel-200 bg-steel-50 p-2.5">
            <div className="flex items-center gap-1.5 font-semibold"><GraduationCap size={14} className="text-ac-red" />Training & Development</div>
            <div className="mt-1 text-steel-600">Tenure-based curriculum, ILUO skills matrix, compliance tracking.</div>
          </div>
          <div className="rounded-[3px] border border-steel-200 bg-steel-50 p-2.5">
            <div className="flex items-center gap-1.5 font-semibold"><ClipboardList size={14} className="text-ac-red" />Cut Sheet Tracking</div>
            <div className="mt-1 text-steel-600">Clad restock inventory, locations, usage, scrap and reporting.</div>
          </div>
        </div>
        <div className="mt-4 text-[11px] text-steel-500">Made in USA since 1971. All-Clad is a registered trademark of All-Clad Metalcrafters, LLC, a Groupe SEB company.</div>
      </div>
    </Dialog>
  );
}

function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ["Ctrl+1 / Ctrl+2", "Switch module"],
    ["F5", "Refresh data"],
    ["Ctrl+N", "New record in current module"],
    ["Ctrl+F", "Focus search"],
    ["Up / Down", "Move through grid rows"],
    ["Ctrl+Click / Shift+Click", "Multi-select grid rows"],
    ["Right-click", "Row actions"],
    ["Esc", "Close dialog"],
    ["Ctrl+P", "Print"],
  ];
  return (
    <Dialog title="Keyboard Shortcuts" onClose={onClose} width={420} footer={<button className="btn btn-primary" onClick={onClose}>Close</button>}>
      <table className="w-full text-[12.5px]">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k} className="border-b border-steel-100">
              <td className="py-1.5 pr-4"><span className="kbd">{k}</span></td>
              <td className="py-1.5 text-steel-700">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}
