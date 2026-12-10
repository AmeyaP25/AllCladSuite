"use client";

import { BookOpen } from "lucide-react";
import { ViewHeader } from "@/components/shell/ui";
import { fmtDate } from "@/lib/format";
import type { Employee, EmployeeTraining, TrainingModule } from "@/lib/types";
import type { TrainingData } from "./TrainingModule";
import { TStatus } from "./views";

const doneStatus = (s: string) => s === "Completed" || s === "Waived";

export function MyProgressView({ d, me, onTake }: { d: TrainingData; me: Employee | null; onTake: (m: TrainingModule) => void }) {
  if (!me) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-steel-100">
        <ViewHeader title="My Training" sub="Your place in the program" />
        <div className="p-8 text-[13px] text-steel-600">Your name is not on the roster yet. Sign out and sign in again, or ask a manager to check your account.</div>
      </div>
    );
  }

  const mine = d.records
    .filter((r) => r.employee_id === me.id)
    .sort((a, b) => a.tier_sort - b.tier_sort || a.module_code.localeCompare(b.module_code));
  const finished = mine.filter((r) => doneStatus(r.effective_status));
  const open = mine.filter((r) => !doneStatus(r.effective_status));
  const next = open[0] ?? null;
  const pct = mine.length ? Math.round((finished.length / mine.length) * 100) : 0;
  const modOf = (r: EmployeeTraining) => d.modules.find((m) => m.id === r.module_id);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-steel-100">
      <ViewHeader title="My Training" sub={`${me.first_name} ${me.last_name}  |  ${me.job_title}`} />
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <div className="rounded-[3px] border border-steel-200 bg-white p-4">
          <div className="text-[11px] font-semibold tracking-wider text-steel-500 uppercase">Where you are</div>
          {next ? (
            <>
              <div className="mt-1 text-[16px] font-semibold">{next.module_title}</div>
              <div className="mt-0.5 text-[12.5px] text-steel-600">{next.tier_name}  |  {next.module_code}  |  {next.delivery}  |  due {fmtDate(next.due_on)}</div>
            </>
          ) : (
            <div className="mt-1 text-[16px] font-semibold">You are caught up</div>
          )}
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-steel-100">
            <div className="h-full bg-ac-red" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1.5 text-[12px] text-steel-600">{finished.length} of {mine.length} modules finished  |  {pct}%</div>
          {next && next.delivery === "Online" && modOf(next) && (
            <button className="btn btn-primary mt-3" onClick={() => onTake(modOf(next)!)}><BookOpen size={14} />Continue this course</button>
          )}
          {next && next.delivery !== "Online" && (
            <p className="mt-3 text-[12.5px] text-steel-600">This one is done on the floor. When your manager records it, it moves to Finished.</p>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <section className="rounded-[3px] border border-steel-200 bg-white">
            <div className="panel-title !bg-steel-50">Still to do</div>
            <ul>
              {open.map((r) => {
                const mod = modOf(r);
                return (
                  <li key={r.id} className="flex items-center gap-2 border-b border-steel-100 px-3 py-2 text-[12.5px]">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{r.module_title}</div>
                      <div className="text-[11px] text-steel-500">{r.module_code}  |  {r.delivery}  |  due {fmtDate(r.due_on)}</div>
                    </div>
                    <TStatus s={r.effective_status} />
                    {r.delivery === "Online" && mod && (
                      <button className="btn !h-6" onClick={() => onTake(mod)}>Take course</button>
                    )}
                  </li>
                );
              })}
              {!open.length && <li className="p-4 text-[12.5px] text-steel-500">Nothing open.</li>}
            </ul>
          </section>
          <section className="rounded-[3px] border border-steel-200 bg-white">
            <div className="panel-title !bg-steel-50">Finished</div>
            <ul>
              {finished.map((r) => (
                <li key={r.id} className="border-b border-steel-100 px-3 py-2 text-[12.5px]">
                  <div className="font-medium">{r.module_title}</div>
                  <div className="text-[11px] text-steel-500">
                    {r.module_code}  |  {fmtDate(r.completed_on)}
                    {r.trainer ? `  |  recorded by ${r.trainer}` : ""}
                    {r.score != null ? `  |  ${r.score}%` : ""}
                  </div>
                </li>
              ))}
              {!finished.length && <li className="p-4 text-[12.5px] text-steel-500">Nothing finished yet. Online courses can be taken from the list on the left. A manager can also record a module for you.</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
