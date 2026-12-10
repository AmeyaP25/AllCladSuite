"use client";

import { X } from "lucide-react";
import { useEffect } from "react";

export function Dialog({
  title,
  icon,
  onClose,
  children,
  footer,
  width = 520,
}: {
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 no-print" onMouseDown={onClose}>
      <div
        className="animate-pop flex max-h-[88vh] flex-col overflow-hidden rounded-[4px] border border-steel-400 bg-white shadow-[0_18px_50px_rgba(0,0,0,0.35)]"
        style={{ width }}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
      >
        <div className="steel-texture flex h-9 shrink-0 items-center gap-2 border-b border-black/40 pl-3 pr-1 text-white">
          <span className="text-ac-red">{icon}</span>
          <span className="flex-1 text-[12.5px] font-semibold tracking-wide">{title}</span>
          <button className="flex h-7 w-9 items-center justify-center rounded-[2px] text-steel-300 hover:bg-ac-red hover:text-white" onClick={onClose} title="Close (Esc)">
            <X size={15} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
        {footer && <div className="flex shrink-0 items-center justify-end gap-2 border-t border-steel-200 bg-steel-100 px-4 py-2.5">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={"block " + className}>
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}
