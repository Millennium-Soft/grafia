import { Contest } from './contest.model';
import { Institution } from './institution.model';
import { Participant } from './participant.model';
import { ContestResult } from './result.model';
import { AppSettings } from './settings.model';
import { WordEntry } from './word.model';

export const CURRENT_SCHEMA_VERSION = 1;

export interface GrafiaDatabaseSnapshot {
  schemaVersion: number;
  exportedAt: string;
  appName: 'grafia';
  checksum?: string;
  institutions: Institution[];
  words: WordEntry[];
  participants: Participant[];
  contests: Contest[];
  results: ContestResult[];
  settings: AppSettings;
}

export interface BackupFileInfo {
  fileName: string;
  filePath: string;
  createdAt: string;
  sizeBytes: number;
}

export type RestoreStrategy = 'replace' | 'merge';

export interface RestoreSummary {
  institutions: number;
  words: number;
  participants: number;
  contests: number;
  results: number;
}
