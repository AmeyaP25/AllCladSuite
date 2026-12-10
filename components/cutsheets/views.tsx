"use client";

import { AlertTriangle, ArrowRightLeft, Bookmark, FileSpreadsheet, Printer, Search, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "@/components/shell/AppContext";
import { DataGrid, type Column } from "@/components/shell/DataGrid";
import { Field } from "@/components/shell/Dialog";
import { Card, Kpi, ViewHeader } from "@/components/shell/ui";
import { downloadCsv, fmtDate, fmtDateTime, fmtGauge, fmtNum, fmtSize } from "@/lib/format";
import { printReport, type PrintColumn } from "@/lib/print";
import type { CutSheet, Location, Recipe, SheetTxn, TxnType } from "@/lib/types";
import type { CsView } from "./CutSheetModule";
import { RecipeChip, StatusChip, TxnChip } from "./shared";

const onHand = (s: CutSheet) => s.status === "In Stock" || s.status === "Reserved";

const Header = ViewHeader;

// ---------------------------------------------------------------- Overview
export type OpenInventory = (o: { recipeId?: number | null; search?: string; statuses?: CutSheet["status"][]; sheetId?: number }) => void;

export function OverviewView({ sheets, txns, recipes, locations, onNavigate, onOpenInventory }: { sheets: CutSheet[]; txns: SheetTxn[]; recipes: Recipe[]; locations: Location[]; onNavigate: (v: CsView) => void; onOpenInventory: OpenInventory }) {
  const live = sheets.filter(onHand);
  const since = (d: number) => Date.now() - d * 86400000;
  const t30 = txns.filter((t) => new Date(t.created_at).getTime() >= since(30));
  const sum = (arr: SheetTxn[], type: TxnType) => arr.filter((t) => t.txn_type === type).reduce((a, t) => a + Math.abs(t.qty), 0);
  const used30 = sum(t30, "USE"), scrap30 = sum(t30, "SCRAP"), rec30 = sum(t30, "RECEIVE");
  const usedAll = sum(txns, "USE"), scrapAll = sum(txns, "SCRAP");
  const util = usedAll + scrapAll ? (usedAll / (usedAll + scrapAll)) * 100 : 0;

  const byRecipe = recipes
    .map((r) => {
      const l = live.filter((s) => s.recipe_id === r.id);
      return { id: r.id, code: r.code, color: r.color, sheets: l.reduce((a, s) => a + s.quantity, 0), lb: Math.round(l.reduce((a, s) => a + Number(s.weight_total_lb), 0)) };
    })
    .filter((x) => x.sheets > 0);

  const buckets = [
    { name: "0-30 d", min: 0, max: 30 },
    { name: "31-90 d", min: 31, max: 90 },
    { name: "91-180 d", min: 91, max: 180 },
    { name: "181-365 d", min: 181, max: 365 },
    { name: "> 1 yr", min: 366, max: 99999 },
  ].map((b) => ({ name: b.name, sheets: live.filter((s) => s.age_days >= b.min && s.age_days <= b.max).reduce((a, s) => a + s.quantity, 0) }));

  const aged = live.filter((s) => s.age_days > 365);
  const fullLocs = locations.filter((l) => l.sheets_on_hand / l.capacity >= 0.9);
  const reserved = live.filter((s) => s.status === "Reserved");

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-steel-100">
      <Header title="Restock Overview" sub="Clad department overcut sheet inventory at a glance" />
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <div className="grid grid-cols-6 gap-2.5">
          <Kpi label="Batches on hand" value={fmtNum(live.length)} sub={`${reserved.length} reserved`} onClick={() => onOpenInventory({ recipeId: null, search: "", statuses: ["In Stock", "Reserved"] })} />
          <Kpi label="Sheets on hand" value={fmtNum(live.reduce((a, s) => a + s.quantity, 0))} onClick={() => onOpenInventory({ recipeId: null, search: "", statuses: ["In Stock", "Reserved"] })} />
          <Kpi label="Weight on hand" value={fmtNum(live.reduce((a, s) => a + Number(s.weight_total_lb), 0)) + " lb"} onClick={() => onNavigate("reports")} />
          <Kpi label="Used (30 d)" value={fmtNum(used30)} sub={`${fmtNum(rec30)} received`} tone="green" onClick={() => onNavigate("history")} />
          <Kpi label="Scrapped (30 d)" value={fmtNum(scrap30)} tone={scrap30 ? "red" : undefined} onClick={() => onNavigate("history")} />
          <Kpi label="Restock utilization" value={util.toFixed(0) + "%"} sub="used / (used + scrapped)" tone={util >= 80 ? "green" : "amber"} onClick={() => onNavigate("reports")} />
        </div>
        <div className="mt-2.5 grid grid-cols-[1.3fr_1fr] gap-2.5">
          <Card title="Sheets on hand by recipe" className="h-[280px]" right={<span className="text-[11px] text-steel-500">Click a bar to open those batches</span>}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byRecipe} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e6ea" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 3 }} cursor={{ fill: "rgba(190,13,62,0.06)" }} />
                <Bar
                  dataKey="sheets"
                  name="Sheets"
                  radius={[2, 2, 0, 0]}
                  className="cursor-pointer"
                  onClick={(d: { payload?: { id: number } }) => d.payload && onOpenInventory({ recipeId: d.payload.id, search: "", statuses: ["In Stock", "Reserved"] })}
                >
                  {byRecipe.map((d) => <Cell key={d.code} fill={d.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card title="Inventory aging (sheets)" className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={buckets} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3e6ea" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 3 }} cursor={{ fill: "rgba(190,13,62,0.06)" }} />
                <Bar dataKey="sheets" name="Sheets" radius={[2, 2, 0, 0]} className="cursor-pointer" onClick={() => onNavigate("reports")}>
                  {buckets.map((b, i) => <Cell key={b.name} fill={i >= 4 ? "#be0d3e" : i === 3 ? "#d97706" : "#5d6b7a"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2.5">
          <Card title="Attention" className="h-[260px]">
            <div className="flex h-full flex-col gap-2 overflow-auto text-[12px]">
              <Alert tone="red" n={aged.length} text="batches older than 1 year - use first or review for scrap" onClick={() => onNavigate("reports")} />
              <Alert tone="amber" n={fullLocs.length} text="storage locations at 90%+ capacity" onClick={() => onNavigate("locations")} />
              <Alert tone="amber" n={reserved.length} text="batches reserved for open orders" onClick={() => onOpenInventory({ recipeId: null, search: "", statuses: ["Reserved"] })} />
              <Alert tone="steel" n={live.filter((s) => s.condition !== "Good").length} text="batches flagged with a condition note" onClick={() => onOpenInventory({ recipeId: null, search: "", statuses: ["In Stock", "Reserved"] })} />
            </div>
          </Card>
          <Card title="Recent activity" className="col-span-2 h-[260px]" right={<button className="text-[11px] text-ac-red hover:underline" onClick={() => onNavigate("history")}>View log</button>}>
            <div className="h-full overflow-auto">
              <table className="w-full text-[12px]">
                <tbody>
                  {txns.slice(0, 40).map((t) => (
                    <tr
                      key={t.id}
                      className="cursor-pointer border-b border-steel-100 hover:bg-ac-red-50"
                      title={`Open batch ${t.tag_no} in inventory`}
                      onClick={() => onOpenInventory({ recipeId: null, search: t.tag_no, statuses: ["In Stock", "Reserved", "Used", "Scrapped"], sheetId: t.sheet_id })}
                    >
                      <td className="w-[86px] py-1"><TxnChip t={t.txn_type} /></td>
                      <td className="w-[112px] font-mono text-[11.5px]">{t.tag_no}</td>
                      <td className="w-[46px]">{t.recipe_code}</td>
                      <td>{t.txn_type === "MOVE" ? `${t.from_location} -> ${t.to_location}` : `${Math.abs(t.qty)} sh`}{t.order_no ? `  -  ${t.order_no}` : ""}{t.reason ? `  -  ${t.reason}` : ""}</td>
                      <td className="w-[90px] text-steel-500">{t.performed_by}</td>
                      <td className="w-[130px] text-right text-steel-500">{fmtDateTime(t.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Alert({ tone, n, text, onClick }: { tone: "red" | "amber" | "steel"; n: number; text: string; onClick: () => void }) {
  const c = tone === "red" ? "border-ac-red/30 bg-ac-red-50 text-ac-red-700" : tone === "amber" ? "border-amber-300 bg-amber-50 text-amber-800" : "border-steel-200 bg-steel-50 text-steel-700";
  return (
    <button onClick={onClick} className={"flex items-center gap-2.5 rounded-[3px] border px-2.5 py-2 text-left hover:brightness-[0.98] " + c}>
      <AlertTriangle size={15} />
      <span className="text-[18px] leading-none font-semibold">{n}</span>
      <span className="flex-1 text-[11.5px]">{text}</span>
    </button>
  );
}

// ---------------------------------------------------------------- Find match
export function FindMatchView({ sheets, recipes, onUse, onReserve }: { sheets: CutSheet[]; recipes: Recipe[]; onUse: (l: CutSheet[]) => void; onReserve: (l: CutSheet[]) => void }) {
  const [p, setP] = useState({ recipe: "", gauge: "", tol: "0.005", mode: "sheet" as "sheet" | "blank", w: "", l: "", dia: "", need: "", includeReserved: false });
  const app = useApp();
  const [selected, setSelected] = useState<Set<number | string>>(new Set());
  const [activeId, setActiveId] = useState<number | null>(null);

  type Match = CutSheet & { fit: number; yieldPct: number; rotated: boolean };
  const results: Match[] = useMemo(() => {
    const g = Number(p.gauge), tol = Number(p.tol) || 0;
    const w = Number(p.w), l = Number(p.l), d = Number(p.dia);
    return sheets
      .filter((s) => s.quantity > 0 && (s.status === "In Stock" || (p.includeReserved && s.status === "Reserved")))
      .filter((s) => !p.recipe || String(s.recipe_id) === p.recipe)
      .filter((s) => !g || Math.abs(Number(s.gauge_in) - g) <= tol + 1e-9)
      .map((s) => {
        const W = Number(s.width_in), L = Number(s.length_in);
        let fit = 1, yieldPct = 100, rotated = false;
        if (p.mode === "sheet" && w && l) {
          const a = W >= w && L >= l, b = W >= l && L >= w;
          if (!a && !b) return null;
          rotated = !a && b;
          yieldPct = ((w * l) / (W * L)) * 100;
        } else if (p.mode === "blank" && d) {
          fit = Math.floor(W / d) * Math.floor(L / d);
          if (fit < 1) return null;
          yieldPct = ((fit * Math.PI * (d / 2) ** 2) / (W * L)) * 100;
        }
        return { ...s, fit, yieldPct, rotated };
      })
      .filter(Boolean)
      .sort((a, b) => b!.age_days - a!.age_days || b!.yieldPct - a!.yieldPct) as Match[];
  }, [sheets, p]);

  const totalBlanks = results.reduce((a, s) => a + s.fit * s.quantity, 0);
  const need = Number(p.need);
  const set = (k: keyof typeof p) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setP({ ...p, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });
  const sel = results.filter((r) => selected.has(r.id));

  const cols: Column<Match>[] = [
    { key: "tag_no", header: "Tag No.", width: 118, mono: true },
    { key: "status", header: "Status", width: 84, render: (s) => <StatusChip s={s.status} /> },
    { key: "recipe_code", header: "Recipe", width: 70, render: (s) => <RecipeChip code={s.recipe_code} color={s.recipe_color} /> },
    { key: "gauge_in", header: "Gauge", width: 66, align: "right", value: (s) => Number(s.gauge_in), render: (s) => fmtGauge(s.gauge_in) },
    { key: "size", header: "Size", width: 96, value: (s) => Number(s.width_in) * Number(s.length_in), render: (s) => fmtSize(s.width_in, s.length_in) + (s.rotated ? " (rot.)" : "") },
    { key: "quantity", header: "On Hand", width: 68, align: "right" },
    ...(p.mode === "blank" && p.dia ? [{ key: "fit", header: "Blanks/Sheet", width: 92, align: "right" as const }, { key: "total", header: "Total Blanks", width: 90, align: "right" as const, value: (s: Match) => s.fit * s.quantity, render: (s: Match) => <b>{s.fit * s.quantity}</b> }] : []),
    { key: "yieldPct", header: "Material Yield", width: 104, align: "right", render: (s) => <YieldBar v={s.yieldPct} /> },
    { key: "location_code", header: "Location", width: 80, mono: true },
    { key: "age_days", header: "Age (d)", width: 62, align: "right" },
    { key: "reserved_for", header: "Reserved For", width: 96, mono: true },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Header title="Find Sheets for an Order" sub="Search restock inventory for sheets that fit a new order. Oldest stock is listed first (FIFO).">
        <button className={"btn " + (sel.length ? "" : "opacity-50")} onClick={() => (sel.length ? onReserve(sel) : app.toast("info", "Tick one or more matching batches below first, then click Reserve."))}><Bookmark size={13} />Reserve</button>
        <button className={"btn btn-primary " + (sel.length ? "" : "opacity-50")} onClick={() => (sel.length ? onUse(sel) : app.toast("info", "Tick one or more matching batches below first, then click Use on Order."))}><Wrench size={13} />Use on Order</button>
      </Header>
      <div className="grid shrink-0 grid-cols-[repeat(8,minmax(0,1fr))] items-end gap-3 border-b border-steel-200 bg-white px-4 py-3">
        <Field label="Recipe" className="col-span-2">
          <select className="input" value={p.recipe} onChange={set("recipe")}>
            <option value="">Any recipe</option>
            {recipes.map((r) => <option key={r.id} value={r.id}>{r.code} - {r.name}</option>)}
          </select>
        </Field>
        <Field label='Gauge (in)'><input className="input" placeholder="any" value={p.gauge} onChange={set("gauge")} /></Field>
        <Field label="Tolerance (+/-)"><input className="input" value={p.tol} onChange={set("tol")} /></Field>
        <Field label="Requirement">
          <select className="input" value={p.mode} onChange={set("mode")}>
            <option value="sheet">Minimum sheet size</option>
            <option value="blank">Blank diameter</option>
          </select>
        </Field>
        {p.mode === "sheet" ? (
          <>
            <Field label="Min width (in)"><input className="input" value={p.w} onChange={set("w")} /></Field>
            <Field label="Min length (in)"><input className="input" value={p.l} onChange={set("l")} /></Field>
          </>
        ) : (
          <>
            <Field label="Blank dia. (in)"><input className="input" value={p.dia} onChange={set("dia")} /></Field>
            <Field label="Blanks needed"><input className="input" value={p.need} onChange={set("need")} /></Field>
          </>
        )}
        <label className="flex h-7 items-center gap-2 text-[12px]"><input type="checkbox" className="accent-ac-red" checked={p.includeReserved} onChange={set("includeReserved")} />Include reserved</label>
      </div>
      <div className="flex h-8 shrink-0 items-center gap-4 border-b border-steel-200 bg-steel-50 px-4 text-[12px]">
        <span><b>{results.length}</b> matching batches</span>
        <span><b>{fmtNum(results.reduce((a, s) => a + s.quantity, 0))}</b> sheets</span>
        {p.mode === "blank" && Number(p.dia) > 0 && (
          <span>
            <b>{fmtNum(totalBlanks)}</b> blanks available
            {need > 0 && (totalBlanks >= need ? <span className="ml-2 chip border-emerald-300 bg-emerald-50 text-emerald-800">Covers order</span> : <span className="ml-2 chip border-amber-300 bg-amber-50 text-amber-800">Short {fmtNum(need - totalBlanks)}</span>)}
          </span>
        )}
        {sel.length > 0 && <span className="ml-auto font-semibold text-ac-red">{sel.length} selected</span>}
      </div>
      <DataGrid columns={cols} rows={results} rowKey={(s) => s.id} selectable selected={selected} onSelectedChange={setSelected} activeKey={activeId} onActivate={(s) => setActiveId(s.id)} onOpen={(s) => onUse([s])} emptyText="No restock sheets match these requirements." />
    </div>
  );
}

function YieldBar({ v }: { v: number }) {
  const c = v >= 75 ? "#16a34a" : v >= 50 ? "#d97706" : "#be0d3e";
  return (
    <span className="inline-flex w-full items-center justify-end gap-1.5">
      <span className="h-1.5 w-12 overflow-hidden rounded bg-steel-150"><span className="block h-full" style={{ width: `${Math.min(100, v)}%`, background: c }} /></span>
      <span className="w-9 text-right">{v.toFixed(0)}%</span>
    </span>
  );
}

// ---------------------------------------------------------------- Locations
export function LocationsView({ locations, sheets, onMove, onOpenInventory, canManage, onAdd, onEdit }: { locations: Location[]; sheets: CutSheet[]; onMove: (l: CutSheet[]) => void; onOpenInventory: OpenInventory; canManage?: boolean; onAdd?: () => void; onEdit?: (l: Location) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const racks = useMemo(() => {
    const m = new Map<string, Location[]>();
    for (const l of locations.filter((x) => x.zone === "CLAD Restock")) {
      const k = l.rack ?? "-";
      m.set(k, [...(m.get(k) ?? []), l]);
    }
    return [...m.entries()].sort();
  }, [locations]);
  const other = locations.filter((l) => l.zone !== "CLAD Restock");
  const current = locations.find((l) => l.id === sel);
  const contents = sheets.filter((s) => s.location_id === sel && onHand(s));
  const totalCap = locations.reduce((a, l) => a + l.capacity, 0);
  const totalUsed = locations.reduce((a, l) => a + l.sheets_on_hand, 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Header title="Storage Locations" sub={`Clad restock racks  |  ${fmtNum(totalUsed)} of ${fmtNum(totalCap)} sheet positions in use (${((totalUsed / Math.max(1, totalCap)) * 100).toFixed(0)}%)`}>
        {canManage && <button className="btn" onClick={onAdd}>Add Location</button>}
        {canManage && <button className="btn" disabled={!current} onClick={() => current && onEdit?.(current)}>Edit Location</button>}
        <Legend2 />
      </Header>
      <div className="flex min-h-0 flex-1">
        <div className="min-h-0 flex-1 overflow-auto bg-steel-100 p-4">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {racks.map(([rack, locs]) => {
              const bays = [...new Set(locs.map((l) => l.bay))].sort();
              const levels = [...new Set(locs.map((l) => l.level))].sort().reverse();
              return (
                <div key={rack} className="rounded-[3px] border border-steel-300 bg-white">
                  <div className="steel-texture flex h-7 items-center justify-between rounded-t-[3px] px-2.5 text-[12px] font-semibold text-white">
                    {rack}
                    <span className="text-[10.5px] font-normal text-steel-400">{locs.reduce((a, l) => a + l.sheets_on_hand, 0)} sheets</span>
                  </div>
                  <div className="p-2">
                    <div className="grid gap-1" style={{ gridTemplateColumns: `22px repeat(${bays.length}, minmax(0,1fr))` }}>
                      <div />
                      {bays.map((b) => <div key={b} className="text-center text-[10px] text-steel-500">Bay {b}</div>)}
                      {levels.map((lv) => (
                        <Row key={lv} lv={lv} bays={bays} locs={locs} sel={sel} setSel={setSel} />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 text-[11px] font-semibold tracking-wider text-steel-600 uppercase">Other areas</div>
          <div className="mt-2 grid grid-cols-3 gap-3">
            {other.map((l) => (
              <button key={l.id} onClick={() => setSel(l.id)} className={"rounded-[3px] border bg-white p-3 text-left hover:border-steel-400 " + (sel === l.id ? "border-ac-red ring-2 ring-ac-red/15" : "border-steel-300")}>
                <div className="flex items-center justify-between"><span className="font-mono text-[13px] font-semibold">{l.code}</span><span className="text-[11px] text-steel-500">{l.zone}</span></div>
                <div className="mt-1 text-[11.5px] text-steel-600">{l.description}</div>
                <FillBar used={l.sheets_on_hand} cap={l.capacity} />
              </button>
            ))}
          </div>
        </div>
        <aside className="flex w-[360px] shrink-0 flex-col border-l border-steel-300 bg-steel-50">
          <div className="panel-title">{current ? `Location ${current.code}` : "Location Contents"}</div>
          {current ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-steel-200 bg-white p-3 text-[12px]">
                <div className="text-steel-600">{current.description}</div>
                <FillBar used={current.sheets_on_hand} cap={current.capacity} />
                <div className="mt-2 flex gap-2">
                  <button className="btn" disabled={!contents.length} onClick={() => onMove(contents)}><ArrowRightLeft size={13} />Move all contents</button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-auto">
                {contents.map((s) => (
                  <button
                    key={s.id}
                    title="Open this batch in the inventory"
                    onClick={() => onOpenInventory({ recipeId: null, search: s.tag_no, statuses: ["In Stock", "Reserved"], sheetId: s.id })}
                    className="block w-full border-b border-steel-150 bg-white px-3 py-2 text-left text-[12px] hover:bg-ac-red-50"
                  >
                    <div className="flex items-center justify-between"><span className="font-mono font-semibold">{s.tag_no}</span><StatusChip s={s.status} /></div>
                    <div className="mt-0.5 flex items-center gap-2 text-steel-600">
                      <RecipeChip code={s.recipe_code} color={s.recipe_color} />
                      <span>{fmtGauge(s.gauge_in)}</span>
                      <span>{fmtSize(s.width_in, s.length_in)}</span>
                      <span className="ml-auto font-semibold text-ink">{s.quantity} sh</span>
                    </div>
                  </button>
                ))}
                {!contents.length && <div className="p-6 text-center text-[12px] text-steel-500">This location is empty.</div>}
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-[12px] text-steel-500">Click a rack position to see what is stored there.</div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Row({ lv, bays, locs, sel, setSel }: { lv: string | null; bays: (string | null)[]; locs: Location[]; sel: number | null; setSel: (n: number) => void }) {
  return (
    <>
      <div className="flex items-center justify-center text-[10px] text-steel-500">L{lv}</div>
      {bays.map((b) => {
        const l = locs.find((x) => x.bay === b && x.level === lv);
        if (!l) return <div key={b} />;
        const pct = l.sheets_on_hand / l.capacity;
        const bg = l.sheets_on_hand === 0 ? "#f3f4f6" : pct >= 0.9 ? "#f9d6df" : pct >= 0.6 ? "#fdecc8" : "#dcefe3";
        return (
          <button
            key={b}
            onClick={() => setSel(l.id)}
            title={`${l.code}: ${l.sheets_on_hand}/${l.capacity} sheets, ${l.batches_on_hand} batches`}
            className={"flex h-12 flex-col items-center justify-center rounded-[2px] border text-[10.5px] hover:border-steel-500 " + (sel === l.id ? "border-ac-red ring-2 ring-ac-red/20" : "border-steel-200")}
            style={{ background: bg }}
          >
            <span className="font-mono font-semibold">{l.code}</span>
            <span className="text-steel-600">{l.sheets_on_hand}/{l.capacity}</span>
          </button>
        );
      })}
    </>
  );
}

function FillBar({ used, cap }: { used: number; cap: number }) {
  const pct = Math.min(100, (used / Math.max(1, cap)) * 100);
  return (
    <div className="mt-2">
      <div className="flex justify-between text-[11px] text-steel-500"><span>{used} / {cap} sheets</span><span>{pct.toFixed(0)}%</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded bg-steel-150"><div className="h-full" style={{ width: `${pct}%`, background: pct >= 90 ? "#be0d3e" : pct >= 60 ? "#d97706" : "#16a34a" }} /></div>
    </div>
  );
}

function Legend2() {
  return (
    <div className="flex items-center gap-3 text-[11px] text-steel-600">
      {[["#f3f4f6", "Empty"], ["#dcefe3", "< 60%"], ["#fdecc8", "60-90%"], ["#f9d6df", "90%+"]].map(([c, t]) => (
        <span key={t} className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-[2px] border border-steel-300" style={{ background: c }} />{t}</span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- History
const TXN_TYPES: TxnType[] = ["RECEIVE", "USE", "SCRAP", "MOVE", "RESERVE", "UNRESERVE", "ADJUST"];

export function HistoryView({ txns, onOpenInventory }: { txns: SheetTxn[]; onOpenInventory: OpenInventory }) {
  const [types, setTypes] = useState<Set<TxnType>>(new Set(TXN_TYPES));
  const [days, setDays] = useState("90");
  const [q, setQ] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);
  const rows = useMemo(() => {
    const cutoff = days === "all" ? 0 : Date.now() - Number(days) * 86400000;
    const n = q.trim().toLowerCase();
    return txns.filter(
      (t) =>
        types.has(t.txn_type) &&
        new Date(t.created_at).getTime() >= cutoff &&
        (!n || [t.tag_no, t.order_no, t.reason, t.performed_by, t.recipe_code].some((v) => v?.toLowerCase().includes(n))),
    );
  }, [txns, types, days, q]);

  const cols: Column<SheetTxn>[] = [
    { key: "created_at", header: "Date / Time", width: 140, value: (t) => t.created_at, render: (t) => fmtDateTime(t.created_at) },
    { key: "txn_type", header: "Type", width: 90, render: (t) => <TxnChip t={t.txn_type} /> },
    { key: "tag_no", header: "Tag No.", width: 116, mono: true },
    { key: "recipe_code", header: "Recipe", width: 62 },
    { key: "spec", header: "Gauge / Size", width: 130, render: (t) => `${fmtGauge(t.gauge_in)}  ${fmtSize(t.width_in, t.length_in)}` },
    { key: "qty", header: "Qty", width: 54, align: "right" },
    { key: "weight_lb", header: "Weight (lb)", width: 80, align: "right", render: (t) => fmtNum(t.weight_lb, 1) },
    { key: "order_no", header: "Order", width: 96, mono: true },
    { key: "reason", header: "Reason", width: 170 },
    { key: "loc", header: "Location", width: 130, render: (t) => (t.txn_type === "MOVE" ? `${t.from_location} -> ${t.to_location}` : t.to_location ?? t.from_location ?? "") },
    { key: "performed_by", header: "By", width: 110 },
    { key: "notes", header: "Notes", width: 220 },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Header title="Transaction Log" sub="Complete audit trail of every receipt, usage, scrap, move, reservation and adjustment">
        <button className="btn" onClick={() => downloadCsv("cut-sheet-transactions.csv", rows.map((t) => ({ Date: t.created_at, Type: t.txn_type, Tag: t.tag_no, Recipe: t.recipe_code, Gauge: t.gauge_in, Width: t.width_in, Length: t.length_in, Qty: t.qty, Weight_lb: t.weight_lb, Order: t.order_no, Reason: t.reason, From: t.from_location, To: t.to_location, By: t.performed_by, Notes: t.notes })))}>
          <FileSpreadsheet size={13} />Export CSV
        </button>
      </Header>
      <div className="flex h-10 shrink-0 items-center gap-3 border-b border-steel-200 bg-white px-3">
        <div className="relative w-[260px]">
          <Search size={14} className="absolute top-1/2 left-2 -translate-y-1/2 text-steel-400" />
          <input className="input !pl-7" placeholder="Search tag, order, reason, operator..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !w-[130px]" value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option><option value="all">All history</option>
        </select>
        <div className="flex items-center gap-1">
          {TXN_TYPES.map((t) => (
            <button
              key={t}
              onClick={() => { const n = new Set(types); if (n.has(t)) n.delete(t); else n.add(t); setTypes(n); }}
              className={"rounded-[3px] border px-1.5 py-0.5 text-[10.5px] font-semibold " + (types.has(t) ? "border-steel-400 bg-steel-150 text-ink" : "border-steel-200 text-steel-400")}
            >
              {t}
            </button>
          ))}
        </div>
        <span className="ml-auto text-[11.5px] text-steel-500">{rows.length} transactions</span>
      </div>
      <DataGrid
        columns={cols}
        rows={rows}
        rowKey={(t) => t.id}
        activeKey={activeId}
        onActivate={(t) => setActiveId(t.id)}
        onOpen={(t) => onOpenInventory({ recipeId: null, search: t.tag_no, statuses: ["In Stock", "Reserved", "Used", "Scrapped"], sheetId: t.sheet_id })}
      />
      <div className="flex h-6 shrink-0 items-center border-t border-steel-200 bg-steel-50 px-3 text-[11px] text-steel-500">Double-click a transaction to open its batch in the inventory.</div>
    </div>
  );
}

// ---------------------------------------------------------------- Reports
type ReportId = "onhand-recipe" | "onhand-detail" | "onhand-location" | "aging" | "usage" | "scrap" | "utilization";
const REPORTS: { id: ReportId; title: string; desc: string; period?: boolean }[] = [
  { id: "onhand-recipe", title: "Stock On Hand - Summary", desc: "Batches, sheets and weight on hand by recipe and gauge" },
  { id: "onhand-detail", title: "Stock On Hand - Detail", desc: "Every batch currently in stock, sorted by recipe, gauge and size" },
  { id: "onhand-location", title: "Stock by Location", desc: "Contents of each rack position for cycle counting" },
  { id: "aging", title: "Inventory Aging", desc: "Sheets on hand by age bucket and recipe" },
  { id: "usage", title: "Usage by Order", desc: "Restock sheets consumed per order", period: true },
  { id: "scrap", title: "Scrap Summary", desc: "Scrapped sheets by reason and recipe", period: true },
  { id: "utilization", title: "Restock Utilization", desc: "Received vs. used vs. scrapped by recipe", period: true },
];

export function ReportsView({ sheets, txns, recipes }: { sheets: CutSheet[]; txns: SheetTxn[]; recipes: Recipe[]; locations: Location[] }) {
  const app = useApp();
  const [rid, setRid] = useState<ReportId>("onhand-recipe");
  const [days, setDays] = useState("90");
  const def = REPORTS.find((r) => r.id === rid)!;
  const cutoff = days === "all" ? 0 : Date.now() - Number(days) * 86400000;
  const period = txns.filter((t) => new Date(t.created_at).getTime() >= cutoff);
  const live = sheets.filter(onHand);

  const report = useMemo((): { columns: PrintColumn[]; rows: Record<string, string | number>[]; totals?: Record<string, string | number>; summary: [string, string][] } => {
    const lb = (n: number) => fmtNum(n, 1);
    switch (rid) {
      case "onhand-recipe": {
        const m = new Map<string, { recipe: string; layers: string; gauge: string; batches: number; sheets: number; lb: number }>();
        for (const s of live) {
          const k = s.recipe_code + "|" + s.gauge_in;
          const e = m.get(k) ?? { recipe: s.recipe_code, layers: s.layers, gauge: fmtGauge(s.gauge_in), batches: 0, sheets: 0, lb: 0 };
          e.batches++; e.sheets += s.quantity; e.lb += Number(s.weight_total_lb);
          m.set(k, e);
        }
        const rows = [...m.values()].sort((a, b) => a.recipe.localeCompare(b.recipe) || a.gauge.localeCompare(b.gauge)).map((e) => ({ ...e, lb: lb(e.lb) }));
        const t = { batches: live.length, sheets: live.reduce((a, s) => a + s.quantity, 0), lb: live.reduce((a, s) => a + Number(s.weight_total_lb), 0) };
        return {
          columns: [{ header: "Recipe", key: "recipe" }, { header: "Layers", key: "layers" }, { header: "Gauge", key: "gauge", align: "right" }, { header: "Batches", key: "batches", align: "right" }, { header: "Sheets", key: "sheets", align: "right" }, { header: "Weight (lb)", key: "lb", align: "right" }],
          rows, totals: { recipe: "TOTAL", batches: t.batches, sheets: t.sheets, lb: lb(t.lb) },
          summary: [["Batches", fmtNum(t.batches)], ["Sheets", fmtNum(t.sheets)], ["Weight", lb(t.lb) + " lb"], ["Recipes", String(new Set(live.map((s) => s.recipe_code)).size)]],
        };
      }
      case "onhand-detail": {
        const rows = [...live]
          .sort((a, b) => a.recipe_code.localeCompare(b.recipe_code) || Number(a.gauge_in) - Number(b.gauge_in) || Number(a.width_in) - Number(b.width_in))
          .map((s) => ({ tag: s.tag_no, recipe: s.recipe_code, gauge: fmtGauge(s.gauge_in), size: fmtSize(s.width_in, s.length_in), qty: s.quantity, lb: lb(Number(s.weight_total_lb)), loc: s.location_code ?? "", status: s.status, res: s.reserved_for ?? "", rcv: fmtDate(s.received_on), age: s.age_days }));
        return {
          columns: [{ header: "Tag", key: "tag" }, { header: "Recipe", key: "recipe" }, { header: "Gauge", key: "gauge", align: "right" }, { header: "Size", key: "size" }, { header: "Qty", key: "qty", align: "right" }, { header: "Weight (lb)", key: "lb", align: "right" }, { header: "Location", key: "loc" }, { header: "Status", key: "status" }, { header: "Reserved For", key: "res" }, { header: "Received", key: "rcv" }, { header: "Age (d)", key: "age", align: "right" }],
          rows, totals: { tag: "TOTAL", qty: live.reduce((a, s) => a + s.quantity, 0), lb: lb(live.reduce((a, s) => a + Number(s.weight_total_lb), 0)) },
          summary: [["Batches", fmtNum(live.length)], ["Sheets", fmtNum(live.reduce((a, s) => a + s.quantity, 0))]],
        };
      }
      case "onhand-location": {
        const rows = [...live]
          .sort((a, b) => (a.location_code ?? "").localeCompare(b.location_code ?? "") || a.tag_no.localeCompare(b.tag_no))
          .map((s) => ({ loc: s.location_code ?? "", tag: s.tag_no, recipe: s.recipe_code, gauge: fmtGauge(s.gauge_in), size: fmtSize(s.width_in, s.length_in), qty: s.quantity, counted: "______" }));
        return {
          columns: [{ header: "Location", key: "loc" }, { header: "Tag", key: "tag" }, { header: "Recipe", key: "recipe" }, { header: "Gauge", key: "gauge", align: "right" }, { header: "Size", key: "size" }, { header: "System Qty", key: "qty", align: "right" }, { header: "Counted", key: "counted", align: "center" }],
          rows, summary: [["Locations used", String(new Set(live.map((s) => s.location_code)).size)], ["Batches", fmtNum(live.length)]],
        };
      }
      case "aging": {
        const b = [[0, 30], [31, 90], [91, 180], [181, 365], [366, 1e9]] as const;
        const names = ["0-30", "31-90", "91-180", "181-365", ">365"];
        const rows = recipes
          .map((r) => {
            const l = live.filter((s) => s.recipe_id === r.id);
            const row: Record<string, string | number> = { recipe: r.code };
            b.forEach(([lo, hi], i) => (row[names[i]] = l.filter((s) => s.age_days >= lo && s.age_days <= hi).reduce((a, s) => a + s.quantity, 0)));
            row.total = l.reduce((a, s) => a + s.quantity, 0);
            return row;
          })
          .filter((r) => Number(r.total) > 0);
        const totals: Record<string, string | number> = { recipe: "TOTAL" };
        [...names, "total"].forEach((n) => (totals[n] = rows.reduce((a, r) => a + Number(r[n]), 0)));
        return {
          columns: [{ header: "Recipe", key: "recipe" }, ...names.map((n) => ({ header: n + " days", key: n, align: "right" as const })), { header: "Total", key: "total", align: "right" }],
          rows, totals, summary: [["Sheets > 1 yr", String(totals[">365"])], ["Sheets 181-365 d", String(totals["181-365"])]],
        };
      }
      case "usage": {
        const m = new Map<string, { order: string; batches: Set<string>; sheets: number; lb: number; first: string; last: string; recipes: Set<string> }>();
        for (const t of period.filter((t) => t.txn_type === "USE")) {
          const k = t.order_no ?? "(none)";
          const e = m.get(k) ?? { order: k, batches: new Set(), sheets: 0, lb: 0, first: t.created_at, last: t.created_at, recipes: new Set() };
          e.batches.add(t.tag_no); e.sheets += t.qty; e.lb += Number(t.weight_lb); e.recipes.add(t.recipe_code);
          if (t.created_at < e.first) e.first = t.created_at;
          if (t.created_at > e.last) e.last = t.created_at;
          m.set(k, e);
        }
        const rows = [...m.values()].sort((a, b) => b.last.localeCompare(a.last)).map((e) => ({ order: e.order, recipes: [...e.recipes].join(", "), batches: e.batches.size, sheets: e.sheets, lb: lb(e.lb), date: fmtDate(e.last) }));
        const tot = rows.reduce((a, r) => a + r.sheets, 0);
        return {
          columns: [{ header: "Order", key: "order" }, { header: "Recipes", key: "recipes" }, { header: "Batches", key: "batches", align: "right" }, { header: "Sheets Used", key: "sheets", align: "right" }, { header: "Weight (lb)", key: "lb", align: "right" }, { header: "Last Used", key: "date" }],
          rows, totals: { order: "TOTAL", sheets: tot, lb: lb([...m.values()].reduce((a, e) => a + e.lb, 0)) },
          summary: [["Orders", String(rows.length)], ["Sheets used", fmtNum(tot)]],
        };
      }
      case "scrap": {
        const m = new Map<string, { reason: string; recipe: string; events: number; sheets: number; lb: number }>();
        for (const t of period.filter((t) => t.txn_type === "SCRAP")) {
          const k = (t.reason ?? "") + "|" + t.recipe_code;
          const e = m.get(k) ?? { reason: t.reason ?? "", recipe: t.recipe_code, events: 0, sheets: 0, lb: 0 };
          e.events++; e.sheets += t.qty; e.lb += Number(t.weight_lb);
          m.set(k, e);
        }
        const rows = [...m.values()].sort((a, b) => b.sheets - a.sheets).map((e) => ({ ...e, lb: lb(e.lb) }));
        const tot = rows.reduce((a, r) => a + r.sheets, 0);
        return {
          columns: [{ header: "Reason", key: "reason" }, { header: "Recipe", key: "recipe" }, { header: "Events", key: "events", align: "right" }, { header: "Sheets", key: "sheets", align: "right" }, { header: "Weight (lb)", key: "lb", align: "right" }],
          rows, totals: { reason: "TOTAL", sheets: tot, lb: lb([...m.values()].reduce((a, e) => a + e.lb, 0)) },
          summary: [["Sheets scrapped", fmtNum(tot)], ["Top reason", rows[0]?.reason ?? "-"]],
        };
      }
      case "utilization": {
        const rows = recipes
          .map((r) => {
            const tt = period.filter((t) => t.recipe_code === r.code);
            const rec = tt.filter((t) => t.txn_type === "RECEIVE").reduce((a, t) => a + t.qty, 0);
            const used = tt.filter((t) => t.txn_type === "USE").reduce((a, t) => a + t.qty, 0);
            const scr = tt.filter((t) => t.txn_type === "SCRAP").reduce((a, t) => a + t.qty, 0);
            const oh = live.filter((s) => s.recipe_id === r.id).reduce((a, s) => a + s.quantity, 0);
            return { recipe: r.code, received: rec, used, scrapped: scr, onhand: oh, util: used + scr ? ((used / (used + scr)) * 100).toFixed(0) + "%" : "-" };
          })
          .filter((r) => r.received || r.used || r.scrapped || r.onhand);
        const T = (k: "received" | "used" | "scrapped" | "onhand") => rows.reduce((a, r) => a + r[k], 0);
        return {
          columns: [{ header: "Recipe", key: "recipe" }, { header: "Received", key: "received", align: "right" }, { header: "Used on Orders", key: "used", align: "right" }, { header: "Scrapped", key: "scrapped", align: "right" }, { header: "On Hand Now", key: "onhand", align: "right" }, { header: "Utilization", key: "util", align: "right" }],
          rows, totals: { recipe: "TOTAL", received: T("received"), used: T("used"), scrapped: T("scrapped"), onhand: T("onhand"), util: T("used") + T("scrapped") ? ((T("used") / (T("used") + T("scrapped"))) * 100).toFixed(0) + "%" : "-" },
          summary: [["Received", fmtNum(T("received"))], ["Used", fmtNum(T("used"))], ["Scrapped", fmtNum(T("scrapped"))]],
        };
      }
    }
  }, [rid, live, period, recipes]);

  const periodLabel = days === "all" ? "All history" : `Last ${days} days`;

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex w-[260px] shrink-0 flex-col border-r border-steel-200 bg-steel-50">
        <div className="panel-title">Report Library</div>
        <div className="flex flex-col gap-px p-1.5">
          {REPORTS.map((r) => (
            <button key={r.id} onClick={() => setRid(r.id)} className="nav-item !h-auto flex-col !items-start py-1.5" data-active={rid === r.id}>
              <span>{r.title}</span>
              <span className="text-[11px] font-normal text-steel-500">{r.desc}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <Header title={def.title} sub={def.desc + (def.period ? `  |  ${periodLabel}` : "  |  As of now")}>
          {def.period && (
            <select className="input !w-[140px]" value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option><option value="all">All history</option>
            </select>
          )}
          <button className="btn" onClick={() => downloadCsv(`${rid}.csv`, report.rows)}><FileSpreadsheet size={13} />Export CSV</button>
          <button className="btn btn-primary" onClick={() => printReport({ title: def.title, subtitle: "Clad Department - Restock Cut Sheets" + (def.period ? `  |  ${periodLabel}` : ""), user: app.user, summary: report.summary, sections: [{ columns: report.columns, rows: report.rows, totals: report.totals }] })}>
            <Printer size={13} />Print / PDF
          </button>
        </Header>
        <div className="min-h-0 flex-1 overflow-auto bg-steel-100 p-4">
          <div className="mx-auto max-w-[1100px] rounded-[3px] border border-steel-300 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b-[3px] border-ac-red pb-3">
              <img src="/brand/logo-black.png" alt="All-Clad" className="h-10" />
              <div className="text-right">
                <div className="text-[15px] font-semibold">{def.title}</div>
                <div className="text-[11px] text-steel-500">Clad Department - Restock Cut Sheets  |  {def.period ? periodLabel : "As of " + new Date().toLocaleDateString()}</div>
              </div>
            </div>
            <div className="my-3 flex gap-2">
              {report.summary.map(([k, v]) => (
                <div key={k} className="min-w-[120px] rounded-[3px] border border-steel-200 px-3 py-1.5">
                  <div className="text-[10px] font-semibold tracking-wider text-steel-500 uppercase">{k}</div>
                  <div className="text-[15px] font-semibold">{v}</div>
                </div>
              ))}
            </div>
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr>{report.columns.map((c) => <th key={c.key} className="border border-steel-300 bg-steel-100 px-2 py-1.5 text-[11px] font-semibold" style={{ textAlign: c.align ?? "left" }}>{c.header}</th>)}</tr>
              </thead>
              <tbody>
                {report.rows.map((r, i) => (
                  <tr key={i} className="even:bg-steel-50">{report.columns.map((c) => <td key={c.key} className="border border-steel-200 px-2 py-1" style={{ textAlign: c.align ?? "left" }}>{r[c.key]}</td>)}</tr>
                ))}
                {!report.rows.length && <tr><td colSpan={report.columns.length} className="border border-steel-200 p-6 text-center text-steel-500">No data for this period.</td></tr>}
              </tbody>
              {report.totals && (
                <tfoot><tr>{report.columns.map((c) => <td key={c.key} className="border border-steel-300 bg-steel-100 px-2 py-1.5 font-semibold" style={{ textAlign: c.align ?? "left" }}>{report.totals![c.key] ?? ""}</td>)}</tr></tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}