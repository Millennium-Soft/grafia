import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { VisualProfile } from '../../core/domain';
import { ContestEngineService } from '../../core/engine/contest-engine.service';
import { AppStateService } from '../../core/services/app-state.service';
import { AudioService } from '../../core/services/audio.service';
import { NotificationService } from '../../core/services/notification.service';
import { ThemeService } from '../../core/services/theme.service';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';
import { GrafiaLogoComponent } from '../../shared/components/grafia-logo.component';

@Component({
  selector: 'app-contest-stage',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    SelectModule,
    GrafiaIconComponent,
    GrafiaLogoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stage-root" [attr.data-profile]="theme.currentProfile()">
      <header class="stage-bar">
        <div class="stage-left">
          <a routerLink="/play" class="stage-btn" (click)="onExitStage()">
            <app-icon name="ArrowLeft" [size]="17" />
            <span>Salir</span>
          </a>

          @if (appState.activeInstitution(); as inst) {
            <div class="inst-host">
              @if (inst.logoUrl) {
                <img [src]="inst.logoUrl" [alt]="inst.name" class="host-img" />
              }
              <div>
                <div class="contest-name">{{ engine.contest()?.name ?? 'Cargando...' }}</div>
                <div class="host-name">{{ inst.name }}</div>
              </div>
            </div>
          }
        </div>

        <div class="stage-controls">
          <p-select
            [options]="profileChoices"
            optionLabel="label"
            optionValue="value"
            [ngModel]="theme.currentProfile()"
            (ngModelChange)="theme.setStageProfileOverride($event)"
            styleClass="profile-switcher"
          />

          <button
            type="button"
            class="stage-btn"
            (click)="audio.toggleMusic()"
            [title]="audio.isMusicPlaying() ? 'Pausar música' : 'Reproducir música'"
          >
            <app-icon [name]="audio.isMusicPlaying() ? 'Volume2' : 'VolumeX'" [size]="17" />
          </button>

          <button type="button" class="stage-btn" (click)="toggleFullscreen()" title="Pantalla completa">
            <app-icon [name]="isFullscreen() ? 'Minimize2' : 'Maximize2'" [size]="17" />
          </button>

          <button type="button" class="stage-btn finish" (click)="endContestNow()">
            <app-icon name="Award" [size]="17" />
            <span>Finalizar</span>
          </button>
        </div>
      </header>

      @if (engine.contest(); as contest) {
        <div class="progress-strip">
          <div class="progress-info">
            <span>Progreso: <strong>{{ engine.progress().completed }}</strong> / {{ engine.progress().total }}</span>
            @if (contest.engineType === 'competitive') {
              <span>Ronda <strong>{{ engine.currentRound() }}</strong> de {{ contest.rules.roundsCount }}</span>
            }
          </div>
          <div class="progress-track">
            <div class="progress-fill" [style.width.%]="engine.progress().percentage"></div>
          </div>
        </div>

        <main class="stage-body">
          @if (engine.sessionState() === 'finished') {
            <section class="podium-panel anim-pop-in">
              <div class="podium-badge">
                <app-icon name="Trophy" [size]="40" />
              </div>
              <h1>¡Concurso finalizado!</h1>
              <p class="podium-sub">{{ contest.name }}</p>

              @if (engine.standings().length > 0) {
                <div class="winners-grid">
                  @for (row of engine.standings(); track row.participantId) {
                    <div class="standing-row" [class.top-winner]="row.rank === 1">
                      <span class="rank-pill">#{{ row.rank }}</span>
                      <div class="standing-name">
                        <strong>{{ row.participantName }}</strong>
                        <small>{{ row.groupOrGrade }}</small>
                      </div>
                      <div class="standing-stats">
                        <span>{{ row.correctCount }} aciertos</span>
                        <span>{{ row.incorrectCount }} errores</span>
                      </div>
                      <span class="standing-pts">{{ row.totalPoints }} pts</span>
                    </div>
                  }
                </div>
              } @else {
                <p class="classic-summary">
                  Se completaron <strong>{{ engine.attempts().length }}</strong> fichas en Modo Clásico.
                </p>
              }

              <div class="podium-actions">
                <a routerLink="/admin/reports" class="action-btn primary">Ver reportes detallados</a>
                <a routerLink="/play" class="action-btn secondary">Volver al selector</a>
              </div>
            </section>
          } @else if (engine.currentWord(); as word) {
            <!-- TARJETA ACTIVA DE PALABRA -->
            <section class="word-stage-layout" [class.has-sidebar]="contest.engineType === 'competitive'">
              <div class="word-card anim-pop-in">
                @if (theme.currentProfile() === 'primaria') {
                  <img src="assets/illustrations/owl-scholar.svg" alt="" class="primaria-deco left" />
                  <img src="assets/illustrations/quill-spark.svg" alt="" class="primaria-deco right" />
                }

                <div class="word-card-header">
                  @if (engine.currentBoardNumber(); as num) {
                    <span class="chip-number">Ficha N° {{ num }}</span>
                  }
                  <span class="chip-cat">{{ word.category }} · {{ word.difficulty }}</span>

                  @if (contest.rules.timePerWordSeconds > 0 && contest.engineType === 'competitive') {
                    <div class="timer-pill" [class.urgent]="engine.remainingSeconds() <= 5">
                      <app-icon name="Clock" [size]="18" />
                      <span>{{ engine.remainingSeconds() }}s</span>
                    </div>
                  }
                </div>

                @if (contest.engineType === 'competitive' && engine.currentParticipant(); as part) {
                  <div class="turn-banner">
                    <span>Turno actual:</span>
                    <strong>{{ part.firstName }} {{ part.lastName }}</strong>
                    <small>({{ part.groupOrGrade }})</small>
                  </div>
                }

                <div class="word-hero">
                  @if (engine.wordVisibleOnStage()) {
                    <h1 class="word-display anim-word-reveal">{{ word.word }}</h1>
                  } @else {
                    <div class="word-hidden-box">
                      <app-icon name="EyeOff" [size]="28" />
                      <span>Palabra oculta para dictado oral</span>
                    </div>
                  }
                </div>

                @if (contest.rules.definitionVisibility !== 'hidden') {
                  <div class="definition-area">
                    @if (engine.definitionRevealed()) {
                      <div class="definition-box anim-pop-in">
                        <p class="def-text">{{ word.definition }}</p>
                        @if (word.example) {
                          <p class="def-example">Ejemplo: "{{ word.example }}"</p>
                        }
                      </div>
                    }
                    @if (contest.rules.definitionVisibility === 'on_demand') {
                      <button type="button" class="reveal-btn" (click)="engine.toggleDefinition()">
                        <app-icon [name]="engine.definitionRevealed() ? 'EyeOff' : 'Eye'" [size]="17" />
                        <span>{{ engine.definitionRevealed() ? 'Ocultar definición' : 'Mostrar definición' }}</span>
                      </button>
                    }
                  </div>
                }

                @if (contest.engineType === 'classic') {
                  <div class="classic-footer">
                    <button type="button" class="action-btn secondary" (click)="backToBoardClassic()">
                      <app-icon name="ArrowLeft" [size]="18" />
                      <span>Volver al tablero</span>
                    </button>
                    <button type="button" class="action-btn primary" (click)="markAndReturnClassic()">
                      <app-icon name="Check" [size]="18" />
                      <span>Marcar revisada y continuar</span>
                    </button>
                  </div>
                } @else {
                  <!-- CONTROLES DEL MODERADOR EN MODO COMPETITIVO -->
                  <div class="moderator-panel">
                    <div class="mod-top-row">
                      <button type="button" class="mini-mod" (click)="engine.toggleWordOnStage()">
                        <app-icon [name]="engine.wordVisibleOnStage() ? 'EyeOff' : 'Eye'" [size]="15" />
                        <span>{{ engine.wordVisibleOnStage() ? 'Ocultar palabra' : 'Revelar palabra' }}</span>
                      </button>
                      <button
                        type="button"
                        class="mini-mod"
                        (click)="engine.timerRunning() ? engine.pauseTimer() : engine.startTimer()"
                      >
                        <app-icon [name]="engine.timerRunning() ? 'Pause' : 'Play'" [size]="15" />
                        <span>{{ engine.timerRunning() ? 'Pausar reloj' : 'Iniciar reloj' }}</span>
                      </button>
                      <button type="button" class="mini-mod" (click)="engine.resetTimer()">
                        <app-icon name="RotateCcw" [size]="15" />
                        <span>Reiniciar</span>
                      </button>
                    </div>

                    <div class="answer-input-row">
                      <input
                        pInputText
                        [ngModel]="submittedAnswer()"
                        (ngModelChange)="submittedAnswer.set($event)"
                        placeholder="Registro opcional de la respuesta o deletreo..."
                        class="answer-input"
                      />
                    </div>

                    <div class="judge-row">
                      <button type="button" class="judge-btn ok" (click)="evaluate('correct')">
                        <app-icon name="Check" [size]="20" />
                        <span>Correcta (+{{ contest.rules.pointsPerCorrect }})</span>
                      </button>
                      <button type="button" class="judge-btn bad" (click)="evaluate('incorrect')">
                        <app-icon name="X" [size]="20" />
                        <span>Incorrecta (-{{ contest.rules.penaltyPerWrong }})</span>
                      </button>
                      <button type="button" class="judge-btn skip" (click)="evaluate('skipped')">
                        <app-icon name="SkipForward" [size]="20" />
                        <span>Pasar</span>
                      </button>
                    </div>
                  </div>
                }
              </div>

              @if (contest.engineType === 'competitive') {
                <aside class="standings-aside">
                  <h3>Tabla de posiciones</h3>
                  <div class="standings-list">
                    @for (row of engine.standings(); track row.participantId) {
                      <div
                        class="aside-row"
                        [class.current-turn]="engine.currentParticipant()?.id === row.participantId"
                      >
                        <span class="pos">#{{ row.rank }}</span>
                        <div class="name-col">
                          <strong>{{ row.participantName }}</strong>
                          <small>{{ row.correctCount }} ok · {{ row.incorrectCount }} err</small>
                        </div>
                        <span class="pts">{{ row.totalPoints }}</span>
                      </div>
                    } @empty {
                      <p class="no-part">Sin participantes asignados.</p>
                    }
                  </div>
                </aside>
              }
            </section>
          } @else {
            <!-- TABLERO NUMERADO DE FICHAS -->
            <section class="board-section">
              <div class="board-toolbar">
                <div>
                  <h2>Tablero interactivo ({{ engine.boardTiles().length }} fichas)</h2>
                  <p>Selecciona una ficha numerada o elige una al azar.</p>
                </div>
                <button type="button" class="action-btn primary" (click)="engine.pickRandomTile()">
                  <app-icon name="Shuffle" [size]="18" />
                  <span>Selección aleatoria</span>
                </button>
              </div>

              <div class="tiles-grid">
                @for (tile of engine.boardTiles(); track tile.boardNumber) {
                  <button
                    type="button"
                    class="board-tile"
                    [class.used]="tile.used"
                    [disabled]="tile.used && !contest.rules.allowWordRepeat"
                    (mouseenter)="onTileHover()"
                    (click)="engine.selectTile(tile.boardNumber)"
                  >
                    <span class="tile-num">{{ tile.boardNumber }}</span>
                    @if (tile.used) {
                      <span class="tile-done"><app-icon name="Check" [size]="13" /></span>
                    }
                  </button>
                }
              </div>
            </section>
          }
        </main>
      }

      @if (appState.activeInstitution()?.preferences?.showGrafiaWatermark ?? true) {
        <footer class="stage-watermark">
          <app-grafia-logo variant="compact" [surface]="theme.currentProfile() === 'bachillerato' ? 'dark' : 'light'" [height]="22" />
          <span>Powered by Grafía</span>
        </footer>
      }
    </div>
  `,
  styles: `
    .stage-root {
      min-height: 100vh;
      background: var(--stage-bg);
      color: var(--stage-text);
      display: flex;
      flex-direction: column;
      padding: 1rem 1.5rem;
      font-family: var(--stage-font-body);
    }
    .stage-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.75rem 1rem;
      border-radius: 16px;
      background: rgba(15, 23, 42, 0.25);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.16);
    }
    .stage-root[data-profile='primaria'] .stage-bar,
    .stage-root[data-profile='adultos'] .stage-bar {
      background: rgba(255, 255, 255, 0.85);
      border-color: var(--grafia-border);
    }
    .stage-left,
    .stage-controls {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
    }
    .inst-host {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }
    .host-img {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      object-fit: cover;
    }
    .contest-name {
      font-weight: 800;
      font-size: 0.98rem;
    }
    .host-name {
      font-size: 0.78rem;
      opacity: 0.8;
    }
    .stage-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.48rem 0.85rem;
      border-radius: 10px;
      border: 1px solid rgba(148, 163, 184, 0.35);
      background: rgba(255, 255, 255, 0.12);
      color: inherit;
      text-decoration: none;
      font-weight: 700;
      font-size: 0.85rem;
      cursor: pointer;
    }
    .stage-btn.finish {
      background: #ef4444;
      border-color: #ef4444;
      color: #ffffff;
    }
    .progress-strip {
      max-width: 1280px;
      width: 100%;
      margin: 0.9rem auto 0;
    }
    .progress-info {
      display: flex;
      justify-content: space-between;
      font-size: 0.85rem;
      margin-bottom: 0.35rem;
    }
    .progress-track {
      height: 8px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.25);
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      background: var(--stage-accent);
      transition: width 0.3s ease;
    }
    .stage-body {
      flex: 1;
      max-width: 1280px;
      width: 100%;
      margin: 1.25rem auto;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .board-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1.25rem;
    }
    .board-toolbar h2 {
      margin: 0;
      font-size: 1.4rem;
    }
    .board-toolbar p {
      margin: 0.2rem 0 0;
      opacity: 0.85;
    }
    .tiles-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
      gap: 0.75rem;
    }
    .board-tile {
      position: relative;
      height: 68px;
      border-radius: var(--stage-tile-radius);
      border: 2px solid var(--stage-tile-border);
      background: var(--stage-tile-bg);
      color: var(--stage-tile-text);
      font-size: 1.35rem;
      font-weight: 800;
      cursor: pointer;
      transition: transform 0.14s ease, box-shadow 0.14s ease;
      display: grid;
      place-items: center;
    }
    .board-tile:hover:not(:disabled) {
      transform: translateY(-3px) scale(1.04);
      border-color: var(--stage-accent);
      box-shadow: 0 10px 20px rgba(0, 0, 0, 0.2);
    }
    .board-tile.used {
      opacity: 0.42;
      cursor: not-allowed;
      background: rgba(100, 116, 139, 0.25);
    }
    .tile-done {
      position: absolute;
      top: 5px;
      right: 6px;
      color: #10b981;
    }
    .word-stage-layout {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.25rem;
      align-items: start;
    }
    .word-stage-layout.has-sidebar {
      grid-template-columns: 1fr 310px;
    }
    .word-card {
      position: relative;
      background: var(--stage-card-bg);
      color: var(--stage-card-text);
      border-radius: var(--stage-card-radius);
      box-shadow: var(--stage-shadow);
      padding: 2rem;
      text-align: center;
      overflow: hidden;
    }
    .primaria-deco {
      position: absolute;
      bottom: 12px;
      width: 96px;
      opacity: 0.9;
      pointer-events: none;
    }
    .primaria-deco.left { left: 16px; }
    .primaria-deco.right { right: 16px; }
    .word-card-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1.25rem;
    }
    .chip-number,
    .chip-cat {
      padding: 0.35rem 0.85rem;
      border-radius: 999px;
      font-weight: 700;
      font-size: 0.86rem;
      background: #e2e8f0;
      color: #1e293b;
    }
    .chip-number {
      background: var(--inst-primary, #1e3a8a);
      color: #ffffff;
    }
    .timer-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.38rem 0.9rem;
      border-radius: 999px;
      font-weight: 800;
      font-size: 1.05rem;
      background: #eff6ff;
      color: #1d4ed8;
    }
    .timer-pill.urgent {
      background: #fee2e2;
      color: #b91c1c;
    }
    .turn-banner {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.45rem 1rem;
      border-radius: 12px;
      background: #fef3c7;
      color: #92400e;
      margin-bottom: 1rem;
      font-size: 1rem;
    }
    .word-hero {
      padding: 1.5rem 0.5rem;
    }
    .word-display {
      margin: 0;
      font-family: var(--stage-font-display);
      font-size: clamp(2.6rem, 6vw, 4.8rem);
      font-weight: 900;
      color: #0f172a;
      word-break: break-word;
    }
    .word-hidden-box {
      display: inline-flex;
      align-items: center;
      gap: 0.65rem;
      padding: 1.15rem 1.8rem;
      border-radius: 16px;
      border: 2px dashed #94a3b8;
      color: #475569;
      font-weight: 700;
    }
    .definition-area {
      margin: 0.5rem auto 1.5rem;
      max-width: 720px;
    }
    .definition-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 1.15rem 1.4rem;
      margin-bottom: 0.85rem;
    }
    .def-text {
      margin: 0;
      font-size: clamp(1.15rem, 2.2vw, 1.65rem);
      font-weight: 600;
      color: #1e293b;
    }
    .def-example {
      margin: 0.5rem 0 0;
      color: #475569;
      font-style: italic;
    }
    .reveal-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.55rem 1.15rem;
      border-radius: 999px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-weight: 700;
      cursor: pointer;
    }
    .classic-footer,
    .podium-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.85rem;
      margin-top: 1rem;
    }
    .action-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.78rem 1.35rem;
      border-radius: 12px;
      border: none;
      font-weight: 700;
      font-size: 0.96rem;
      cursor: pointer;
      text-decoration: none;
    }
    .action-btn.primary {
      background: var(--grafia-primary);
      color: #ffffff;
    }
    .action-btn.secondary {
      background: #e2e8f0;
      color: #0f172a;
    }
    .moderator-panel {
      border-top: 1px solid #e2e8f0;
      padding-top: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .mod-top-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.5rem;
    }
    .mini-mod {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.4rem 0.75rem;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      color: #1e293b;
      font-weight: 600;
      font-size: 0.82rem;
      cursor: pointer;
    }
    .answer-input {
      width: 100%;
      max-width: 520px;
      margin: 0 auto;
    }
    .judge-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.75rem;
    }
    .judge-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.75rem 1.25rem;
      border-radius: 12px;
      border: none;
      color: #ffffff;
      font-weight: 800;
      cursor: pointer;
      font-size: 0.95rem;
    }
    .judge-btn.ok { background: #10b981; }
    .judge-btn.bad { background: #ef4444; }
    .judge-btn.skip { background: #64748b; }
    .standings-aside {
      background: var(--stage-card-bg);
      color: var(--stage-card-text);
      border-radius: 18px;
      padding: 1.15rem;
      box-shadow: var(--stage-shadow);
    }
    .standings-aside h3 {
      margin: 0 0 0.85rem;
      font-size: 1rem;
    }
    .standings-list {
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
    }
    .aside-row {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.55rem 0.7rem;
      border-radius: 10px;
      background: #f8fafc;
    }
    .aside-row.current-turn {
      background: #fef3c7;
      border: 1px solid #f59e0b;
    }
    .pos { font-weight: 800; color: #2563eb; }
    .name-col { flex: 1; display: flex; flex-direction: column; text-align: left; }
    .name-col small { color: #64748b; font-size: 0.76rem; }
    .pts { font-weight: 800; }
    .podium-panel {
      background: var(--stage-card-bg);
      color: var(--stage-card-text);
      border-radius: var(--stage-card-radius);
      padding: 2.25rem;
      text-align: center;
      box-shadow: var(--stage-shadow);
      max-width: 780px;
      width: 100%;
      margin: 0 auto;
    }
    .podium-badge {
      width: 78px;
      height: 78px;
      margin: 0 auto 1rem;
      border-radius: 50%;
      background: #fef3c7;
      color: #d97706;
      display: grid;
      place-items: center;
    }
    .winners-grid {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      margin: 1.5rem 0;
    }
    .standing-row {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.85rem 1rem;
      border-radius: 12px;
      background: #f8fafc;
      text-align: left;
    }
    .standing-row.top-winner {
      background: #fef3c7;
      border: 2px solid #f59e0b;
    }
    .rank-pill { font-weight: 900; font-size: 1.15rem; color: #1e3a8a; }
    .standing-name { flex: 1; display: flex; flex-direction: column; }
    .standing-stats { display: flex; gap: 0.75rem; font-size: 0.84rem; color: #475569; }
    .standing-pts { font-weight: 900; font-size: 1.1rem; }
    .stage-watermark {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      font-size: 0.78rem;
      opacity: 0.8;
      padding-top: 0.5rem;
    }
    @media (max-width: 960px) {
      .word-stage-layout.has-sidebar {
        grid-template-columns: 1fr;
      }
      .primaria-deco { display: none; }
    }
  `,
})
export class ContestStageComponent implements OnDestroy {
  readonly engine = inject(ContestEngineService);
  readonly appState = inject(AppStateService);
  readonly audio = inject(AudioService);
  readonly theme = inject(ThemeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly notifications = inject(NotificationService);

  readonly submittedAnswer = signal('');
  readonly isFullscreen = signal(false);

  readonly profileChoices: { label: string; value: VisualProfile }[] = [
    { label: 'Perfil: Primaria', value: 'primaria' },
    { label: 'Perfil: Bachillerato', value: 'bachillerato' },
    { label: 'Perfil: Adultos', value: 'adultos' },
  ];

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        void this.initContest(id);
      }
    });
  }

  ngOnDestroy(): void {
    this.theme.setStageProfileOverride(null);
    this.audio.stopMusic();
  }

  private async initContest(id: string): Promise<void> {
    try {
      const contest = await this.engine.loadContest(id);
      this.theme.setStageProfileOverride(contest.visualProfile);
      if (contest.rules.enableMusic) {
        void this.audio.startMusic();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No fue posible cargar el concurso.';
      this.notifications.error('Error al iniciar', msg);
      await this.router.navigate(['/play']);
    }
  }

  onTileHover(): void {
    if (this.engine.contest()?.rules.enableSounds) {
      this.audio.playSfx('pop');
    }
  }

  backToBoardClassic(): void {
    this.audio.playSfx('back');
    this.engine.clearCurrentWord();
  }

  async markAndReturnClassic(): Promise<void> {
    const num = this.engine.currentBoardNumber();
    if (num !== null) {
      await this.engine.markClassicTileReviewed(num);
    }
    this.audio.playSfx('back');
    this.engine.clearCurrentWord();
  }

  async evaluate(outcome: 'correct' | 'incorrect' | 'skipped'): Promise<void> {
    await this.engine.submitEvaluation({
      outcome,
      submittedAnswer: this.submittedAnswer(),
    });
    this.submittedAnswer.set('');
  }

  async endContestNow(): Promise<void> {
    await this.engine.finishContest();
  }

  onExitStage(): void {
    this.audio.playSfx('back');
    this.audio.stopMusic();
  }

  async toggleFullscreen(): Promise<void> {
    if (window.grafiaApi?.isDesktop) {
      const state = await window.grafiaApi.toggleFullscreen();
      this.isFullscreen.set(state);
      return;
    }
    const el = this.document.documentElement;
    if (!this.document.fullscreenElement) {
      await el.requestFullscreen?.();
      this.isFullscreen.set(true);
    } else {
      await this.document.exitFullscreen?.();
      this.isFullscreen.set(false);
    }
  }
}
