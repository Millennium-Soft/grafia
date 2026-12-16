/**
 * Normalizes Spanish text for duplicate detection by trimming,
 * lowercasing, and removing diacritics.
 */
export function normalizeSpanishWord(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¡!¿?.,;:()'"`]/g, '')
    .replace(/\s+/g, ' ');
}

export function createEntityId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function slugifyText(value: string): string {
  return normalizeSpanishWord(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'institucion';
}
