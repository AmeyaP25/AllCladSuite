"use client";

import { AlertTriangle, BadgeCheck, BookOpen, Clock, GraduationCap, Pencil, Printer, Search, ShieldCheck, UserPlus, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "@/components/shell/AppContext";
import { DataGrid, type Column } from "@/components/shell/DataGrid";
import { Field } from "@/components/shell/Dialog";
import { Card, Kpi, ProgressBar, ViewHeader } from "@/components/shell/ui";
import { supabase } from "@/lib/supabase";
import { fmtDate, fmtDateTime, fmtNum, tenureLabel, tenureMonths, tierBand, today } from "@/lib/format";
import { printReport } from "@/lib/print";
import { GUIDE, RESEARCH_BASIS } from "@/lib/program-guide";
import type { Employee, EffectiveStatus, EmployeeTraining, SkillRating, TrainingModule } from "@/lib/types";
import type { TrainingData, TrView } from "./TrainingModule";

const STATUS_STYLE: Record<EffectiveStatus, string> = {
  Completed: "border-emerald-300 bg-emerald-50 text-emerald-800",
  Waived: "border-steel-300 bg-steel-100 text-steel-600",
  "In Progress": "border-sky-300 bg-sky-50 text-sky-800",
  Assigned: "border-steel-300 bg-white text-steel-700",
  Overdue: "border-ac-red/40 bg-ac-red-50 text-ac-red-700",
  Expired: "border-amber-300 bg-amber-50 text-amber-800",
};
export const TStatus = ({ s }: { s: EffectiveStatus }) => <span className={"chip " + STATUS_STYLE[s]}>{s}</span>;

const CAT_COLOR: Record<string, string> = {
  Safety: "#be0d3e",
  Technical: "#3f4650",
  Quality: "#0e7490",
  "Operational Excellence": "#b87333",
  Leadership: "#6d28d9",
  "HR & Compliance": "#5b636d",
  Orientation: "#7d8691",
  Assessment: "#111827",
  Apprenticeship: "#15803d",
};
const CatChip = ({ c }: { c: string }) => (
  <span className="inline-flex items-center gap-1.5 text-[12px]">
    <span className="inline-block h-2 w-2 rounded-full" style={{ background: CAT_COLOR[c] ?? "#999" }} />
    {c}
  </span>
);

const initials = (e: Employee) => (e.first_name[0] + e.last_name[0]).toUpperCase();
const daysSince = (d: string) => Math.floor((Date.now() - new Date(d + "T00:00:00").getTime()) / 86400000);
const addDays = (d: string, n: number) => {
  const x = new Date(d + "T00:00:00");
  x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};
const BANDS = ["New Hire (0-90 days)", "First Year", "1-3 Years", "3-5 Years", "5-10 Years", "10+ Years"];

// ================================================================= Dashboard
export type TrIntent = { tier?: string; tab?: CTab; q?: string; dept?: string; band?: string };

export type PasswordReset = { id: number; profile_id: string; full_name: string; email: string; role: string; requested_at: string };

export function DashboardView({ d, onNavigate, onOpenEmployee, onRecord, resets, onIssueTemp }: {
  d: TrainingData;
  onNavigate: (v: TrView, o?: TrIntent) => void;
  onOpenEmployee: (id: number) => void;
  onRecord?: (id: number) => void;
  resets?: PasswordReset[];
  onIssueTemp?: (reset: PasswordReset) => void;
}) {
  const active = d.employees.filter((e) => e.status === "Active");
  const newHires = active.filter((e) => daysSince(e.hire_date) <= 90);
  const done = d.records.filter((r) => r.effective_status === "Completed" || r.effective_status === "Waived").length;
  const overdue = d.records.filter((r) => r.effective_status === "Overdue").length;
  const expired = d.records.filter((r) => r.effective_status === "Expired").length;
  const compliance = done + overdue + expired ? Math.round((done / (done + overdue + expired)) * 100) : 100;
  const in60 = addDays(today(), 60);
  const expiring = d.records.filter((r) => r.effective_status === "Completed" && r.expires_on && r.expires_on <= in60).length;
  const trainers = active.filter((e) => e.is_trainer).length;

  const byDept = d.departments.map((dep) => {
    const rs = d.records.filter((r) => r.department_id === dep.id);
    const dn = rs.filter((r) => r.effective_status === "Completed" || r.effective_status === "Waived").length;
    const bad = rs.filter((r) => r.effective_status === "Overdue" || r.effective_status === "Expired").length;
    return { name: dep.id, pct: dn + bad ? Math.round((dn / (dn + bad)) * 100) : 100 };
  });
  const byBand = BANDS.map((b) => ({ name: b.replace(" (0-90 days)", ""), n: active.filter((e) => tierBand(e.hire_date) === b).length }));

  const overdueByModule = Object.entries(
    d.records.filter((r) => r.effective_status === "Overdue" || r.effective_status === "Expired").reduce<Record<string, number>>((a, r) => ((a[r.module_code + "|" + r.module_title] = (a[r.module_code + "|" + r.module_title] ?? 0) + 1), a), {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-steel-100">
      <ViewHeader title="Training Dashboard" sub="Workforce training status across all departments and tenure tiers" />
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {resets && (
          <Card title="Password requests" className="mb-2.5" bodyClass="overflow-auto p-0" right={<span className="text-[11px] font-normal tracking-normal text-steel-500 normal-case">{resets.length ? `${resets.length} waiting` : "None waiting"}</span>}>
            {resets.length ? (
              <table className="w-full text-[12.5px]">
                <tbody>
                  {resets.map((r) => (
                    <tr key={r.id} className="border-b border-steel-100">
                      <td className="px-3 py-2 font-medium">{r.full_name}</td>
                      <td className="text-steel-600">{r.email}</td>
                      <td className="text-steel-500">{fmtDateTime(r.requested_at)}</td>
                      <td className="px-3 text-right"><button className="btn btn-primary !h-6" onClick={() => onIssueTemp?.(r)}>Set temporary password</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="px-3 py-3 text-[12.5px] text-steel-500">When someone uses Forgot password, they show up here. Give them a temporary password. They choose their own after they sign in with it.</div>
            )}
          </Card>
        )}
        {onRecord && (
          <Card title="Record a finished module" className="mb-2.5" bodyClass="max-h-[220px] overflow-auto p-0" right={<span className="text-[11px] font-normal tracking-normal text-steel-500 normal-case">Click a name, then use the checkboxes</span>}>
            <table className="w-full text-[12.5px]">
              <tbody>
                {d.employees.filter((e) => e.status === "Active").map((e) => (
                  <tr key={e.id} className="cursor-pointer border-b border-steel-100 hover:bg-ac-red-50" onClick={() => onRecord(e.id)}>
                    <td className="px-3 py-1.5 font-medium">{e.last_name}, {e.first_name}</td>
                    <td className="text-steel-600">{e.department_id}</td>
                    <td className="px-3 text-right text-steel-500">{d.stats.get(e.id)?.pct ?? 0}% finished</td>
                  </tr>
                ))}
                {!d.employees.length && <tr><td className="px-3 py-3 text-steel-500">No one is on the roster yet. New accounts are added here when they are created.</td></tr>}
              </tbody>
            </table>
          </Card>
        )}
        <div className="grid grid-cols-6 gap-2.5">
          <Kpi label="Active employees" value={fmtNum(active.length)} sub={`${d.departments.length} departments`} onClick={() => onNavigate("roster")} />
          <Kpi label="New hires (90 d)" value={fmtNum(newHires.length)} sub="in 30/60/90 qualification" tone={newHires.length ? "amber" : undefined} onClick={() => onNavigate("roster", { band: BANDS[0] })} />
          <Kpi label="Training compliance" value={compliance + "%"} sub="completed vs. due" tone={compliance >= 95 ? "green" : compliance >= 85 ? "amber" : "red"} onClick={() => onNavigate("compliance", { tab: "open" })} />
          <Kpi label="Overdue" value={fmtNum(overdue)} sub={`${expired} expired certifications`} tone={overdue ? "red" : "green"} onClick={() => onNavigate("compliance", { tab: "overdue" })} />
          <Kpi label="Expiring (60 d)" value={fmtNum(expiring)} sub="recertifications coming due" tone={expiring ? "amber" : undefined} onClick={() => onNavigate("compliance", { tab: "expiring" })} />
          <Kpi label="Certified trainers" value={fmtNum(trainers)} sub={newHires.length ? `${(newHires.length / Math.max(1, trainers)).toFixed(1)} new hires per trainer` : "no trainees"} onClick={() => onNavigate("matrix")} />
        </div>

        <div className="mt-2.5 grid grid-cols-[1.25fr_1fr] gap-2.5">
          <Card title="New-hire pipeline (first 90 days)" className="h-[300px]" bodyClass="overflow-auto" right={<button className="text-[11px] text-ac-red hover:underline" onClick={() => onNavigate("guide")}>Cohort planner</button>}>
            <table className="w-full text-[12px]">
              <thead className="sticky top-0 bg-white text-[11px] text-steel-500">
                <tr className="border-b border-steel-200">
                  <th className="px-3 py-1.5 text-left font-semibold">Employee</th>
                  <th className="text-left font-semibold">Dept</th>
                  <th className="text-left font-semibold">Start</th>
                  <th className="text-right font-semibold">Day</th>
                  <th className="px-3 text-left font-semibold">Day 1</th>
                  <th className="px-1 text-left font-semibold">Week 1</th>
                  <th className="px-3 text-left font-semibold">30/60/90</th>
                </tr>
              </thead>
              <tbody>
                {newHires
                  .sort((a, b) => a.hire_date.localeCompare(b.hire_date))
                  .map((e) => {
                    const rs = d.records.filter((r) => r.employee_id === e.id);
                    const pct = (t: string) => {
                      const x = rs.filter((r) => r.tier_id === t);
                      return x.length ? Math.round((x.filter((r) => r.status === "Completed").length / x.length) * 100) : 0;
                    };
                    return (
                      <tr key={e.id} className="cursor-pointer border-b border-steel-100 hover:bg-ac-red-50" title={onRecord ? "Record a finished module" : "Open employee profile"} onClick={() => (onRecord ? onRecord(e.id) : onOpenEmployee(e.id))}>
                        <td className="px-3 py-1.5 font-medium">{e.last_name}, {e.first_name}</td>
                        <td>{e.department_id}</td>
                        <td>{fmtDate(e.hire_date)}</td>
                        <td className="text-right">{daysSince(e.hire_date)}</td>
                        <td className="w-[110px] px-3"><ProgressBar pct={pct("DAY1")} /></td>
                        <td className="w-[110px] px-1"><ProgressBar pct={pct("WEEK1")} /></td>
                        <td className="w-[120px] px-3"><ProgressBar pct={pct("Q90")} /></td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </Card>
          <Card title="Compliance by department" className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byDept} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e6ea" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 3 }} formatter={(v) => [`${v}%`, "Compliance"]} cursor={{ fill: "rgba(190,13,62,0.06)" }} />
                <Bar
                  dataKey="pct"
                  radius={[2, 2, 0, 0]}
                  className="cursor-pointer"
                  onClick={(x: { payload?: { name: string } }) => x.payload && onNavigate("compliance", { tab: "open", dept: x.payload.name })}
                >
                  {byDept.map((x) => <Cell key={x.name} fill={x.pct >= 95 ? "#16a34a" : x.pct >= 85 ? "#d97706" : "#be0d3e"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2.5">
          <Card title="Workforce by tenure tier" className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byBand} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e6ea" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={78} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 3 }} />
                <Bar
                  dataKey="n"
                  name="Employees"
                  fill="#5d6b7a"
                  radius={[0, 2, 2, 0]}
                  className="cursor-pointer"
                  onClick={(_: unknown, i: number) => onNavigate("roster", { band: BANDS[i] })}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card title="Most overdue / expired modules" className="h-[260px]" bodyClass="overflow-auto" right={<button className="text-[11px] text-ac-red hover:underline" onClick={() => onNavigate("compliance")}>Open list</button>}>
            <table className="w-full text-[12px]">
              <tbody>
                {overdueByModule.map(([k, n]) => {
                  const [code, title] = k.split("|");
                  return (
                    <tr key={k} className="cursor-pointer border-b border-steel-100 hover:bg-ac-red-50" title="Show everyone overdue on this module" onClick={() => onNavigate("compliance", { tab: "open", q: code })}>
                      <td className="w-[70px] px-3 py-1.5 font-mono text-[11.5px]">{code}</td>
                      <td className="truncate">{title}</td>
                      <td className="w-[40px] pr-3 text-right font-semibold text-ac-red">{n}</td>
                    </tr>
                  );
                })}
                {!overdueByModule.length && <tr><td className="p-6 text-center text-steel-500">Nothing overdue.</td></tr>}
              </tbody>
            </table>
          </Card>
          <Card title="Program at a glance" className="h-[260px]" bodyClass="overflow-auto p-3">
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              {d.tiers.map((t) => {
                const ms = d.modules.filter((m) => m.tier_id === t.id);
                return (
                  <button key={t.id} onClick={() => onNavigate("curriculum", { tier: t.id })} className="rounded-[3px] border border-steel-200 p-2 text-left hover:border-steel-400 hover:bg-steel-50">
                    <div className="font-semibold">{t.short_name}</div>
                    <div className="text-[11px] text-steel-500">{ms.length} modules  |  {fmtNum(ms.filter((m) => m.duration_hours < 500).reduce((a, m) => a + Number(m.duration_hours), 0))} h</div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ================================================================= Curriculum
export function CurriculumView({ d, initialTier, canManage, onAdd, onEdit, onTake, viewerId }: { d: TrainingData; initialTier?: string; canManage?: boolean; onAdd?: () => void; onEdit?: (m: TrainingModule) => void; onTake?: (m: TrainingModule) => void; viewerId?: number | null }) {
  const [tierId, setTierId] = useState(initialTier ?? d.tiers[0]?.id ?? "DAY1");
  const [dept, setDept] = useState<string>("ALL");
  const [activeId, setActiveId] = useState<number | null>(null);
  const tier = d.tiers.find((t) => t.id === tierId)!;
  const mods = d.modules.filter((m) => m.tier_id === tierId && (dept === "ALL" || (dept === "PLANT" ? !m.department_id : m.department_id === dept)));
  const mod = d.modules.find((m) => m.id === activeId) ?? null;
  const deptName = (id: string | null) => (id ? d.departments.find((x) => x.id === id)?.name ?? id : "All employees");
  const tierDepts = [...new Set(d.modules.filter((m) => m.tier_id === tierId && m.department_id).map((m) => m.department_id!))];

  const cols: Column<TrainingModule>[] = [
    { key: "code", header: "Code", width: 82, mono: true },
    { key: "title", header: "Module", width: 330, render: (m) => <span className="font-medium">{m.title}</span> },
    { key: "department_id", header: "Audience", width: 130, render: (m) => (m.department_id ? deptName(m.department_id) : <span className="text-steel-500">Plant-wide</span>) },
    { key: "category", header: "Category", width: 160, render: (m) => <CatChip c={m.category} /> },
    { key: "delivery", header: "Delivery", width: 100 },
    { key: "duration_hours", header: "Hours", width: 60, align: "right", value: (m) => Number(m.duration_hours) },
    { key: "due_days", header: "Due", width: 70, align: "right", render: (m) => (tierId === "ANNUAL" ? "yearly" : `+${m.due_days}d`) },
    { key: "required", header: "Req.", width: 56, align: "center", render: (m) => (m.required ? <span className="font-semibold">Yes</span> : <span className="text-steel-500">Opt.</span>) },
    { key: "recert_months", header: "Recert", width: 70, render: (m) => (m.recert_months ? `${m.recert_months} mo` : "") },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Program Curriculum" sub="Tenure-based training pathway from Day 1 through Year 10+, plus annual recertifications" />
      {/* Pathway stepper */}
      <div className="flex shrink-0 items-stretch gap-0 overflow-x-auto border-b border-steel-200 bg-white px-3 py-2.5">
        {d.tiers.map((t, i) => {
          const ms = d.modules.filter((m) => m.tier_id === t.id);
          const on = t.id === tierId;
          return (
            <button
              key={t.id}
              onClick={() => { setTierId(t.id); setDept("ALL"); setActiveId(null); }}
              className={"relative flex min-w-[124px] flex-1 flex-col items-start border py-1.5 pr-3 pl-5 text-left first:rounded-l-[3px] first:pl-3 last:rounded-r-[3px] " + (on ? "z-10 border-ac-red bg-ac-red text-white" : "border-steel-300 bg-steel-50 hover:bg-white")}
              style={{ clipPath: i === d.tiers.length - 1 ? undefined : "polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%)", marginRight: -6 }}
            >
              <span className={"text-[10px] font-semibold tracking-wider uppercase " + (on ? "text-white/80" : "text-steel-500")}>{t.id === "ANNUAL" ? "Recurring" : t.min_months ? `${t.min_months / 12} yr+` : "0-90 days"}</span>
              <span className="text-[12.5px] font-semibold">{t.short_name}</span>
              <span className={"text-[10.5px] " + (on ? "text-white/80" : "text-steel-500")}>{ms.length} modules</span>
            </button>
          );
        })}
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-steel-200 bg-steel-50 px-4 py-3">
            <div className="flex items-start gap-6">
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold">{tier.name}</div>
                <p className="mt-1 max-w-[820px] text-[12px] leading-relaxed text-steel-700">{tier.description}</p>
              </div>
              <div className="w-[380px] shrink-0">
                <div className="text-[10.5px] font-semibold tracking-wider text-steel-500 uppercase">Tier goals</div>
                <ul className="mt-1 space-y-0.5 text-[12px]">
                  {tier.goals.map((g) => <li key={g} className="flex gap-1.5"><ShieldCheck size={13} className="mt-0.5 shrink-0 text-ac-red" />{g}</li>)}
                </ul>
              </div>
            </div>
          </div>
          <div className="flex h-9 shrink-0 items-center gap-1 border-b border-steel-200 bg-white px-3">
            <span className="mr-2 text-[11.5px] text-steel-500">Audience:</span>
            {["ALL", "PLANT", ...tierDepts].map((x) => (
              <button key={x} onClick={() => setDept(x)} className={"rounded-[3px] border px-2 py-0.5 text-[11.5px] " + (dept === x ? "border-ac-red bg-ac-red-50 font-semibold text-ac-red-700" : "border-steel-200 text-steel-600 hover:bg-steel-50")}>
                {x === "ALL" ? "All" : x === "PLANT" ? "Plant-wide" : deptName(x)}
              </button>
            ))}
            <span className="ml-auto flex items-center gap-2 text-[11.5px] text-steel-500">
              {mods.length} modules  |  {fmtNum(mods.filter((m) => m.duration_hours < 500).reduce((a, m) => a + Number(m.duration_hours), 0), 1)} hours
              {canManage && <button className="btn btn-primary !h-6" onClick={onAdd}>Add Module</button>}
            </span>
          </div>
          <DataGrid columns={cols} rows={mods} rowKey={(m) => m.id} activeKey={activeId} onActivate={(m) => setActiveId(m.id)} onOpen={canManage ? onEdit : undefined} />
        </div>
        <aside className="flex w-[340px] shrink-0 flex-col border-l border-steel-300 bg-steel-50">
          <div className="panel-title">Module Details</div>
          {mod ? (
            <div className="min-h-0 flex-1 overflow-auto">
              <div className="border-b border-steel-200 bg-white p-3">
                <div className="font-mono text-[12px] text-steel-500">{mod.code}</div>
                <div className="text-[14px] leading-snug font-semibold">{mod.title}</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="chip border-steel-300 bg-steel-50 text-steel-700">{mod.delivery}</span>
                  <span className="chip border-steel-300 bg-steel-50 text-steel-700">{mod.duration_hours} h</span>
                  {mod.required ? <span className="chip border-ac-red/40 bg-ac-red-50 text-ac-red-700">Required</span> : <span className="chip border-steel-300 bg-white text-steel-600">Optional</span>}
                  {mod.recert_months && <span className="chip border-amber-300 bg-amber-50 text-amber-800">Recert {mod.recert_months} mo</span>}
                </div>
              </div>
              <div className="p-3 text-[12px]">
                <p className="leading-relaxed text-steel-700" data-selectable>{mod.description}</p>
                <div className="mt-3 text-[10.5px] font-semibold tracking-wider text-steel-500 uppercase">Learning objectives</div>
                <ul className="mt-1 space-y-1">
                  {mod.objectives.map((o) => <li key={o} className="flex gap-1.5"><BadgeCheck size={13} className="mt-0.5 shrink-0 text-emerald-600" />{o}</li>)}
                </ul>
                <dl className="mt-3">
                  <div className="prop-row"><dt>Category</dt><dd><CatChip c={mod.category} /></dd></div>
                  <div className="prop-row"><dt>Audience</dt><dd>{deptName(mod.department_id)}</dd></div>
                  <div className="prop-row"><dt>Trainer</dt><dd>{mod.trainer_role ?? "-"}</dd></div>
                  <div className="prop-row"><dt>Assessment</dt><dd>{mod.assessment ?? "-"}</dd></div>
                  <div className="prop-row"><dt>Due</dt><dd>{tierId === "ANNUAL" ? "Every year on hire anniversary" : `${mod.due_days} days after tier start`}</dd></div>
                  {mod.reference && <div className="prop-row"><dt>Reference</dt><dd>{mod.reference}</dd></div>}
                </dl>
                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-steel-500">
                  <span>Assigned to {d.records.filter((r) => r.module_id === mod.id).length} employees  |  {d.records.filter((r) => r.module_id === mod.id && r.status === "Completed").length} completed</span>
                  <span className="flex gap-1.5">
                    {mod.delivery === "Online" && onTake && viewerId != null && d.records.some((r) => r.employee_id === viewerId && r.module_id === mod.id && r.effective_status !== "Completed" && r.effective_status !== "Waived") && (
                      <button className="btn btn-primary !h-6" onClick={() => onTake(mod)}>Take course</button>
                    )}
                    {canManage && <button className="btn !h-6" onClick={() => onEdit?.(mod)}><Pencil size={12} />Edit Module</button>}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-[12px] text-steel-500">Select a module to view objectives, assessment and delivery details.</div>
          )}
        </aside>
      </div>
    </div>
  );
}

// ================================================================= Roster
export function RosterView({
  d,
  activeId,
  onActivate,
  picked,
  onPick,
  onSignOff,
  onEdit,
  onAssign,
  onPrint,
  onOpenMatrix,
  initial,
  canManage,
  onAdd,
}: {
  onOpenMatrix: () => void;
  initial?: TrIntent;
  canManage?: boolean;
  onAdd?: () => void;
  d: TrainingData;
  activeId: number | null;
  onActivate: (id: number) => void;
  picked: EmployeeTraining[];
  onPick: (r: EmployeeTraining[]) => void;
  onSignOff: (r: EmployeeTraining[]) => void;
  onEdit: (e: Employee) => void;
  onAssign: (e: Employee) => void;
  onPrint: (e: Employee) => void;
}) {
  const app = useApp();
  const [q, setQ] = useState(initial?.q ?? "");
  const [dept, setDept] = useState(initial?.dept ?? "ALL");
  const [band, setBand] = useState(initial?.band ?? "ALL");
  const [openTiers, setOpenTiers] = useState<Set<string>>(new Set());
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return d.employees.filter(
      (e) =>
        (dept === "ALL" || e.department_id === dept) &&
        (band === "ALL" || tierBand(e.hire_date) === band) &&
        (!n || [e.first_name, e.last_name, e.emp_no, e.job_title].some((v) => v.toLowerCase().includes(n))),
    );
  }, [d.employees, q, dept, band]);

  const emp = d.employees.find((e) => e.id === activeId) ?? null;
  const recs = emp ? d.records.filter((r) => r.employee_id === emp.id) : [];
  const st = emp ? d.stats.get(emp.id) : undefined;
  const pickedIds = new Set(picked.map((p) => p.id));
  const empSkills = emp ? d.skills.filter((s) => s.employee_id === emp.id) : [];

  const cols: Column<Employee>[] = [
    { key: "emp_no", header: "Emp #", width: 64, mono: true },
    { key: "name", header: "Name", width: 170, value: (e) => e.last_name + e.first_name, render: (e) => <span className="font-medium">{e.last_name}, {e.first_name}{e.is_trainer && <GraduationCap size={13} className="ml-1.5 inline text-ac-red" />}</span> },
    { key: "department_id", header: "Dept", width: 62 },
    { key: "job_title", header: "Job Title", width: 180 },
    { key: "shift", header: "Shift", width: 64 },
    { key: "hire_date", header: "Hired", width: 86, render: (e) => fmtDate(e.hire_date) },
    { key: "tenure", header: "Tenure", width: 72, align: "right", value: (e) => -new Date(e.hire_date).getTime(), render: (e) => tenureLabel(e.hire_date) },
    { key: "band", header: "Tier", width: 136, value: (e) => tenureMonths(e.hire_date), render: (e) => tierBand(e.hire_date) },
    { key: "pct", header: "Complete", width: 120, value: (e) => d.stats.get(e.id)?.pct ?? 0, render: (e) => <ProgressBar pct={d.stats.get(e.id)?.pct ?? 0} /> },
    { key: "od", header: "Overdue", width: 70, align: "right", value: (e) => (d.stats.get(e.id)?.overdue ?? 0) + (d.stats.get(e.id)?.expired ?? 0), render: (e) => { const n = (d.stats.get(e.id)?.overdue ?? 0) + (d.stats.get(e.id)?.expired ?? 0); return n ? <span className="font-semibold text-ac-red">{n}</span> : <span className="text-steel-400">0</span>; } },
  ];

  const toggleRec = (r: EmployeeTraining) => onPick(pickedIds.has(r.id) ? picked.filter((p) => p.id !== r.id) : [...picked, r]);

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <ViewHeader title="Employee Roster" sub={canManage ? "Double-click a worker to edit them. Select training rows on the right to sign off." : "Select a worker to see their training plan."}>
          {canManage && <button className="btn btn-primary" onClick={onAdd}><UserPlus size={13} />Add Worker</button>}
        </ViewHeader>
        <div className="flex h-10 shrink-0 items-center gap-2 border-b border-steel-200 bg-white px-3">
          <div className="relative w-[240px]">
            <Search size={14} className="absolute top-1/2 left-2 -translate-y-1/2 text-steel-400" />
            <input className="input !pl-7" placeholder="Search name, emp #, title..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input !w-[170px]" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="ALL">All departments</option>
            {d.departments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <select className="input !w-[170px]" value={band} onChange={(e) => setBand(e.target.value)}>
            <option value="ALL">All tenure tiers</option>
            {BANDS.map((b) => <option key={b}>{b}</option>)}
          </select>
          <span className="ml-auto text-[11.5px] text-steel-500">{rows.length} employees</span>
        </div>
        <DataGrid columns={cols} rows={rows} rowKey={(e) => e.id} activeKey={activeId} onActivate={(e) => { onActivate(e.id); onPick([]); }} onOpen={canManage ? onEdit : undefined} defaultSort={{ key: "name", dir: "asc" }} emptyText="No workers yet. Use Add Worker to build the roster." />
      </div>

      <aside className="flex w-[460px] shrink-0 flex-col border-l border-steel-300 bg-steel-50">
        <div className="panel-title">Employee Profile</div>
        {emp ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="shrink-0 border-b border-steel-200 bg-white p-3">
              <div className="flex items-start gap-3">
                <div className="steel-texture flex h-12 w-12 shrink-0 items-center justify-center rounded-[3px] text-[16px] font-semibold text-white">{initials(emp)}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold">{emp.first_name} {emp.last_name}</div>
                  <div className="text-[12px] text-steel-600">{emp.job_title}  |  {d.departments.find((x) => x.id === emp.department_id)?.name}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <span className="chip border-steel-300 bg-steel-50 text-steel-700">#{emp.emp_no}</span>
                    <span className="chip border-steel-300 bg-steel-50 text-steel-700">{emp.shift} shift</span>
                    <span className="chip border-ac-red/30 bg-ac-red-50 text-ac-red-700">{tierBand(emp.hire_date)}</span>
                    {emp.is_trainer && <span className="chip border-emerald-300 bg-emerald-50 text-emerald-800">Certified Trainer</span>}
                  </div>
                </div>
                <div className="flex gap-1">
                  {canManage && <button className="btn !h-6 !px-1.5" title="Edit worker" onClick={() => onEdit(emp)}><Pencil size={13} /></button>}
                  <button className="btn !h-6 !px-1.5" title="Print training record" onClick={() => onPrint(emp)}><Printer size={13} /></button>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center">
                <Mini k="Hired" v={fmtDate(emp.hire_date)} />
                <Mini k="Tenure" v={tenureLabel(emp.hire_date)} />
                <Mini k="Complete" v={`${st?.pct ?? 0}%`} />
                <Mini k="Overdue" v={String((st?.overdue ?? 0) + (st?.expired ?? 0))} red={!!((st?.overdue ?? 0) + (st?.expired ?? 0))} />
              </div>
              {empSkills.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {empSkills.map((s) => {
                    const w = d.workstations.find((x) => x.id === s.workstation_id);
                    return (
                      <button key={s.workstation_id} onClick={onOpenMatrix} className="inline-flex items-center gap-1 rounded-[3px] border border-steel-200 bg-steel-50 px-1.5 py-0.5 text-[11px] hover:border-steel-400 hover:bg-white" title={`${w?.name} - open Skills Matrix`}>
                        <IluoGlyph level={s.level} size={12} />{w?.code.split("-")[1]}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="flex h-9 shrink-0 items-center gap-2 border-b border-steel-200 bg-steel-50 px-3">
              <span className="text-[11.5px] font-semibold text-steel-600">Training Plan</span>
              <span className="text-[11px] text-steel-500">{recs.length} modules</span>
              <div className="ml-auto flex gap-1.5">
                {canManage && <button className="btn !h-6" onClick={() => onAssign(emp)}>Assign...</button>}
                <button
                  className={"btn btn-primary !h-6 " + (picked.length ? "" : "opacity-50")}
                  onClick={() => (picked.length ? onSignOff(picked) : app.toast("info", "Tick one or more open modules in the training plan below, then click Sign Off."))}
                >
                  <BadgeCheck size={13} />Sign Off ({picked.length})
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              {d.tiers.map((t) => {
                const tr = recs.filter((r) => r.tier_id === t.id).sort((a, b) => a.module_code.localeCompare(b.module_code));
                if (!tr.length) return null;
                const dn = tr.filter((r) => r.effective_status === "Completed" || r.effective_status === "Waived").length;
                const isOpen = openTiers.has(t.id) || tr.some((r) => r.effective_status !== "Completed" && r.effective_status !== "Waived");
                return (
                  <div key={t.id} className="border-b border-steel-200">
                    <button
                      className="flex h-8 w-full items-center gap-2 bg-white px-3 text-left text-[12px] hover:bg-steel-50"
                      onClick={() => { const n = new Set(openTiers); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); setOpenTiers(n); }}
                    >
                      <span className="w-3 text-steel-400">{isOpen ? "-" : "+"}</span>
                      <span className="flex-1 font-semibold">{t.name}</span>
                      <span className="w-[110px]"><ProgressBar pct={Math.round((dn / tr.length) * 100)} /></span>
                    </button>
                    {isOpen &&
                      tr.map((r) => {
                        const closed = r.effective_status === "Completed" || r.effective_status === "Waived";
                        return (
                          <label
                            key={r.id}
                            title={closed ? `Completed ${fmtDate(r.completed_on)}${r.trainer ? ` - signed off by ${r.trainer}` : ""}` : "Tick to select for sign-off"}
                            onClick={(e) => {
                              if (closed) {
                                e.preventDefault();
                                app.toast("info", `${r.module_code} was completed ${fmtDate(r.completed_on)}${r.trainer ? ` (trainer: ${r.trainer})` : ""}. Use Assign... to schedule a refresher.`);
                              }
                            }}
                            className={"flex min-h-[30px] cursor-pointer items-center gap-2 border-t border-steel-100 px-3 py-1 text-[12px] " + (pickedIds.has(r.id) ? "bg-ac-red-50" : "bg-white hover:bg-steel-50")}
                          >
                            <input type="checkbox" className={"accent-ac-red " + (closed ? "opacity-40" : "")} checked={closed || pickedIds.has(r.id)} readOnly={closed} onChange={() => !closed && toggleRec(r)} />
                            <span className="w-[62px] shrink-0 font-mono text-[11px] text-steel-500">{r.module_code}</span>
                            <span className="min-w-0 flex-1 truncate" title={r.module_title}>{r.module_title}</span>
                            <span className="w-[70px] shrink-0 text-right text-[11px] text-steel-500">{closed ? fmtDate(r.completed_on) : fmtDate(r.due_on)}</span>
                            <span className="w-[76px] shrink-0 text-right"><TStatus s={r.effective_status} /></span>
                          </label>
                        );
                      })}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-6 text-center text-[12px] text-steel-500">Select an employee to view their training plan, ILUO skills and history.</div>
        )}
      </aside>
    </div>
  );
}

const Mini = ({ k, v, red }: { k: string; v: string; red?: boolean }) => (
  <div className="rounded-[3px] border border-steel-200 bg-steel-50 py-1">
    <div className="text-[10px] text-steel-500 uppercase">{k}</div>
    <div className={"text-[12.5px] font-semibold " + (red ? "text-ac-red" : "")}>{v}</div>
  </div>
);

// ================================================================= ILUO matrix
const ILUO = ["-", "I", "L", "U", "O"];
const ILUO_DESC = ["Not trained", "I - In training", "L - Operates with supervision", "U - Fully qualified", "O - Can train others"];

export function IluoGlyph({ level, size = 18 }: { level: number; size?: number }) {
  const s = size, p = 2, c = level >= 3 ? "#15803d" : level >= 1 ? "#be0d3e" : "#c9cfd5";
  return (
    <svg width={s} height={s} viewBox="0 0 20 20" aria-label={ILUO[level]}>
      <rect x={p} y={p} width={20 - 2 * p} height={20 - 2 * p} fill={level === 4 ? "#15803d" : "none"} stroke="#dfe3e7" strokeWidth={1} />
      {level >= 1 && <line x1={p} y1={p} x2={p} y2={20 - p} stroke={c} strokeWidth={3} />}
      {level >= 2 && <line x1={p} y1={20 - p} x2={20 - p} y2={20 - p} stroke={c} strokeWidth={3} />}
      {level >= 3 && <line x1={20 - p} y1={20 - p} x2={20 - p} y2={p} stroke={c} strokeWidth={3} />}
      {level >= 4 && <line x1={20 - p} y1={p} x2={p} y2={p} stroke={c} strokeWidth={3} />}
    </svg>
  );
}

export function MatrixView({ d, onChanged, canWrite = true }: { d: TrainingData; onChanged: (s: SkillRating[]) => void; canWrite?: boolean }) {
  const app = useApp();
  const [dept, setDept] = useState(d.departments[0]?.id ?? "CLAD");
  const ws = d.workstations.filter((w) => w.department_id === dept);
  const emps = d.employees.filter((e) => e.department_id === dept && e.status === "Active").sort((a, b) => a.hire_date.localeCompare(b.hire_date));
  const lvl = (e: number, w: number) => d.skills.find((s) => s.employee_id === e && s.workstation_id === w)?.level ?? 0;

  async function setLevel(e: Employee, wId: number, level: number) {
    if (!canWrite) return app.toast("info", "Sign in to change records. Guest access is view only.");
    const rec = { employee_id: e.id, workstation_id: wId, level, rated_on: today(), rated_by: app.user };
    const next = [...d.skills.filter((s) => !(s.employee_id === e.id && s.workstation_id === wId)), rec];
    onChanged(next);
    const { error } = await supabase.from("skill_ratings").upsert(rec);
    if (error) app.toast("error", error.message);
    else app.setStatus(`${e.first_name} ${e.last_name}: ${d.workstations.find((w) => w.id === wId)?.name} set to ${ILUO_DESC[level]}`);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Skills Matrix (ILUO)" sub="Click a cell to raise the skill level, right-click to lower it. Stations with fewer than 2 qualified operators are flagged.">
        <div className="flex items-center gap-3 text-[11px] text-steel-600">
          {ILUO_DESC.map((x, i) => <span key={x} className="flex items-center gap-1"><IluoGlyph level={i} size={14} />{x.split(" - ")[0]}</span>)}
        </div>
      </ViewHeader>
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-steel-200 bg-white px-3">
        {d.departments.map((x) => (
          <button key={x.id} onClick={() => setDept(x.id)} className={"rounded-[3px] border px-2.5 py-0.5 text-[12px] " + (dept === x.id ? "border-ac-red bg-ac-red-50 font-semibold text-ac-red-700" : "border-steel-200 text-steel-600 hover:bg-steel-50")}>
            {x.name}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-white">
        <table className="border-separate border-spacing-0 text-[12px]">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-20 h-[158px] w-[220px] border-r border-b border-steel-300 bg-steel-100 px-3 text-left align-bottom text-[11.5px] font-semibold text-steel-700">
                Employee
                <div className="pb-2 text-[10.5px] font-normal text-steel-500">ordered by seniority</div>
              </th>
              <th className="sticky top-0 z-10 w-[64px] border-r border-b border-steel-300 bg-steel-100 px-2 align-bottom text-[11px] font-semibold text-steel-600"><div className="pb-2">Tenure</div></th>
              {ws.map((w) => (
                <th key={w.id} className="sticky top-0 z-10 w-[64px] border-r border-b border-steel-300 bg-steel-100 align-bottom">
                  <div className="mx-auto flex h-[150px] w-[64px] items-end justify-center pb-2" title={w.name}>
                    <span className="rotate-180 text-left text-[11px] leading-tight font-semibold text-steel-700 [writing-mode:vertical-rl]">{w.name}</span>
                  </div>
                </th>
              ))}
              <th className="sticky top-0 z-10 w-[90px] border-b border-steel-300 bg-steel-100 px-2 align-bottom text-[11px] font-semibold text-steel-600"><div className="pb-2">Qualified</div></th>
            </tr>
          </thead>
          <tbody>
            {emps.map((e) => {
              const q = ws.filter((w) => lvl(e.id, w.id) >= 3).length;
              return (
                <tr key={e.id} className="hover:bg-steel-50">
                  <td className="sticky left-0 z-10 h-8 border-r border-b border-steel-200 bg-white px-3 whitespace-nowrap">
                    <span className="font-medium">{e.last_name}, {e.first_name}</span>
                    {e.is_trainer && <GraduationCap size={12} className="ml-1 inline text-ac-red" />}
                    {daysSince(e.hire_date) <= 90 && <span className="chip ml-1.5 border-amber-300 bg-amber-50 text-amber-800">NEW</span>}
                  </td>
                  <td className="border-r border-b border-steel-200 px-2 text-center text-steel-600">{tenureLabel(e.hire_date)}</td>
                  {ws.map((w) => {
                    const l = lvl(e.id, w.id);
                    return (
                      <td
                        key={w.id}
                        title={`${w.name}: ${ILUO_DESC[l]}`}
                        className="cursor-pointer border-r border-b border-steel-200 text-center hover:bg-ac-red-50"
                        onClick={() => setLevel(e, w.id, (l + 1) % 5)}
                        onContextMenu={(ev) => { ev.preventDefault(); setLevel(e, w.id, Math.max(0, l - 1)); }}
                      >
                        <span className="inline-flex items-center justify-center"><IluoGlyph level={l} /></span>
                      </td>
                    );
                  })}
                  <td className="border-b border-steel-200 px-2 text-center font-semibold">{q} / {ws.length}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td className="sticky left-0 z-10 h-9 border-r border-t-2 border-steel-300 bg-steel-100 px-3 font-semibold">Qualified (U/O)</td>
              <td className="border-r border-t-2 border-steel-300 bg-steel-100" />
              {ws.map((w) => {
                const n = emps.filter((e) => lvl(e.id, w.id) >= 3).length;
                const risk = n < 2;
                return (
                  <td key={w.id} className={"border-r border-t-2 border-steel-300 text-center font-semibold " + (risk ? "bg-ac-red-50 text-ac-red" : "bg-emerald-50 text-emerald-800")} title={risk ? "Coverage risk: fewer than 2 qualified operators" : ""}>
                    {n}{risk && <AlertTriangle size={11} className="ml-0.5 inline" />}
                  </td>
                );
              })}
              <td className="border-t-2 border-steel-300 bg-steel-100" />
            </tr>
            <tr>
              <td className="sticky left-0 z-10 h-8 border-r border-steel-300 bg-steel-100 px-3 text-steel-600">Trainers (O)</td>
              <td className="border-r border-steel-300 bg-steel-100" />
              {ws.map((w) => <td key={w.id} className="border-r border-steel-300 bg-steel-100 text-center text-steel-700">{emps.filter((e) => lvl(e.id, w.id) === 4).length}</td>)}
              <td className="bg-steel-100" />
            </tr>
          </tfoot>
        </table>
        {!emps.length && <div className="p-8 text-center text-steel-500">No active employees in this department.</div>}
      </div>
    </div>
  );
}

// ================================================================= Compliance
export type CTab = "overdue" | "due30" | "expiring" | "expired" | "open";
export function ComplianceView({ d, picked, onPick, onSignOff, initial }: { d: TrainingData; picked: EmployeeTraining[]; onPick: (r: EmployeeTraining[]) => void; onSignOff: (r: EmployeeTraining[]) => void; initial?: TrIntent }) {
  const app = useApp();
  const [tab, setTab] = useState<CTab>(initial?.tab ?? "overdue");
  const [dept, setDept] = useState(initial?.dept ?? "ALL");
  const [q, setQ] = useState(initial?.q ?? "");
  const [activeId, setActiveId] = useState<number | null>(null);
  const t = today(), in30 = addDays(t, 30), in60 = addDays(t, 60);

  const sets: Record<CTab, (r: EmployeeTraining) => boolean> = {
    overdue: (r) => r.effective_status === "Overdue",
    due30: (r) => (r.effective_status === "Assigned" || r.effective_status === "In Progress") && !!r.due_on && r.due_on >= t && r.due_on <= in30,
    expiring: (r) => r.effective_status === "Completed" && !!r.expires_on && r.expires_on >= t && r.expires_on <= in60,
    expired: (r) => r.effective_status === "Expired",
    open: (r) => r.effective_status !== "Completed" && r.effective_status !== "Waived",
  };
  const counts = Object.fromEntries((Object.keys(sets) as CTab[]).map((k) => [k, d.records.filter(sets[k]).length])) as Record<CTab, number>;
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return d.records.filter(
      (r) => sets[tab](r) && (dept === "ALL" || r.department_id === dept) && (!n || [r.first_name, r.last_name, r.module_code, r.module_title, r.emp_no].some((v) => v.toLowerCase().includes(n))),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.records, tab, dept, q]);

  const selected = new Set<number | string>(picked.map((p) => p.id));
  const cols: Column<EmployeeTraining>[] = [
    { key: "emp", header: "Employee", width: 170, value: (r) => r.last_name + r.first_name, render: (r) => <span className="font-medium">{r.last_name}, {r.first_name}</span> },
    { key: "department_id", header: "Dept", width: 58 },
    { key: "shift", header: "Shift", width: 60 },
    { key: "tier_name", header: "Tier", width: 120, value: (r) => r.tier_sort, render: (r) => d.tiers.find((x) => x.id === r.tier_id)?.short_name },
    { key: "module_code", header: "Code", width: 76, mono: true },
    { key: "module_title", header: "Module", width: 320 },
    { key: "category", header: "Category", width: 150, render: (r) => <CatChip c={r.category} /> },
    { key: "due_on", header: tab === "expiring" || tab === "expired" ? "Expires" : "Due", width: 90, value: (r) => (tab === "expiring" || tab === "expired" ? r.expires_on : r.due_on), render: (r) => fmtDate(tab === "expiring" || tab === "expired" ? r.expires_on : r.due_on) },
    { key: "late", header: "Days", width: 60, align: "right", value: (r) => daysSince((tab === "expiring" || tab === "expired" ? r.expires_on : r.due_on) ?? t), render: (r) => { const n = daysSince((tab === "expiring" || tab === "expired" ? r.expires_on : r.due_on) ?? t); return <span className={n > 0 ? "font-semibold text-ac-red" : "text-steel-600"}>{n > 0 ? `+${n}` : n}</span>; } },
    { key: "effective_status", header: "Status", width: 90, render: (r) => <TStatus s={r.effective_status} /> },
  ];

  const TABS: [CTab, string][] = [["overdue", "Overdue"], ["due30", "Due in 30 days"], ["expiring", "Expiring in 60 days"], ["expired", "Expired"], ["open", "All open"]];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Due & Expiring Training" sub="Select several employees for the same module to sign off a whole classroom session at once">
        <button
          className={"btn btn-primary " + (picked.length ? "" : "opacity-50")}
          onClick={() => (picked.length ? onSignOff(picked) : app.toast("info", "Tick the checkboxes next to the records you want to sign off, then click Sign Off Selected."))}
        >
          <BadgeCheck size={13} />Sign Off Selected ({picked.length})
        </button>
      </ViewHeader>
      <div className="flex h-9 shrink-0 items-end gap-0.5 border-b border-steel-300 bg-steel-50 px-3">
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => { setTab(k); onPick([]); }} className={"flex h-8 items-center gap-1.5 rounded-t-[3px] border border-b-0 px-3 text-[12px] " + (tab === k ? "-mb-px border-steel-300 bg-white font-semibold" : "border-transparent text-steel-600 hover:bg-steel-100")}>
            {label}
            <span className={"rounded-[3px] px-1 text-[10.5px] " + (k === "overdue" || k === "expired" ? (counts[k] ? "bg-ac-red text-white" : "bg-steel-200") : "bg-steel-200 text-steel-700")}>{counts[k]}</span>
          </button>
        ))}
      </div>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-steel-200 bg-white px-3">
        <div className="relative w-[260px]">
          <Search size={14} className="absolute top-1/2 left-2 -translate-y-1/2 text-steel-400" />
          <input className="input !pl-7" placeholder="Search employee or module..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !w-[180px]" value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="ALL">All departments</option>
          {d.departments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <span className="ml-auto text-[11.5px] text-steel-500">{rows.length} records</span>
      </div>
      <DataGrid
        columns={cols}
        rows={rows}
        rowKey={(r) => r.id}
        selectable
        selected={selected}
        onSelectedChange={(s) => onPick(d.records.filter((r) => s.has(r.id)))}
        activeKey={activeId}
        onActivate={(r) => setActiveId(r.id)}
        onOpen={(r) => onSignOff([r])}
        defaultSort={{ key: "due_on", dir: "asc" }}
        emptyText="Nothing in this list. Training is up to date."
      />
    </div>
  );
}

// ================================================================= Guide + planner
export function GuideView({ d }: { d: TrainingData }) {
  const app = useApp();
  const [sec, setSec] = useState<string>("planner");
  const section = GUIDE.find((g) => g.id === sec);

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex w-[270px] shrink-0 flex-col border-r border-steel-200 bg-steel-50">
        <div className="panel-title">Program Rollout Guide</div>
        <div className="flex flex-col gap-px p-1.5">
          <button className="nav-item !h-auto flex-col !items-start py-1.5" data-active={sec === "planner"} onClick={() => setSec("planner")}>
            <span className="flex items-center gap-1.5"><Users size={14} className="text-ac-red" />New-Hire Cohort Planner</span>
            <span className="text-[11px] font-normal text-steel-500">Size trainers and schedule for a hiring wave</span>
          </button>
          {GUIDE.map((g) => (
            <button key={g.id} className="nav-item !h-auto flex-col !items-start py-1.5" data-active={sec === g.id} onClick={() => setSec(g.id)}>
              <span>{g.title}</span>
              <span className="text-[11px] font-normal text-steel-500">{g.summary}</span>
            </button>
          ))}
          <button className="nav-item !h-auto flex-col !items-start py-1.5" data-active={sec === "research"} onClick={() => setSec("research")}>
            <span className="flex items-center gap-1.5"><BookOpen size={14} />Research Basis</span>
            <span className="text-[11px] font-normal text-steel-500">What the program is built on</span>
          </button>
        </div>
      </div>
      <div className="min-w-0 flex-1 overflow-auto bg-steel-100">
        {sec === "planner" && <CohortPlanner d={d} />}
        {section && (
          <div className="mx-auto max-w-[980px] p-5">
            <div className="rounded-[3px] border border-steel-300 bg-white">
              <div className="border-b-[3px] border-ac-red px-5 py-3">
                <div className="text-[16px] font-semibold">{section.title}</div>
                <div className="text-[12px] text-steel-500">{section.summary}</div>
              </div>
              <div className="space-y-3 px-5 py-4 text-[12.5px] leading-relaxed text-steel-800" data-selectable>
                {section.blocks.map((b, i) =>
                  b.type === "p" ? <p key={i}>{b.text}</p>
                  : b.type === "callout" ? <div key={i} className="rounded-[3px] border-l-4 border-ac-red bg-ac-red-50 px-3 py-2 text-ac-red-700">{b.text}</div>
                  : b.type === "list" ? <ul key={i} className="space-y-1.5">{b.items.map((x) => <li key={x} className="flex gap-2"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-ac-red" />{x}</li>)}</ul>
                  : (
                    <table key={i} className="w-full border-collapse text-[12px]">
                      <thead><tr>{b.head.map((h) => <th key={h} className="border border-steel-300 bg-steel-100 px-2 py-1.5 text-left text-[11px] font-semibold">{h}</th>)}</tr></thead>
                      <tbody>{b.rows.map((r, j) => <tr key={j} className="even:bg-steel-50">{r.map((c, k) => <td key={k} className={"border border-steel-200 px-2 py-1.5 align-top " + (k === 0 ? "font-semibold" : "")}>{c}</td>)}</tr>)}</tbody>
                    </table>
                  ),
                )}
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <button
                className="btn"
                onClick={() =>
                  printReport({
                    title: "Training Program Rollout Guide",
                    subtitle: "All-Clad Metalcrafters - Training & Development",
                    user: app.user,
                    sections: [],
                    html: GUIDE.map((g) => `<h3>${g.title}</h3>` + g.blocks.map((b) => b.type === "p" || b.type === "callout" ? `<p>${b.text}</p>` : b.type === "list" ? `<ul>${b.items.map((x) => `<li>${x}</li>`).join("")}</ul>` : `<table><thead><tr>${b.head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`).join("")).join(""),
                  })
                }
              >
                <Printer size={13} />Print full guide
              </button>
            </div>
          </div>
        )}
        {sec === "research" && (
          <div className="mx-auto max-w-[980px] p-5">
            <div className="rounded-[3px] border border-steel-300 bg-white">
              <div className="border-b-[3px] border-ac-red px-5 py-3">
                <div className="text-[16px] font-semibold">Research Basis</div>
                <div className="text-[12px] text-steel-500">Public information about All-Clad Canonsburg and Groupe SEB used to design this program</div>
              </div>
              <table className="w-full border-collapse text-[12px]">
                <tbody>
                  {RESEARCH_BASIS.map((r) => (
                    <tr key={r.finding} className="border-b border-steel-100 align-top">
                      <td className="w-[230px] px-5 py-2.5 font-semibold text-steel-700">{r.source}</td>
                      <td className="py-2.5 pr-5 leading-relaxed" data-selectable>{r.finding}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CohortPlanner({ d }: { d: TrainingData }) {
  const app = useApp();
  const nextMonday = () => {
    const x = new Date();
    x.setDate(x.getDate() + ((8 - x.getDay()) % 7 || 7));
    return x.toISOString().slice(0, 10);
  };
  const [start, setStart] = useState(nextMonday());
  const [classSize, setClassSize] = useState(12);
  const [ratio, setRatio] = useState(2);
  const [hires, setHires] = useState<Record<string, number>>(() => Object.fromEntries(d.departments.map((x) => [x.id, x.id === "CLAD" ? 6 : x.id === "FORM" || x.id === "FIN" ? 4 : x.id === "INLN" ? 3 : 0])));

  const total = Object.values(hires).reduce((a, b) => a + (b || 0), 0);
  const cohorts = Math.ceil(total / Math.max(1, classSize));
  const rows = d.departments.map((x) => {
    const n = hires[x.id] || 0;
    const avail = d.employees.filter((e) => e.department_id === x.id && e.is_trainer && e.status === "Active").length;
    const traineesNow = d.employees.filter((e) => e.department_id === x.id && daysSince(e.hire_date) <= 90).length;
    const need = Math.ceil((n + traineesNow) / Math.max(1, ratio));
    return { id: x.id, name: x.name, n, avail, traineesNow, need, gap: Math.max(0, need - avail) };
  });
  const gap = rows.reduce((a, r) => a + r.gap, 0);
  const candidates = d.employees.filter((e) => !e.is_trainer && e.status === "Active" && tenureMonths(e.hire_date) >= 24 && (hires[e.department_id] || 0) > 0);

  const schedule: [string, string, string, string][] = [
    ["Day 1", start, "HR orientation, USW overview, plant tour, PPE, EAP, HazCom, hearing baseline", "HR + Safety (classroom)"],
    ["Days 2-3", addDays(start, 1), "LOTO affected, guarding, ergonomics & sheet handling, Cr(VI), forklift/crane awareness", "Safety Coordinator (classroom)"],
    ["Days 4-5", addDays(start, 3), "5S, shift huddle / AIC, quality basics & red-tag, buddy kickoff, floor shadowing", "OPS + Quality + Buddy"],
    ["Week 2", addDays(start, 7), "Station 1 OJT begins (TWI 4-step), trainer ratio applied", "Certified OJT Trainers"],
    ["Day 30", addDays(start, 29), "30-day check-in: ILUO progress, safety observation, attendance", "Supervisor + Buddy"],
    ["Day 60", addDays(start, 59), "60-day review: ILUO L on all primary stations", "Supervisor"],
    ["Day 90", addDays(start, 89), "Qualification sign-off (ILUO U), end of probation", "Manager + Trainer + Steward"],
    ["Year 1", addDays(start, 364), "Year 1 tier unlocks: cross-training, SPC, 5-Why, Kaizen", "Supervisor"],
  ];

  return (
    <div className="mx-auto max-w-[1100px] p-5">
      <div className="rounded-[3px] border border-steel-300 bg-white">
        <div className="flex items-center border-b-[3px] border-ac-red px-5 py-3">
          <div>
            <div className="text-[16px] font-semibold">New-Hire Cohort Planner</div>
            <div className="text-[12px] text-steel-500">Plan a hiring wave: classroom cohorts, floor-trainer capacity and the 90-day schedule</div>
          </div>
          <button
            className="btn ml-auto"
            onClick={() =>
              printReport({
                title: "New-Hire Cohort Plan",
                subtitle: `Start ${fmtDate(start)}  |  ${total} new hires  |  ${cohorts} classroom cohort(s)`,
                user: app.user,
                summary: [["New hires", String(total)], ["Cohorts", String(cohorts)], ["Trainer gap", String(gap)], ["Ratio", `1:${ratio}`]],
                sections: [
                  { heading: "Trainer capacity by department", columns: [{ header: "Department", key: "name" }, { header: "New hires", key: "n", align: "right" }, { header: "Current trainees", key: "traineesNow", align: "right" }, { header: "Trainers needed", key: "need", align: "right" }, { header: "Certified available", key: "avail", align: "right" }, { header: "Gap", key: "gap", align: "right" }], rows: rows.filter((r) => r.n) },
                  { heading: "Cohort schedule", columns: [{ header: "Milestone", key: "m" }, { header: "Date", key: "d" }, { header: "Activities", key: "a" }, { header: "Owner", key: "o" }], rows: schedule.map(([m, dt, a, o]) => ({ m, d: fmtDate(dt), a, o })) },
                ],
              })
            }
          >
            <Printer size={13} />Print plan
          </button>
        </div>
        <div className="grid grid-cols-[300px_1fr] gap-5 p-5">
          <div className="space-y-3">
            <Field label="Cohort start date (Monday of daylight week)"><input type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Max classroom size"><input type="number" min={1} className="input" value={classSize} onChange={(e) => setClassSize(Number(e.target.value))} /></Field>
              <Field label="Trainees per trainer"><input type="number" min={1} className="input" value={ratio} onChange={(e) => setRatio(Number(e.target.value))} /></Field>
            </div>
            <div>
              <span className="field-label">New hires by department</span>
              <div className="rounded-[3px] border border-steel-200">
                {d.departments.map((x) => (
                  <div key={x.id} className="flex items-center gap-2 border-b border-steel-100 px-2 py-1 last:border-b-0">
                    <span className="flex-1 text-[12px]">{x.name}</span>
                    <input type="number" min={0} className="input !h-6 !w-16 text-right" value={hires[x.id] ?? 0} onChange={(e) => setHires({ ...hires, [x.id]: Math.max(0, Number(e.target.value)) })} />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="min-w-0">
            <div className="grid grid-cols-4 gap-2.5">
              <Kpi label="New hires" value={String(total)} />
              <Kpi label="Classroom cohorts" value={String(cohorts)} sub={`max ${classSize} per class`} />
              <Kpi label="Trainers needed" value={String(rows.reduce((a, r) => a + (r.n ? r.need : 0), 0))} sub={`1 trainer : ${ratio} trainees`} />
              <Kpi label="Trainer gap" value={String(gap)} tone={gap ? "red" : "green"} sub={gap ? "certify more trainers" : "capacity OK"} />
            </div>
            <table className="mt-3 w-full border-collapse text-[12px]">
              <thead>
                <tr className="bg-steel-100 text-[11px]">
                  {["Department", "New hires", "In training now", "Trainers needed", "Certified available", "Gap"].map((h, i) => <th key={h} className={"border border-steel-300 px-2 py-1.5 font-semibold " + (i ? "text-right" : "text-left")}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.filter((r) => r.n).map((r) => (
                  <tr key={r.id}>
                    <td className="border border-steel-200 px-2 py-1">{r.name}</td>
                    <td className="border border-steel-200 px-2 py-1 text-right">{r.n}</td>
                    <td className="border border-steel-200 px-2 py-1 text-right">{r.traineesNow}</td>
                    <td className="border border-steel-200 px-2 py-1 text-right">{r.need}</td>
                    <td className="border border-steel-200 px-2 py-1 text-right">{r.avail}</td>
                    <td className={"border border-steel-200 px-2 py-1 text-right font-semibold " + (r.gap ? "bg-ac-red-50 text-ac-red" : "text-emerald-700")}>{r.gap || "OK"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {gap > 0 && (
              <div className="mt-3 rounded-[3px] border border-amber-300 bg-amber-50 p-3 text-[12px] text-amber-900">
                <div className="flex items-center gap-1.5 font-semibold"><AlertTriangle size={14} />Recommended trainer candidates (2+ years tenure, not yet certified)</div>
                <div className="mt-1">Schedule <b>Y3-401 Train-the-Trainer (TWI Job Instruction)</b> before the cohort reaches Week 2:</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {candidates.slice(0, 12).map((e) => <span key={e.id} className="chip border-amber-300 bg-white text-amber-900">{e.first_name} {e.last_name} ({e.department_id}, {tenureLabel(e.hire_date)})</span>)}
                  {!candidates.length && <span>No eligible candidates in the selected departments. Consider cross-department trainers.</span>}
                </div>
              </div>
            )}
            <div className="mt-4 text-[11px] font-semibold tracking-wider text-steel-500 uppercase">90-day cohort schedule</div>
            <table className="mt-1.5 w-full border-collapse text-[12px]">
              <tbody>
                {schedule.map(([m, dt, a, o]) => (
                  <tr key={m} className="align-top">
                    <td className="w-[80px] border border-steel-200 bg-steel-50 px-2 py-1.5 font-semibold">{m}</td>
                    <td className="w-[92px] border border-steel-200 px-2 py-1.5"><Clock size={11} className="mr-1 inline text-steel-400" />{fmtDate(dt)}</td>
                    <td className="border border-steel-200 px-2 py-1.5">{a}</td>
                    <td className="w-[190px] border border-steel-200 px-2 py-1.5 text-steel-600">{o}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
