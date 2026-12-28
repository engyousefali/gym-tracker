const ARABIC_DIGITS = /[٠-٩]/g;

/** Parses user input (Arabic or Latin digits, "." "," or "٫" as decimal point). Empty/invalid → null. */
export function parseNumber(text: string): number | null {
  const normalized = text
    .replace(ARABIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[٫,]/g, '.')
    .trim();
  if (!normalized) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

/** 22.5 → "22.5", 24 → "24", null → "". */
export function formatNumber(n: number | null | undefined): string {
  if (n == null) return '';
  return String(Math.round(n * 100) / 100);
}

/** "1:30" / "1:02:05" / "90" (seconds), Arabic digits allowed → seconds. Empty/invalid → null. */
export function parseDuration(text: string): number | null {
  const parts = text.replace(/[٫,]/g, ':').split(':').map((p) => parseNumber(p));
  if (parts.length === 0 || parts.length > 3 || parts.some((p) => p == null || p < 0)) return null;
  if (parts.length > 1 && parts.slice(1).some((p) => p! >= 60)) return null;
  return Math.round(parts.reduce<number>((total, p) => total * 60 + p!, 0));
}

/** 90 → "01:30", 3725 → "1:02:05". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (x: number) => String(x).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}
