export type AttemptOutcome = 'correct' | 'incorrect' | 'skipped' | 'timeout';

export interface WordAttempt {
  id: string;
  roundNumber: number;
  turnIndex: number;
  boardNumber?: number;
  wordId: string;
  wordText: string;
  category: string;
  participantId?: string;
  participantName?: string;
  submittedAnswer: string;
  outcome: AttemptOutcome;
  pointsAwarded: number;
  elapsedSeconds: number;
  moderatorNote?: string;
  timestamp: string;
}

export interface ParticipantStanding {
  participantId: string;
  participantName: string;
  groupOrGrade: string;
  totalPoints: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  averageTimeSeconds: number;
  rank: number;
}

export interface ContestResult {
  id: string;
  institutionId: string;
  contestId: string;
  contestName: string;
  category: string;
  engineType: 'classic' | 'competitive';
  startedAt: string;
  finishedAt?: string;
  status: 'in_progress' | 'completed' | 'aborted';
  attempts: WordAttempt[];
  standings: ParticipantStanding[];
  winnerIds: string[];
}
