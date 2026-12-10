"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export type Column<T> = {
  key: string;
  header: string;
  width?: number;
  align?: "left" | "right" | "center";
  render?: (row: T) => React.ReactNode;
  value?: (row: T) => string | number | null | undefined;
  mono?: boolean;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (r: T) => number | string;
  selectable?: boolean;
  selected?: Set<number | string>;
  onSelectedChange?: (s: Set<number | string>) => void;
  activeKey?: number | string | null;
  onActivate?: (r: T) => void;
  onOpen?: (r: T) => void;
  onContextMenu?: (r: T, e: React.MouseEvent) => void;
  emptyText?: string;
  defaultSort?: { key: string; dir: "asc" | "desc" };
  rowClassName?: (r: T) => string;
};

export function DataGrid<T>({
  columns,
  rows,
  rowKey,
  selectable,
  selected,
  onSelectedChange,
  activeKey,
  onActivate,
  onOpen,
  onContextMenu,
  emptyText = "No records",
  defaultSort,
  rowClassName,
}: Props<T>) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(defaultSort ?? null);
  const anchor = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const get = col.value ?? ((r: T) => (r as Record<string, unknown>)[col.key] as string | number);
    const out = [...rows].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      const n = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), undefined, { numeric: true });
      return sort.dir === "asc" ? n : -n;
    });
    return out;
  }, [rows, sort, columns]);

  const allChecked = selectable && sorted.length > 0 && sorted.every((r) => selected?.has(rowKey(r)));

  function clickRow(r: T, i: number, e: React.MouseEvent) {
    onActivate?.(r);
    if (!selectable || !onSelectedChange || !selected) return;
    const k = rowKey(r);
    if (e.shiftKey && anchor.current != null) {
      const [a, b] = [Math.min(anchor.current, i), Math.max(anchor.current, i)];
      const next = new Set(e.ctrlKey ? selected : []);
      for (let j = a; j <= b; j++) next.add(rowKey(sorted[j]));
      onSelectedChange(next);
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      const next = new Set(selected);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      onSelectedChange(next);
    } else {
      onSelectedChange(new Set([k]));
    }
    anchor.current = i;
  }

  function toggle(r: T, i: number) {
    if (!selected || !onSelectedChange) return;
    onActivate?.(r);
    const k = rowKey(r);
    const next = new Set(selected);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    anchor.current = i;
    onSelectedChange(next);
  }

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const h = (e: KeyboardEvent) => {
      if (!["ArrowDown", "ArrowUp"].includes(e.key) || !sorted.length) return;
      e.preventDefault();
      const idx = sorted.findIndex((r) => rowKey(r) === activeKey);
      const ni = Math.max(0, Math.min(sorted.length - 1, idx + (e.key === "ArrowDown" ? 1 : -1)));
      const r = sorted[ni];
      onActivate?.(r);
      if (selectable && onSelectedChange && !e.shiftKey) onSelectedChange(new Set([rowKey(r)]));
      el.querySelector(`[data-idx="${ni}"]`)?.scrollIntoView({ block: "nearest" });
    };
    el.addEventListener("keydown", h);
    return () => el.removeEventListener("keydown", h);
  }, [sorted, activeKey, onActivate, rowKey, selectable, onSelectedChange]);

  return (
    <div ref={bodyRef} tabIndex={0} className="relative min-h-0 flex-1 overflow-auto bg-white outline-none">
      <table className="grid-table">
        <colgroup>
          {selectable && <col style={{ width: 32 }} />}
          {columns.map((c) => (
            <col key={c.key} style={{ width: c.width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {selectable && (
              <th className="!px-0 text-center">
                <input
                  type="checkbox"
                  className="accent-ac-red"
                  checked={!!allChecked}
                  onChange={() => onSelectedChange?.(allChecked ? new Set() : new Set(sorted.map(rowKey)))}
                />
              </th>
            )}
            {columns.map((c) => (
              <th
                key={c.key}
                style={{ textAlign: c.align ?? "left" }}
                className="cursor-default hover:bg-steel-150"
                onClick={() =>
                  setSort((s) => (s?.key === c.key ? (s.dir === "asc" ? { key: c.key, dir: "desc" } : null) : { key: c.key, dir: "asc" }))
                }
              >
                <span className="inline-flex items-center gap-1">
                  {c.header}
                  {sort?.key === c.key && (sort.dir === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => {
            const k = rowKey(r);
            return (
              <tr
                key={k}
                data-idx={i}
                data-selected={selected?.has(k) ? "true" : undefined}
                data-active={activeKey === k ? "true" : undefined}
                className={rowClassName?.(r)}
                onMouseDown={(e) => {
                  if ((e.target as HTMLElement).tagName === "INPUT") return;
                  clickRow(r, i, e);
                }}
                onDoubleClick={() => onOpen?.(r)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (selectable && selected && !selected.has(k)) onSelectedChange?.(new Set([k]));
                  onActivate?.(r);
                  onContextMenu?.(r, e);
                }}
              >
                {selectable && (
                  <td className="!px-0 text-center">
                    <input type="checkbox" className="accent-ac-red" checked={!!selected?.has(k)} onChange={() => toggle(r, i)} />
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} style={{ textAlign: c.align ?? "left" }} className={c.mono ? "font-mono text-[12px]" : ""}>
                    {c.render ? c.render(r) : String((r as Record<string, unknown>)[c.key] ?? "")}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!sorted.length && <div className="absolute inset-x-0 top-16 text-center text-[12px] text-steel-500">{emptyText}</div>}
    </div>
  );
}
