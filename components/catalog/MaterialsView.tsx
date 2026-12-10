"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { DataGrid, type Column } from "@/components/shell/DataGrid";
import { ViewHeader } from "@/components/shell/ui";
import type { Recipe } from "@/lib/types";

export function MaterialsView({ recipes, onAdd, onEdit }: { recipes: Recipe[]; onAdd: () => void; onEdit: (r: Recipe) => void }) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const active = recipes.find((r) => r.id === activeId) ?? null;
  const cols: Column<Recipe>[] = [
    { key: "code", header: "Code", width: 80, mono: true, render: (r) => <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: r.color }} />{r.code}</span> },
    { key: "name", header: "Material", width: 220, render: (r) => <span className="font-medium">{r.name}</span> },
    { key: "ply", header: "Ply", width: 50, align: "center" },
    { key: "layers", header: "Layers", width: 180 },
    { key: "core", header: "Core", width: 120 },
    { key: "product_line", header: "Product line", width: 140 },
    { key: "density_lb_in3", header: "Density", width: 80, align: "right", render: (r) => Number(r.density_lb_in3).toFixed(4) },
    { key: "active", header: "Active", width: 70, align: "center", render: (r) => (r.active ? "Yes" : <span className="text-steel-500">No</span>) },
  ];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Materials" sub="Clad recipes used when receiving and matching restock sheets. Double-click a row to edit it.">
        <button className="btn" disabled={!active} onClick={() => active && onEdit(active)}><Pencil size={13} />Edit</button>
        <button className="btn btn-primary" onClick={onAdd}><Plus size={13} />Add Material</button>
      </ViewHeader>
      <DataGrid columns={cols} rows={recipes} rowKey={(r) => r.id} activeKey={activeId} onActivate={(r) => setActiveId(r.id)} onOpen={onEdit} emptyText="No materials yet. Use Add Material to create the first clad recipe." />
    </div>
  );
}
