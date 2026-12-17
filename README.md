<p align="center">
  <img src="public/assets/brand/grafia-og.png" alt="Grafía — Plataforma Universal de Concursos de Ortografía" width="100%" />
</p>

<h1 align="center">Grafía — Plataforma Universal de Concursos de Ortografía</h1>

<p align="center">
  <strong>El arte de escribir correctamente.</strong><br />
  Plataforma multiplataforma (Web en Firebase + Escritorio Offline en Electron) para crear, personalizar y dirigir concursos de ortografía.
</p>

<p align="center">
  <a href="https://web-grafia.web.app" target="_blank">
    <img src="https://img.shields.io/badge/Demo_en_Vivo-web--grafia.web.app-F59E0B?style=for-the-badge&logo=firebase&logoColor=0F172A" alt="Demo en vivo" />
  </a>
  <img src="https://img.shields.io/badge/Angular-22.3-DD0031?style=for-the-badge&logo=angular&logoColor=white" alt="Angular 22" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/SCSS-CSS_Variables-CC6699?style=for-the-badge&logo=sass&logoColor=white" alt="SCSS" />
  <img src="https://img.shields.io/badge/Firebase-13.5-FFCA28?style=for-the-badge&logo=firebase&logoColor=0F172A" alt="Firebase" />
  <img src="https://img.shields.io/badge/Electron-45.7-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A522.22.3-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Vitest-5.0-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" />
</p>

---

## Descripción general

**Grafía** evoluciona e independiza el concepto original de concursos interactivos de ortografía hacia una plataforma universal, multi-institucional y lista para producción, diseñada para **colegios de primaria, instituciones de bachillerato, universidades, academias y organizaciones**.

Una **única base de código Angular 22** (Standalone + Signals) opera en dos modalidades mediante el patrón de Repositorios (Puertos y Adaptadores):

- **Grafía Web (`https://web-grafia.web.app`):** persistencia en **Cloud Firestore**, autenticación con **Firebase Authentication**, reglas estrictas de aislamiento por usuario (`firebase/firestore.rules`) y despliegue en **Firebase Hosting**.
- **Grafía Desktop (Windows Offline):** aplicación de escritorio **Electron** 100% funcional sin internet, con almacenamiento local en **JSON atómico** (`%APPDATA%/grafia/data/grafia-db.json`), checksum SHA-256, `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` e instaladores NSIS / Portable.

---

## Lenguajes y tecnologías utilizadas

| Capa | Tecnologías y librerías |
| :--- | :--- |
| **Lenguajes** | TypeScript (`~6.0.2`), HTML5, SCSS / CSS3 (Custom Properties), JavaScript (ESM / CommonJS), Firestore Rules (CEL) |
| **Frontend** | Angular `22.3` (Standalone Components, Signals, Reactive Forms, Router con lazy loading) |
| **UI & Visualización** | Sistema de componentes UI nativo de Grafía (100% libre, sin licencias comerciales), Lucide (`^1.93.0`), Chart.js (`^4.6.3`), `canvas-confetti` |
| **Web & Cloud** | Firebase (`^13.5.1`), `@angular/fire` (`^22.0.0`), Cloud Firestore, Firebase Auth, Firebase Hosting |
| **Escritorio Offline** | Electron (`^45.7.0`), `electron-builder` (`^26.18.0`), Node.js `fs` atómico + IPC seguro |
| **Exportación** | `jspdf` + `jspdf-autotable` (PDF), `exceljs` (XLSX), serializador/parser CSV RFC 4180 |
| **Pruebas** | Vitest (`^5.0.0`) + `jsdom` + Emulador local de Firestore |

---

## Funcionalidades principales

1. **Dashboard administrativo:** KPIs en tiempo real, alertas de vocabulario incompleto, últimos concursos y gráficas dinámicas.
2. **Gestión multi-institucional:** cada institución aísla sus datos y personaliza nombre, logotipo, colores corporativos, idioma/región y perfil predeterminado sin alterar la identidad de Grafía.
3. **Banco de palabras inteligente:** CRUD completo, búsqueda, filtros por dificultad/estado, detección automática de duplicados (normalizando tildes y signos), identificación de registros heredados incompletos e importación/exportación **CSV y JSON**.
4. **Administración de concursos:** múltiples concursos independientes con modalidades (*tablero numerado, aleatorio, manual, secuencia, individual, por rondas*), reglas de tiempo, puntos, penalizaciones, orden aleatorio y visibilidad de definiciones.
5. **Participantes:** registro, importación masiva CSV, asociación a concursos e historial individual de resultados.
6. **Motor de concursos (`ContestEngineService`):**
   - **Modo Clásico:** tablero interactivo de fichas numeradas, tarjeta animada, definición desplegable y seguimiento de avance.
   - **Modo Competitivo:** participante en turno, cronómetro regresivo con alertas sonoras, registro de respuesta, validación del moderador (*Correcta / Incorrecta / Pasar*), tabla de posiciones en vivo y podio final con confeti.
7. **Tres perfiles visuales (sin duplicar vistas):**
   - **Primaria:** colores vivos, botones amplios e ilustraciones vectoriales propias.
   - **Bachillerato:** estética moderna, dinámica y tecnológica.
   - **Adultos:** tipografía editorial sobria y minimalista.
8. **Multimedia y accesibilidad:** música ambiental, efectos sonoros heredados y sintetizados, controles de volumen, pantalla completa y respeto a `prefers-reduced-motion` y alto contraste.
9. **Reportes reales y exportación:** estadísticas persistidas por concurso, categoría, ronda, participante y palabras difíciles, exportables a **PDF, Excel (.xlsx) y CSV**.
10. **Respaldos e integridad:** exportación e importación `.grafia.json` con validación de esquema (`schemaVersion`), copias automáticas antes de restaurar y estrategias *Combinar* o *Reemplazar todo*.

---

## Requisitos previos

- **Node.js:** `v22.22.3` o superior (probado con `v22.24.0` y `npm 11.10.0`).
- **Git** (opcional para clonar/control de versiones).
- **Firebase CLI** (solo si vas a desplegar en tu propio proyecto Firebase): `npm install -g firebase-tools`.
- **Java 21+** (solo si deseas ejecutar el emulador local de Cloud Firestore).

---

## Instalación

### Opción A — Instalar la aplicación de escritorio (Windows, sin código)

1. Descarga o abre la carpeta `release/` tras compilar:
   - **Instalador tradicional:** `release/Grafia-Setup-1.0.0.exe`
   - **Versión portable (sin instalación):** `release/Grafia-Portable-1.0.0.exe`
2. Ejecuta el archivo y úsalo **100% sin conexión a internet**. Los datos se guardan automáticamente en `%APPDATA%/grafia/data/grafia-db.json`.

### Opción B — Usar la versión Web en línea

Accede directamente a **[https://web-grafia.web.app](https://web-grafia.web.app)**, crea tu cuenta o inicia sesión en `/auth` y comienza a configurar tu institución y concursos.

### Opción C — Instalación para desarrollo local

```bash
# 1. Clonar el repositorio
git clone <URL_DEL_REPOSITORIO> grafia
cd grafia

# 2. Instalar dependencias
npm install
```

---

## Instrucciones de uso y comandos

### Desarrollo Web
```bash
npm start
```
Abre `http://localhost:4200/` en tu navegador.
- Si `src/environments/environment.ts` tiene credenciales Firebase configuradas, conectará con Auth y Firestore.
- Si las credenciales están vacías, operará automáticamente con almacenamiento local del navegador (`localStorage`).

### Desarrollo Escritorio (Electron + recarga en vivo)
```bash
npm run electron:dev
```
Levanta el servidor de Angular en el puerto `4200`, compila los procesos `electron/main` y `electron/preload` y abre la ventana de escritorio conectada por IPC seguro.

### Ejecutar pruebas automatizadas
```bash
npm run test:ci
```
Ejecuta la suite de **Vitest** (utilidades CSV/JSON/texto, repositorios locales, servicio de temas y motor de concursos en modo Clásico y Competitivo).

### Compilar para producción

```bash
# Build Web (salida en dist/grafia/browser)
npm run build:web

# Build Desktop + Electron (empaquetado desempaquetado en release/win-unpacked)
npm run electron:pack

# Generar instaladores Windows NSIS + Portable en release/
npm run electron:dist
```

### Desplegar en Firebase (`grafia-85a7b` / `web-grafia`)

1. Asegúrate de tener habilitados **Authentication (Correo electrónico/contraseña)** y **Cloud Firestore** en la consola de Firebase.
2. Inicia sesión en Firebase CLI con tu cuenta propietaria:
   ```bash
   firebase login
   ```
3. Compila y despliega reglas de seguridad, índices y hosting desde la raíz del proyecto:
   ```bash
   npm run build:web
   firebase deploy
   ```

---

## Estructura del proyecto

```text
grafia/
├── electron/                   # Proceso principal Electron, preload IPC seguro y store JSON atómico
│   ├── main/
│   ├── preload/
│   ├── services/
│   └── storage/
├── firebase/                   # Reglas de seguridad Firestore e índices compuestos
│   ├── firestore.rules
│   └── firestore.indexes.json
├── public/                     # Recursos estáticos, audios, favicon y branding SVG/Open Graph
│   └── assets/
│       ├── audio/
│       ├── brand/
│       └── illustrations/
├── src/
│   ├── app/
│   │   ├── core/               # Dominio, contratos de repositorios, motor, servicios y semilla
│   │   ├── infrastructure/     # Adaptadores Firebase, Electron IPC y JSON local
│   │   ├── shared/             # UI nativa Grafía, iconos Lucide, gráficas Chart.js y utilidades
│   │   ├── features/           # Dashboard, Instituciones, Palabras, Concursos, Participantes, Escenario, Reportes, Respaldos
│   │   └── layout/             # Shell administrativo responsive
│   ├── assets/themes/          # Variables CSS y animaciones para Primaria, Bachillerato y Adultos
│   └── environments/           # Configuraciones dev, web prod y desktop offline
├── firebase.json               # Configuración Hosting (web-grafia) y rutas Firestore
├── .firebaserc                 # Proyecto Firebase predeterminado
└── electron-builder.yml        # Configuración instalador Windows NSIS y Portable
```

---

## Guía rápida dentro de la aplicación

1. **Portada (`/inicio`):** presenta el evento y permite lanzar directamente el concurso activo o abrir el selector (`/play`).
2. **Panel administrativo (`/admin/dashboard`):**
   - En **Instituciones**, personaliza tu entidad (nombre, logo, colores, perfil visual).
   - En **Banco de palabras**, importa tus listados CSV/JSON o depura las palabras semilla.
   - En **Participantes**, registra o importa concursantes.
   - En **Concursos**, define modalidad (*Clásico* o *Competitivo*), reglas, tiempo y palabras asignadas.
3. **Ejecución en escenario (`/contest/:id`):** proyecta a pantalla completa, controla música/sonidos y evalúa cada turno. Al finalizar, consulta estadísticas y descarga actas en **Reportes** (`/admin/reports`).
