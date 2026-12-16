import {
  CURRENT_SCHEMA_VERSION,
  GrafiaDatabaseSnapshot,
} from '../../core/domain';

export interface SnapshotValidationResult {
  valid: boolean;
  errors: string[];
  snapshot?: GrafiaDatabaseSnapshot;
}

export function validateDatabaseSnapshot(raw: unknown): SnapshotValidationResult {
  const errors: string[] = [];

  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['El archivo no contiene un objeto JSON válido.'] };
  }

  const candidate = raw as Record<string, unknown>;

  if (candidate['appName'] !== 'grafia') {
    errors.push('El archivo no corresponde a un respaldo oficial de Grafía (appName !== "grafia").');
  }

  if (typeof candidate['schemaVersion'] !== 'number' || candidate['schemaVersion'] < 1) {
    errors.push('Versión de esquema (schemaVersion) ausente o inválida.');
  } else if (candidate['schemaVersion'] > CURRENT_SCHEMA_VERSION) {
    errors.push(
      `El respaldo usa una versión de esquema (${candidate['schemaVersion']}) superior a la soportada (${CURRENT_SCHEMA_VERSION}).`,
    );
  }

  const requiredArrays = ['institutions', 'words', 'participants', 'contests', 'results'];
  for (const key of requiredArrays) {
    if (!Array.isArray(candidate[key])) {
      errors.push(`La colección "${key}" falta o no es una lista válida.`);
    }
  }

  if (!candidate['settings'] || typeof candidate['settings'] !== 'object') {
    errors.push('El objeto de configuración "settings" es inválido o está ausente.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    snapshot: raw as GrafiaDatabaseSnapshot,
  };
}
