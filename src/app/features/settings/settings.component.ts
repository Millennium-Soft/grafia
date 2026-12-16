import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { VisualProfile } from '../../core/domain';
import { AppStateService } from '../../core/services/app-state.service';
import { AudioService } from '../../core/services/audio.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-header">
      <div>
        <h1 class="page-title">Configuración general</h1>
        <p class="page-subtitle">Preferencias multimedia, accesibilidad y perfil visual global.</p>
      </div>
    </section>

    @if (appState.settings(); as s) {
      <div class="settings-grid">
        <div class="card-panel">
          <h2>Multimedia y audio</h2>
          <div class="setting-row">
            <span>Música ambiental en concursos</span>
            <input
              type="checkbox"
              class="g-switch"
              [ngModel]="s.musicEnabled"
              (ngModelChange)="patch({ musicEnabled: $event })"
            />
          </div>
          <div class="setting-row">
            <span>Volumen música ({{ (s.musicVolume * 100).toFixed(0) }}%)</span>
            <input
              type="range"
              class="g-slider"
              [min]="0"
              [max]="100"
              [ngModel]="s.musicVolume * 100"
              (ngModelChange)="patch({ musicVolume: $event / 100 })"
            />
          </div>
          <div class="setting-row">
            <span>Efectos de sonido (clics, aciertos, cronómetro)</span>
            <input
              type="checkbox"
              class="g-switch"
              [ngModel]="s.sfxEnabled"
              (ngModelChange)="patch({ sfxEnabled: $event })"
            />
          </div>
          <div class="setting-row">
            <span>Volumen efectos ({{ (s.sfxVolume * 100).toFixed(0) }}%)</span>
            <input
              type="range"
              class="g-slider"
              [min]="0"
              [max]="100"
              [ngModel]="s.sfxVolume * 100"
              (ngModelChange)="patch({ sfxVolume: $event / 100 })"
            />
          </div>

          <div class="test-audio">
            <button type="button" class="g-btn g-btn-secondary g-btn-sm" (click)="audio.playSfx('click')">
              Probar efecto clic
            </button>
            <button type="button" class="g-btn g-btn-secondary g-btn-sm" (click)="audio.playSfx('correct')">
              Probar acierto
            </button>
            <button type="button" class="g-btn g-btn-secondary g-btn-sm" (click)="audio.playSfx('beep')">
              Probar alerta
            </button>
          </div>
        </div>

        <div class="card-panel">
          <h2>Accesibilidad y experiencia visual</h2>
          <div class="setting-row">
            <span>Perfil visual predeterminado</span>
            <select
              class="g-select"
              style="width: auto; min-width: 170px"
              [ngModel]="s.defaultVisualProfile"
              (ngModelChange)="patch({ defaultVisualProfile: $event })"
            >
              @for (p of profiles; track p.value) {
                <option [value]="p.value">{{ p.label }}</option>
              }
            </select>
          </div>
          <div class="setting-row">
            <span>Reducir movimiento y animaciones</span>
            <input
              type="checkbox"
              class="g-switch"
              [ngModel]="s.reducedMotion"
              (ngModelChange)="patch({ reducedMotion: $event })"
            />
          </div>
          <div class="setting-row">
            <span>Alto contraste en bordes y tarjetas</span>
            <input
              type="checkbox"
              class="g-switch"
              [ngModel]="s.highContrast"
              (ngModelChange)="patch({ highContrast: $event })"
            />
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .settings-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
      gap: 1.25rem;
    }
    h2 {
      margin: 0 0 1rem;
      font-size: 1.08rem;
    }
    .setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.75rem 0;
      border-bottom: 1px solid var(--grafia-border);
      font-size: 0.92rem;
      font-weight: 600;
    }
    .test-audio {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 1rem;
    }
  `,
})
export class SettingsComponent {
  readonly appState = inject(AppStateService);
  readonly audio = inject(AudioService);
  private readonly notifications = inject(NotificationService);

  readonly profiles: { label: string; value: VisualProfile }[] = [
    { label: 'Primaria', value: 'primaria' },
    { label: 'Bachillerato', value: 'bachillerato' },
    { label: 'Adultos', value: 'adultos' },
  ];

  async patch(data: Record<string, unknown>): Promise<void> {
    await this.appState.updateSettings(data);
    this.notifications.info('Preferencia guardada');
  }
}
