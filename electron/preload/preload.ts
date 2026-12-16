import { contextBridge, ipcRenderer } from 'electron';

const ALLOWED_CHANNELS = new Set([
  'grafia:db:read',
  'grafia:db:write',
  'grafia:backup:list',
  'grafia:backup:create',
  'grafia:backup:restore',
  'grafia:backup:exportDialog',
  'grafia:backup:importDialog',
  'grafia:file:exportBinary',
  'grafia:window:toggleFullscreen',
]);

function safeInvoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  if (!ALLOWED_CHANNELS.has(channel)) {
    return Promise.reject(new Error(`Canal IPC no autorizado: ${channel}`));
  }
  return ipcRenderer.invoke(channel, ...args) as Promise<T>;
}

contextBridge.exposeInMainWorld('grafiaApi', {
  isDesktop: true,
  appVersion: '1.0.0',
  readDatabase: () => safeInvoke('grafia:db:read'),
  writeDatabase: (snapshot: unknown) => safeInvoke('grafia:db:write', snapshot),
  listBackups: () => safeInvoke('grafia:backup:list'),
  createBackup: () => safeInvoke('grafia:backup:create'),
  restoreBackup: (filePath: string, strategy: 'replace' | 'merge') =>
    safeInvoke('grafia:backup:restore', filePath, strategy),
  exportBackupDialog: (snapshot: unknown) => safeInvoke('grafia:backup:exportDialog', snapshot),
  importBackupDialog: () => safeInvoke('grafia:backup:importDialog'),
  exportBinaryFile: (
    defaultFileName: string,
    filters: { name: string; extensions: string[] }[],
    base64Data: string,
  ) => safeInvoke('grafia:file:exportBinary', defaultFileName, filters, base64Data),
  toggleFullscreen: () => safeInvoke('grafia:window:toggleFullscreen'),
});
