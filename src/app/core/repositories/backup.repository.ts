import {
  BackupFileInfo,
  GrafiaDatabaseSnapshot,
  RestoreStrategy,
  RestoreSummary,
} from '../domain';

export abstract class BackupRepository {
  abstract exportSnapshot(): Promise<GrafiaDatabaseSnapshot>;
  abstract importSnapshot(
    snapshot: GrafiaDatabaseSnapshot,
    strategy: RestoreStrategy,
  ): Promise<RestoreSummary>;
  abstract listLocalBackups(): Promise<BackupFileInfo[]>;
  abstract createLocalBackup(): Promise<BackupFileInfo>;
  abstract restoreLocalBackup(filePath: string, strategy: RestoreStrategy): Promise<RestoreSummary>;
}
