"use client";

import type { CutSheet, Recipe, SheetStatus, TxnType } from "@/lib/types";

export const SCRAP_REASONS = [
  "Damaged in Handling",
  "Surface Oxidation",
  "Out of Spec - Thickness",
  "Out of Spec - Flatness",
  "Bond Defect / Delamination",
  "Aged Out",
  "Contamination",
  "Wrong Recipe / Mislabeled",
  "Other",
];

export const CONDITIONS = ["Good", "Minor Scratches", "Edge Wave", "Light Oxidation", "Needs Inspection"];

export const STATUS_STYLE: Record<SheetStatus, string> = {
  "In Stock": "border-emerald-300 bg-emerald-50 text-emerald-800",
  Reserved: "border-amber-300 bg-amber-50 text-amber-800",
  Used: "border-sky-300 bg-sky-50 text-sky-800",
  Scrapped: "border-ac-red/40 bg-ac-red-50 text-ac-red-700",
};

export function StatusChip({ s }: { s: SheetStatus }) {
  return <span className={"chip " + STATUS_STYLE[s]}>{s}</span>;
}

export const TXN_STYLE: Record<TxnType, string> = {
  RECEIVE: "border-emerald-300 bg-emerald-50 text-emerald-800",
  USE: "border-sky-300 bg-sky-50 text-sky-800",
  SCRAP: "border-ac-red/40 bg-ac-red-50 text-ac-red-700",
  MOVE: "border-steel-300 bg-steel-100 text-steel-700",
  RESERVE: "border-amber-300 bg-amber-50 text-amber-800",
  UNRESERVE: "border-amber-200 bg-white text-amber-700",
  ADJUST: "border-violet-300 bg-violet-50 text-violet-800",
};

export function TxnChip({ t }: { t: TxnType }) {
  return <span className={"chip " + TXN_STYLE[t]}>{t}</span>;
}

export function RecipeChip({ code, color }: { code: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold">
      <span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: color }} />
      {code}
    </span>
  );
}

const LAYER_COLORS: Record<string, string> = {
  SS: "linear-gradient(180deg,#e9edf1,#b8c0c8)",
  AL: "linear-gradient(180deg,#d9dde2,#9ea7b0)",
  CU: "linear-gradient(180deg,#e2a06b,#a9622c)",
  "AN-AL": "linear-gradient(180deg,#4b525b,#24282d)",
};

export function LayerStack({ recipe, height = 64 }: { recipe: Pick<Recipe, "layers" | "ply">; height?: number }) {
  const layers = recipe.layers.split("/").map((s) => s.trim());
  return (
    <div className="flex w-full flex-col overflow-hidden rounded-[3px] border border-steel-400" style={{ height }}>
      {layers.map((l, i) => (
        <div
          key={i}
          className="flex flex-1 items-center justify-center border-b border-black/10 text-[9.5px] font-bold tracking-wider text-black/55 last:border-b-0"
          style={{ background: LAYER_COLORS[l] ?? "#ccc", flexGrow: l === "SS" ? 1 : 1.6, color: l === "AN-AL" ? "#d7dbe0" : undefined }}
        >
          {l === "SS" ? "STAINLESS" : l === "AL" ? "ALUMINUM" : l === "CU" ? "COPPER" : "ANODIZED AL"}
        </div>
      ))}
    </div>
  );
}

export const sheetLabel = (s: Pick<CutSheet, "tag_no" | "recipe_code" | "gauge_in" | "width_in" | "length_in">) =>
  `${s.tag_no}  ${s.recipe_code}  ${Number(s.gauge_in).toFixed(3)}" ${Number(s.width_in)}x${Number(s.length_in)}`;
