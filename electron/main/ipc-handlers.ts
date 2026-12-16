import { BrowserWindow, dialog, ipcMain } from 'electron';
import { promises as fs } from 'node:fs';
import {
  ElectronSnapshot,
  validateElectronSnapshot,
} from '../services/integrity.service';
import { AtomicJsonStore } from '../storage/atomic-json-store';

export function registerIpcHandlers(
  store: AtomicJsonStore,
  getMainWindow: () => BrowserWindow | null,
): void {
  ipcMain.handle('grafia:db:read', async () => {
    return store.readDatabase();
  });

  ipcMain.handle('grafia:db:write', async (_event, snapshot: ElectronSnapshot) => {
    await store.writeDatabase(snapshot);
  });

  ipcMain.handle('grafia:backup:list', async () => {
    return store.listBackups();
  });

  ipcMain.handle('grafia:backup:create', async () => {
    return store.createBackup();
  });

  ipcMain.handle(
    'grafia:backup:restore',
    async (_event, filePath: string, strategy: 'replace' | 'merge') => {
      if (typeof filePath !== 'string' || (strategy !== 'replace' && strategy !== 'merge')) {
        throw new Error('Parámetros IPC inválidos para restauración.');
      }
      return store.restoreBackup(filePath, strategy);
    },
  );

  ipcMain.handle('grafia:backup:exportDialog', async (_event, snapshot: ElectronSnapshot) => {
    const check = validateElectronSnapshot(snapshot);
    if (!check.valid) {
      throw new Error(check.errors.join(' '));
    }
    const win = getMainWindow();
    const result = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Exportar respaldo de Grafía',
      defaultPath: `grafia-respaldo-${new Date().toISOString().slice(0, 10)}.grafia.json`,
      filters: [{ name: 'Respaldo Grafía JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }
    const temp = `${result.filePath}.tmp`;
    await fs.writeFile(temp, JSON.stringify(snapshot, null, 2), 'utf8');
    await fs.rename(temp, result.filePath);
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle('grafia:backup:importDialog', async () => {
    const win = getMainWindow();
    const result = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Importar respaldo de Grafía',
      properties: ['openFile'],
      filters: [{ name: 'Respaldo Grafía JSON', extensions: ['json'] }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }
    try {
      const filePath = result.filePaths[0];
      const content = await fs.readFile(filePath, 'utf8');
      const parsed: unknown = JSON.parse(content);
      const check = validateElectronSnapshot(parsed);
      if (!check.valid || !check.snapshot) {
        return { canceled: false, error: check.errors.join(' ') };
      }
      return { canceled: false, filePath, snapshot: check.snapshot };
    } catch {
      return { canceled: false, error: 'El archivo seleccionado no es un JSON válido.' };
    }
  });

  ipcMain.handle(
    'grafia:file:exportBinary',
    async (
      _event,
      defaultFileName: string,
      filters: { name: string; extensions: string[] }[],
      base64Data: string,
    ) => {
      if (typeof defaultFileName !== 'string' || typeof base64Data !== 'string') {
        throw new Error('Parámetros inválidos para exportación.');
      }
      const win = getMainWindow();
      const result = await dialog.showSaveDialog(win ?? undefined!, {
        title: 'Guardar reporte de Grafía',
        defaultPath: defaultFileName,
        filters,
      });
      if (result.canceled || !result.filePath) {
        return { canceled: true };
      }
      await fs.writeFile(result.filePath, Buffer.from(base64Data, 'base64'));
      return { canceled: false, filePath: result.filePath };
    },
  );

  ipcMain.handle('grafia:window:toggleFullscreen', () => {
    const win = getMainWindow();
    if (!win) return false;
    const next = !win.isFullScreen();
    win.setFullScreen(next);
    return next;
  });
}
