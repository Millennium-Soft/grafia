import { VisualProfile } from './institution.model';

export type ContestStatus = 'draft' | 'scheduled' | 'in_progress' | 'finished' | 'cancelled';

export type ContestMode =
  | 'numbered_board'
  | 'random_selection'
  | 'manual_selection'
  | 'word_sequence'
  | 'individual'
  | 'rounds';

export type ContestEngineType = 'classic' | 'competitive';

export type DefinitionVisibility = 'always' | 'on_demand' | 'hidden';

export interface ContestRules {
  questionCount: number;
  roundsCount: number;
  timePerWordSeconds: number;
  pointsPerCorrect: number;
  penaltyPerWrong: number;
  maxAttempts: number;
  definitionVisibility: DefinitionVisibility;
  showExpectedWordOnStage: boolean;
  shuffleOrder: boolean;
  allowWordRepeat: boolean;
  enableSounds: boolean;
  enableMusic: boolean;
}

export interface Contest {
  id: string;
  institutionId: string;
  name: string;
  description: string;
  category: string;
  educationLevel: VisualProfile;
  visualProfile: VisualProfile;
  scheduledDate: string;
  status: ContestStatus;
  coverImageUrl?: string;
  mode: ContestMode;
  engineType: ContestEngineType;
  wordIds: string[];
  participantIds: string[];
  rules: ContestRules;
  createdAt: string;
  updatedAt: string;
}

export type CreateContestInput = Omit<Contest, 'id' | 'createdAt' | 'updatedAt'>;
