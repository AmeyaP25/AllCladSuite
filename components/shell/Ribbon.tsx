"use client";

import type { LucideIcon } from "lucide-react";
import { useApp } from "./AppContext";

export function Ribbon({ children }: { children: React.ReactNode }) {
  return <div className="ribbon no-print flex h-[74px] shrink-0 items-stretch border-b border-steel-300 px-1.5">{children}</div>;
}

export function RibbonGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col border-r border-steel-200 px-1.5 last:border-r-0">
      <div className="flex flex-1 items-center gap-0.5 pt-1">{children}</div>
      <div className="pb-1 text-center text-[10.5px] text-steel-500">{label}</div>
    </div>
  );
}

/** `disabled` keeps the button clickable but dimmed; clicking it explains what is needed via `hint` and runs `onBlocked`. */
export function RibbonButton({
  icon: Icon,
  label,
  onClick,
  disabled,
  accent,
  title,
  hint,
  onBlocked,
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  accent?: boolean;
  title?: string;
  hint?: string;
  onBlocked?: () => void;
}) {
  const app = useApp();
  return (
    <button
      onClick={() => {
        if (!disabled) return onClick?.();
        app.toast("info", hint ?? `Select a record first, then click ${label}.`);
        onBlocked?.();
      }}
      aria-disabled={disabled}
      title={disabled ? (hint ?? title ?? label) : (title ?? label)}
      className={
        "group flex h-[50px] min-w-[52px] flex-col items-center justify-center gap-1 rounded-[3px] border border-transparent px-1.5 text-[11px] leading-tight text-steel-700 hover:border-steel-300 hover:bg-white active:bg-steel-150 " +
        (disabled ? "opacity-45" : "")
      }
    >
      <Icon size={20} strokeWidth={1.6} className={accent ? "text-ac-red" : "text-steel-600 group-hover:text-ink"} />
      <span className="max-w-[72px] whitespace-nowrap">{label}</span>
    </button>
  );
}

export function RibbonSmall({ icon: Icon, label, onClick, disabled, hint }: { icon: LucideIcon; label: string; onClick?: () => void; disabled?: boolean; hint?: string }) {
  const app = useApp();
  return (
    <button
      onClick={() => (disabled ? app.toast("info", hint ?? `Select a record first, then click ${label}.`) : onClick?.())}
      aria-disabled={disabled}
      className={"flex h-[22px] items-center gap-1.5 rounded-[3px] border border-transparent px-1.5 text-[11.5px] text-steel-700 hover:border-steel-300 hover:bg-white " + (disabled ? "opacity-45" : "")}
    >
      <Icon size={14} strokeWidth={1.7} className="text-steel-600" />
      {label}
    </button>
  );
}
