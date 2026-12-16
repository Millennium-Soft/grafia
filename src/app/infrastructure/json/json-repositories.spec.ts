import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_INSTITUTION_ID } from '../../core/data/grafia-seed.data';
import {
  BackupRepository,
  ContestRepository,
  InstitutionRepository,
  ParticipantRepository,
  ResultsRepository,
  SettingsRepository,
  WordRepository,
} from '../../core/repositories';
import {
  JsonBackupRepository,
  JsonContestRepository,
  JsonDatabaseCoordinator,
  JsonInstitutionRepository,
  JsonParticipantRepository,
  JsonResultsRepository,
  JsonSettingsRepository,
  JsonWordRepository,
} from './json-repositories';
import { BrowserStorageJsonDriver, JsonStoreDriver } from './json-store.driver';

describe('JSON Persistence Repositories', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        JsonDatabaseCoordinator,
        { provide: JsonStoreDriver, useClass: BrowserStorageJsonDriver },
        { provide: InstitutionRepository, useClass: JsonInstitutionRepository },
        { provide: WordRepository, useClass: JsonWordRepository },
        { provide: ParticipantRepository, useClass: JsonParticipantRepository },
        { provide: ContestRepository, useClass: JsonContestRepository },
        { provide: ResultsRepository, useClass: JsonResultsRepository },
        { provide: SettingsRepository, useClass: JsonSettingsRepository },
        { provide: BackupRepository, useClass: JsonBackupRepository },
      ],
    });
  });

  it('loads seeded institution and 100 legacy words cleanly', async () => {
    const instRepo = TestBed.inject(InstitutionRepository);
    const wordRepo = TestBed.inject(WordRepository);

    const institutions = await instRepo.list();
    expect(institutions.length).toBe(1);
    expect(institutions[0].id).toBe(DEFAULT_INSTITUTION_ID);

    const words = await wordRepo.listByInstitution(DEFAULT_INSTITUTION_ID);
    expect(words.length).toBe(100);
    expect(words.filter((w) => w.isIncomplete).length).toBeGreaterThan(50);
  });

  it('creates, updates, exports and restores snapshots safely', async () => {
    const wordRepo = TestBed.inject(WordRepository);
    const backupRepo = TestBed.inject(BackupRepository);

    const created = await wordRepo.create({
      institutionId: DEFAULT_INSTITUTION_ID,
      word: 'Ortografía',
      definition: 'Conjunto de normas que regulan la escritura de una lengua',
      example: 'La ortografía facilita la comprensión.',
      category: 'Reglas generales',
      educationLevel: 'general',
      difficulty: 'basica',
      notes: '',
      status: 'active',
    });

    expect(created.normalizedWord).toBe('ortografia');
    expect(created.isIncomplete).toBe(false);

    const snapshot = await backupRepo.exportSnapshot();
    expect(snapshot.words.some((w) => w.id === created.id)).toBe(true);

    await wordRepo.remove(created.id);
    const afterDelete = await wordRepo.listByInstitution(DEFAULT_INSTITUTION_ID);
    expect(afterDelete.some((w) => w.id === created.id)).toBe(false);

    const summary = await backupRepo.importSnapshot(snapshot, 'replace');
    expect(summary.words).toBe(101);
    const restored = await wordRepo.listByInstitution(DEFAULT_INSTITUTION_ID);
    expect(restored.some((w) => w.id === created.id)).toBe(true);
  });
});
