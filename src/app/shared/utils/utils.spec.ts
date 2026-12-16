import { describe, expect, it } from 'vitest';
import { createInitialSnapshot } from '../../core/data/grafia-seed.data';
import { parseCsv, toCsv } from './csv.utils';
import { validateDatabaseSnapshot } from './snapshot.utils';
import { normalizeSpanishWord } from './text.utils';

describe('Grafía Shared Utilities', () => {
  it('normalizes Spanish words ignoring diacritics, punctuation and casing', () => {
    expect(normalizeSpanishWord('  ¡Argüir! ')).toBe('arguir');
    expect(normalizeSpanishWord('Ciempiés')).toBe('ciempies');
    expect(normalizeSpanishWord('CIEMPIES')).toBe('ciempies');
  });

  it('parses and serializes RFC 4180 CSV with quoted commas and accents', () => {
    const csv = toCsv(
      ['Palabra', 'Definición'],
      [
        ['Ambigüedad', 'Doble sentido, equívoco'],
        ['¡Ay!', 'Interjección de pena o dolor'],
      ],
    );
    const parsed = parseCsv(csv);
    expect(parsed.length).toBe(3);
    expect(parsed[1][0]).toBe('Ambigüedad');
    expect(parsed[1][1]).toBe('Doble sentido, equívoco');
    expect(parsed[2][0]).toBe('¡Ay!');
  });

  it('validates the initial database snapshot and rejects malformed payloads', () => {
    const validSnap = createInitialSnapshot();
    expect(validateDatabaseSnapshot(validSnap).valid).toBe(true);
    expect(validSnap.words.length).toBe(100);
    expect(validSnap.words.filter((w) => w.status === 'active').length).toBe(50);

    const invalid = validateDatabaseSnapshot({ appName: 'other', schemaVersion: 1 });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
  });
});
