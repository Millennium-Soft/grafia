import { Injectable } from '@angular/core';
import { createInitialSnapshot } from '../../core/data/grafia-seed.data';
import {
  BackupFileInfo,
  CURRENT_SCHEMA_VERSION,
  GrafiaDatabaseSnapshot,
  RestoreStrategy,
  RestoreSummary,
} from '../../core/domain';
import { validateDatabaseSnapshot } from '../../shared/utils/snapshot.utils';
import '../electron/electron-bridge.types';

export abstract class JsonStoreDriver {
  abstract readonly driverName: 'electron-ipc' | 'browser-local';
  abstract load(): Promise<GrafiaDatabaseSnapshot>;
  abstract save(snapshot: GrafiaDatabaseSnapshot): Promise<void>;
  abstract listBackups(): Promise<BackupFileInfo[]>;
  abstract createBackup(snapshot: GrafiaDatabaseSnapshot): Promise<BackupFileInfo>;
  abstract restoreBackup(
    filePath: string,
    strategy: RestoreStrategy,
    current: GrafiaDatabaseSnapshot,
  ): Promise<{ snapshot: GrafiaDatabaseSnapshot; summary: RestoreSummary }>;
}

const STORAGE_KEY = 'grafia_db_snapshot_v1';
const BROWSER_BACKUPS_KEY = 'grafia_browser_backups_v1';

interface StoredBrowserBackup {
  info: BackupFileInfo;
  snapshot: GrafiaDatabaseSnapshot;
}

@Injectable()
export class BrowserStorageJsonDriver extends JsonStoreDriver {
  readonly driverName = 'browser-local' as const;

  async load(): Promise<GrafiaDatabaseSnapshot> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createInitialSnapshot();
        await this.save(seed);
        return seed;
      }
      const parsed: unknown = JSON.parse(raw);
      const check = validateDatabaseSnapshot(parsed);
      if (!check.valid || !check.snapshot) {
        const seed = createInitialSnapshot();
        await this.save(seed);
        return seed;
      }
      return check.snapshot;
    } catch {
      const seed = createInitialSnapshot();
      await this.save(seed);
      return seed;
    }
  }

  async save(snapshot: GrafiaDatabaseSnapshot): Promise<void> {
    const updated: GrafiaDatabaseSnapshot = {
      ...snapshot,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appName: 'grafia',
      exportedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }

  async listBackups(): Promise<BackupFileInfo[]> {
    return this.readStoredBackups().map((b) => b.info);
  }

  async createBackup(snapshot: GrafiaDatabaseSnapshot): Promise<BackupFileInfo> {
    const serialized = JSON.stringify(snapshot);
    const now = new Date().toISOString();
    const fileName = `grafia-backup-${now.replace(/[:.]/g, '-')}.grafia.json`;
    const info: BackupFileInfo = {
      fileName,
      filePath: fileName,
      createdAt: now,
      sizeBytes: new Blob([serialized]).size,
    };
    const all = this.readStoredBackups();
    all.unshift({ info, snapshot: structuredClone(snapshot) });
    localStorage.setItem(BROWSER_BACKUPS_KEY, JSON.stringify(all.slice(0, 10)));
    return info;
  }

  async restoreBackup(
    filePath: string,
    strategy: RestoreStrategy,
    current: GrafiaDatabaseSnapshot,
  ): Promise<{ snapshot: GrafiaDatabaseSnapshot; summary: RestoreSummary }> {
    const found = this.readStoredBackups().find((b) => b.info.filePath === filePath);
    if (!found) {
      throw new Error('No se encontró la copia de seguridad seleccionada.');
    }
    const merged = mergeSnapshots(current, found.snapshot, strategy);
    await this.save(merged.snapshot);
    return merged;
  }

  private readStoredBackups(): StoredBrowserBackup[] {
    try {
      const raw = localStorage.getItem(BROWSER_BACKUPS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredBrowserBackup[]) : [];
    } catch {
      return [];
    }
  }
}

@Injectable()
export class ElectronIpcJsonDriver extends JsonStoreDriver {
  readonly driverName = 'electron-ipc' as const;

  private get api() {
    if (!window.grafiaApi) {
      throw new Error('Puente IPC de Electron no disponible en este entorno.');
    }
    return window.grafiaApi;
  }

  async load(): Promise<GrafiaDatabaseSnapshot> {
    return this.api.readDatabase();
  }

  async save(snapshot: GrafiaDatabaseSnapshot): Promise<void> {
    await this.api.writeDatabase(snapshot);
  }

  async listBackups(): Promise<BackupFileInfo[]> {
    return this.api.listBackups();
  }

  async createBackup(): Promise<BackupFileInfo> {
    return this.api.createBackup();
  }

  async restoreBackup(
    filePath: string,
    strategy: RestoreStrategy,
  ): Promise<{ snapshot: GrafiaDatabaseSnapshot; summary: RestoreSummary }> {
    const summary = await this.api.restoreBackup(filePath, strategy);
    const snapshot = await this.api.readDatabase();
    return { snapshot, summary };
  }
}

export function mergeSnapshots(
  current: GrafiaDatabaseSnapshot,
  incoming: GrafiaDatabaseSnapshot,
  strategy: RestoreStrategy,
): { snapshot: GrafiaDatabaseSnapshot; summary: RestoreSummary } {
  if (strategy === 'replace') {
    const next: GrafiaDatabaseSnapshot = {
      ...structuredClone(incoming),
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appName: 'grafia',
      exportedAt: new Date().toISOString(),
    };
    return {
      snapshot: next,
      summary: {
        institutions: next.institutions.length,
        words: next.words.length,
        participants: next.participants.length,
        contests: next.contests.length,
        results: next.results.length,
      },
    };
  }

  const mergeById = <T extends { id: string }>(base: T[], extra: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of base) map.set(item.id, item);
    for (const item of extra) map.set(item.id, item);
    return Array.from(map.values());
  };

  const institutions = mergeById(current.institutions, incoming.institutions);
  const words = mergeById(current.words, incoming.words);
  const participants = mergeById(current.participants, incoming.participants);
  const contests = mergeById(current.contests, incoming.contests);
  const results = mergeById(current.results, incoming.results);

  const snapshot: GrafiaDatabaseSnapshot = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appName: 'grafia',
    exportedAt: new Date().toISOString(),
    institutions,
    words,
    participants,
    contests,
    results,
    settings: current.settings,
  };

  return {
    snapshot,
    summary: {
      institutions: incoming.institutions.length,
      words: incoming.words.length,
      participants: incoming.participants.length,
      contests: incoming.contests.length,
      results: incoming.results.length,
    },
  };
}
