"use client";

import {
  BadgeCheck,
  BookOpen,
  BookPlus,
  CalendarClock,
  FileSpreadsheet,
  Grid3x3,
  LayoutDashboard,
  Building2,
  ListChecks,
  Map as MapIcon,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  UserPlus,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/AuthGate";
import { ModuleDialog, OrgDialog } from "@/components/catalog/dialogs";
import { useApp } from "@/components/shell/AppContext";
import { Ribbon, RibbonButton, RibbonGroup } from "@/components/shell/Ribbon";
import { fetchAll, supabase } from "@/lib/supabase";
import { downloadCsv, fmtDate, tenureLabel, tierBand } from "@/lib/format";
import { printReport } from "@/lib/print";
import type { Department, Employee, EmployeeTraining, SkillRating, Tier, TrainingModule as Mod, Workstation } from "@/lib/types";
import { CoursePlayer } from "./CoursePlayer";
import { AssignModuleDialog, EmployeeDialog, RecordProgressDialog, SignOffDialog, TempPasswordDialog } from "./dialogs";
import { MyProgressView } from "./MyProgress";
import { ComplianceView, CurriculumView, DashboardView, GuideView, MatrixView, RosterView, type PasswordReset, type TrIntent } from "./views";

export type TrView = "dashboard" | "curriculum" | "roster" | "matrix" | "compliance" | "guide";

export type EmpStats = { total: number; done: number; overdue: number; expired: number; open: number; pct: number };

export type TrainingData = {
  tiers: Tier[];
  modules: Mod[];
  departments: Department[];
  workstations: Workstation[];
  employees: Employee[];
  records: EmployeeTraining[];
  skills: SkillRating[];
  stats: Map<number, EmpStats>;
  trainers: string[];
};

type DialogState =
  | { k: "employee"; employee?: Employee }
  | { k: "signoff"; rows: EmployeeTraining[] }
  | { k: "assign"; employee: Employee }
  | { k: "org" }
  | { k: "module"; module?: Mod }
  | { k: "course"; module: Mod }
  | { k: "record"; employee: Employee }
  | { k: "temp"; reset: PasswordReset }
  | null;

export function TrainingModule({ active }: { active: boolean }) {
  const app = useApp();
  const auth = useAuth();
  const [view, setView] = useState<TrView>("dashboard");
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [modules, setModules] = useState<Mod[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [workstations, setWorkstations] = useState<Workstation[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<EmployeeTraining[]>([]);
  const [skills, setSkills] = useState<SkillRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [activeEmpId, setActiveEmpId] = useState<number | null>(null);
  const [pickedRecords, setPickedRecords] = useState<EmployeeTraining[]>([]);
  const [intent, setIntent] = useState<TrIntent & { n: number }>({ n: 0 });
  const [resets, setResets] = useState<PasswordReset[]>([]);

  const go = (v: TrView, o: TrIntent = {}) => {
    if (!auth.can(`training.${v}`)) {
      app.toast("info", "Your role does not include that section.");
      return;
    }
    setIntent((p) => ({ ...o, n: p.n + 1 }));
    setView(v);
  };

  const load = useCallback(async () => {
    setLoading(true);
    app.setStatus("Loading...");
    const [t, m, d, w, e, r, s] = await Promise.all([
      supabase.from("training_tiers").select("*").order("sort"),
      supabase.from("training_modules").select("*").order("sort"),
      supabase.from("departments").select("*").order("sort"),
      supabase.from("workstations").select("*").order("sort"),
      supabase.from("employees").select("*").order("last_name"),
      fetchAll<EmployeeTraining>((a, b) => supabase.from("v_employee_training").select("*").order("id").range(a, b)),
      fetchAll<SkillRating>((a, b) => supabase.from("skill_ratings").select("*").range(a, b)),
    ]);
    const err = t.error || m.error || d.error || w.error || e.error || r.error || s.error;
    if (err) {
      app.toast("error", "Database error: " + err.message);
      app.setOnline(false);
    } else {
      setTiers(t.data as Tier[]);
      setModules(m.data as Mod[]);
      setDepartments(d.data as Department[]);
      setWorkstations(w.data as Workstation[]);
      setEmployees(e.data as Employee[]);
      setRecords(r.data);
      setSkills(s.data);
      app.markSynced();
    }
    if (auth.canManage) {
      const resetsRes = await supabase.rpc("list_password_resets");
      if (!resetsRes.error) setResets((resetsRes.data ?? []) as PasswordReset[]);
    }
    setLoading(false);
    app.setStatus("Ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.canManage]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!active) return;
    const r = () => load();
    const k = (e: KeyboardEvent) => {
      if (document.querySelector("[role=dialog]")) return;
      if (e.ctrlKey && e.key.toLowerCase() === "n" && auth.canManage) { e.preventDefault(); setDialog({ k: "employee" }); }
    };
    window.addEventListener("ac:refresh", r);
    window.addEventListener("focus", r);
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("ac:refresh", r); window.removeEventListener("focus", r); window.removeEventListener("keydown", k); };
  }, [active, load, auth.canManage]);

  const stats = useMemo(() => {
    const m = new Map<number, EmpStats>();
    for (const r of records) {
      const s = m.get(r.employee_id) ?? { total: 0, done: 0, overdue: 0, expired: 0, open: 0, pct: 0 };
      s.total++;
      if (r.effective_status === "Completed" || r.effective_status === "Waived") s.done++;
      else if (r.effective_status === "Overdue") s.overdue++;
      else if (r.effective_status === "Expired") s.expired++;
      else s.open++;
      m.set(r.employee_id, s);
    }
    for (const s of m.values()) s.pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
    return m;
  }, [records]);

  const trainers = useMemo(
    () => [...employees.filter((e) => e.is_trainer).map((e) => `${e.first_name[0]}. ${e.last_name}`), "Safety Coordinator", "HR - Training Coordinator", "Quality Engineer", "External Instructor"],
    [employees],
  );

  const data: TrainingData = { tiers, modules, departments, workstations, employees, records, skills, stats, trainers };
  const activeEmp = employees.find((e) => e.id === activeEmpId) ?? null;
  const me = employees.find((e) => e.profile_id && e.profile_id === auth.userId) ?? null;

  useEffect(() => {
    if (!active) return;
    app.setCounts(view === "roster" ? { records: employees.length } : view === "curriculum" ? { records: modules.length } : view === "compliance" ? { selected: pickedRecords.length } : {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, view, employees.length, modules.length, pickedRecords.length]);

  const done = (msg: string) => {
    setDialog(null);
    setPickedRecords([]);
    app.toast("success", msg);
    app.setStatus(msg);
    load();
  };

  function printRecord(emp: Employee) {
    const recs = records.filter((r) => r.employee_id === emp.id).sort((a, b) => a.tier_sort - b.tier_sort || a.module_code.localeCompare(b.module_code));
    const s = stats.get(emp.id);
    printReport({
      title: "Individual Training Record",
      subtitle: `${emp.last_name}, ${emp.first_name}  |  #${emp.emp_no}  |  ${departments.find((d) => d.id === emp.department_id)?.name}`,
      user: app.user,
      summary: [["Hire date", fmtDate(emp.hire_date)], ["Tenure", tenureLabel(emp.hire_date)], ["Band", tierBand(emp.hire_date)], ["Complete", `${s?.pct ?? 0}%`], ["Overdue", String(s?.overdue ?? 0)]],
      sections: tiers
        .map((t) => ({
          heading: t.name,
          columns: [
            { header: "Code", key: "code" }, { header: "Module", key: "title" }, { header: "Status", key: "status" }, { header: "Due", key: "due" },
            { header: "Completed", key: "done" }, { header: "Expires", key: "exp" }, { header: "Trainer", key: "trainer" }, { header: "Score", key: "score", align: "right" as const },
          ],
          rows: recs.filter((r) => r.tier_id === t.id).map((r) => ({ code: r.module_code, title: r.module_title, status: r.effective_status, due: fmtDate(r.due_on), done: fmtDate(r.completed_on), exp: fmtDate(r.expires_on), trainer: r.trainer ?? "", score: r.score ?? "" })),
        }))
        .filter((s) => s.rows.length),
      html: `<div style="margin-top:28px;display:flex;gap:40px;font-size:11px"><div style="flex:1;border-top:1px solid #333;padding-top:4px">Employee signature / date</div><div style="flex:1;border-top:1px solid #333;padding-top:4px">Supervisor signature / date</div><div style="flex:1;border-top:1px solid #333;padding-top:4px">Training Coordinator / date</div></div>`,
    });
  }

  function printCurriculum() {
    printReport({
      title: "Training & Development Program - Curriculum",
      subtitle: "All tiers, Day 1 through Year 10+ and annual refreshers",
      user: app.user,
      summary: [["Tiers", String(tiers.length)], ["Modules", String(modules.length)], ["Required", String(modules.filter((m) => m.required).length)], ["Total hours", String(Math.round(modules.filter((m) => m.required && m.duration_hours < 500).reduce((a, m) => a + Number(m.duration_hours), 0)))]],
      sections: tiers.map((t) => ({
        heading: `${t.name}${t.min_months ? `  (from ${t.min_months} months)` : ""}`,
        columns: [{ header: "Code", key: "code" }, { header: "Module", key: "title" }, { header: "Dept", key: "dept" }, { header: "Category", key: "cat" }, { header: "Delivery", key: "del" }, { header: "Hours", key: "hrs", align: "right" as const }, { header: "Req.", key: "req", align: "center" as const }, { header: "Recert", key: "rec" }],
        rows: modules.filter((m) => m.tier_id === t.id).map((m) => ({ code: m.code, title: m.title, dept: m.department_id ?? "All", cat: m.category, del: m.delivery, hrs: m.duration_hours, req: m.required ? "Yes" : "Opt.", rec: m.recert_months ? `${m.recert_months} mo` : "" })),
      })),
    });
  }

  const NAV: { id: TrView; label: string; icon: typeof Users }[] = [
    { id: "dashboard", label: "Training Dashboard", icon: LayoutDashboard },
    { id: "curriculum", label: "Program Curriculum", icon: BookOpen },
    { id: "roster", label: "Employee Roster", icon: Users },
    { id: "matrix", label: "Skills Matrix (ILUO)", icon: Grid3x3 },
    { id: "compliance", label: "Due & Expiring", icon: CalendarClock },
    { id: "guide", label: "Rollout Guide & Planner", icon: MapIcon },
  ];

  const guard = (fn: () => void) => {
    if (!auth.canWrite) return app.toast("info", "Sign in to change records. Guest access is view only.");
    fn();
  };

  const nav = NAV.filter((n) => auth.can(`training.${n.id}`));

  const needEmp = {
    hint: "Select an employee in the Employee Roster first.",
    onBlocked: () => view !== "roster" && go("roster"),
  };

  useEffect(() => {
    if (!auth.can(`training.${view}`) && nav[0]) setView(nav[0].id);
  }, [view, auth, nav]);

  const overdueCount = records.filter((r) => r.effective_status === "Overdue" || r.effective_status === "Expired").length;

  return (
    <>
      <Ribbon>
        {auth.canManage && (
          <RibbonGroup label="Employees">
            <RibbonButton icon={UserPlus} label="Add Worker" accent onClick={() => guard(() => setDialog({ k: "employee" }))} title="Add a worker and assign their training plan (Ctrl+N)" />
            <RibbonButton icon={Pencil} label="Edit Worker" {...needEmp} disabled={!activeEmp} onClick={() => activeEmp && guard(() => setDialog({ k: "employee", employee: activeEmp }))} />
          </RibbonGroup>
        )}
        <RibbonGroup label="Training">
          <RibbonButton
            icon={BadgeCheck}
            label="Sign Off"
            disabled={!pickedRecords.length || !auth.canWrite}
            hint={auth.canWrite ? "Tick the training records to sign off first: use Due & Expiring, or an employee's training plan in the Employee Roster." : "Sign in to change records. Guest access is view only."}
            onBlocked={() => auth.canWrite && view !== "roster" && view !== "compliance" && go("compliance")}
            onClick={() => guard(() => setDialog({ k: "signoff", rows: pickedRecords }))}
            title="Record completion for the selected training records"
          />
          {auth.canManage && (
            <>
              <RibbonButton icon={BookPlus} label="Assign Module" {...needEmp} disabled={!activeEmp} onClick={() => activeEmp && guard(() => setDialog({ k: "assign", employee: activeEmp }))} />
              <RibbonButton
                icon={ListChecks}
                label="Refresh Plans"
                onClick={() => guard(async () => {
                  const res = await Promise.all(employees.map((e) => supabase.rpc("assign_training_plan", { p_employee_id: e.id })));
                  const n = res.reduce((a, r) => a + (Number(r.data) || 0), 0);
                  done(n ? `Assigned ${n} newly-eligible module(s) based on tenure` : "All training plans are up to date");
                })}
                title="Assign newly-eligible tier modules to every employee based on tenure"
              />
            </>
          )}
        </RibbonGroup>
        {auth.canManage && (
          <RibbonGroup label="Setup">
            <RibbonButton icon={Plus} label="Add Module" onClick={() => guard(() => { go("curriculum"); setDialog({ k: "module" }); })} />
            <RibbonButton icon={Building2} label="Organization" onClick={() => setDialog({ k: "org" })} title="Add or edit departments and workstations" />
          </RibbonGroup>
        )}
        <RibbonGroup label="Print">
          <RibbonButton icon={Printer} label="Training Record" {...needEmp} disabled={!activeEmp} onClick={() => activeEmp && printRecord(activeEmp)} />
          <RibbonButton icon={BookOpen} label="Curriculum" onClick={printCurriculum} />
        </RibbonGroup>
        <RibbonGroup label="Data">
          <RibbonButton icon={RefreshCw} label="Refresh" onClick={load} />
          <RibbonButton
            icon={FileSpreadsheet}
            label="Export CSV"
            onClick={() =>
              downloadCsv(
                "training-records.csv",
                records.map((r) => ({ Emp_No: r.emp_no, Last: r.last_name, First: r.first_name, Dept: r.department_id, Tier: r.tier_name, Module: r.module_code, Title: r.module_title, Status: r.effective_status, Due: r.due_on, Completed: r.completed_on, Expires: r.expires_on, Trainer: r.trainer, Score: r.score })),
              )
            }
          />
        </RibbonGroup>
      </Ribbon>

      <div className="flex min-h-0 flex-1">
        <aside className="no-print flex w-[228px] shrink-0 flex-col border-r border-steel-300 bg-steel-50">
          <div className="panel-title">Training & Development</div>
          <div className="flex flex-col gap-px p-1.5">
            {nav.map((n) => (
              <button key={n.id} className="nav-item" data-active={view === n.id} onClick={() => go(n.id)}>
                <n.icon size={15} className={view === n.id ? "text-ac-red" : "text-steel-500"} />
                <span className="flex-1">{n.label}</span>
                {n.id === "compliance" && overdueCount > 0 && <span className="rounded-[3px] bg-ac-red px-1.5 text-[10.5px] font-semibold text-white">{overdueCount}</span>}
              </button>
            ))}
          </div>
          <div className="mt-auto border-t border-steel-200 p-3 text-[11px] leading-relaxed text-steel-500">
            <div className="mb-1 font-semibold text-steel-600">Program pathway</div>
            {tiers.map((t, i) => (
              <button
                key={t.id}
                onClick={() => go("curriculum", { tier: t.id })}
                title={`Open ${t.name} curriculum`}
                className="-mx-1 flex w-[calc(100%+0.5rem)] items-center gap-1.5 rounded-[2px] px-1 text-left hover:bg-steel-150 hover:text-ink"
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: i === tiers.length - 1 ? "#7d8691" : "#be0d3e", opacity: 0.4 + (i / tiers.length) * 0.6 }} />
                {t.short_name}
                <span className="ml-auto">{modules.filter((m) => m.tier_id === t.id).length}</span>
              </button>
            ))}
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col bg-white">
          {loading && !employees.length ? (
            <div className="flex flex-1 items-center justify-center text-steel-500">Loading training data...</div>
          ) : (
            <>
              {view === "dashboard" && (auth.canManage ? (
                <DashboardView
                  d={data}
                  onNavigate={go}
                  onOpenEmployee={(id) => { setActiveEmpId(id); go("roster"); }}
                  onRecord={(id) => {
                    const employee = employees.find((e) => e.id === id);
                    if (employee) setDialog({ k: "record", employee });
                  }}
                  resets={resets}
                  onIssueTemp={(reset) => setDialog({ k: "temp", reset })}
                />
              ) : (
                <MyProgressView d={data} me={me} onTake={(m) => guard(() => setDialog({ k: "course", module: m }))} />
              ))}
              {view === "curriculum" && (
                <CurriculumView
                  key={intent.n}
                  d={data}
                  initialTier={intent.tier}
                  canManage={auth.canManage}
                  viewerId={me?.id}
                  onTake={(m) => guard(() => setDialog({ k: "course", module: m }))}
                  onAdd={() => guard(() => setDialog({ k: "module" }))}
                  onEdit={(m) => guard(() => setDialog({ k: "module", module: m }))}
                />
              )}
              {view === "roster" && (
                <RosterView
                  key={intent.n}
                  initial={intent}
                  canManage={auth.canManage && auth.canWrite}
                  onAdd={() => guard(() => setDialog({ k: "employee" }))}
                  onOpenMatrix={() => go("matrix")}
                  d={data}
                  activeId={activeEmpId}
                  onActivate={setActiveEmpId}
                  picked={pickedRecords}
                  onPick={setPickedRecords}
                  onSignOff={(rows) => guard(() => setDialog({ k: "signoff", rows }))}
                  onEdit={(e) => setDialog({ k: "employee", employee: e })}
                  onAssign={(e) => setDialog({ k: "assign", employee: e })}
                  onPrint={printRecord}
                />
              )}
              {view === "matrix" && <MatrixView d={data} canWrite={auth.canWrite} onChanged={(s) => setSkills(s)} />}
              {view === "compliance" && <ComplianceView key={intent.n} initial={intent} d={data} picked={pickedRecords} onPick={setPickedRecords} onSignOff={(rows) => guard(() => setDialog({ k: "signoff", rows }))} />}
              {view === "guide" && <GuideView d={data} />}
            </>
          )}
        </section>
      </div>

      {dialog?.k === "employee" && <EmployeeDialog employee={dialog.employee} departments={departments} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "signoff" && <SignOffDialog rows={dialog.rows} modules={modules} trainers={trainers} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "org" && <OrgDialog departments={departments} workstations={workstations} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "module" && <ModuleDialog module={dialog.module} tiers={tiers} departments={departments} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "course" && <CoursePlayer module={dialog.module} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "record" && (
        <RecordProgressDialog
          employee={dialog.employee}
          records={records.filter((r) => r.employee_id === dialog.employee.id)}
          onClose={() => setDialog(null)}
          onSave={async (finished, unfinished, note) => {
            const { error } = await supabase.rpc("set_module_progress", {
              p_employee_id: dialog.employee.id,
              p_finished: finished,
              p_unfinished: unfinished,
              p_notes: note || null,
            });
            if (error) return app.toast("error", error.message);
            const parts = [
              finished.length ? `${finished.length} finished` : "",
              unfinished.length ? `${unfinished.length} unfinished` : "",
            ].filter(Boolean).join(", ");
            done(`${dialog.employee.first_name} ${dialog.employee.last_name}: ${parts}`);
          }}
        />
      )}
      {dialog?.k === "temp" && (
        <TempPasswordDialog
          name={dialog.reset.full_name}
          onClose={() => setDialog(null)}
          onSave={async (password) => {
            const { error } = await supabase.rpc("issue_temp_password", { p_id: dialog.reset.profile_id, p_password: password });
            if (error) return app.toast("error", error.message);
            done(`Temporary password set for ${dialog.reset.full_name}. Tell them ${password}. They choose their own after signing in.`);
          }}
        />
      )}
      {dialog?.k === "assign" && (
        <AssignModuleDialog
          employee={dialog.employee}
          modules={modules}
          tiers={tiers}
          existing={new Set(records.filter((r) => r.employee_id === dialog.employee.id).map((r) => r.module_id))}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      )}
    </>
  );
}
