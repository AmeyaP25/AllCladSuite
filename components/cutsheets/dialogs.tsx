"use client";

import { ArrowRightLeft, Bookmark, PackagePlus, Printer, SlidersHorizontal, Trash2, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import { Dialog, Field } from "@/components/shell/Dialog";
import { useApp } from "@/components/shell/AppContext";
import { supabase } from "@/lib/supabase";
import { fmtDate, fmtGauge, fmtNum, fmtSize, today } from "@/lib/format";
import type { CutSheet, Location, Recipe } from "@/lib/types";
import { CONDITIONS, LayerStack, RecipeChip, SCRAP_REASONS } from "./shared";

type Done = (msg: string) => void;

const GAUGES = [0.08, 0.09, 0.1, 0.11, 0.125, 0.15, 0.187];

export function ReceiveDialog({ recipes, locations, onClose, onDone }: { recipes: Recipe[]; locations: Location[]; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [f, setF] = useState({
    recipe_id: recipes[0]?.id ?? 0,
    gauge_in: "0.100",
    width_in: "",
    length_in: "",
    quantity: "1",
    location_id: locations.find((l) => l.zone === "CLAD Restock" && l.sheets_on_hand < l.capacity)?.id ?? locations[0]?.id ?? 0,
    condition: "Good",
    source_order: "",
    heat_lot: "",
    received_on: today(),
    notes: "",
  });
  const [busy, setBusy] = useState(false);
  const recipe = recipes.find((r) => r.id === Number(f.recipe_id));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const w = Number(f.width_in), l = Number(f.length_in), g = Number(f.gauge_in), q = Number(f.quantity);
  const weightEach = recipe && w && l && g ? g * w * l * recipe.density_lb_in3 : 0;
  const valid = recipe && w > 0 && l > 0 && g > 0 && q > 0 && Number.isInteger(q);
  const loc = locations.find((x) => x.id === Number(f.location_id));
  const overCap = loc && loc.sheets_on_hand + q > loc.capacity;

  async function save() {
    if (!valid) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("cut_sheets")
      .insert({
        recipe_id: Number(f.recipe_id),
        gauge_in: g,
        width_in: w,
        length_in: l,
        quantity: q,
        original_qty: q,
        location_id: Number(f.location_id) || null,
        condition: f.condition,
        source_order: f.source_order.trim() || null,
        heat_lot: f.heat_lot.trim() || null,
        received_on: f.received_on,
        received_by: app.user,
        notes: f.notes.trim() || null,
      })
      .select("tag_no")
      .single();
    setBusy(false);
    if (error) return app.toast("error", error.message);
    onDone(`Received ${q} sheet(s) as ${data.tag_no}`);
  }

  return (
    <Dialog
      title="Receive Restock Sheets"
      icon={<PackagePlus size={15} />}
      onClose={onClose}
      width={640}
      footer={
        <>
          <span className="mr-auto text-[11.5px] text-steel-500">A tag number is generated automatically on save.</span>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={!valid || busy} onClick={save}>
            {busy ? "Saving..." : "Receive into Inventory"}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-[1fr_150px] gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Clad recipe *" className="col-span-2">
            <select className="input" value={f.recipe_id} onChange={set("recipe_id")}>
              {recipes.filter((r) => r.active).map((r) => (
                <option key={r.id} value={r.id}>{r.code} - {r.name} ({r.layers})</option>
              ))}
            </select>
          </Field>
          <Field label='Gauge / thickness (in) *'>
            <input className="input" list="gauges" value={f.gauge_in} onChange={set("gauge_in")} />
            <datalist id="gauges">{GAUGES.map((x) => <option key={x} value={x.toFixed(3)} />)}</datalist>
          </Field>
          <Field label="Quantity (sheets) *">
            <input className="input" type="number" min={1} value={f.quantity} onChange={set("quantity")} />
          </Field>
          <Field label="Width (in) *">
            <input className="input" type="number" step="0.25" value={f.width_in} onChange={set("width_in")} autoFocus />
          </Field>
          <Field label="Length (in) *">
            <input className="input" type="number" step="0.25" value={f.length_in} onChange={set("length_in")} />
          </Field>
          <Field label="Overcut from order">
            <input className="input" placeholder="WO-######" value={f.source_order} onChange={set("source_order")} />
          </Field>
          <Field label="Heat / lot no.">
            <input className="input" value={f.heat_lot} onChange={set("heat_lot")} />
          </Field>
          <Field label="Storage location *">
            <select className="input" value={f.location_id} onChange={set("location_id")}>
              {locations.filter((x) => x.active).map((x) => (
                <option key={x.id} value={x.id}>{x.code}  ({x.sheets_on_hand}/{x.capacity})</option>
              ))}
            </select>
          </Field>
          <Field label="Condition">
            <select className="input" value={f.condition} onChange={set("condition")}>
              {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Received date">
            <input className="input" type="date" value={f.received_on} onChange={set("received_on")} />
          </Field>
          <Field label="Received by">
            <input className="input" value={app.user} disabled />
          </Field>
          <Field label="Notes" className="col-span-2">
            <textarea className="input" rows={2} value={f.notes} onChange={set("notes")} />
          </Field>
        </div>
        <div className="flex flex-col gap-3">
          <div className="text-[11px] font-semibold text-steel-600">Layer build-up</div>
          {recipe && <LayerStack recipe={recipe} height={92} />}
          <div className="rounded-[3px] border border-steel-200 bg-steel-50 p-2 text-[11.5px]">
            <div className="text-steel-500">Est. weight / sheet</div>
            <div className="text-[15px] font-semibold">{weightEach ? fmtNum(weightEach, 2) + " lb" : "-"}</div>
            <div className="mt-1.5 text-steel-500">Batch total</div>
            <div className="text-[15px] font-semibold">{weightEach && q ? fmtNum(weightEach * q, 1) + " lb" : "-"}</div>
          </div>
          {overCap && (
            <div className="rounded-[3px] border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-800">
              {loc?.code} will exceed its capacity of {loc?.capacity} sheets.
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}

export function ProcessDialog({
  mode,
  sheets,
  onClose,
  onDone,
}: {
  mode: "USE" | "SCRAP";
  sheets: CutSheet[];
  onClose: () => void;
  onDone: Done;
}) {
  const app = useApp();
  const eligible = sheets.filter((s) => s.quantity > 0);
  const [qty, setQty] = useState<Record<number, string>>(() => Object.fromEntries(eligible.map((s) => [s.id, String(s.quantity)])));
  const [order, setOrder] = useState(mode === "USE" ? eligible.find((s) => s.reserved_for)?.reserved_for ?? "" : "");
  const [reason, setReason] = useState(mode === "SCRAP" ? SCRAP_REASONS[0] : "");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const items = eligible.map((s) => ({ s, q: Number(qty[s.id]) }));
  const invalid = items.some(({ s, q }) => !Number.isInteger(q) || q < 1 || q > s.quantity);
  const totalSheets = items.reduce((a, b) => a + (b.q || 0), 0);
  const totalLb = items.reduce((a, { s, q }) => a + (q || 0) * s.weight_each_lb, 0);
  const canSave = !invalid && items.length > 0 && (mode === "USE" ? order.trim() : reason.trim());

  async function save() {
    setBusy(true);
    const { error } = await supabase.rpc("cs_process_batch", {
      p_items: items.map(({ s, q }) => ({ id: s.id, qty: q })),
      p_action: mode,
      p_order: mode === "USE" ? order.trim() : null,
      p_reason: mode === "SCRAP" ? reason : null,
      p_user: app.user,
      p_notes: notes.trim() || null,
    });
    setBusy(false);
    if (error) return app.toast("error", error.message);
    onDone(mode === "USE" ? `${totalSheets} sheet(s) recorded as used on ${order.trim()}` : `${totalSheets} sheet(s) scrapped (${reason})`);
  }

  const isUse = mode === "USE";
  return (
    <Dialog
      title={isUse ? "Use Sheets on Order" : "Scrap Sheets"}
      icon={isUse ? <Wrench size={15} /> : <Trash2 size={15} />}
      onClose={onClose}
      width={720}
      footer={
        <>
          <span className="mr-auto text-[12px] text-steel-600">
            {items.length} batch(es)  |  <b>{totalSheets}</b> sheets  |  {fmtNum(totalLb, 1)} lb
          </span>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className={"btn btn-primary"} disabled={!canSave || busy} onClick={save}>
            {busy ? "Posting..." : isUse ? "Post Usage" : "Post Scrap"}
          </button>
        </>
      }
    >
      <div className="mb-3 grid grid-cols-2 gap-3">
        {isUse ? (
          <Field label="Used on order number *">
            <input className="input" autoFocus placeholder="WO-######" value={order} onChange={(e) => setOrder(e.target.value)} />
          </Field>
        ) : (
          <Field label="Scrap reason *">
            <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
              {SCRAP_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
        )}
        <Field label="Notes">
          <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={isUse ? "e.g. blanked on robot cell" : "e.g. found edge cracking"} />
        </Field>
      </div>
      <div className="overflow-hidden rounded-[3px] border border-steel-300">
        <table className="grid-table">
          <colgroup>
            <col style={{ width: 120 }} /><col style={{ width: 70 }} /><col style={{ width: 70 }} /><col /><col style={{ width: 90 }} /><col style={{ width: 70 }} /><col style={{ width: 96 }} />
          </colgroup>
          <thead>
            <tr><th>Tag</th><th>Recipe</th><th>Gauge</th><th>Size</th><th>Location</th><th style={{ textAlign: "right" }}>On Hand</th><th style={{ textAlign: "right" }}>{isUse ? "Qty Used" : "Qty Scrap"}</th></tr>
          </thead>
          <tbody>
            {eligible.map((s) => {
              const q = Number(qty[s.id]);
              const bad = !Number.isInteger(q) || q < 1 || q > s.quantity;
              return (
                <tr key={s.id}>
                  <td className="font-mono text-[12px]">{s.tag_no}</td>
                  <td><RecipeChip code={s.recipe_code} color={s.recipe_color} /></td>
                  <td>{fmtGauge(s.gauge_in)}</td>
                  <td>{fmtSize(s.width_in, s.length_in)}</td>
                  <td>{s.location_code}</td>
                  <td style={{ textAlign: "right" }}>{s.quantity}</td>
                  <td className="!px-1">
                    <input
                      type="number"
                      min={1}
                      max={s.quantity}
                      className={"input !h-[22px] text-right " + (bad ? "!border-ac-red" : "")}
                      value={qty[s.id]}
                      onChange={(e) => setQty({ ...qty, [s.id]: e.target.value })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sheets.length !== eligible.length && (
        <div className="mt-2 text-[11.5px] text-steel-500">{sheets.length - eligible.length} selected batch(es) have no sheets on hand and were skipped.</div>
      )}
      <div className="mt-2 text-[11.5px] text-steel-500">
        Enter a partial quantity to keep the remainder in stock. Batches reduced to zero are closed as <b>{isUse ? "Used" : "Scrapped"}</b>.
      </div>
    </Dialog>
  );
}

export function MoveDialog({ sheets, locations, onClose, onDone }: { sheets: CutSheet[]; locations: Location[]; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [loc, setLoc] = useState<number>(locations.find((l) => l.id !== sheets[0]?.location_id)?.id ?? 0);
  const [notes, setNotes] = useState("");
  const target = locations.find((l) => l.id === Number(loc));
  const moving = sheets.reduce((a, s) => a + s.quantity, 0);
  async function save() {
    const { error, data } = await supabase.rpc("cs_move", { p_ids: sheets.map((s) => s.id), p_location_id: Number(loc), p_user: app.user, p_notes: notes || null });
    if (error) return app.toast("error", error.message);
    onDone(`Moved ${data} batch(es) to ${target?.code}`);
  }
  return (
    <Dialog title="Move to Location" icon={<ArrowRightLeft size={15} />} onClose={onClose} width={440}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!loc} onClick={save}>Move</button></>}>
      <div className="mb-3 text-[12px] text-steel-600">{sheets.length} batch(es), {moving} sheets selected.</div>
      <Field label="Destination location">
        <select className="input" value={loc} onChange={(e) => setLoc(Number(e.target.value))}>
          {locations.filter((l) => l.active).map((l) => (
            <option key={l.id} value={l.id}>{l.code}  -  {l.zone}  ({l.sheets_on_hand}/{l.capacity})</option>
          ))}
        </select>
      </Field>
      {target && target.sheets_on_hand + moving > target.capacity && (
        <div className="mt-2 rounded-[3px] border border-amber-300 bg-amber-50 p-2 text-[11.5px] text-amber-800">This will put {target.code} over capacity.</div>
      )}
      <Field label="Notes" className="mt-3"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
    </Dialog>
  );
}

export function ReserveDialog({ sheets, onClose, onDone }: { sheets: CutSheet[]; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [order, setOrder] = useState(sheets[0]?.reserved_for ?? "");
  async function save(release = false) {
    const { error, data } = await supabase.rpc("cs_reserve", { p_ids: sheets.map((s) => s.id), p_order: release ? "" : order, p_user: app.user });
    if (error) return app.toast("error", error.message);
    onDone(release ? `Released ${data} reservation(s)` : `Reserved ${data} batch(es) for ${order}`);
  }
  return (
    <Dialog title="Reserve for Order" icon={<Bookmark size={15} />} onClose={onClose} width={420}
      footer={<>
        {sheets.some((s) => s.status === "Reserved") && <button className="btn mr-auto" onClick={() => save(true)}>Release Reservation</button>}
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!order.trim()} onClick={() => save()}>Reserve</button>
      </>}>
      <div className="mb-3 text-[12px] text-steel-600">Reserved sheets stay in their rack but are held for a specific order so they are not pulled for another job.</div>
      <Field label="Order number"><input autoFocus className="input" placeholder="WO-######" value={order} onChange={(e) => setOrder(e.target.value)} /></Field>
    </Dialog>
  );
}

export function AdjustDialog({ sheet, onClose, onDone }: { sheet: CutSheet; onClose: () => void; onDone: Done }) {
  const app = useApp();
  const [q, setQ] = useState(String(sheet.quantity));
  const [reason, setReason] = useState("Cycle count correction");
  async function save() {
    const { error } = await supabase.rpc("cs_adjust", { p_id: sheet.id, p_qty: Number(q), p_reason: reason, p_user: app.user });
    if (error) return app.toast("error", error.message);
    onDone(`${sheet.tag_no} count adjusted to ${q}`);
  }
  return (
    <Dialog title={`Adjust Count - ${sheet.tag_no}`} icon={<SlidersHorizontal size={15} />} onClose={onClose} width={400}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={!(Number(q) >= 0) || Number(q) === sheet.quantity} onClick={save}>Post Adjustment</button></>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Current on hand"><input className="input" disabled value={sheet.quantity} /></Field>
        <Field label="Counted quantity"><input autoFocus className="input" type="number" min={0} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Field label="Reason" className="col-span-2">
          <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            {["Cycle count correction", "Found sheets", "Data entry error", "Missing sheets"].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
      </div>
    </Dialog>
  );
}

export function TagDialog({ sheets, onClose }: { sheets: CutSheet[]; onClose: () => void }) {
  const list = useMemo(() => sheets.slice(0, 12), [sheets]);
  return (
    <Dialog title="Print Sheet Tags" icon={<Printer size={15} />} onClose={onClose} width={760}
      footer={<><span className="mr-auto text-[11.5px] text-steel-500">{list.length} tag(s). Tags print 2-up on letter paper.</span><button className="btn" onClick={onClose}>Close</button><button className="btn btn-primary" onClick={() => printTags(list)}><Printer size={14} />Print</button></>}>
      <div className="grid grid-cols-2 gap-3">
        {list.map((s) => <Tag key={s.id} s={s} />)}
      </div>
    </Dialog>
  );
}

function Tag({ s }: { s: CutSheet }) {
  return (
    <div className="overflow-hidden rounded-[3px] border-2 border-ink bg-white">
      <div className="flex items-center justify-between bg-ink px-3 py-1.5">
        <img src="/brand/logo-white.png" alt="All-Clad" className="h-5" />
        <span className="text-[10px] font-bold tracking-[0.2em] text-white">CLAD RESTOCK</span>
      </div>
      <div className="px-3 py-2">
        <div className="font-mono text-[20px] font-bold tracking-wider">{s.tag_no}</div>
        <Barcode text={s.tag_no} />
        <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1 text-[11px]">
          <TagF k="Recipe" v={`${s.recipe_code} (${s.ply}-ply)`} />
          <TagF k="Gauge" v={fmtGauge(s.gauge_in)} />
          <TagF k="Size" v={fmtSize(s.width_in, s.length_in)} />
          <TagF k="Qty" v={String(s.quantity)} />
          <TagF k="Location" v={s.location_code ?? "-"} />
          <TagF k="Received" v={fmtDate(s.received_on)} />
          <TagF k="From order" v={s.source_order ?? "-"} />
          <TagF k="Heat/Lot" v={s.heat_lot ?? "-"} />
          <TagF k="Layers" v={s.layers} />
        </div>
      </div>
    </div>
  );
}
const TagF = ({ k, v }: { k: string; v: string }) => (
  <div><div className="text-[9px] font-semibold tracking-wider text-steel-500 uppercase">{k}</div><div className="font-semibold">{v}</div></div>
);

function Barcode({ text }: { text: string }) {
  const bars = useMemo(() => {
    const out: number[] = [];
    for (const ch of "*" + text + "*") {
      const c = ch.charCodeAt(0);
      for (let i = 0; i < 6; i++) out.push(((c >> i) & 1) + 1, ((c * 7 + i) % 3) + 1);
    }
    return out;
  }, [text]);
  let x = 0;
  return (
    <svg viewBox={`0 0 ${bars.reduce((a, b) => a + b, 0)} 20`} className="mt-1 h-9 w-full" preserveAspectRatio="none">
      {bars.map((w, i) => {
        const r = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w} height={20} fill="#111" /> : null;
        x += w;
        return r;
      })}
    </svg>
  );
}

function printTags(list: CutSheet[]) {
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return;
  const logo = location.origin + "/brand/logo-black.png";
  const tags = list
    .map(
      (s) => `<div class="tag"><div class="hd"><img src="${logo}"/><span>CLAD RESTOCK</span></div>
      <div class="no">${s.tag_no}</div>
      <div class="grid">
      <div><b>Recipe</b>${s.recipe_code} (${s.ply}-ply)</div><div><b>Gauge</b>${Number(s.gauge_in).toFixed(3)}"</div><div><b>Size</b>${Number(s.width_in)}" x ${Number(s.length_in)}"</div>
      <div><b>Qty</b>${s.quantity}</div><div><b>Location</b>${s.location_code ?? "-"}</div><div><b>Received</b>${fmtDate(s.received_on)}</div>
      <div><b>From order</b>${s.source_order ?? "-"}</div><div><b>Heat/Lot</b>${s.heat_lot ?? "-"}</div><div><b>Layers</b>${s.layers}</div></div></div>`,
    )
    .join("");
  w.document.write(`<html><head><title>Sheet Tags</title><style>
  body{font-family:Segoe UI,Arial;margin:16px} .wrap{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  .tag{border:2px solid #111;padding:10px;break-inside:avoid} .hd{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #be0d3e;padding-bottom:6px}
  .hd img{height:34px} .hd span{font-weight:700;letter-spacing:.2em;font-size:11px} .no{font:700 26px Consolas,monospace;margin:8px 0;letter-spacing:2px}
  .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:12px} .grid b{display:block;font-size:9px;color:#666;text-transform:uppercase;letter-spacing:.08em}
  </style></head><body><div class="wrap">${tags}</div><script>window.onload=()=>{window.print()}</script></body></html>`);
  w.document.close();
}
