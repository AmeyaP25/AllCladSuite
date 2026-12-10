export const fmtDate = (d: string | null | undefined) => {
  if (!d) return "";
  const s = d.length <= 10 ? d + "T00:00:00" : d;
  return new Date(s).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" });
};

export const fmtDateTime = (d: string | null | undefined) =>
  d
    ? new Date(d).toLocaleString("en-US", { month: "2-digit", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "";

export const fmtNum = (n: number | null | undefined, digits = 0) =>
  n == null ? "" : Number(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtGauge = (g: number) => Number(g).toFixed(3) + '"';
export const fmtSize = (w: number, l: number) => `${Number(w)}" x ${Number(l)}"`;

export const today = () => new Date().toISOString().slice(0, 10);

export function tenureMonths(hire: string, ref = new Date()) {
  const h = new Date(hire + "T00:00:00");
  return (ref.getFullYear() - h.getFullYear()) * 12 + (ref.getMonth() - h.getMonth()) - (ref.getDate() < h.getDate() ? 1 : 0);
}

export function tenureLabel(hire: string) {
  const m = tenureMonths(hire);
  if (m < 1) {
    const days = Math.floor((Date.now() - new Date(hire + "T00:00:00").getTime()) / 86400000);
    return `${days}d`;
  }
  if (m < 12) return `${m}mo`;
  const y = Math.floor(m / 12);
  const r = m % 12;
  return r ? `${y}y ${r}mo` : `${y}y`;
}

export function tenureTier(hire: string): string {
  const m = tenureMonths(hire);
  if (m < 3) return "Q90";
  if (m < 12) return "Q90";
  if (m < 36) return "Y1";
  if (m < 60) return "Y3";
  if (m < 120) return "Y5";
  return "Y10";
}

export function tierBand(hire: string): string {
  const m = tenureMonths(hire);
  if (m < 3) return "New Hire (0-90 days)";
  if (m < 12) return "First Year";
  if (m < 36) return "1-3 Years";
  if (m < 60) return "3-5 Years";
  if (m < 120) return "5-10 Years";
  return "10+ Years";
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
