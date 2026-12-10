"use client";

import {
  ArrowRightLeft,
  BarChart3,
  Bookmark,
  BookmarkX,
  Boxes,
  ClipboardList,
  Component,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  MapPin,
  PackagePlus,
  Printer,
  RefreshCw,
  Search,
  SearchCheck,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthGate";
import { LocationDialog, MaterialDialog } from "@/components/catalog/dialogs";
import { MaterialsView } from "@/components/catalog/MaterialsView";
import { useApp } from "@/components/shell/AppContext";
import { ContextMenu, type MenuItem } from "@/components/shell/ContextMenu";
import { DataGrid, type Column } from "@/components/shell/DataGrid";
import { Ribbon, RibbonButton, RibbonGroup } from "@/components/shell/Ribbon";
import { fetchAll, supabase } from "@/lib/supabase";
import { downloadCsv, fmtDate, fmtDateTime, fmtGauge, fmtNum, fmtSize } from "@/lib/format";
import type { CutSheet, Location, Recipe, SheetStatus, SheetTxn } from "@/lib/types";
import { AdjustDialog, MoveDialog, ProcessDialog, ReceiveDialog, ReserveDialog, TagDialog } from "./dialogs";
import { LayerStack, RecipeChip, StatusChip, TxnChip } from "./shared";
import { FindMatchView, HistoryView, LocationsView, OverviewView, ReportsView } from "./views";

export type CsView = "overview" | "inventory" | "match" | "locations" | "history" | "reports" | "materials";

type DialogState =
  | { k: "receive" }
  | { k: "use"; sheets: CutSheet[] }
  | { k: "scrap"; sheets: CutSheet[] }
  | { k: "move"; sheets: CutSheet[] }
  | { k: "reserve"; sheets: CutSheet[] }
  | { k: "adjust"; sheet: CutSheet }
  | { k: "tags"; sheets: CutSheet[] }
  | { k: "material"; recipe?: Recipe }
  | { k: "location"; location?: Location }
  | null;

const STATUSES: SheetStatus[] = ["In Stock", "Reserved", "Used", "Scrapped"];

export function CutSheetModule({ active }: { active: boolean }) {
  const app = useApp();
  const auth = useAuth();
  const guard = (fn: () => void) => {
    if (!auth.canWrite) {
      app.toast("info", "Sign in to change records. Guest access is view only.");
      return;
    }
    fn();
  };
  const [view, setView] = useState<CsView>("inventory");
  const [sheets, setSheets] = useState<CutSheet[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [txns, setTxns] = useState<SheetTxn[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<number | string>>(new Set());
  const [activeId, setActiveId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);

  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState<Set<SheetStatus>>(new Set(["In Stock", "Reserved"]));
  const [recipeF, setRecipeF] = useState<number | null>(null);
  const [zoneF, setZoneF] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    app.setStatus("Loading...");
    const [s, r, l, t] = await Promise.all([
      fetchAll<CutSheet>((a, b) => supabase.from("v_cut_sheets").select("*").order("received_on", { ascending: false }).order("id").range(a, b)),
      supabase.from("clad_recipes").select("*").order("ply").order("code"),
      supabase.from("v_location_usage").select("*").order("zone").order("code"),
      fetchAll<SheetTxn>((a, b) => supabase.from("v_sheet_transactions").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }).range(a, b)),
    ]);
    const err = s.error || r.error || l.error || t.error;
    if (err) {
      app.toast("error", "Database error: " + err.message);
      app.setOnline(false);
    } else {
      setSheets(s.data as CutSheet[]);
      setRecipes(r.data as Recipe[]);
      setLocations(l.data as Location[]);
      setTxns(t.data as SheetTxn[]);
      app.markSynced();
    }
    setLoading(false);
    app.setStatus("Ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!active) return;
    const r = () => load();
    const k = (e: KeyboardEvent) => {
      if (document.querySelector("[role=dialog]")) return;
      if (e.ctrlKey && e.key.toLowerCase() === "n") { e.preventDefault(); guard(() => setDialog({ k: "receive" })); }
      if (e.ctrlKey && e.key.toLowerCase() === "f") { e.preventDefault(); setView("inventory"); setTimeout(() => searchRef.current?.focus(), 0); }
    };
    window.addEventListener("ac:refresh", r);
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("ac:refresh", r); window.removeEventListener("keydown", k); };
  }, [active, load]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return sheets.filter((s) => {
      if (!statusF.has(s.status)) return false;
      if (recipeF && s.recipe_id !== recipeF) return false;
      if (zoneF && s.location_zone !== zoneF) return false;
      if (!needle) return true;
      return [s.tag_no, s.recipe_code, s.recipe_name, s.location_code, s.source_order, s.reserved_for, s.heat_lot, `${Number(s.width_in)}x${Number(s.length_in)}`, Number(s.gauge_in).toFixed(3)]
        .some((v) => v && String(v).toLowerCase().includes(needle));
    });
  }, [sheets, q, statusF, recipeF, zoneF]);

  useEffect(() => {
    if (!active) return;
    app.setCounts(view === "inventory" ? { records: filtered.length, selected: selected.size } : view === "history" ? { records: txns.length } : {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, view, filtered.length, selected.size, txns.length]);

  const selSheets = useMemo(() => sheets.filter((s) => selected.has(s.id)), [sheets, selected]);
  const openSel = selSheets.filter((s) => s.quantity > 0);
  const activeSheet = sheets.find((s) => s.id === activeId) ?? null;
  const activeTxns = useMemo(() => txns.filter((t) => t.sheet_id === activeId), [txns, activeId]);

  const done = (msg: string) => {
    setDialog(null);
    setSelected(new Set());
    app.toast("success", msg);
    app.setStatus(msg);
    load();
  };

  const counts = useMemo(() => {
    const byStatus: Record<string, number> = {};
    const byRecipe: Record<number, number> = {};
    const byZone: Record<string, number> = {};
    for (const s of sheets) {
      byStatus[s.status] = (byStatus[s.status] ?? 0) + 1;
      if (statusF.has(s.status)) {
        byRecipe[s.recipe_id] = (byRecipe[s.recipe_id] ?? 0) + 1;
        if (s.location_zone) byZone[s.location_zone] = (byZone[s.location_zone] ?? 0) + 1;
      }
    }
    return { byStatus, byRecipe, byZone };
  }, [sheets, statusF]);

  const columns: Column<CutSheet>[] = [
    { key: "tag_no", header: "Tag No.", width: 118, mono: true },
    { key: "status", header: "Status", width: 86, render: (s) => <StatusChip s={s.status} /> },
    { key: "recipe_code", header: "Recipe", width: 74, render: (s) => <RecipeChip code={s.recipe_code} color={s.recipe_color} /> },
    { key: "ply", header: "Ply", width: 42, align: "center" },
    { key: "gauge_in", header: "Gauge", width: 66, align: "right", value: (s) => Number(s.gauge_in), render: (s) => fmtGauge(s.gauge_in) },
    { key: "width_in", header: "Width", width: 58, align: "right", value: (s) => Number(s.width_in), render: (s) => `${Number(s.width_in)}"` },
    { key: "length_in", header: "Length", width: 60, align: "right", value: (s) => Number(s.length_in), render: (s) => `${Number(s.length_in)}"` },
    { key: "quantity", header: "On Hand", width: 70, align: "right", value: (s) => s.quantity, render: (s) => <b>{s.quantity}</b> },
    { key: "original_qty", header: "Orig.", width: 50, align: "right" },
    { key: "weight_total_lb", header: "Weight (lb)", width: 84, align: "right", value: (s) => Number(s.weight_total_lb), render: (s) => fmtNum(s.weight_total_lb, 1) },
    { key: "location_code", header: "Location", width: 84, render: (s) => <span className="font-mono text-[12px]">{s.location_code}</span> },
    { key: "condition", header: "Condition", width: 112 },
    { key: "source_order", header: "Overcut From", width: 96, mono: true },
    { key: "reserved_for", header: "Reserved For", width: 96, mono: true, render: (s) => s.reserved_for ? <span className="font-semibold text-amber-700">{s.reserved_for}</span> : "" },
    { key: "received_on", header: "Received", width: 86, render: (s) => fmtDate(s.received_on) },
    { key: "age_days", header: "Age (d)", width: 62, align: "right", render: (s) => <span className={s.age_days > 365 ? "font-semibold text-ac-red" : s.age_days > 180 ? "text-amber-700" : ""}>{s.age_days}</span> },
    { key: "heat_lot", header: "Heat/Lot", width: 92 },
  ];

  const menuItems: MenuItem[] = [
    { label: "Use on Order...", icon: Wrench, onClick: () => guard(() => setDialog({ k: "use", sheets: openSel })), disabled: !openSel.length },
    { label: "Scrap...", icon: Trash2, onClick: () => guard(() => setDialog({ k: "scrap", sheets: openSel })), disabled: !openSel.length, danger: true },
    "sep",
    { label: "Reserve for Order...", icon: Bookmark, onClick: () => guard(() => setDialog({ k: "reserve", sheets: openSel })), disabled: !openSel.length },
    { label: "Move to Location...", icon: ArrowRightLeft, onClick: () => guard(() => setDialog({ k: "move", sheets: openSel })), disabled: !openSel.length },
    { label: "Adjust Count...", icon: SlidersHorizontal, onClick: () => activeSheet && guard(() => setDialog({ k: "adjust", sheet: activeSheet })), disabled: !activeSheet },
    "sep",
    { label: "Print Tag(s)", icon: Printer, onClick: () => setDialog({ k: "tags", sheets: selSheets }), disabled: !selSheets.length },
  ];

  const needOpen = {
    hint: "Select one or more batches in the Restock Inventory grid first: tick the checkboxes, or Ctrl/Shift+click rows.",
    onBlocked: () => setView("inventory"),
  };

  const openInventory = (opts: { recipeId?: number | null; search?: string; statuses?: SheetStatus[]; sheetId?: number }) => {
    setView("inventory");
    if (opts.recipeId !== undefined) setRecipeF(opts.recipeId);
    if (opts.search !== undefined) setQ(opts.search);
    if (opts.statuses) setStatusF(new Set(opts.statuses));
    setZoneF(null);
    if (opts.sheetId) {
      setActiveId(opts.sheetId);
      setSelected(new Set([opts.sheetId]));
    }
  };

  const sections: { id: CsView; label: string; icon: typeof Boxes }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "inventory", label: "Restock Inventory", icon: Boxes },
    { id: "match", label: "Find Sheets for Order", icon: SearchCheck },
    { id: "locations", label: "Storage Locations", icon: MapPin },
    { id: "history", label: "Transaction Log", icon: History },
    { id: "reports", label: "Reports", icon: BarChart3 },
  ];
  const NAV = sections.filter((n) => auth.can(`cutsheets.${n.id}`));
  if (auth.canManage) NAV.push({ id: "materials", label: "Materials", icon: Component });

  useEffect(() => {
    const allowed = view === "materials" ? auth.canManage : auth.can(`cutsheets.${view}`);
    if (!allowed && NAV[0]) setView(NAV[0].id);
  }, [view, auth, NAV]);

  return (
    <>
      <Ribbon>
        <RibbonGroup label="Restock">
          <RibbonButton icon={PackagePlus} label="Receive" accent onClick={() => guard(() => setDialog({ k: "receive" }))} title="Receive new overcut sheets (Ctrl+N)" />
        </RibbonGroup>
        <RibbonGroup label="Disposition">
          <RibbonButton icon={Wrench} label="Use on Order" {...needOpen} disabled={!openSel.length} onClick={() => guard(() => setDialog({ k: "use", sheets: openSel }))} />
          <RibbonButton icon={Trash2} label="Scrap" {...needOpen} disabled={!openSel.length} onClick={() => guard(() => setDialog({ k: "scrap", sheets: openSel }))} />
          <RibbonButton icon={Bookmark} label="Reserve" {...needOpen} disabled={!openSel.length} onClick={() => guard(() => setDialog({ k: "reserve", sheets: openSel }))} />
          <RibbonButton
            icon={BookmarkX}
            label="Release"
            hint="Select one or more Reserved batches in the inventory grid to release them." onBlocked={() => { setView("inventory"); setStatusF(new Set(["Reserved"])); }}
            disabled={!selSheets.some((s) => s.status === "Reserved")}
            onClick={() => guard(async () => {
              const ids = selSheets.filter((s) => s.status === "Reserved").map((s) => s.id);
              const { error } = await supabase.rpc("cs_reserve", { p_ids: ids, p_order: "", p_user: app.user });
              if (error) app.toast("error", error.message);
              else done(`Released ${ids.length} reservation(s)`);
            })}
          />
        </RibbonGroup>
        <RibbonGroup label="Inventory">
          <RibbonButton icon={ArrowRightLeft} label="Move" {...needOpen} disabled={!openSel.length} onClick={() => guard(() => setDialog({ k: "move", sheets: openSel }))} />
          <RibbonButton icon={SlidersHorizontal} label="Adjust Count" hint="Click a batch in the Restock Inventory grid first, then click Adjust Count." onBlocked={() => setView("inventory")} disabled={!activeSheet} onClick={() => activeSheet && guard(() => setDialog({ k: "adjust", sheet: activeSheet }))} />
          <RibbonButton icon={Printer} label="Print Tags" {...needOpen} disabled={!selSheets.length} onClick={() => guard(() => setDialog({ k: "tags", sheets: selSheets }))} />
        </RibbonGroup>
        <RibbonGroup label="Data">
          <RibbonButton icon={RefreshCw} label="Refresh" onClick={load} title="Refresh (F5)" />
          <RibbonButton
            icon={FileSpreadsheet}
            label="Export CSV"
            onClick={() =>
              downloadCsv(
                `restock-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
                filtered.map((s) => ({
                  Tag: s.tag_no, Status: s.status, Recipe: s.recipe_code, Ply: s.ply, Layers: s.layers, Gauge_in: s.gauge_in, Width_in: s.width_in,
                  Length_in: s.length_in, On_Hand: s.quantity, Original_Qty: s.original_qty, Weight_lb: s.weight_total_lb, Location: s.location_code,
                  Condition: s.condition, Overcut_From: s.source_order, Reserved_For: s.reserved_for, Heat_Lot: s.heat_lot, Received: s.received_on, Age_Days: s.age_days,
                })),
              )
            }
          />
        </RibbonGroup>
        {auth.canManage && (
          <RibbonGroup label="Catalog">
            <RibbonButton icon={Component} label="Materials" accent onClick={() => setView("materials")} title="Add or edit clad materials" />
            <RibbonButton icon={MapPin} label="Add Location" onClick={() => guard(() => setDialog({ k: "location" }))} />
          </RibbonGroup>
        )}
        <RibbonGroup label="Analyze">
          <RibbonButton icon={SearchCheck} label="Find Match" disabled={!auth.can("cutsheets.match")} hint="Your role does not include Find Sheets for Order." onClick={() => setView("match")} />
          <RibbonButton icon={ClipboardList} label="Reports" disabled={!auth.can("cutsheets.reports")} hint="Your role does not include Reports." onClick={() => setView("reports")} />
        </RibbonGroup>
      </Ribbon>

      <div className="flex min-h-0 flex-1">
        {/* Navigator */}
        <aside className="no-print flex w-[228px] shrink-0 flex-col border-r border-steel-300 bg-steel-50">
          <div className="panel-title">Clad Department</div>
          <div className="flex flex-col gap-px p-1.5">
            {NAV.map((n) => (
              <button key={n.id} className="nav-item" data-active={view === n.id} onClick={() => setView(n.id)}>
                <n.icon size={15} className={view === n.id ? "text-ac-red" : "text-steel-500"} />
                {n.label}
              </button>
            ))}
          </div>
          {view === "inventory" && (
            <div className="min-h-0 flex-1 overflow-auto border-t border-steel-200">
              <div className="panel-title !bg-transparent">Status</div>
              <div className="px-2.5 py-1.5">
                {STATUSES.map((s) => (
                  <label key={s} className="flex h-6 items-center gap-2 text-[12.5px]">
                    <input
                      type="checkbox"
                      className="accent-ac-red"
                      checked={statusF.has(s)}
                      onChange={() => {
                        const n = new Set(statusF);
                        if (n.has(s)) n.delete(s);
                        else n.add(s);
                        setStatusF(n);
                      }}
                    />
                    <span className="flex-1">{s}</span>
                    <span className="text-[11px] text-steel-500">{counts.byStatus[s] ?? 0}</span>
                  </label>
                ))}
              </div>
              <div className="panel-title !bg-transparent">Recipe</div>
              <div className="p-1.5">
                <FilterRow label="All recipes" active={recipeF == null} onClick={() => setRecipeF(null)} count={Object.values(counts.byRecipe).reduce((a, b) => a + b, 0)} />
                {recipes.map((r) => (
                  <FilterRow
                    key={r.id}
                    label={<><span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: r.color }} />{r.code}<span className="truncate text-[11px] text-steel-500">{r.ply}-ply</span></>}
                    active={recipeF === r.id}
                    onClick={() => setRecipeF(recipeF === r.id ? null : r.id)}
                    count={counts.byRecipe[r.id] ?? 0}
                  />
                ))}
              </div>
              <div className="panel-title !bg-transparent">Zone</div>
              <div className="p-1.5">
                <FilterRow label="All zones" active={zoneF == null} onClick={() => setZoneF(null)} />
                {Object.keys(counts.byZone).sort().map((z) => (
                  <FilterRow key={z} label={z} active={zoneF === z} onClick={() => setZoneF(zoneF === z ? null : z)} count={counts.byZone[z]} />
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Workspace */}
        <section className="flex min-w-0 flex-1 flex-col bg-white">
          {view === "inventory" && (
            <>
              <div className="flex h-9 shrink-0 items-center gap-2 border-b border-steel-200 bg-steel-50 px-2">
                <div className="relative w-[320px]">
                  <Search size={14} className="absolute top-1/2 left-2 -translate-y-1/2 text-steel-400" />
                  <input ref={searchRef} className="input !pl-7" placeholder="Search tag, order, size (e.g. 18x36), gauge, location...  (Ctrl+F)" value={q} onChange={(e) => setQ(e.target.value)} />
                  {q && <button className="absolute top-1/2 right-1.5 -translate-y-1/2 text-steel-400 hover:text-ink" onClick={() => setQ("")}><X size={13} /></button>}
                </div>
                <span className="text-[11.5px] text-steel-500">
                  {filtered.length} batches  |  {fmtNum(filtered.reduce((a, s) => a + s.quantity, 0))} sheets  |  {fmtNum(filtered.reduce((a, s) => a + Number(s.weight_total_lb), 0), 0)} lb
                </span>
                {selected.size > 0 && (
                  <div className="ml-auto flex items-center gap-1.5">
                    <span className="mr-1 text-[11.5px] font-semibold text-ac-red">{selected.size} selected</span>
                    <button className="btn" disabled={!openSel.length} onClick={() => guard(() => setDialog({ k: "use", sheets: openSel }))}><Wrench size={13} />Use on Order</button>
                    <button className="btn" disabled={!openSel.length} onClick={() => guard(() => setDialog({ k: "scrap", sheets: openSel }))}><Trash2 size={13} />Scrap</button>
                    <button className="btn btn-ghost" onClick={() => setSelected(new Set())}>Clear</button>
                  </div>
                )}
              </div>
              {loading && !sheets.length ? (
                <div className="flex flex-1 items-center justify-center text-steel-500">Loading inventory...</div>
              ) : (
                <DataGrid
                  columns={columns}
                  rows={filtered}
                  rowKey={(s) => s.id}
                  selectable
                  selected={selected}
                  onSelectedChange={setSelected}
                  activeKey={activeId}
                  onActivate={(s) => setActiveId(s.id)}
                  onOpen={(s) => s.quantity > 0 && guard(() => setDialog({ k: "use", sheets: [s] }))}
                  onContextMenu={(_, e) => setMenu({ x: e.clientX, y: e.clientY })}
                  emptyText="No restock sheets match the current filters."
                />
              )}
            </>
          )}
          {view === "overview" && <OverviewView sheets={sheets} txns={txns} recipes={recipes} locations={locations} onNavigate={setView} onOpenInventory={openInventory} />}
          {view === "match" && (
            <FindMatchView
              sheets={sheets}
              recipes={recipes}
              onUse={(list) => guard(() => setDialog({ k: "use", sheets: list }))}
              onReserve={(list) => guard(() => setDialog({ k: "reserve", sheets: list }))}
            />
          )}
          {view === "locations" && (
            <LocationsView
              locations={locations}
              sheets={sheets}
              canManage={auth.canManage && auth.canWrite}
              onAdd={() => guard(() => setDialog({ k: "location" }))}
              onEdit={(l) => guard(() => setDialog({ k: "location", location: l }))}
              onMove={(list) => guard(() => setDialog({ k: "move", sheets: list }))}
              onOpenInventory={openInventory}
            />
          )}
          {view === "history" && <HistoryView txns={txns} onOpenInventory={openInventory} />}
          {view === "reports" && <ReportsView sheets={sheets} txns={txns} recipes={recipes} locations={locations} />}
          {view === "materials" && auth.canManage && (
            <MaterialsView recipes={recipes} onAdd={() => guard(() => setDialog({ k: "material" }))} onEdit={(r) => guard(() => setDialog({ k: "material", recipe: r }))} />
          )}
        </section>

        {/* Properties panel */}
        {view === "inventory" && (
          <aside className="no-print flex w-[300px] shrink-0 flex-col border-l border-steel-300 bg-steel-50">
            <div className="panel-title">Batch Properties</div>
            {activeSheet ? (
              <div className="min-h-0 flex-1 overflow-auto">
                <div className="border-b border-steel-200 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[15px] font-bold">{activeSheet.tag_no}</span>
                    <StatusChip s={activeSheet.status} />
                  </div>
                  <div className="mt-0.5 text-[12px] text-steel-600">{activeSheet.recipe_name}</div>
                  <div className="mt-2.5"><LayerStack recipe={activeSheet} height={58} /></div>
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                    <Mini k="On hand" v={`${activeSheet.quantity} / ${activeSheet.original_qty}`} />
                    <Mini k="Weight" v={`${fmtNum(activeSheet.weight_total_lb, 0)} lb`} />
                    <Mini k="Age" v={`${activeSheet.age_days} d`} />
                  </div>
                  {activeSheet.quantity > 0 ? (
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                      <button className="btn btn-primary justify-center" onClick={() => guard(() => setDialog({ k: "use", sheets: [activeSheet] }))}><Wrench size={13} />Use on Order</button>
                      <button className="btn justify-center" onClick={() => guard(() => setDialog({ k: "scrap", sheets: [activeSheet] }))}><Trash2 size={13} />Scrap</button>
                      <button className="btn justify-center" onClick={() => guard(() => setDialog({ k: "move", sheets: [activeSheet] }))}><ArrowRightLeft size={13} />Move</button>
                      {activeSheet.status === "Reserved" ? (
                        <button
                          className="btn justify-center"
                          onClick={() => guard(async () => {
                            const { error } = await supabase.rpc("cs_reserve", { p_ids: [activeSheet.id], p_order: "", p_user: app.user });
                            if (error) app.toast("error", error.message);
                            else done(`Released reservation on ${activeSheet.tag_no}`);
                          })}
                        >
                          <BookmarkX size={13} />Release
                        </button>
                      ) : (
                        <button className="btn justify-center" onClick={() => guard(() => setDialog({ k: "reserve", sheets: [activeSheet] }))}><Bookmark size={13} />Reserve</button>
                      )}
                      <button className="btn justify-center" onClick={() => guard(() => setDialog({ k: "adjust", sheet: activeSheet }))}><SlidersHorizontal size={13} />Adjust</button>
                      <button className="btn justify-center" onClick={() => guard(() => setDialog({ k: "tags", sheets: [activeSheet] }))}><Printer size={13} />Print Tag</button>
                    </div>
                  ) : (
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                      <button className="btn justify-center" onClick={() => guard(() => setDialog({ k: "adjust", sheet: activeSheet }))}><SlidersHorizontal size={13} />Adjust</button>
                      <button className="btn justify-center" onClick={() => guard(() => setDialog({ k: "tags", sheets: [activeSheet] }))}><Printer size={13} />Print Tag</button>
                    </div>
                  )}
                </div>
                <dl className="px-3 py-1.5">
                  <Prop k="Recipe">{activeSheet.recipe_code} ({activeSheet.ply}-ply)</Prop>
                  <Prop k="Layers">{activeSheet.layers}</Prop>
                  <Prop k="Gauge">{fmtGauge(activeSheet.gauge_in)}</Prop>
                  <Prop k="Size">{fmtSize(activeSheet.width_in, activeSheet.length_in)}</Prop>
                  <Prop k="Wt / sheet">{fmtNum(activeSheet.weight_each_lb, 2)} lb</Prop>
                  <Prop k="Location">{activeSheet.location_code} <span className="text-steel-500">({activeSheet.location_zone})</span></Prop>
                  <Prop k="Condition">{activeSheet.condition}</Prop>
                  <Prop k="Overcut from">{activeSheet.source_order ?? "-"}</Prop>
                  <Prop k="Reserved for">{activeSheet.reserved_for ?? "-"}</Prop>
                  <Prop k="Heat / lot">{activeSheet.heat_lot ?? "-"}</Prop>
                  <Prop k="Received">{fmtDate(activeSheet.received_on)} by {activeSheet.received_by}</Prop>
                  {activeSheet.notes && <Prop k="Notes">{activeSheet.notes}</Prop>}
                </dl>
                <div className="panel-title mt-1 !bg-transparent">Batch History</div>
                <div className="px-3 pb-3">
                  {activeTxns.map((t) => (
                    <div key={t.id} className="relative border-l-2 border-steel-200 py-1.5 pl-3">
                      <span className="absolute top-2.5 -left-[5px] h-2 w-2 rounded-full border-2 border-white bg-steel-400" />
                      <div className="flex items-center gap-2"><TxnChip t={t.txn_type} /><span className="text-[11px] text-steel-500">{fmtDateTime(t.created_at)}</span></div>
                      <div className="mt-0.5 text-[12px]">
                        {t.txn_type === "MOVE" ? `${t.from_location} -> ${t.to_location}` : `${t.qty > 0 ? t.qty : t.qty} sheet(s)`}
                        {t.order_no && <> - <b>{t.order_no}</b></>}
                        {t.reason && <> - {t.reason}</>}
                      </div>
                      <div className="text-[11px] text-steel-500">{t.performed_by}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-6 text-center text-[12px] text-steel-500">Select a batch to view its properties and history.<br /><br />Ctrl+Click or Shift+Click to select several batches, then use <b>Use on Order</b> or <b>Scrap</b>.</div>
            )}
          </aside>
        )}
      </div>

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menuItems} onClose={() => setMenu(null)} />}
      {dialog?.k === "receive" && <ReceiveDialog recipes={recipes} locations={locations} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "use" && <ProcessDialog mode="USE" sheets={dialog.sheets} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "scrap" && <ProcessDialog mode="SCRAP" sheets={dialog.sheets} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "move" && <MoveDialog sheets={dialog.sheets} locations={locations} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "reserve" && <ReserveDialog sheets={dialog.sheets} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "adjust" && <AdjustDialog sheet={dialog.sheet} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "tags" && <TagDialog sheets={dialog.sheets} onClose={() => setDialog(null)} />}
      {dialog?.k === "material" && <MaterialDialog recipe={dialog.recipe} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.k === "location" && <LocationDialog location={dialog.location} zones={[...new Set(locations.map((l) => l.zone))]} onClose={() => setDialog(null)} onDone={done} />}
    </>
  );
}

function FilterRow({ label, active, onClick, count }: { label: React.ReactNode; active: boolean; onClick: () => void; count?: number }) {
  return (
    <button className="nav-item !h-6 !text-[12px]" data-active={active} onClick={onClick}>
      <span className="flex min-w-0 flex-1 items-center gap-1.5">{label}</span>
      {count != null && <span className="text-[11px] font-normal text-steel-500">{count}</span>}
    </button>
  );
}
const Prop = ({ k, children }: { k: string; children: React.ReactNode }) => (
  <div className="prop-row"><dt>{k}</dt><dd data-selectable>{children}</dd></div>
);
const Mini = ({ k, v }: { k: string; v: string }) => (
  <div className="rounded-[3px] border border-steel-200 bg-steel-50 py-1"><div className="text-[10px] text-steel-500 uppercase">{k}</div><div className="text-[12.5px] font-semibold">{v}</div></div>
);
