export const AGES = ["0–3 m", "3–6 m", "6–12 m", "1–2 y", "2–3 y", "3–5 y"] as const;
export const AGE_SUBS = ["Newborn", "Early smiles", "Sit & crawl", "First steps", "Curious", "Explorer"] as const;

export function formatBDT(amount: number): string {
  return Number(amount || 0).toLocaleString("en-IN");
}

export function formatDhakaDate(isoOrDate: string | Date, monthFormat: "short" | "2-digit" = "short"): string {
  const dt = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-GB", {
    day: monthFormat === "2-digit" ? "2-digit" : "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
}

export function ageRangeLabel(a: number, b: number): string {
  const start = ["0", "3", "6", "1", "2", "3"][a] ?? "0";
  const startUnit = a <= 2 ? "m" : "y";
  const end = ["3", "6", "12", "2", "3", "5"][b] ?? "5";
  const endUnit = b <= 2 ? "m" : "y";
  if (start === "0" || startUnit === endUnit) return `${start}–${end} ${endUnit}`;
  return `${start} ${startUnit}–${end} ${endUnit}`;
}

const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";

export function normalizeBDPhone(raw: string): string {
  let p = String(raw || "")
    .replace(/[০-৯]/g, (ch) => String(BENGALI_DIGITS.indexOf(ch)))
    .replace(/[\s\-()]/g, "");
  if (p.startsWith("+880")) p = "0" + p.slice(4).replace(/^0+/, "");
  else if (p.startsWith("00880")) p = "0" + p.slice(5).replace(/^0+/, "");
  else if (p.startsWith("880")) p = "0" + p.slice(3).replace(/^0+/, "");
  return p;
}

export function normalizeWhatsAppNumber(raw: string): string {
  const clean = normalizeBDPhone(raw).replace(/\D/g, "");
  if (!clean) return "";
  if (/^01[3-9]\d{8}$/.test(clean)) return `88${clean}`;
  return clean;
}
