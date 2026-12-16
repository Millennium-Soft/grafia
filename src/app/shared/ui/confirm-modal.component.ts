import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConfirmationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (confirmation.active(); as opts) {
      <div class="g-modal-backdrop" (click)="confirmation.close()">
        <div
          class="g-modal-dialog"
          style="width: min(460px, 94vw)"
          role="alertdialog"
          aria-modal="true"
          (click)="$event.stopPropagation()"
        >
          <div class="g-modal-header">
            <h3>{{ opts.header }}</h3>
          </div>
          <div class="g-modal-body">
            <p class="confirm-msg">{{ opts.message }}</p>
            <div class="confirm-actions">
              <button type="button" class="g-btn g-btn-secondary" (click)="confirmation.close()">
                {{ opts.rejectLabel ?? 'Cancelar' }}
              </button>
              <button
                type="button"
                class="g-btn"
                [class.g-btn-danger]="opts.danger"
                [class.g-btn-primary]="!opts.danger"
                (click)="confirmation.accept()"
              >
                {{ opts.acceptLabel ?? 'Confirmar' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .confirm-msg {
      margin: 0 0 1.25rem;
      color: var(--grafia-ink-muted);
      line-height: 1.5;
    }
    .confirm-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.65rem;
    }
  `,
})
export class ConfirmModalComponent {
  readonly confirmation = inject(ConfirmationService);
}
