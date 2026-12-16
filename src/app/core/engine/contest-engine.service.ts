import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import {
  AttemptOutcome,
  Contest,
  ContestResult,
  Participant,
  ParticipantStanding,
  WordAttempt,
  WordEntry,
} from '../domain';
import {
  ContestRepository,
  ParticipantRepository,
  ResultsRepository,
  WordRepository,
} from '../repositories';
import { AudioService } from '../services/audio.service';
import { ConfettiService } from '../services/confetti.service';
import { createEntityId } from '../../shared/utils/text.utils';

export type EngineSessionState = 'idle' | 'ready' | 'running' | 'paused' | 'finished';

export interface BoardTile {
  boardNumber: number;
  word: WordEntry;
  used: boolean;
  lastOutcome?: AttemptOutcome;
}

export interface EvaluationPayload {
  outcome: AttemptOutcome;
  submittedAnswer?: string;
  moderatorNote?: string;
}

@Injectable({ providedIn: 'root' })
export class ContestEngineService implements OnDestroy {
  private readonly contestRepo = inject(ContestRepository);
  private readonly wordRepo = inject(WordRepository);
  private readonly participantRepo = inject(ParticipantRepository);
  private readonly resultsRepo = inject(ResultsRepository);
  private readonly audio = inject(AudioService);
  private readonly confetti = inject(ConfettiService);

  private timerHandle: ReturnType<typeof setInterval> | null = null;
  private activeResultId = '';
  private startedAtIso = '';

  private readonly contestSignal = signal<Contest | null>(null);
  private readonly sessionStateSignal = signal<EngineSessionState>('idle');
  private readonly boardTilesSignal = signal<BoardTile[]>([]);
  private readonly participantsSignal = signal<Participant[]>([]);
  private readonly currentWordSignal = signal<WordEntry | null>(null);
  private readonly currentBoardNumberSignal = signal<number | null>(null);
  private readonly definitionRevealedSignal = signal(false);
  private readonly wordVisibleOnStageSignal = signal(true);
  private readonly currentRoundSignal = signal(1);
  private readonly currentParticipantIndexSignal = signal(0);
  private readonly remainingSecondsSignal = signal(0);
  private readonly timerRunningSignal = signal(false);
  private readonly attemptsSignal = signal<WordAttempt[]>([]);

  readonly contest = this.contestSignal.asReadonly();
  readonly sessionState = this.sessionStateSignal.asReadonly();
  readonly boardTiles = this.boardTilesSignal.asReadonly();
  readonly participants = this.participantsSignal.asReadonly();
  readonly currentWord = this.currentWordSignal.asReadonly();
  readonly currentBoardNumber = this.currentBoardNumberSignal.asReadonly();
  readonly definitionRevealed = this.definitionRevealedSignal.asReadonly();
  readonly wordVisibleOnStage = this.wordVisibleOnStageSignal.asReadonly();
  readonly currentRound = this.currentRoundSignal.asReadonly();
  readonly remainingSeconds = this.remainingSecondsSignal.asReadonly();
  readonly timerRunning = this.timerRunningSignal.asReadonly();
  readonly attempts = this.attemptsSignal.asReadonly();

  readonly currentParticipant = computed<Participant | null>(() => {
    const list = this.participantsSignal();
    if (list.length === 0) return null;
    return list[this.currentParticipantIndexSignal() % list.length] ?? null;
  });

  readonly standings = computed<ParticipantStanding[]>(() => {
    return computeStandings(this.participantsSignal(), this.attemptsSignal());
  });

  readonly winners = computed<ParticipantStanding[]>(() => {
    const table = this.standings();
    if (table.length === 0) return [];
    const topScore = table[0].totalPoints;
    return table.filter((row) => row.totalPoints === topScore);
  });

  readonly progress = computed(() => {
    const contest = this.contestSignal();
    const attemptsCount = this.attemptsSignal().length;
    const tilesCount = this.boardTilesSignal().length;
    const totalTarget =
      contest?.engineType === 'competitive'
        ? Math.max(
            1,
            Math.min(
              contest.rules.questionCount || tilesCount,
              Math.max(this.participantsSignal().length, 1) * (contest.rules.roundsCount || 1),
            ),
          )
        : Math.max(1, contest?.rules.questionCount || tilesCount);

    const completed =
      contest?.engineType === 'classic'
        ? this.boardTilesSignal().filter((t) => t.used).length
        : attemptsCount;
    const percentage = Math.min(100, Math.round((completed / totalTarget) * 100));
    return { completed, total: totalTarget, percentage };
  });

  ngOnDestroy(): void {
    this.stopTimerInterval();
  }

  async loadContest(contestId: string): Promise<Contest> {
    this.stopTimerInterval();
    const contest = await this.contestRepo.getById(contestId);
    if (!contest) {
      throw new Error('No se encontró el concurso solicitado.');
    }

    const [allWords, allParticipants] = await Promise.all([
      this.wordRepo.listByInstitution(contest.institutionId),
      this.participantRepo.listByInstitution(contest.institutionId),
    ]);

    const wordMap = new Map(allWords.map((w) => [w.id, w]));
    let selectedWords = contest.wordIds
      .map((id) => wordMap.get(id))
      .filter((w): w is WordEntry => Boolean(w && w.status === 'active'));

    if (selectedWords.length === 0) {
      selectedWords = allWords.filter((w) => w.status === 'active');
    }

    if (contest.rules.shuffleOrder) {
      selectedWords = shuffleArray(selectedWords);
    }

    const limit =
      contest.rules.questionCount > 0
        ? Math.min(contest.rules.questionCount, selectedWords.length)
        : selectedWords.length;
    selectedWords = selectedWords.slice(0, limit);

    const participantMap = new Map(allParticipants.map((p) => [p.id, p]));
    const selectedParticipants = contest.participantIds
      .map((id) => participantMap.get(id))
      .filter((p): p is Participant => Boolean(p && p.status === 'active'));

    const tiles: BoardTile[] = selectedWords.map((word, index) => ({
      boardNumber: index + 1,
      word,
      used: false,
    }));

    this.activeResultId = createEntityId('res');
    this.startedAtIso = new Date().toISOString();

    this.contestSignal.set(contest);
    this.boardTilesSignal.set(tiles);
    this.participantsSignal.set(selectedParticipants);
    this.currentWordSignal.set(null);
    this.currentBoardNumberSignal.set(null);
    this.definitionRevealedSignal.set(contest.rules.definitionVisibility === 'always');
    this.wordVisibleOnStageSignal.set(contest.rules.showExpectedWordOnStage);
    this.currentRoundSignal.set(1);
    this.currentParticipantIndexSignal.set(0);
    this.remainingSecondsSignal.set(contest.rules.timePerWordSeconds);
    this.attemptsSignal.set([]);
    this.sessionStateSignal.set('ready');

    if (contest.status === 'draft' || contest.status === 'scheduled') {
      const updated = await this.contestRepo.update(contest.id, { status: 'in_progress' });
      this.contestSignal.set(updated);
    }

    if (
      contest.engineType === 'competitive' &&
      contest.mode !== 'numbered_board' &&
      contest.mode !== 'manual_selection' &&
      tiles.length > 0
    ) {
      this.selectTile(tiles[0].boardNumber, false);
    }

    return contest;
  }

  selectTile(boardNumber: number, playSound = true): void {
    const contest = this.contestSignal();
    const tile = this.boardTilesSignal().find((t) => t.boardNumber === boardNumber);
    if (!contest || !tile) return;
    if (tile.used && !contest.rules.allowWordRepeat) return;

    if (playSound && contest.rules.enableSounds) {
      this.audio.playSfx('click');
    }

    this.currentWordSignal.set(tile.word);
    this.currentBoardNumberSignal.set(tile.boardNumber);
    this.definitionRevealedSignal.set(contest.rules.definitionVisibility === 'always');
    this.wordVisibleOnStageSignal.set(contest.rules.showExpectedWordOnStage);
    this.remainingSecondsSignal.set(contest.rules.timePerWordSeconds);
    this.sessionStateSignal.set('running');

    if (contest.engineType === 'competitive' && contest.rules.timePerWordSeconds > 0) {
      this.startTimer();
    }
  }

  pickRandomTile(): BoardTile | null {
    const contest = this.contestSignal();
    if (!contest) return null;
    const pool = contest.rules.allowWordRepeat
      ? this.boardTilesSignal()
      : this.boardTilesSignal().filter((t) => !t.used);

    if (pool.length === 0) return null;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    this.selectTile(picked.boardNumber);
    return picked;
  }

  clearCurrentWord(): void {
    this.stopTimerInterval();
    this.currentWordSignal.set(null);
    this.currentBoardNumberSignal.set(null);
    if (this.sessionStateSignal() === 'running') {
      this.sessionStateSignal.set('ready');
    }
  }

  toggleDefinition(): void {
    const contest = this.contestSignal();
    if (!contest || contest.rules.definitionVisibility === 'hidden') return;
    this.definitionRevealedSignal.update((v) => !v);
  }

  toggleWordOnStage(): void {
    this.wordVisibleOnStageSignal.update((v) => !v);
  }

  startTimer(): void {
    const contest = this.contestSignal();
    if (!contest || contest.rules.timePerWordSeconds <= 0) return;
    if (this.remainingSecondsSignal() <= 0) {
      this.remainingSecondsSignal.set(contest.rules.timePerWordSeconds);
    }
    this.stopTimerInterval();
    this.timerRunningSignal.set(true);
    this.sessionStateSignal.set('running');

    this.timerHandle = setInterval(() => {
      const next = this.remainingSecondsSignal() - 1;
      this.remainingSecondsSignal.set(Math.max(0, next));
      if (next > 0 && next <= 5 && contest.rules.enableSounds) {
        this.audio.playSfx('beep');
      }
      if (next <= 0) {
        this.stopTimerInterval();
        if (contest.rules.enableSounds) {
          this.audio.playSfx('wrong');
        }
      }
    }, 1000);
  }

  pauseTimer(): void {
    this.stopTimerInterval();
    if (this.sessionStateSignal() === 'running') {
      this.sessionStateSignal.set('paused');
    }
  }

  resetTimer(): void {
    this.stopTimerInterval();
    const total = this.contestSignal()?.rules.timePerWordSeconds ?? 0;
    this.remainingSecondsSignal.set(total);
  }

  async markClassicTileReviewed(boardNumber: number): Promise<void> {
    const contest = this.contestSignal();
    const tile = this.boardTilesSignal().find((t) => t.boardNumber === boardNumber);
    if (!contest || !tile) return;

    const attempt: WordAttempt = {
      id: createEntityId('att'),
      roundNumber: 1,
      turnIndex: this.attemptsSignal().length + 1,
      boardNumber,
      wordId: tile.word.id,
      wordText: tile.word.word,
      category: tile.word.category,
      submittedAnswer: tile.word.word,
      outcome: 'correct',
      pointsAwarded: contest.rules.pointsPerCorrect,
      elapsedSeconds: 0,
      timestamp: new Date().toISOString(),
    };

    this.boardTilesSignal.update((tiles) =>
      tiles.map((t) =>
        t.boardNumber === boardNumber ? { ...t, used: true, lastOutcome: 'correct' } : t,
      ),
    );
    this.attemptsSignal.update((list) => [...list, attempt]);
    await this.persistProgress('in_progress');
  }

  async submitEvaluation(payload: EvaluationPayload): Promise<void> {
    const contest = this.contestSignal();
    const word = this.currentWordSignal();
    const boardNumber = this.currentBoardNumberSignal();
    if (!contest || !word) return;

    this.stopTimerInterval();

    const totalSeconds = contest.rules.timePerWordSeconds;
    const elapsed = Math.max(0, totalSeconds - this.remainingSecondsSignal());
    const participant = this.currentParticipant();

    let pointsAwarded = 0;
    if (payload.outcome === 'correct') {
      pointsAwarded = contest.rules.pointsPerCorrect;
      if (contest.rules.enableSounds) this.audio.playSfx('correct');
      this.confetti.celebrate(false);
    } else if (payload.outcome === 'incorrect' || payload.outcome === 'timeout') {
      pointsAwarded = -Math.abs(contest.rules.penaltyPerWrong);
      if (contest.rules.enableSounds) this.audio.playSfx('wrong');
    }

    const attempt: WordAttempt = {
      id: createEntityId('att'),
      roundNumber: this.currentRoundSignal(),
      turnIndex: this.attemptsSignal().length + 1,
      boardNumber: boardNumber ?? undefined,
      wordId: word.id,
      wordText: word.word,
      category: word.category,
      participantId: participant?.id,
      participantName: participant ? `${participant.firstName} ${participant.lastName}` : undefined,
      submittedAnswer: (payload.submittedAnswer ?? '').trim(),
      outcome: payload.outcome,
      pointsAwarded,
      elapsedSeconds: elapsed,
      moderatorNote: payload.moderatorNote,
      timestamp: new Date().toISOString(),
    };

    this.attemptsSignal.update((list) => [...list, attempt]);

    if (boardNumber !== null && !contest.rules.allowWordRepeat) {
      this.boardTilesSignal.update((tiles) =>
        tiles.map((t) =>
          t.boardNumber === boardNumber ? { ...t, used: true, lastOutcome: payload.outcome } : t,
        ),
      );
    }

    const participantCount = Math.max(1, this.participantsSignal().length);
    const nextIdx = this.currentParticipantIndexSignal() + 1;
    if (nextIdx >= participantCount) {
      this.currentParticipantIndexSignal.set(0);
      this.currentRoundSignal.update((r) => r + 1);
    } else {
      this.currentParticipantIndexSignal.set(nextIdx);
    }

    const nextRound = this.currentRoundSignal();
    const availableTiles = contest.rules.allowWordRepeat
      ? this.boardTilesSignal()
      : this.boardTilesSignal().filter((t) => !t.used);

    const reachedRoundLimit =
      contest.engineType === 'competitive' &&
      contest.rules.roundsCount > 0 &&
      nextRound > contest.rules.roundsCount;

    if (availableTiles.length === 0 || reachedRoundLimit) {
      await this.finishContest();
      return;
    }

    await this.persistProgress('in_progress');

    if (contest.mode === 'numbered_board' || contest.mode === 'manual_selection') {
      this.clearCurrentWord();
    } else if (contest.mode === 'random_selection') {
      this.pickRandomTile();
    } else {
      this.selectTile(availableTiles[0].boardNumber, false);
    }
  }

  async finishContest(): Promise<ContestResult | null> {
    this.stopTimerInterval();
    const contest = this.contestSignal();
    if (!contest) return null;

    this.sessionStateSignal.set('finished');
    this.currentWordSignal.set(null);
    this.currentBoardNumberSignal.set(null);
    this.audio.stopMusic();

    if (contest.rules.enableSounds) {
      this.audio.playSfx('celebrate');
    }
    this.confetti.celebrate(true);

    const saved = await this.persistProgress('completed');
    const updatedContest = await this.contestRepo.update(contest.id, { status: 'finished' });
    this.contestSignal.set(updatedContest);
    return saved;
  }

  private async persistProgress(
    status: 'in_progress' | 'completed' | 'aborted',
  ): Promise<ContestResult> {
    const contest = this.contestSignal()!;
    const standings = this.standings();
    const topScore = standings[0]?.totalPoints ?? 0;
    const winnerIds =
      status === 'completed' && standings.length > 0
        ? standings.filter((s) => s.totalPoints === topScore).map((s) => s.participantId)
        : [];

    const result: ContestResult = {
      id: this.activeResultId,
      institutionId: contest.institutionId,
      contestId: contest.id,
      contestName: contest.name,
      category: contest.category,
      engineType: contest.engineType,
      startedAt: this.startedAtIso,
      finishedAt: status === 'completed' ? new Date().toISOString() : undefined,
      status,
      attempts: this.attemptsSignal(),
      standings,
      winnerIds,
    };

    return this.resultsRepo.save(result);
  }

  private stopTimerInterval(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
    this.timerRunningSignal.set(false);
  }
}

export function computeStandings(
  participants: Participant[],
  attempts: WordAttempt[],
): ParticipantStanding[] {
  const map = new Map<string, ParticipantStanding & { totalElapsed: number; evaluatedCount: number }>();

  for (const p of participants) {
    map.set(p.id, {
      participantId: p.id,
      participantName: `${p.firstName} ${p.lastName}`.trim(),
      groupOrGrade: p.groupOrGrade,
      totalPoints: 0,
      correctCount: 0,
      incorrectCount: 0,
      skippedCount: 0,
      averageTimeSeconds: 0,
      rank: 1,
      totalElapsed: 0,
      evaluatedCount: 0,
    });
  }

  for (const attempt of attempts) {
    if (!attempt.participantId) continue;
    const entry = map.get(attempt.participantId);
    if (!entry) continue;

    entry.totalPoints += attempt.pointsAwarded;
    if (attempt.outcome === 'correct') entry.correctCount += 1;
    else if (attempt.outcome === 'incorrect' || attempt.outcome === 'timeout')
      entry.incorrectCount += 1;
    else entry.skippedCount += 1;

    entry.totalElapsed += attempt.elapsedSeconds;
    entry.evaluatedCount += 1;
  }

  const rows = Array.from(map.values()).map((entry) => {
    const avg =
      entry.evaluatedCount > 0
        ? Math.round((entry.totalElapsed / entry.evaluatedCount) * 10) / 10
        : 0;
    const { totalElapsed: _te, evaluatedCount: _ec, ...standing } = entry;
    return { ...standing, averageTimeSeconds: avg };
  });

  rows.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return a.averageTimeSeconds - b.averageTimeSeconds;
  });

  let currentRank = 1;
  return rows.map((row, index) => {
    if (
      index > 0 &&
      (row.totalPoints !== rows[index - 1].totalPoints ||
        row.correctCount !== rows[index - 1].correctCount)
    ) {
      currentRank = index + 1;
    }
    return { ...row, rank: currentRank };
  });
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
