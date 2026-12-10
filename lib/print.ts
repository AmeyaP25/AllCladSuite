export type PrintColumn = { header: string; key: string; align?: "left" | "right" | "center" };

const esc = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export function printReport(opts: {
  title: string;
  subtitle?: string;
  user: string;
  sections: { heading?: string; columns: PrintColumn[]; rows: Record<string, unknown>[]; totals?: Record<string, unknown> }[];
  summary?: [string, string][];
  html?: string;
}) {
  const w = window.open("", "_blank", "width=1000,height=760");
  if (!w) return;
  const logo = location.origin + "/brand/logo-black.png";
  const now = new Date().toLocaleString("en-US");
  const summary = opts.summary?.length
    ? `<div class="sum">${opts.summary.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>`
    : "";
  const sections = opts.sections
    .map(
      (s) => `${s.heading ? `<h3>${esc(s.heading)}</h3>` : ""}<table><thead><tr>${s.columns
        .map((c) => `<th style="text-align:${c.align ?? "left"}">${esc(c.header)}</th>`)
        .join("")}</tr></thead><tbody>${s.rows
        .map((r) => `<tr>${s.columns.map((c) => `<td style="text-align:${c.align ?? "left"}">${esc(r[c.key])}</td>`).join("")}</tr>`)
        .join("")}</tbody>${
        s.totals
          ? `<tfoot><tr>${s.columns.map((c) => `<td style="text-align:${c.align ?? "left"}">${esc(s.totals![c.key])}</td>`).join("")}</tr></tfoot>`
          : ""
      }</table>`,
    )
    .join("");
  w.document.write(`<html><head><title>${esc(opts.title)}</title><style>
    @page{margin:14mm}
    body{font-family:"Segoe UI",Arial,sans-serif;color:#16181b;margin:0;font-size:11.5px}
    header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #be0d3e;padding-bottom:10px;margin-bottom:12px}
    header img{height:46px} .t{text-align:right} .t h1{margin:0;font-size:18px} .t div{color:#5b636d;font-size:11px;margin-top:2px}
    .sum{display:flex;gap:10px;margin:8px 0 14px} .sum div{border:1px solid #d5d9de;padding:6px 10px;border-radius:3px;min-width:110px}
    .sum span{display:block;color:#5b636d;font-size:10px;text-transform:uppercase;letter-spacing:.06em} .sum b{font-size:15px}
    h3{font-size:12.5px;margin:16px 0 6px;text-transform:uppercase;letter-spacing:.06em;color:#414851}
    table{width:100%;border-collapse:collapse;margin-bottom:8px} th{background:#eceff2;border:1px solid #c9cfd5;padding:5px 6px;font-size:10.5px}
    td{border:1px solid #dfe3e7;padding:4px 6px} tbody tr:nth-child(even) td{background:#fafbfc} tfoot td{font-weight:700;background:#f0f2f4}
    footer{margin-top:18px;border-top:1px solid #c9cfd5;padding-top:6px;color:#7d8691;font-size:10px;display:flex;justify-content:space-between}
  </style></head><body>
  <header><img src="${logo}"/><div class="t"><h1>${esc(opts.title)}</h1><div>${esc(opts.subtitle ?? "")}</div><div>Generated ${esc(now)} by ${esc(opts.user)}</div></div></header>
  ${summary}${opts.html ?? ""}${sections}
  <footer><span>All-Clad Metalcrafters, LLC - Canonsburg, PA - Operations Suite</span><span>Internal use only</span></footer>
  <script>window.onload=()=>setTimeout(()=>window.print(),200)</script></body></html>`);
  w.document.close();
}
