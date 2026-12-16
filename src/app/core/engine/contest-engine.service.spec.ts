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
import { ContestEngineService, computeStandings } from './contest-engine.service';

describe('ContestEngineService', () => {
  let engine: ContestEngineService;
  let contestRepo: ContestRepository;
  let wordRepo: WordRepository;
  let participantRepo: ParticipantRepository;
  let resultsRepo: ResultsRepository;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        ContestEngineService,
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
    engine = TestBed.inject(ContestEngineService);
    contestRepo = TestBed.inject(ContestRepository);
    wordRepo = TestBed.inject(WordRepository);
    participantRepo = TestBed.inject(ParticipantRepository);
    resultsRepo = TestBed.inject(ResultsRepository);
  });

  it('executes a classic board contest and persists reviewed tiles', async () => {
    await engine.loadContest('contest_seed_classic');
    expect(engine.boardTiles().length).toBe(50);
    expect(engine.sessionState()).toBe('ready');

    engine.selectTile(1, false);
    expect(engine.currentWord()?.word).toBe('Explicación');
    expect(engine.definitionRevealed()).toBe(false);

    engine.toggleDefinition();
    expect(engine.definitionRevealed()).toBe(true);

    await engine.markClassicTileReviewed(1);
    expect(engine.boardTiles()[0].used).toBe(true);

    const saved = await engine.finishContest();
    expect(saved?.status).toBe('completed');
    expect(saved?.attempts.length).toBe(1);
  });

  it('executes a competitive contest across rounds, scores answers and computes winners', async () => {
    const words = (await wordRepo.listByInstitution(DEFAULT_INSTITUTION_ID)).filter(
      (w) => w.status === 'active',
    );
    const participants = await participantRepo.listByInstitution(DEFAULT_INSTITUTION_ID);

    const compContest = await contestRepo.create({
      institutionId: DEFAULT_INSTITUTION_ID,
      name: 'Final Competitiva',
      description: 'Prueba de rondas',
      category: 'Bachillerato',
      educationLevel: 'bachillerato',
      visualProfile: 'bachillerato',
      scheduledDate: '2026-12-16',
      status: 'scheduled',
      mode: 'rounds',
      engineType: 'competitive',
      wordIds: words.slice(0, 4).map((w) => w.id),
      participantIds: participants.map((p) => p.id),
      rules: {
        questionCount: 4,
        roundsCount: 2,
        timePerWordSeconds: 0,
        pointsPerCorrect: 15,
        penaltyPerWrong: 5,
        maxAttempts: 1,
        definitionVisibility: 'on_demand',
        showExpectedWordOnStage: true,
        shuffleOrder: false,
        allowWordRepeat: false,
        enableSounds: false,
        enableMusic: false,
      },
    });

    await engine.loadContest(compContest.id);
    expect(engine.currentParticipant()?.id).toBe(participants[0].id);

    // Round 1 - P1 correct (+15), P2 incorrect (-5)
    await engine.submitEvaluation({ outcome: 'correct', submittedAnswer: 'Explicación' });
    await engine.submitEvaluation({ outcome: 'incorrect', submittedAnswer: 'Arguyir' });

    // Round 2 - P1 correct (+15), P2 correct (+15) -> completes 2 rounds
    await engine.submitEvaluation({ outcome: 'correct', submittedAnswer: 'Ambigüedad' });
    await engine.submitEvaluation({ outcome: 'correct', submittedAnswer: 'Intemperie' });

    expect(engine.sessionState()).toBe('finished');
    expect(engine.standings()[0].participantId).toBe(participants[0].id);
    expect(engine.standings()[0].totalPoints).toBe(30);
    expect(engine.standings()[1].totalPoints).toBe(10);

    const stored = await resultsRepo.listByContest(compContest.id);
    expect(stored.length).toBe(1);
    expect(stored[0].winnerIds).toEqual([participants[0].id]);
  });

  it('computes tie-break standings accurately', () => {
    const standings = computeStandings(
      [
        {
          id: 'p1',
          institutionId: 'i1',
          firstName: 'Ana',
          lastName: 'Pérez',
          groupOrGrade: '9A',
          category: 'G',
          educationLevel: 'bachillerato',
          status: 'active',
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'p2',
          institutionId: 'i1',
          firstName: 'Luis',
          lastName: 'Gómez',
          groupOrGrade: '9B',
          category: 'G',
          educationLevel: 'bachillerato',
          status: 'active',
          createdAt: '',
          updatedAt: '',
        },
      ],
      [
        {
          id: 'a1',
          roundNumber: 1,
          turnIndex: 1,
          wordId: 'w1',
          wordText: 'Sol',
          category: 'G',
          participantId: 'p1',
          submittedAnswer: 'Sol',
          outcome: 'correct',
          pointsAwarded: 10,
          elapsedSeconds: 8,
          timestamp: '',
        },
        {
          id: 'a2',
          roundNumber: 1,
          turnIndex: 2,
          wordId: 'w2',
          wordText: 'Luz',
          category: 'G',
          participantId: 'p2',
          submittedAnswer: 'Luz',
          outcome: 'correct',
          pointsAwarded: 10,
          elapsedSeconds: 4,
          timestamp: '',
        },
      ],
    );
    expect(standings[0].participantId).toBe('p2');
    expect(standings[0].rank).toBe(1);
    expect(standings[1].rank).toBe(1);
  });
});
