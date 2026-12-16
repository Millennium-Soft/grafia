import { RecordStatus, VisualProfile } from './institution.model';

export type WordDifficulty = 'basica' | 'intermedia' | 'avanzada' | 'experta';

export type EducationLevel = VisualProfile | 'general';

export interface WordEntry {
  id: string;
  institutionId: string;
  legacyIndex?: number;
  word: string;
  normalizedWord: string;
  definition: string;
  example: string;
  category: string;
  educationLevel: EducationLevel;
  difficulty: WordDifficulty;
  notes: string;
  isIncomplete: boolean;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export type CreateWordInput = Omit<
  WordEntry,
  'id' | 'normalizedWord' | 'isIncomplete' | 'createdAt' | 'updatedAt'
>;

export interface WordImportSummary {
  imported: number;
  skippedDuplicates: number;
  incompleteCount: number;
  errors: string[];
}
