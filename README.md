# Grafía — Plataforma Universal de Concursos de Ortografía

> **El arte de escribir correctamente.**

**Grafía** es una plataforma multiplataforma (Web + Escritorio Offline) desarrollada en **Angular 22**, **Firebase** y **Electron**, nacida de la modernización integral de OrtoMauxi hacia un producto universal, multi-institucional y listo para producción.

## Arquitectura y Stack

- **Frontend:** Angular 22 (Standalone, Signals, Reactive Forms, Angular Router con lazy loading), SCSS con sistema de componentes UI propios (100% libres/MIT), Lucide Icons y Chart.js.
- **Patrón de persistencia desacoplado:**
  - Contratos abstractos en `src/app/core/repositories/` (`InstitutionRepository`, `WordRepository`, `ParticipantRepository`, `ContestRepository`, `ResultsRepository`, `SettingsRepository`, `BackupRepository`).
  - Adaptador **Web (Firebase)** en `src/app/infrastructure/firebase/` (Firestore + Auth + `firebase/firestore.rules`).
  - Adaptador **JSON / Offline** en `src/app/infrastructure/json/` (usado por Electron IPC con escritura atómica `.tmp -> rename` y también como respaldo local de navegador cuando no hay credenciales Firebase).
- **Motor de concursos:** `ContestEngineService` en `src/app/core/engine/` con soporte para **Modo Clásico** (tablero numerado y tarjetas animadas) y **Modo Competitivo** (rondas, cronómetro, validación del moderador, tabla de posiciones y podio).
- **Perfiles visuales:** `primaria`, `bachillerato` y `adultos` controlados mediante variables CSS y tokens temáticos sin duplicar interfaces.
- **Reportes:** Analítica con Chart.js y exportación real a **PDF** (`jspdf`), **Excel** (`exceljs`) y **CSV**.
- **Electron seguro:** `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, `preload.ts` con canales IPC validados y almacenamiento atómico en `%APPDATA%/grafia/data/`.

## Comandos disponibles

```bash
# Desarrollo Web
npm start

# Pruebas unitarias y de integración (Vitest)
npm run test:ci

# Compilación Web de producción (Firebase Hosting)
npm run build:web

# Compilación Electron (escritorio) + procesos main/preload
npm run build:desktop
npm run electron:compile

# Generar instalador Windows (.exe NSIS y portable)
npm run electron:dist
```

## Configuración de Firebase Web

1. Las credenciales de tu proyecto (`grafia-85a7b` / sitio `web-grafia`) están configuradas en `src/environments/environment.ts` y `src/environments/environment.prod.ts`.
2. Compila la versión web y despliega reglas, índices y hosting desde la raíz del proyecto:
   ```bash
   npm run build:web
   firebase deploy
   ```
