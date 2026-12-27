/** Timezone-safe local age stage calculation (0..5, -1 expecting, 6 over 5y, null invalid). */
export function getAgeStage(dateStr: string): number | "invalid" | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return "invalid";
  const parts = clean.split("-").map(Number);
  const [y, m, d] = parts;
  const birth = new Date(y, m - 1, d);
  if (
    Number.isNaN(birth.getTime()) ||
    birth.getFullYear() !== y ||
    birth.getMonth() !== m - 1 ||
    birth.getDate() !== d
  ) {
    return "invalid";
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (birth > today) return -1;
  const months =
    (today.getFullYear() - birth.getFullYear()) * 12 +
    (today.getMonth() - birth.getMonth()) -
    (today.getDate() < birth.getDate() ? 1 : 0);
  if (months < 3) return 0;
  if (months < 6) return 1;
  if (months < 12) return 2;
  if (months < 24) return 3;
  if (months < 36) return 4;
  if (months < 72) return 5;
  return 6;
}
