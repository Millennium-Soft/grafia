import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TableModule } from 'primeng/table';
import {
  BackupFileInfo,
  GrafiaDatabaseSnapshot,
  RestoreStrategy,
} from '../../core/domain';
import { BackupRepository } from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { NotificationService } from '../../core/services/notification.service';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';
import { validateDatabaseSnapshot } from '../../shared/utils/snapshot.utils';

@Component({
  selector: 'app-backups',
  standalone: true,
  imports: [DatePipe, FormsModule, ButtonModule, RadioButtonModule, TableModule, GrafiaIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-header">
      <div>
        <h1 class="page-title">Respaldos e integridad</h1>
        <p class="page-subtitle">
          Exportación, validación de esquema e importación segura de la base de datos de Grafía.
        </p>
      </div>
      <div class="actions-row">
        <p-button label="Crear copia local ahora" (onClick)="createBackup()" />
        <p-button label="Exportar respaldo (.grafia.json)" severity="secondary" (onClick)="exportJson()" />
      </div>
    </section>

    <div class="backups-grid">
      <div class="card-panel">
        <h2>Importar / Restaurar desde archivo</h2>
        <p class="desc">
          El archivo se valida contra el esquema oficial antes de aplicar cambios.
        </p>

        <div class="strategy-box">
          <label class="radio-opt">
            <p-radiobutton name="strategy" value="merge" [(ngModel)]="strategy" />
            <span><strong>Combinar (seguro):</strong> agrega o actualiza por ID sin borrar registros existentes.</span>
          </label>
          <label class="radio-opt">
            <p-radiobutton name="strategy" value="replace" [(ngModel)]="strategy" />
            <span><strong>Reemplazar todo (destructivo):</strong> sustituye toda la base de datos actual.</span>
          </label>
        </div>

        <div class="import-actions">
          @if (appState.isDesktop) {
            <p-button label="Seleccionar archivo con diálogo nativo" (onClick)="importViaDesktopDialog()" />
          } @else {
            <label class="file-btn">
              <app-icon name="Upload" [size]="16" />
              <span>Seleccionar respaldo JSON</span>
              <input type="file" accept=".json" hidden (change)="onFileSelected($event)" />
            </label>
          }
        </div>

        @if (previewSnapshot(); as snap) {
          <div class="preview-card">
            <h3>Vista previa validada (v{{ snap.schemaVersion }})</h3>
            <ul>
              <li>Instituciones: <strong>{{ snap.institutions.length }}</strong></li>
              <li>Palabras: <strong>{{ snap.words.length }}</strong></li>
              <li>Participantes: <strong>{{ snap.participants.length }}</strong></li>
              <li>Concursos: <strong>{{ snap.contests.length }}</strong></li>
              <li>Resultados: <strong>{{ snap.results.length }}</strong></li>
            </ul>
            <p-button
              label="Confirmar restauración"
              severity="warn"
              (onClick)="confirmApplyPreview()"
            />
          </div>
        }
      </div>

      <div class="card-panel">
        <h2>Copias de seguridad locales recientes</h2>
        <p class="desc">
          {{ appState.isDesktop ? 'Almacenadas atómicamente en la carpeta de datos de Electron.' : 'Historial rápido en almacenamiento local del navegador.' }}
        </p>

        <p-table [value]="backups()" styleClass="p-datatable-sm">
          <ng-template #header>
            <tr>
              <th>Archivo</th>
              <th>Fecha</th>
              <th>Tamaño</th>
              <th></th>
            </tr>
          </ng-template>
          <ng-template #body let-bk>
            <tr>
              <td>{{ bk.fileName }}</td>
              <td>{{ bk.createdAt | date: 'dd/MM/yyyy HH:mm' }}</td>
              <td>{{ (bk.sizeBytes / 1024).toFixed(1) }} KB</td>
              <td>
                <p-button
                  label="Restaurar"
                  size="small"
                  severity="secondary"
                  (onClick)="confirmRestoreLocal(bk)"
                />
              </td>
            </tr>
          </ng-template>
          <ng-template #emptymessage>
            <tr>
              <td colspan="4" class="empty-msg">Aún no hay copias de seguridad locales generadas.</td>
            </tr>
          </ng-template>
        </p-table>
      </div>
    </div>
  `,
  styles: `
    .backups-grid {
      display: grid;
      grid-template-columns: 1fr 1.2fr;
      gap: 1.25rem;
    }
    h2 {
      margin: 0 0 0.35rem;
      font-size: 1.08rem;
    }
    .desc {
      margin: 0 0 1rem;
      font-size: 0.88rem;
      color: var(--grafia-ink-muted);
    }
    .strategy-box {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      margin-bottom: 1rem;
      background: var(--grafia-surface-alt);
      padding: 0.9rem;
      border-radius: 12px;
    }
    .radio-opt {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.88rem;
      cursor: pointer;
    }
    .file-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.62rem 1.05rem;
      border-radius: 10px;
      background: var(--grafia-primary);
      color: #ffffff;
      font-weight: 700;
      cursor: pointer;
    }
    .preview-card {
      margin-top: 1rem;
      border: 1px solid #bfdbfe;
      background: #eff6ff;
      padding: 1rem;
      border-radius: 12px;
    }
    .preview-card h3 {
      margin: 0 0 0.5rem;
      font-size: 0.96rem;
    }
    .preview-card ul {
      margin: 0 0 0.9rem;
      padding-left: 1.2rem;
      font-size: 0.88rem;
    }
    .empty-msg {
      text-align: center;
      padding: 2rem;
      color: var(--grafia-ink-muted);
    }
    @media (max-width: 960px) {
      .backups-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class BackupsComponent {
  readonly appState = inject(AppStateService);
  private readonly backupRepo = inject(BackupRepository);
  private readonly notifications = inject(NotificationService);
  private readonly confirmation = inject(ConfirmationService);

  readonly backups = signal<BackupFileInfo[]>([]);
  readonly previewSnapshot = signal<GrafiaDatabaseSnapshot | null>(null);
  strategy: RestoreStrategy = 'merge';

  constructor() {
    void this.refreshList();
  }

  async refreshList(): Promise<void> {
    this.backups.set(await this.backupRepo.listLocalBackups());
  }

  async createBackup(): Promise<void> {
    const created = await this.backupRepo.createLocalBackup();
    await this.refreshList();
    this.notifications.success('Copia de seguridad creada', created.fileName);
  }

  async exportJson(): Promise<void> {
    const snapshot = await this.backupRepo.exportSnapshot();
    if (window.grafiaApi?.isDesktop) {
      const res = await window.grafiaApi.exportBackupDialog(snapshot);
      if (!res.canceled) {
        this.notifications.success('Respaldo exportado', res.filePath);
      }
      return;
    }
    const content = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grafia-respaldo-${new Date().toISOString().slice(0, 10)}.grafia.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.notifications.success('Respaldo descargado');
  }

  async importViaDesktopDialog(): Promise<void> {
    if (!window.grafiaApi) return;
    const res = await window.grafiaApi.importBackupDialog();
    if (res.canceled) return;
    if (res.error || !res.snapshot) {
      this.notifications.error('Respaldo inválido', res.error ?? 'Error al leer el archivo.');
      return;
    }
    this.previewSnapshot.set(res.snapshot);
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const parsed: unknown = JSON.parse(await file.text());
      const validation = validateDatabaseSnapshot(parsed);
      if (!validation.valid || !validation.snapshot) {
        this.notifications.error('Archivo rechazado', validation.errors.join(' '));
        return;
      }
      this.previewSnapshot.set(validation.snapshot);
    } catch {
      this.notifications.error('JSON corrupto', 'No fue posible analizar el archivo seleccionado.');
    } finally {
      input.value = '';
    }
  }

  confirmApplyPreview(): void {
    const snap = this.previewSnapshot();
    if (!snap) return;

    const destructive = this.strategy === 'replace';
    this.confirmation.confirm({
      header: destructive ? 'Confirmar reemplazo completo' : 'Confirmar combinación de respaldo',
      message: destructive
        ? 'Esta acción reemplazará TODAS las instituciones, palabras, concursos y resultados actuales. ¿Deseas continuar?'
        : 'Se importarán los registros del respaldo combinándolos con los actuales. ¿Continuar?',
      acceptLabel: 'Aplicar restauración',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: destructive ? 'p-button-danger' : 'p-button-warning',
      accept: async () => {
        const summary = await this.backupRepo.importSnapshot(snap, this.strategy);
        await this.appState.refreshInstitutions();
        this.previewSnapshot.set(null);
        this.notifications.success(
          'Restauración completada',
          `${summary.words} palabras, ${summary.contests} concursos, ${summary.participants} participantes.`,
        );
      },
    });
  }

  confirmRestoreLocal(bk: BackupFileInfo): void {
    this.confirmation.confirm({
      header: 'Restaurar copia local',
      message: `Se restaurará "${bk.fileName}" con estrategia "${this.strategy === 'replace' ? 'Reemplazar todo' : 'Combinar'}". ¿Continuar?`,
      acceptLabel: 'Restaurar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-warning',
      accept: async () => {
        const summary = await this.backupRepo.restoreLocalBackup(bk.filePath, this.strategy);
        await this.appState.refreshInstitutions();
        this.notifications.success(
          'Copia restaurada',
          `${summary.words} palabras y ${summary.contests} concursos cargados.`,
        );
      },
    });
  }
}
