import {
  BackupFileInfo,
  GrafiaDatabaseSnapshot,
  RestoreStrategy,
  RestoreSummary,
} from '../../core/domain';

export interface GrafiaDesktopBridge {
  readonly isDesktop: true;
  readonly appVersion: string;
  readDatabase(): Promise<GrafiaDatabaseSnapshot>;
  writeDatabase(snapshot: GrafiaDatabaseSnapshot): Promise<void>;
  listBackups(): Promise<BackupFileInfo[]>;
  createBackup(): Promise<BackupFileInfo>;
  restoreBackup(filePath: string, strategy: RestoreStrategy): Promise<RestoreSummary>;
  exportBackupDialog(snapshot: GrafiaDatabaseSnapshot): Promise<{ canceled: boolean; filePath?: string }>;
  importBackupDialog(): Promise<{
    canceled: boolean;
    filePath?: string;
    snapshot?: GrafiaDatabaseSnapshot;
    error?: string;
  }>;
  exportBinaryFile(
    defaultFileName: string,
    filters: { name: string; extensions: string[] }[],
    base64Data: string,
  ): Promise<{ canceled: boolean; filePath?: string }>;
  toggleFullscreen(): Promise<boolean>;
}

declare global {
  interface Window {
    grafiaApi?: GrafiaDesktopBridge;
  }
}
