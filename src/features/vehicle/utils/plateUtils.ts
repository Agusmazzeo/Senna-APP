// Argentine license plate formats:
//   Old (pre-1994): AAA 123  — 3 letters + 3 digits
//   Mercosur (1994+): AA 123 BB — 2 letters + 3 digits + 2 letters
const OLD_PLATE_RE = /^[A-Z]{3}\d{3}$/;
const MERCOSUR_PLATE_RE = /^[A-Z]{2}\d{3}[A-Z]{2}$/;

export function detectPlateFormat(raw: string): 'old' | 'mercosur' | null {
  const normalized = raw.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (OLD_PLATE_RE.test(normalized)) return 'old';
  if (MERCOSUR_PLATE_RE.test(normalized)) return 'mercosur';
  return null;
}

export function isValidPlate(raw: string): boolean {
  return detectPlateFormat(raw) !== null;
}

// Strips spaces and non-alphanumeric, uppercases, limits to 7 chars (max mercosur length).
export function normalizePlateInput(raw: string): string {
  return raw.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 7);
}

// Returns true if `partial` is a valid prefix of either old or Mercosur format.
// Used to block impossible inputs in real-time (e.g. 4 consecutive letters).
//
// Old:      pos 0-2 = letters, pos 3-5 = digits         (6 chars total)
// Mercosur: pos 0-1 = letters, pos 2-4 = digits, pos 5-6 = letters  (7 chars total)
export function isValidPlatePrefix(partial: string): boolean {
  const len = partial.length;
  if (len === 0) return true;
  if (len > 7) return false;
  const isOldPrefix =
    (len <= 3 && /^[A-Z]+$/.test(partial)) ||
    (len > 3 && len <= 6 && /^[A-Z]{3}\d+$/.test(partial));
  const isMercosurPrefix =
    (len <= 2 && /^[A-Z]+$/.test(partial)) ||
    (len >= 3 && len <= 5 && /^[A-Z]{2}\d+$/.test(partial)) ||
    (len >= 6 && len <= 7 && /^[A-Z]{2}\d{3}[A-Z]+$/.test(partial));
  return isOldPrefix || isMercosurPrefix;
}
