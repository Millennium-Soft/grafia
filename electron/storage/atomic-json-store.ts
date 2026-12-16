import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  ELECTRON_SCHEMA_VERSION,
  ElectronSnapshot,
  computeSnapshotChecksum,
  validateElectronSnapshot,
} from '../services/integrity.service';

export interface LocalBackupEntry {
  fileName: string;
  filePath: string;
  createdAt: string;
  sizeBytes: number;
}

export class AtomicJsonStore {
  private readonly dataDir: string;
  private readonly backupsDir: string;
  private readonly dbFilePath: string;

  constructor(userDataDir: string, private readonly seedProvider: () => ElectronSnapshot) {
    this.dataDir = path.join(userDataDir, 'data');
    this.backupsDir = path.join(userDataDir, 'backups');
    this.dbFilePath = path.join(this.dataDir, 'grafia-db.json');
  }

  async ensureDirs(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.mkdir(this.backupsDir, { recursive: true });
  }

  async readDatabase(): Promise<ElectronSnapshot> {
    await this.ensureDirs();
    try {
      const content = await fs.readFile(this.dbFilePath, 'utf8');
      const parsed: unknown = JSON.parse(content);
      const validation = validateElectronSnapshot(parsed);
      if (!validation.valid || !validation.snapshot) {
        throw new Error(validation.errors.join(' '));
      }
      return validation.snapshot;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        const seed = this.seedProvider();
        await this.writeDatabase(seed);
        return seed;
      }
      throw err;
    }
  }

  async writeDatabase(snapshot: ElectronSnapshot): Promise<void> {
    await this.ensureDirs();
    const validation = validateElectronSnapshot(snapshot);
    if (!validation.valid) {
      throw new Error(`Datos inválidos: ${validation.errors.join(' ')}`);
    }

    const enriched: ElectronSnapshot = {
      ...snapshot,
      schemaVersion: ELECTRON_SCHEMA_VERSION,
      appName: 'grafia',
      exportedAt: new Date().toISOString(),
    };
    enriched.checksum = computeSnapshotChecksum(enriched);

    await this.atomicWrite(this.dbFilePath, JSON.stringify(enriched, null, 2));
  }

  async createBackup(): Promise<LocalBackupEntry> {
    const current = await this.readDatabase();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `grafia-backup-${stamp}.grafia.json`;
    const filePath = path.join(this.backupsDir, fileName);
    const serialized = JSON.stringify(current, null, 2);
    await this.atomicWrite(filePath, serialized);
    const stat = await fs.stat(filePath);
    return {
      fileName,
      filePath,
      createdAt: stat.mtime.toISOString(),
      sizeBytes: stat.size,
    };
  }

  async listBackups(): Promise<LocalBackupEntry[]> {
    await this.ensureDirs();
    const entries = await fs.readdir(this.backupsDir);
    const items: LocalBackupEntry[] = [];
    for (const fileName of entries) {
      if (!fileName.endsWith('.json')) continue;
      const filePath = path.join(this.backupsDir, fileName);
      const stat = await fs.stat(filePath);
      items.push({
        fileName,
        filePath,
        createdAt: stat.mtime.toISOString(),
        sizeBytes: stat.size,
      });
    }
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async restoreBackup(
    filePath: string,
    strategy: 'replace' | 'merge',
  ): Promise<{
    institutions: number;
    words: number;
    participants: number;
    contests: number;
    results: number;
  }> {
    const resolved = path.resolve(filePath);
    const allowedDir = path.resolve(this.backupsDir);
    if (!resolved.startsWith(allowedDir + path.sep)) {
      throw new Error('Ruta de respaldo fuera del directorio autorizado.');
    }

    const raw = await fs.readFile(resolved, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    const check = validateElectronSnapshot(parsed);
    if (!check.valid || !check.snapshot) {
      throw new Error(check.errors.join(' '));
    }

    // Automatic safety backup before restoring
    await this.createBackup();

    const incoming = check.snapshot;
    if (strategy === 'replace') {
      await this.writeDatabase(incoming);
      return {
        institutions: incoming.institutions.length,
        words: incoming.words.length,
        participants: incoming.participants.length,
        contests: incoming.contests.length,
        results: incoming.results.length,
      };
    }

    const current = await this.readDatabase();
    const mergeList = (a: Record<string, unknown>[], b: Record<string, unknown>[]) => {
      const map = new Map<string, Record<string, unknown>>();
      for (const item of a) map.set(String(item['id']), item);
      for (const item of b) map.set(String(item['id']), item);
      return Array.from(map.values());
    };

    const merged: ElectronSnapshot = {
      schemaVersion: ELECTRON_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      appName: 'grafia',
      institutions: mergeList(current.institutions, incoming.institutions),
      words: mergeList(current.words, incoming.words),
      participants: mergeList(current.participants, incoming.participants),
      contests: mergeList(current.contests, incoming.contests),
      results: mergeList(current.results, incoming.results),
      settings: current.settings,
    };

    await this.writeDatabase(merged);
    return {
      institutions: incoming.institutions.length,
      words: incoming.words.length,
      participants: incoming.participants.length,
      contests: incoming.contests.length,
      results: incoming.results.length,
    };
  }

  private async atomicWrite(targetPath: string, content: string): Promise<void> {
    const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempPath, content, 'utf8');
    await fs.rename(tempPath, targetPath);
  }
}
