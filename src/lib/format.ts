export const FREE_DELIVERY_MIN = 3000;
export const DELIVERY_FEE = { in: 60, out: 120 } as const;

export const AGES = ["0–3 m", "3–6 m", "6–12 m", "1–2 y", "2–3 y", "3–5 y"] as const;
export const AGE_SUBS = ["Newborn", "Early smiles", "Sit & crawl", "First steps", "Curious", "Explorer"] as const;

export function formatBDT(amount: number): string {
  return Number(amount || 0).toLocaleString("en-IN");
}

export function ageRangeLabel(a: number, b: number): string {
  const start = ["0", "3", "6", "1", "2", "3"][a] ?? "0";
  const startUnit = a <= 2 ? "m" : "y";
  const end = ["3", "6", "12", "2", "3", "5"][b] ?? "5";
  const endUnit = b <= 2 ? "m" : "y";
  if (start === "0" || startUnit === endUnit) return `${start}–${end} ${endUnit}`;
  return `${start} ${startUnit}–${end} ${endUnit}`;
}

export function normalizeBDPhone(raw: string): string {
  let p = String(raw || "").replace(/[\s\-()]/g, "");
  if (p.startsWith("+880")) p = "0" + p.slice(4);
  else if (p.startsWith("880")) p = "0" + p.slice(3);
  return p;
}
