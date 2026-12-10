"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect } from "react";

export type MenuItem = { label: string; icon?: LucideIcon; onClick: () => void; disabled?: boolean; danger?: boolean; shortcut?: string } | "sep";

export function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  useEffect(() => {
    const h = () => onClose();
    window.addEventListener("mousedown", h);
    window.addEventListener("blur", h);
    window.addEventListener("keydown", h);
    return () => {
      window.removeEventListener("mousedown", h);
      window.removeEventListener("blur", h);
      window.removeEventListener("keydown", h);
    };
  }, [onClose]);

  const left = Math.min(x, window.innerWidth - 230);
  const top = Math.min(y, window.innerHeight - items.length * 28 - 12);
  return (
    <div
      className="animate-pop fixed z-[60] min-w-[210px] rounded-[4px] border border-steel-300 bg-white py-1 shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
      style={{ left, top }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {items.map((it, i) =>
        it === "sep" ? (
          <div key={i} className="my-1 border-t border-steel-150" />
        ) : (
          <button
            key={i}
            disabled={it.disabled}
            onClick={() => {
              onClose();
              it.onClick();
            }}
            className={
              "flex h-[26px] w-full items-center gap-2.5 px-3 text-left text-[12.5px] hover:bg-ac-red hover:text-white disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-inherit " +
              (it.danger ? "text-ac-red" : "text-ink")
            }
          >
            {it.icon ? <it.icon size={14} strokeWidth={1.7} /> : <span className="w-[14px]" />}
            <span className="flex-1">{it.label}</span>
            {it.shortcut && <span className="text-[10.5px] opacity-60">{it.shortcut}</span>}
          </button>
        ),
      )}
    </div>
  );
}
