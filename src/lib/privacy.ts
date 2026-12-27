/**
 * Mask sensitive customer PII before rendering on token-based confirmation or tracking views.
 */

export function maskBDPhone(phone: string | null | undefined): string {
  const clean = (phone ?? "").trim();
  if (!clean) return "";
  if (clean.length <= 5) return "••••";
  if (clean.length <= 7) {
    return `${clean.slice(0, 2)}${"•".repeat(clean.length - 4)}${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 3)}${"•".repeat(clean.length - 6)}${clean.slice(-3)}`;
}

export function maskAddress(address: string | null | undefined): string {
  const clean = (address ?? "").trim();
  if (!clean) return "";
  const parts = clean
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const tailRaw = parts.length > 1 ? parts[parts.length - 1] : "";
  const tailSafe = tailRaw
    .replace(/\d+/g, "")
    .replace(/[-–—,\s]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (tailSafe && tailSafe.length >= 3) {
    return `••••, ${tailSafe.slice(0, 32)}`;
  }
  return "•••• (Address hidden)";
}
