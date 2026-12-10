"use client";

import { ChevronRight } from "lucide-react";

export function ViewHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-b border-steel-200 bg-steel-50 px-4">
      <div className="min-w-0">
        <div className="text-[14px] font-semibold">{title}</div>
        {sub && <div className="truncate text-[11.5px] text-steel-500">{sub}</div>}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

export function Kpi({ label, value, sub, tone, onClick, title }: { label: string; value: string; sub?: string; tone?: "red" | "amber" | "green"; onClick?: () => void; title?: string }) {
  const c = tone === "red" ? "text-ac-red" : tone === "amber" ? "text-amber-700" : tone === "green" ? "text-emerald-700" : "text-ink";
  const body = (
    <>
      <div className="flex items-center text-[10.5px] font-semibold tracking-wider text-steel-500 uppercase">
        {label}
        {onClick && <ChevronRight size={12} className="ml-auto text-steel-400 transition-transform group-hover:translate-x-0.5 group-hover:text-ac-red" />}
      </div>
      <div className={"text-[22px] leading-none font-semibold " + c}>{value}</div>
      <div className="truncate text-[11px] text-steel-500">{sub ?? "\u00a0"}</div>
    </>
  );
  if (!onClick) return <div className="kpi h-[74px]">{body}</div>;
  return (
    <button onClick={onClick} title={title ?? `Open ${label}`} className="kpi group h-[74px] w-full text-left transition-colors hover:border-steel-400 hover:bg-steel-50 active:bg-steel-100">
      {body}
    </button>
  );
}

export function Card({ title, children, className = "", right, bodyClass = "p-3" }: { title: string; children: React.ReactNode; className?: string; right?: React.ReactNode; bodyClass?: string }) {
  return (
    <div className={"flex min-h-0 flex-col rounded-[3px] border border-steel-200 bg-white " + className}>
      <div className="panel-title !bg-steel-50">
        {title}
        <span className="ml-auto normal-case tracking-normal">{right}</span>
      </div>
      <div className={"min-h-0 flex-1 " + bodyClass}>{children}</div>
    </div>
  );
}

export function ProgressBar({ pct, className = "" }: { pct: number; className?: string }) {
  const c = pct >= 95 ? "#16a34a" : pct >= 80 ? "#65a30d" : pct >= 60 ? "#d97706" : "#be0d3e";
  return (
    <span className={"inline-flex w-full items-center gap-1.5 " + className}>
      <span className="h-1.5 flex-1 overflow-hidden rounded bg-steel-150">
        <span className="block h-full" style={{ width: `${Math.min(100, pct)}%`, background: c }} />
      </span>
      <span className="w-8 text-right text-[11.5px]">{pct}%</span>
    </span>
  );
}
