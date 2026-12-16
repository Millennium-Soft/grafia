import { createHash } from 'node:crypto';

export const ELECTRON_SCHEMA_VERSION = 1;

export interface ElectronSnapshot {
  schemaVersion: number;
  exportedAt: string;
  appName: 'grafia';
  checksum?: string;
  institutions: Record<string, unknown>[];
  words: Record<string, unknown>[];
  participants: Record<string, unknown>[];
  contests: Record<string, unknown>[];
  results: Record<string, unknown>[];
  settings: Record<string, unknown>;
}

export function computeSnapshotChecksum(snapshot: ElectronSnapshot): string {
  const { checksum: _ignored, ...rest } = snapshot;
  return createHash('sha256').update(JSON.stringify(rest)).digest('hex');
}

export function validateElectronSnapshot(raw: unknown): {
  valid: boolean;
  errors: string[];
  snapshot?: ElectronSnapshot;
} {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Estructura JSON inválida.'] };
  }
  const obj = raw as Record<string, unknown>;
  if (obj['appName'] !== 'grafia') {
    errors.push('Identificador de aplicación inválido (appName !== "grafia").');
  }
  if (typeof obj['schemaVersion'] !== 'number' || obj['schemaVersion'] < 1) {
    errors.push('Versión de esquema inválida.');
  }
  for (const key of ['institutions', 'words', 'participants', 'contests', 'results']) {
    if (!Array.isArray(obj[key])) {
      errors.push(`Colección "${key}" inválida.`);
    }
  }
  if (!obj['settings'] || typeof obj['settings'] !== 'object') {
    errors.push('Configuración "settings" inválida.');
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true, errors: [], snapshot: raw as ElectronSnapshot };
}
