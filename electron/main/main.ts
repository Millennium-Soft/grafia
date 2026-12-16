import { BrowserWindow, Menu, app } from 'electron';
import path from 'node:path';
import { createElectronSeedSnapshot } from '../services/seed.service';
import { AtomicJsonStore } from '../storage/atomic-json-store';
import { registerIpcHandlers } from './ipc-handlers';

let mainWindow: BrowserWindow | null = null;

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    title: 'Grafía — Plataforma Universal de Concursos de Ortografía',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const isDev = !app.isPackaged && (process.env['GRAFIA_DEV'] === '1' || process.argv.includes('--dev'));
  if (isDev) {
    void mainWindow.loadURL('http://localhost:4200');
  } else {
    const indexHtml = path.join(__dirname, '../../dist/grafia/browser/index.html');
    void mainWindow.loadFile(indexHtml);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

void app.whenReady().then(() => {
  const store = new AtomicJsonStore(app.getPath('userData'), createElectronSeedSnapshot);
  registerIpcHandlers(store, () => mainWindow);
  Menu.setApplicationMenu(null);
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
