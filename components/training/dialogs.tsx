"use client";

import { BadgeCheck, BookPlus, KeyRound, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { Dialog, Field } from "@/components/shell/Dialog";
import { useApp } from "@/components/shell/AppContext";
import { supabase } from "@/lib/supabase";
import { fmtDate, today } from "@/lib/format";
import type { Department, Employee, EmployeeTraining, Tier, TrainingModule } from "@/lib/types";

type Done = (msg: string) => void;

export function EmployeeDialog({ employee, departments, onClose, onDone }: { employee?: Employee; departments: Department[]; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [f, setF] = useState({
    emp_no: employee?.emp_no ?? "",
    first_name: employee?.first_name ?? "",
    last_name: employee?.last_name ?? "",
    department_id: employee?.department_id ?? departments[0]?.id ?? "CLAD",
    job_title: employee?.job_title ?? "Production Worker",
    hire_date: employee?.hire_date ?? today(),
    shift: employee?.shift ?? "Swing",
    supervisor: employee?.supervisor ?? "",
    is_trainer: employee?.is_trainer ?? false,
    status: employee?.status ?? "Active",
    notes: employee?.notes ?? "",
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });
  const valid = f.emp_no.trim() && f.first_name.trim() && f.last_name.trim() && f.hire_date;

  async function save() {
    setBusy(true);
    const payload = { ...f, emp_no: f.emp_no.trim(), first_name: f.first_name.trim(), last_name: f.last_name.trim(), supervisor: f.supervisor || null, notes: f.notes || null };
    if (employee) {
      const { error } = await supabase.from("employees").update(payload).eq("id", employee.id);
      if (error) { setBusy(false); return app.toast("error", error.message); }
      await supabase.rpc("assign_training_plan", { p_employee_id: employee.id });
      setBusy(false);
      return onDone(`Updated ${f.first_name} ${f.last_name}`);
    }
    const { data, error } = await supabase.from("employees").insert(payload).select("id").single();
    if (error) { setBusy(false); return app.toast("error", error.message); }
    const r = await supabase.rpc("assign_training_plan", { p_employee_id: data.id });
    setBusy(false);
    onDone(`Added ${f.first_name} ${f.last_name}; ${r.data ?? 0} training modules assigned`);
  }

  return (
    <Dialog
      title={employee ? `Edit Worker - ${employee.first_name} ${employee.last_name}` : "Add Worker"}
      icon={<UserPlus size={15} />}
      onClose={onClose}
      width={560}
      footer={
        <>
          <span className="mr-auto text-[11.5px] text-steel-500">The required training plan is assigned automatically from hire date and department.</span>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!valid || busy} onClick={save}>{busy ? "Saving..." : employee ? "Save" : "Add Worker"}</button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3">
        <Field label="Employee no. *"><input autoFocus className="input" value={f.emp_no} onChange={set("emp_no")} /></Field>
        <Field label="First name *"><input className="input" value={f.first_name} onChange={set("first_name")} /></Field>
        <Field label="Last name *"><input className="input" value={f.last_name} onChange={set("last_name")} /></Field>
        <Field label="Department *">
          <select className="input" value={f.department_id} onChange={set("department_id")}>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Job title" className="col-span-2"><input className="input" value={f.job_title} onChange={set("job_title")} /></Field>
        <Field label="Hire date *"><input type="date" className="input" value={f.hire_date} onChange={set("hire_date")} /></Field>
        <Field label="Shift">
          <select className="input" value={f.shift} onChange={set("shift")}>
            {["Swing", "Day", "Afternoon", "Midnight"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select className="input" value={f.status} onChange={set("status")}>
            {["Active", "Leave", "Terminated"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Supervisor" className="col-span-2"><input className="input" value={f.supervisor} onChange={set("supervisor")} /></Field>
        <label className="mt-5 flex items-center gap-2 text-[12.5px]"><input type="checkbox" className="accent-ac-red" checked={f.is_trainer} onChange={set("is_trainer")} />Certified OJT Trainer</label>
        <Field label="Notes" className="col-span-3"><textarea className="input" rows={2} value={f.notes} onChange={set("notes")} /></Field>
      </div>
    </Dialog>
  );
}

export function SignOffDialog({
  rows,
  modules,
  trainers,
  onClose,
  onDone,
}: {
  rows: EmployeeTraining[];
  modules: TrainingModule[];
  trainers: string[];
  onClose: () => void;
  onDone: Done;
}) {
  const app = useApp();
  const open = rows.filter((r) => r.status !== "Completed" || r.effective_status === "Expired");
  const [f, setF] = useState({ date: today(), trainer: app.user, score: "", status: "Completed", notes: "" });
  const [busy, setBusy] = useState(false);
  const target = open.length ? open : rows;

  async function save() {
    setBusy(true);
    const modById = new Map(modules.map((m) => [m.id, m]));
    const results = await Promise.all(
      target.map((r) => {
        const m = modById.get(r.module_id);
        let expires: string | null = null;
        if (m?.recert_months && f.status === "Completed") {
          const d = new Date(f.date + "T00:00:00");
          d.setMonth(d.getMonth() + m.recert_months);
          expires = d.toISOString().slice(0, 10);
        }
        return supabase
          .from("employee_training")
          .update({
            status: f.status,
            completed_on: f.status === "In Progress" ? null : f.date,
            expires_on: expires,
            trainer: f.trainer || null,
            score: f.score ? Number(f.score) : null,
            notes: f.notes || null,
          })
          .eq("id", r.id);
      }),
    );
    setBusy(false);
    const err = results.find((r) => r.error)?.error;
    if (err) return app.toast("error", err.message);
    onDone(`${f.status === "In Progress" ? "Started" : "Signed off"} ${target.length} training record(s)`);
  }

  const people = new Set(target.map((r) => r.employee_id)).size;
  const mods = new Set(target.map((r) => r.module_code)).size;

  return (
    <Dialog
      title="Training Sign-Off"
      icon={<BadgeCheck size={15} />}
      onClose={onClose}
      width={620}
      footer={
        <>
          <span className="mr-auto text-[12px] text-steel-600">{target.length} record(s)  |  {people} employee(s)  |  {mods} module(s)</span>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !target.length} onClick={save}>{busy ? "Saving..." : "Record Sign-Off"}</button>
        </>
      }
    >
      <div className="mb-3 max-h-[220px] overflow-auto rounded-[3px] border border-steel-300">
        <table className="grid-table">
          <colgroup><col style={{ width: 160 }} /><col style={{ width: 80 }} /><col /><col style={{ width: 90 }} /></colgroup>
          <thead><tr><th>Employee</th><th>Module</th><th>Title</th><th>Due</th></tr></thead>
          <tbody>
            {target.map((r) => (
              <tr key={r.id}>
                <td>{r.last_name}, {r.first_name}</td>
                <td className="font-mono text-[12px]">{r.module_code}</td>
                <td>{r.module_title}</td>
                <td>{fmtDate(r.due_on)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid grid-cols-4 gap-3">
        <Field label="Result">
          <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option>Completed</option><option>In Progress</option><option>Waived</option>
          </select>
        </Field>
        <Field label="Date"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Trainer / Instructor">
          <input className="input" list="trainers" value={f.trainer} onChange={(e) => setF({ ...f, trainer: e.target.value })} />
          <datalist id="trainers">{trainers.map((t) => <option key={t} value={t} />)}</datalist>
        </Field>
        <Field label="Score (%)"><input type="number" min={0} max={100} className="input" value={f.score} onChange={(e) => setF({ ...f, score: e.target.value })} /></Field>
        <Field label="Notes" className="col-span-4"><input className="input" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="e.g. Classroom session, cohort 2026-11B" /></Field>
      </div>
      <div className="mt-2 text-[11.5px] text-steel-500">Recertification expiry dates are calculated automatically from each module's recertification interval.</div>
    </Dialog>
  );
}

export function AssignModuleDialog({
  employee,
  modules,
  tiers,
  existing,
  onClose,
  onDone,
}: {
  employee: Employee;
  modules: TrainingModule[];
  tiers: Tier[];
  existing: Set<number>;
  onClose: () => void;
  onDone: Done;
}) {
  const app = useApp();
  const options = useMemo(
    () => modules.filter((m) => !existing.has(m.id) && (!m.department_id || m.department_id === employee.department_id)),
    [modules, existing, employee],
  );
  const [moduleId, setModuleId] = useState<number>(options[0]?.id ?? 0);
  const [due, setDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const tierName = (id: string) => tiers.find((t) => t.id === id)?.short_name ?? id;

  async function save() {
    const { error } = await supabase.from("employee_training").insert({ employee_id: employee.id, module_id: moduleId, status: "Assigned", assigned_on: today(), due_on: due });
    if (error) return app.toast("error", error.message);
    onDone(`Assigned ${modules.find((m) => m.id === moduleId)?.code} to ${employee.first_name} ${employee.last_name}`);
  }

  return (
    <Dialog title="Assign Training Module" icon={<BookPlus size={15} />} onClose={onClose} width={560}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!moduleId} onClick={save}>Assign</button></>}>
      <div className="mb-3 text-[12px] text-steel-600">Assign an optional or early module (for example an apprenticeship, First Aid/CPR, or advancing an employee to a higher tier early).</div>
      <Field label="Module">
        <select className="input" value={moduleId} onChange={(e) => setModuleId(Number(e.target.value))}>
          {options.map((m) => <option key={m.id} value={m.id}>[{tierName(m.tier_id)}] {m.code} - {m.title}{m.required ? "" : " (optional)"}</option>)}
        </select>
      </Field>
      <Field label="Due date" className="mt-3 w-[200px]"><input type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
    </Dialog>
  );
}

const isFinished = (r: EmployeeTraining) => r.effective_status === "Completed" || r.effective_status === "Waived" || r.status === "Completed" || r.status === "Waived";

export function RecordProgressDialog({
  employee,
  records,
  onClose,
  onSave,
}: {
  employee: Employee;
  records: EmployeeTraining[];
  onClose: () => void;
  onSave: (finished: number[], unfinished: number[], note: string) => Promise<void>;
}) {
  const ordered = [...records].sort((a, b) => a.tier_sort - b.tier_sort || a.module_code.localeCompare(b.module_code));
  const original = new Set(ordered.filter(isFinished).map((r) => r.module_id));
  const [checked, setChecked] = useState<Set<number>>(() => new Set(original));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const finished = ordered.filter((r) => checked.has(r.module_id) && !original.has(r.module_id)).map((r) => r.module_id);
  const unfinished = ordered.filter((r) => !checked.has(r.module_id) && original.has(r.module_id)).map((r) => r.module_id);
  const changed = finished.length + unfinished.length;

  function toggle(id: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const tiers: { name: string; rows: EmployeeTraining[] }[] = [];
  for (const row of ordered) {
    const last = tiers[tiers.length - 1];
    if (!last || last.name !== row.tier_name) tiers.push({ name: row.tier_name, rows: [row] });
    else last.rows.push(row);
  }

  return (
    <Dialog
      title={`Record progress - ${employee.first_name} ${employee.last_name}`}
      icon={<BadgeCheck size={15} />}
      onClose={onClose}
      width={680}
      footer={
        <>
          <span className="mr-auto text-[12px] text-steel-600">
            {changed ? `${finished.length} to finish, ${unfinished.length} to mark unfinished` : "No changes yet"}
          </span>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={!changed || busy}
            onClick={async () => { setBusy(true); await onSave(finished, unfinished, note); setBusy(false); }}
          >
            {busy ? "Saving..." : "Save"}
          </button>
        </>
      }
    >
      <p className="mb-3 text-[12.5px] leading-relaxed text-steel-600">
        A checked box means the module is finished. Check as many as you want. Uncheck a finished module to put it back on their list. Nothing is saved until you click Save. Their dashboard updates after that.
      </p>
      <div className="mb-3 flex items-end gap-3">
        <Field label="Note for the modules you are changing (optional)" className="min-w-0 flex-1">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Covered in the Tuesday huddle" />
        </Field>
        <button className="btn mb-px" onClick={() => setChecked(new Set(ordered.map((r) => r.module_id)))}>Check all</button>
        <button className="btn mb-px" onClick={() => setChecked(new Set())}>Uncheck all</button>
      </div>
      <div className="max-h-[380px] overflow-auto rounded-[3px] border border-steel-200">
        {tiers.map((tier) => (
          <div key={tier.name}>
            <div className="sticky top-0 bg-steel-50 px-3 py-1.5 text-[11px] font-semibold tracking-wider text-steel-500 uppercase">{tier.name}</div>
            {tier.rows.map((r) => (
              <label key={r.id} className={"flex cursor-pointer items-center gap-2 border-b border-steel-100 px-3 py-2 text-[12.5px] " + (checked.has(r.module_id) ? "bg-white" : "bg-white hover:bg-steel-50")}>
                <input type="checkbox" className="accent-ac-red" checked={checked.has(r.module_id)} onChange={() => toggle(r.module_id)} />
                <span className="w-[70px] shrink-0 font-mono text-[11px] text-steel-500">{r.module_code}</span>
                <span className="min-w-0 flex-1 truncate">{r.module_title}</span>
                <span className="shrink-0 text-[11px] text-steel-500">
                  {original.has(r.module_id) ? `${fmtDate(r.completed_on)}${r.trainer ? ` · ${r.trainer}` : ""}` : r.delivery}
                </span>
              </label>
            ))}
          </div>
        ))}
        {!ordered.length && <div className="p-4 text-[12.5px] text-steel-500">This person has no modules on their plan yet.</div>}
      </div>
    </Dialog>
  );
}

export function TempPasswordDialog({ name, onClose, onSave }: { name: string; onClose: () => void; onSave: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      title={`Temporary password - ${name}`}
      icon={<KeyRound size={15} />}
      onClose={onClose}
      width={440}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            disabled={busy || password.length < 8}
            onClick={async () => { setBusy(true); await onSave(password); setBusy(false); }}
          >
            {busy ? "Saving..." : "Set temporary password"}
          </button>
        </>
      }
    >
      <p className="mb-3 text-[12.5px] leading-relaxed text-steel-600">Tell {name} this password. When they sign in with it, they have to choose their own before they can continue.</p>
      <Field label="Temporary password">
        <input autoFocus className="input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="off" />
      </Field>
    </Dialog>
  );
}
