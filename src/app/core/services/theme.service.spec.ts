import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BackupRepository,
  ContestRepository,
  InstitutionRepository,
  ParticipantRepository,
  ResultsRepository,
  SettingsRepository,
  WordRepository,
} from '../repositories';
import {
  JsonBackupRepository,
  JsonContestRepository,
  JsonDatabaseCoordinator,
  JsonInstitutionRepository,
  JsonParticipantRepository,
  JsonResultsRepository,
  JsonSettingsRepository,
  JsonWordRepository,
} from '../../infrastructure/json/json-repositories';
import { BrowserStorageJsonDriver, JsonStoreDriver } from '../../infrastructure/json/json-store.driver';
import { AppStateService } from './app-state.service';
import { ThemeService } from './theme.service';

describe('ThemeService & AppStateService', () => {
  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        AppStateService,
        ThemeService,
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
    await TestBed.inject(AppStateService).initialize();
  });

  it('suggests visual profiles from category names and applies theme attributes', () => {
    const theme = TestBed.inject(ThemeService);
    expect(theme.suggestProfileFromCategory('Concurso Primaria')).toBe('primaria');
    expect(theme.suggestProfileFromCategory('Torneo Universitario Adultos')).toBe('adultos');
    expect(theme.suggestProfileFromCategory('Grado 10° Bachillerato')).toBe('bachillerato');

    theme.setStageProfileOverride('primaria');
    TestBed.flushEffects();
    expect(document.documentElement.getAttribute('data-theme-profile')).toBe('primaria');

    theme.setStageProfileOverride(null);
    TestBed.flushEffects();
    expect(document.documentElement.getAttribute('data-theme-profile')).toBe('bachillerato');
  });
});
