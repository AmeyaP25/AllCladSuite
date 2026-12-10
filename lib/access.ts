export const SECTIONS = [
  { id: "training.dashboard", group: "training", label: "Training Dashboard" },
  { id: "training.curriculum", group: "training", label: "Program Curriculum" },
  { id: "training.roster", group: "training", label: "Employee Roster" },
  { id: "training.matrix", group: "training", label: "Skills Matrix" },
  { id: "training.compliance", group: "training", label: "Due & Expiring" },
  { id: "training.guide", group: "training", label: "Rollout Guide & Planner" },
  { id: "cutsheets.overview", group: "cutsheets", label: "Overview" },
  { id: "cutsheets.inventory", group: "cutsheets", label: "Restock Inventory" },
  { id: "cutsheets.match", group: "cutsheets", label: "Find Sheets for Order" },
  { id: "cutsheets.locations", group: "cutsheets", label: "Storage Locations" },
  { id: "cutsheets.history", group: "cutsheets", label: "Transaction Log" },
  { id: "cutsheets.reports", group: "cutsheets", label: "Reports" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];
export type AppRole = "admin" | "manager" | "worker" | "guest";

export const SECTION_IDS = SECTIONS.map((s) => s.id);

export function roleLabel(role: AppRole | string) {
  if (role === "admin") return "Administrator";
  if (role === "manager") return "Manager";
  if (role === "worker") return "Worker";
  return "Guest";
}
