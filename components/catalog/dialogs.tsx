"use client";

import { Building2, Layers, MapPin, Pencil } from "lucide-react";
import { useState } from "react";
import { Dialog, Field } from "@/components/shell/Dialog";
import { useApp } from "@/components/shell/AppContext";
import { supabase } from "@/lib/supabase";
import type { Department, Location, Recipe, Tier, TrainingModule, Workstation } from "@/lib/types";

type Done = (msg: string) => void;

export function MaterialDialog({ recipe, onClose, onDone }: { recipe?: Recipe; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [f, setF] = useState({
    code: recipe?.code ?? "",
    name: recipe?.name ?? "",
    ply: String(recipe?.ply ?? 3),
    layers: recipe?.layers ?? "",
    core: recipe?.core ?? "",
    product_line: recipe?.product_line ?? "",
    density_lb_in3: String(recipe?.density_lb_in3 ?? "0.2900"),
    color: recipe?.color ?? "#8a9099",
    active: recipe?.active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });
  const valid = f.code.trim() && f.name.trim() && Number(f.ply) > 0 && f.layers.trim() && f.core.trim() && Number(f.density_lb_in3) > 0;

  async function save() {
    setBusy(true);
    const payload = {
      code: f.code.trim().toUpperCase(),
      name: f.name.trim(),
      ply: Number(f.ply),
      layers: f.layers.trim(),
      core: f.core.trim(),
      product_line: f.product_line.trim() || null,
      density_lb_in3: Number(f.density_lb_in3),
      color: f.color,
      active: f.active,
    };
    const q = recipe ? supabase.from("clad_recipes").update(payload).eq("id", recipe.id) : supabase.from("clad_recipes").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) return app.toast("error", error.message);
    onDone(recipe ? `Updated material ${payload.code}` : `Added material ${payload.code}`);
  }

  return (
    <Dialog
      title={recipe ? `Edit Material - ${recipe.code}` : "Add Material"}
      icon={<Layers size={15} />}
      onClose={onClose}
      width={560}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!valid || busy} onClick={save}>{busy ? "Saving..." : "Save"}</button></>}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Code *"><input autoFocus className="input font-mono" value={f.code} onChange={set("code")} placeholder="D5" /></Field>
        <Field label="Name *"><input className="input" value={f.name} onChange={set("name")} placeholder="5-ply stainless" /></Field>
        <Field label="Ply *"><input className="input" type="number" min={1} value={f.ply} onChange={set("ply")} /></Field>
        <Field label="Core *"><input className="input" value={f.core} onChange={set("core")} placeholder="Aluminum" /></Field>
        <Field label="Layer stack *" className="col-span-2"><input className="input" value={f.layers} onChange={set("layers")} placeholder="SS / AL / SS" /></Field>
        <Field label="Product line"><input className="input" value={f.product_line} onChange={set("product_line")} /></Field>
        <Field label="Density (lb/in3) *"><input className="input" value={f.density_lb_in3} onChange={set("density_lb_in3")} /></Field>
        <Field label="Color">
          <div className="flex gap-2">
            <input type="color" className="h-7 w-10 cursor-pointer rounded-[3px] border border-steel-300 bg-white" value={f.color} onChange={set("color")} />
            <input className="input font-mono" value={f.color} onChange={set("color")} />
          </div>
        </Field>
        <label className="mt-5 flex items-center gap-2 text-[12.5px]"><input type="checkbox" className="accent-ac-red" checked={f.active} onChange={set("active")} />Active (available when receiving sheets)</label>
      </div>
    </Dialog>
  );
}

export function LocationDialog({ location, zones, onClose, onDone }: { location?: Location; zones: string[]; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [f, setF] = useState({
    code: location?.code ?? "",
    zone: location?.zone ?? zones[0] ?? "CLAD Restock",
    rack: location?.rack ?? "",
    bay: location?.bay ?? "",
    level: location?.level ?? "",
    capacity: String(location?.capacity ?? 40),
    description: location?.description ?? "",
    active: location?.active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });
  const valid = f.code.trim() && f.zone.trim() && Number(f.capacity) > 0;

  async function save() {
    setBusy(true);
    const payload = {
      code: f.code.trim().toUpperCase(),
      zone: f.zone.trim(),
      rack: f.rack.trim() || null,
      bay: f.bay.trim() || null,
      level: f.level.trim() || null,
      capacity: Number(f.capacity),
      description: f.description.trim() || null,
      active: f.active,
    };
    const q = location ? supabase.from("storage_locations").update(payload).eq("id", location.id) : supabase.from("storage_locations").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) return app.toast("error", error.message);
    onDone(location ? `Updated location ${payload.code}` : `Added location ${payload.code}`);
  }

  return (
    <Dialog
      title={location ? `Edit Location - ${location.code}` : "Add Location"}
      icon={<MapPin size={15} />}
      onClose={onClose}
      width={520}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!valid || busy} onClick={save}>{busy ? "Saving..." : "Save"}</button></>}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Code *"><input autoFocus className="input font-mono" value={f.code} onChange={set("code")} placeholder="A-01-1" /></Field>
        <Field label="Zone *">
          <input className="input" list="zones" value={f.zone} onChange={set("zone")} />
          <datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist>
        </Field>
        <Field label="Rack"><input className="input" value={f.rack} onChange={set("rack")} /></Field>
        <Field label="Bay"><input className="input" value={f.bay} onChange={set("bay")} /></Field>
        <Field label="Level"><input className="input" value={f.level} onChange={set("level")} /></Field>
        <Field label="Capacity (sheets) *"><input className="input" type="number" min={1} value={f.capacity} onChange={set("capacity")} /></Field>
        <Field label="Description" className="col-span-2"><input className="input" value={f.description} onChange={set("description")} /></Field>
        <label className="col-span-2 flex items-center gap-2 text-[12.5px]"><input type="checkbox" className="accent-ac-red" checked={f.active} onChange={set("active")} />Active</label>
      </div>
    </Dialog>
  );
}

export function OrgDialog({ departments, workstations, onClose, onDone }: { departments: Department[]; workstations: Workstation[]; onClose: () => void; onDone: Done }) {
  const [editing, setEditing] = useState<"dept" | "station" | null>(null);
  const [dept, setDept] = useState<Department | null>(null);
  const [station, setStation] = useState<Workstation | null>(null);

  return (
    <Dialog title="Departments & Workstations" icon={<Building2 size={15} />} onClose={onClose} width={760} footer={<button className="btn" onClick={onClose}>Close</button>}>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-semibold">Departments</span>
            <button className="btn !h-6" onClick={() => { setDept(null); setEditing("dept"); }}>Add</button>
          </div>
          <div className="max-h-[360px] overflow-auto rounded-[3px] border border-steel-200">
            {departments.map((d) => (
              <button key={d.id} onClick={() => { setDept(d); setEditing("dept"); }} className="flex h-8 w-full items-center gap-2 border-b border-steel-100 px-2 text-left text-[12.5px] last:border-b-0 hover:bg-ac-red-50">
                <span className="w-14 font-mono text-[11px] text-steel-500">{d.id}</span>
                <span className="flex-1">{d.name}</span>
                <Pencil size={12} className="text-steel-400" />
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-semibold">Workstations</span>
            <button className="btn !h-6" onClick={() => { setStation(null); setEditing("station"); }}>Add</button>
          </div>
          <div className="max-h-[360px] overflow-auto rounded-[3px] border border-steel-200">
            {workstations.map((w) => (
              <button key={w.id} onClick={() => { setStation(w); setEditing("station"); }} className="flex h-8 w-full items-center gap-2 border-b border-steel-100 px-2 text-left text-[12.5px] last:border-b-0 hover:bg-ac-red-50">
                <span className="w-16 font-mono text-[11px] text-steel-500">{w.code}</span>
                <span className="min-w-0 flex-1 truncate">{w.name}</span>
                <span className="text-[11px] text-steel-500">{w.department_id}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      {editing === "dept" && (
        <DeptForm
          department={dept}
          onClose={() => setEditing(null)}
          onDone={(m) => { setEditing(null); onDone(m); }}
        />
      )}
      {editing === "station" && (
        <StationForm
          station={station}
          departments={departments}
          onClose={() => setEditing(null)}
          onDone={(m) => { setEditing(null); onDone(m); }}
        />
      )}
    </Dialog>
  );
}

function DeptForm({ department, onClose, onDone }: { department: Department | null; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [id, setId] = useState(department?.id ?? "");
  const [name, setName] = useState(department?.name ?? "");
  const [sort, setSort] = useState(String(department?.sort ?? 0));
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const code = id.trim().toUpperCase();
    const payload = { id: code, name: name.trim(), sort: Number(sort) || 0 };
    const q = department ? supabase.from("departments").update({ name: payload.name, sort: payload.sort }).eq("id", department.id) : supabase.from("departments").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) return app.toast("error", error.message);
    onDone(department ? `Updated department ${payload.name}` : `Added department ${payload.name}`);
  }
  return (
    <div className="mt-4 rounded-[3px] border border-steel-300 bg-steel-50 p-3">
      <div className="mb-2 text-[12px] font-semibold">{department ? "Edit department" : "Add department"}</div>
      <div className="grid grid-cols-[120px_1fr_80px] gap-2">
        <input className="input font-mono" placeholder="Code" value={id} disabled={!!department} onChange={(e) => setId(e.target.value)} />
        <input className="input" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" type="number" placeholder="Sort" value={sort} onChange={(e) => setSort(e.target.value)} />
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={busy || !id.trim() || !name.trim()} onClick={save}>{busy ? "Saving..." : "Save"}</button>
      </div>
    </div>
  );
}

function StationForm({ station, departments, onClose, onDone }: { station: Workstation | null; departments: Department[]; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [f, setF] = useState({
    department_id: station?.department_id ?? departments[0]?.id ?? "",
    code: station?.code ?? "",
    name: station?.name ?? "",
    sort: String(station?.sort ?? 0),
  });
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    const payload = { department_id: f.department_id, code: f.code.trim().toUpperCase(), name: f.name.trim(), sort: Number(f.sort) || 0 };
    const q = station ? supabase.from("workstations").update(payload).eq("id", station.id) : supabase.from("workstations").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) return app.toast("error", error.message);
    onDone(station ? `Updated workstation ${payload.code}` : `Added workstation ${payload.code}`);
  }
  return (
    <div className="mt-4 rounded-[3px] border border-steel-300 bg-steel-50 p-3">
      <div className="mb-2 text-[12px] font-semibold">{station ? "Edit workstation" : "Add workstation"}</div>
      <div className="grid grid-cols-4 gap-2">
        <select className="input" value={f.department_id} onChange={(e) => setF({ ...f, department_id: e.target.value })}>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.id}</option>)}
        </select>
        <input className="input font-mono" placeholder="Code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        <input className="input" placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className="input" type="number" placeholder="Sort" value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })} />
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={busy || !f.code.trim() || !f.name.trim() || !f.department_id} onClick={save}>{busy ? "Saving..." : "Save"}</button>
      </div>
    </div>
  );
}

export function ModuleDialog({ module, tiers, departments, onClose, onDone }: { module?: TrainingModule; tiers: Tier[]; departments: Department[]; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [f, setF] = useState({
    code: module?.code ?? "",
    tier_id: module?.tier_id ?? tiers[0]?.id ?? "DAY1",
    department_id: module?.department_id ?? "",
    title: module?.title ?? "",
    category: module?.category ?? "Technical",
    delivery: module?.delivery ?? "Classroom",
    duration_hours: String(module?.duration_hours ?? 1),
    required: module?.required ?? true,
    recert_months: module?.recert_months ? String(module.recert_months) : "",
    due_days: String(module?.due_days ?? 30),
    trainer_role: module?.trainer_role ?? "",
    description: module?.description ?? "",
    objectives: (module?.objectives ?? []).join("\n"),
    assessment: module?.assessment ?? "",
    reference: module?.reference ?? "",
    sort: String(module?.sort ?? 0),
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });
  const valid = f.code.trim() && f.title.trim() && f.category.trim() && f.delivery.trim() && Number(f.duration_hours) >= 0;

  async function save() {
    setBusy(true);
    const payload = {
      code: f.code.trim().toUpperCase(),
      tier_id: f.tier_id,
      department_id: f.department_id || null,
      title: f.title.trim(),
      category: f.category.trim(),
      delivery: f.delivery.trim(),
      duration_hours: Number(f.duration_hours),
      required: f.required,
      recert_months: f.recert_months ? Number(f.recert_months) : null,
      due_days: Number(f.due_days) || 0,
      trainer_role: f.trainer_role.trim() || null,
      description: f.description.trim() || null,
      objectives: f.objectives.split("\n").map((s) => s.trim()).filter(Boolean),
      assessment: f.assessment.trim() || null,
      reference: f.reference.trim() || null,
      sort: Number(f.sort) || 0,
    };
    const q = module ? supabase.from("training_modules").update(payload).eq("id", module.id) : supabase.from("training_modules").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) return app.toast("error", error.message);
    onDone(module ? `Updated module ${payload.code}` : `Added module ${payload.code}`);
  }

  return (
    <Dialog
      title={module ? `Edit Module - ${module.code}` : "Add Training Module"}
      icon={<Pencil size={15} />}
      onClose={onClose}
      width={680}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!valid || busy} onClick={save}>{busy ? "Saving..." : "Save"}</button></>}
    >
      <div className="grid max-h-[62vh] grid-cols-3 gap-3 overflow-auto pr-1">
        <Field label="Code *"><input autoFocus className="input font-mono" value={f.code} onChange={set("code")} /></Field>
        <Field label="Tier *">
          <select className="input" value={f.tier_id} onChange={set("tier_id")}>{tiers.map((t) => <option key={t.id} value={t.id}>{t.short_name}</option>)}</select>
        </Field>
        <Field label="Audience">
          <select className="input" value={f.department_id} onChange={set("department_id")}>
            <option value="">Plant-wide</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Field>
        <Field label="Title *" className="col-span-3"><input className="input" value={f.title} onChange={set("title")} /></Field>
        <Field label="Category *"><input className="input" value={f.category} onChange={set("category")} /></Field>
        <Field label="Delivery *">
          <select className="input" value={f.delivery} onChange={set("delivery")}>
            {( ["Online", "Classroom", "Hands-on", "OJT"].includes(f.delivery) ? ["Online", "Classroom", "Hands-on", "OJT"] : [f.delivery, "Online", "Classroom", "Hands-on", "OJT"]).map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Hours *"><input className="input" type="number" min={0} step="0.5" value={f.duration_hours} onChange={set("duration_hours")} /></Field>
        <Field label="Due (days)"><input className="input" type="number" min={0} value={f.due_days} onChange={set("due_days")} /></Field>
        <Field label="Recert (months)"><input className="input" type="number" min={0} value={f.recert_months} onChange={set("recert_months")} placeholder="none" /></Field>
        <Field label="Sort"><input className="input" type="number" value={f.sort} onChange={set("sort")} /></Field>
        <Field label="Trainer role" className="col-span-2"><input className="input" value={f.trainer_role} onChange={set("trainer_role")} /></Field>
        <label className="mt-5 flex items-center gap-2 text-[12.5px]"><input type="checkbox" className="accent-ac-red" checked={f.required} onChange={set("required")} />Required</label>
        <Field label="Description" className="col-span-3"><textarea className="input" rows={2} value={f.description} onChange={set("description")} /></Field>
        <Field label="Objectives (one per line)" className="col-span-3"><textarea className="input" rows={3} value={f.objectives} onChange={set("objectives")} /></Field>
        <Field label="Assessment" className="col-span-3"><input className="input" value={f.assessment} onChange={set("assessment")} /></Field>
        <Field label="Reference" className="col-span-3"><input className="input" value={f.reference} onChange={set("reference")} /></Field>
      </div>
    </Dialog>
  );
}
