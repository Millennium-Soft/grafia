import { Injectable, inject } from '@angular/core';
import {
  AppSettings,
  BackupFileInfo,
  Contest,
  ContestResult,
  CreateContestInput,
  CreateInstitutionInput,
  CreateParticipantInput,
  CreateWordInput,
  GrafiaDatabaseSnapshot,
  Institution,
  Participant,
  RestoreStrategy,
  RestoreSummary,
  WordEntry,
} from '../../core/domain';
import {
  BackupRepository,
  ContestRepository,
  InstitutionRepository,
  ParticipantRepository,
  ResultsRepository,
  SettingsRepository,
  WordRepository,
} from '../../core/repositories';
import { validateDatabaseSnapshot } from '../../shared/utils/snapshot.utils';
import { createEntityId, normalizeSpanishWord } from '../../shared/utils/text.utils';
import { JsonStoreDriver, mergeSnapshots } from './json-store.driver';

@Injectable({ providedIn: 'root' })
export class JsonDatabaseCoordinator {
  private readonly driver = inject(JsonStoreDriver);
  private cache: GrafiaDatabaseSnapshot | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  async read(): Promise<GrafiaDatabaseSnapshot> {
    if (!this.cache) {
      this.cache = await this.driver.load();
    }
    return structuredClone(this.cache);
  }

  async mutate<T>(mutator: (db: GrafiaDatabaseSnapshot) => T): Promise<T> {
    let result!: T;
    const task = this.writeQueue.then(async () => {
      const current = await this.read();
      result = mutator(current);
      await this.driver.save(current);
      this.cache = current;
    });
    this.writeQueue = task.catch(() => undefined);
    await task;
    return result;
  }

  async replaceCache(snapshot: GrafiaDatabaseSnapshot): Promise<void> {
    this.cache = structuredClone(snapshot);
  }

  listBackups(): Promise<BackupFileInfo[]> {
    return this.driver.listBackups();
  }

  async createBackup(): Promise<BackupFileInfo> {
    const current = await this.read();
    return this.driver.createBackup(current);
  }

  async restoreLocalBackup(filePath: string, strategy: RestoreStrategy): Promise<RestoreSummary> {
    const current = await this.read();
    const restored = await this.driver.restoreBackup(filePath, strategy, current);
    this.cache = restored.snapshot;
    return restored.summary;
  }
}

@Injectable()
export class JsonInstitutionRepository extends InstitutionRepository {
  private readonly coordinator = inject(JsonDatabaseCoordinator);

  async list(): Promise<Institution[]> {
    const db = await this.coordinator.read();
    return db.institutions;
  }

  async getById(id: string): Promise<Institution | null> {
    const db = await this.coordinator.read();
    return db.institutions.find((item) => item.id === id) ?? null;
  }

  create(input: CreateInstitutionInput): Promise<Institution> {
    const now = new Date().toISOString();
    const created: Institution = {
      ...input,
      id: createEntityId('inst'),
      createdAt: now,
      updatedAt: now,
    };
    return this.coordinator.mutate((db) => {
      db.institutions.push(created);
      return created;
    });
  }

  update(id: string, patch: Partial<Institution>): Promise<Institution> {
    return this.coordinator.mutate((db) => {
      const idx = db.institutions.findIndex((item) => item.id === id);
      if (idx === -1) throw new Error(`Institución no encontrada: ${id}`);
      const updated: Institution = {
        ...db.institutions[idx],
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      db.institutions[idx] = updated;
      return updated;
    });
  }

  remove(id: string): Promise<void> {
    return this.coordinator.mutate((db) => {
      if (db.institutions.length <= 1) {
        throw new Error('Debe existir al menos una institución activa en Grafía.');
      }
      db.institutions = db.institutions.filter((item) => item.id !== id);
      db.words = db.words.filter((w) => w.institutionId !== id);
      db.participants = db.participants.filter((p) => p.institutionId !== id);
      db.contests = db.contests.filter((c) => c.institutionId !== id);
      db.results = db.results.filter((r) => r.institutionId !== id);
      if (db.settings.activeInstitutionId === id && db.institutions[0]) {
        db.settings.activeInstitutionId = db.institutions[0].id;
      }
    });
  }
}

@Injectable()
export class JsonWordRepository extends WordRepository {
  private readonly coordinator = inject(JsonDatabaseCoordinator);

  async listByInstitution(institutionId: string): Promise<WordEntry[]> {
    const db = await this.coordinator.read();
    return db.words.filter((w) => w.institutionId === institutionId);
  }

  async getById(id: string): Promise<WordEntry | null> {
    const db = await this.coordinator.read();
    return db.words.find((w) => w.id === id) ?? null;
  }

  create(input: CreateWordInput): Promise<WordEntry> {
    const entry = buildWordEntry(input);
    return this.coordinator.mutate((db) => {
      db.words.unshift(entry);
      return entry;
    });
  }

  createBulk(inputs: CreateWordInput[]): Promise<WordEntry[]> {
    const entries = inputs.map(buildWordEntry);
    return this.coordinator.mutate((db) => {
      db.words.unshift(...entries);
      return entries;
    });
  }

  update(id: string, patch: Partial<WordEntry>): Promise<WordEntry> {
    return this.coordinator.mutate((db) => {
      const idx = db.words.findIndex((w) => w.id === id);
      if (idx === -1) throw new Error(`Palabra no encontrada: ${id}`);
      const current = db.words[idx];
      const nextWord = (patch.word ?? current.word).trim();
      const nextDef = (patch.definition ?? current.definition).trim();
      const updated: WordEntry = {
        ...current,
        ...patch,
        id,
        word: nextWord,
        definition: nextDef,
        normalizedWord: normalizeSpanishWord(nextWord),
        isIncomplete:
          patch.isIncomplete !== undefined
            ? patch.isIncomplete
            : nextWord.length === 0 || nextDef.length === 0,
        updatedAt: new Date().toISOString(),
      };
      db.words[idx] = updated;
      return updated;
    });
  }

  remove(id: string): Promise<void> {
    return this.coordinator.mutate((db) => {
      db.words = db.words.filter((w) => w.id !== id);
    });
  }

  removeBulk(ids: string[]): Promise<void> {
    const idSet = new Set(ids);
    return this.coordinator.mutate((db) => {
      db.words = db.words.filter((w) => !idSet.has(w.id));
    });
  }
}

function buildWordEntry(input: CreateWordInput): WordEntry {
  const now = new Date().toISOString();
  const word = input.word.trim();
  const definition = input.definition.trim();
  return {
    ...input,
    id: createEntityId('word'),
    word,
    definition,
    normalizedWord: normalizeSpanishWord(word),
    isIncomplete: word.length === 0 || definition.length === 0,
    createdAt: now,
    updatedAt: now,
  };
}

@Injectable()
export class JsonParticipantRepository extends ParticipantRepository {
  private readonly coordinator = inject(JsonDatabaseCoordinator);

  async listByInstitution(institutionId: string): Promise<Participant[]> {
    const db = await this.coordinator.read();
    return db.participants.filter((p) => p.institutionId === institutionId);
  }

  async getById(id: string): Promise<Participant | null> {
    const db = await this.coordinator.read();
    return db.participants.find((p) => p.id === id) ?? null;
  }

  create(input: CreateParticipantInput): Promise<Participant> {
    const now = new Date().toISOString();
    const created: Participant = {
      ...input,
      id: createEntityId('part'),
      createdAt: now,
      updatedAt: now,
    };
    return this.coordinator.mutate((db) => {
      db.participants.unshift(created);
      return created;
    });
  }

  createBulk(inputs: CreateParticipantInput[]): Promise<Participant[]> {
    const now = new Date().toISOString();
    const created = inputs.map((input) => ({
      ...input,
      id: createEntityId('part'),
      createdAt: now,
      updatedAt: now,
    }));
    return this.coordinator.mutate((db) => {
      db.participants.unshift(...created);
      return created;
    });
  }

  update(id: string, patch: Partial<Participant>): Promise<Participant> {
    return this.coordinator.mutate((db) => {
      const idx = db.participants.findIndex((p) => p.id === id);
      if (idx === -1) throw new Error(`Participante no encontrado: ${id}`);
      const updated: Participant = {
        ...db.participants[idx],
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      db.participants[idx] = updated;
      return updated;
    });
  }

  remove(id: string): Promise<void> {
    return this.coordinator.mutate((db) => {
      db.participants = db.participants.filter((p) => p.id !== id);
    });
  }
}

@Injectable()
export class JsonContestRepository extends ContestRepository {
  private readonly coordinator = inject(JsonDatabaseCoordinator);

  async listByInstitution(institutionId: string): Promise<Contest[]> {
    const db = await this.coordinator.read();
    return db.contests.filter((c) => c.institutionId === institutionId);
  }

  async getById(id: string): Promise<Contest | null> {
    const db = await this.coordinator.read();
    return db.contests.find((c) => c.id === id) ?? null;
  }

  create(input: CreateContestInput): Promise<Contest> {
    const now = new Date().toISOString();
    const created: Contest = {
      ...input,
      id: createEntityId('contest'),
      createdAt: now,
      updatedAt: now,
    };
    return this.coordinator.mutate((db) => {
      db.contests.unshift(created);
      return created;
    });
  }

  update(id: string, patch: Partial<Contest>): Promise<Contest> {
    return this.coordinator.mutate((db) => {
      const idx = db.contests.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error(`Concurso no encontrado: ${id}`);
      const updated: Contest = {
        ...db.contests[idx],
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      db.contests[idx] = updated;
      return updated;
    });
  }

  remove(id: string): Promise<void> {
    return this.coordinator.mutate((db) => {
      db.contests = db.contests.filter((c) => c.id !== id);
    });
  }
}

@Injectable()
export class JsonResultsRepository extends ResultsRepository {
  private readonly coordinator = inject(JsonDatabaseCoordinator);

  async listByInstitution(institutionId: string): Promise<ContestResult[]> {
    const db = await this.coordinator.read();
    return db.results.filter((r) => r.institutionId === institutionId);
  }

  async listByContest(contestId: string): Promise<ContestResult[]> {
    const db = await this.coordinator.read();
    return db.results.filter((r) => r.contestId === contestId);
  }

  async getById(id: string): Promise<ContestResult | null> {
    const db = await this.coordinator.read();
    return db.results.find((r) => r.id === id) ?? null;
  }

  save(result: ContestResult): Promise<ContestResult> {
    return this.coordinator.mutate((db) => {
      const idx = db.results.findIndex((r) => r.id === result.id);
      if (idx === -1) {
        db.results.unshift(result);
      } else {
        db.results[idx] = result;
      }
      return result;
    });
  }

  remove(id: string): Promise<void> {
    return this.coordinator.mutate((db) => {
      db.results = db.results.filter((r) => r.id !== id);
    });
  }
}

@Injectable()
export class JsonSettingsRepository extends SettingsRepository {
  private readonly coordinator = inject(JsonDatabaseCoordinator);

  async get(): Promise<AppSettings> {
    const db = await this.coordinator.read();
    return db.settings;
  }

  save(settings: AppSettings): Promise<AppSettings> {
    return this.coordinator.mutate((db) => {
      const next: AppSettings = {
        ...settings,
        updatedAt: new Date().toISOString(),
      };
      db.settings = next;
      return next;
    });
  }
}

@Injectable()
export class JsonBackupRepository extends BackupRepository {
  private readonly coordinator = inject(JsonDatabaseCoordinator);

  exportSnapshot(): Promise<GrafiaDatabaseSnapshot> {
    return this.coordinator.read();
  }

  async importSnapshot(
    snapshot: GrafiaDatabaseSnapshot,
    strategy: RestoreStrategy,
  ): Promise<RestoreSummary> {
    const validation = validateDatabaseSnapshot(snapshot);
    if (!validation.valid || !validation.snapshot) {
      throw new Error(validation.errors.join(' '));
    }
    let summary!: RestoreSummary;
    await this.coordinator.mutate((current) => {
      const merged = mergeSnapshots(current, validation.snapshot!, strategy);
      current.institutions = merged.snapshot.institutions;
      current.words = merged.snapshot.words;
      current.participants = merged.snapshot.participants;
      current.contests = merged.snapshot.contests;
      current.results = merged.snapshot.results;
      current.settings = merged.snapshot.settings;
      summary = merged.summary;
    });
    return summary;
  }

  listLocalBackups(): Promise<BackupFileInfo[]> {
    return this.coordinator.listBackups();
  }

  createLocalBackup(): Promise<BackupFileInfo> {
    return this.coordinator.createBackup();
  }

  restoreLocalBackup(filePath: string, strategy: RestoreStrategy): Promise<RestoreSummary> {
    return this.coordinator.restoreLocalBackup(filePath, strategy);
  }
}
