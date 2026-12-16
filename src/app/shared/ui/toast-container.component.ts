import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotificationService } from '../../core/services/notification.service';
import { GrafiaIconComponent } from '../components/grafia-icon.component';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [GrafiaIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-stack" aria-live="polite" aria-atomic="true">
      @for (toast of notifications.toasts(); track toast.id) {
        <div class="toast-item" [class]="toast.severity" role="status">
          <div class="toast-content">
            <strong>{{ toast.summary }}</strong>
            @if (toast.detail) {
              <span>{{ toast.detail }}</span>
            }
          </div>
          <button
            type="button"
            class="toast-close"
            (click)="notifications.dismiss(toast.id)"
            aria-label="Cerrar notificación"
          >
            <app-icon name="X" [size]="15" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-stack {
      position: fixed;
      top: 1rem;
      right: 1rem;
      z-index: 2000;
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
      width: min(360px, calc(100vw - 2rem));
      pointer-events: none;
    }
    .toast-item {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.85rem 1rem;
      border-radius: 12px;
      background: #ffffff;
      border: 1px solid var(--grafia-border);
      border-left-width: 5px;
      box-shadow: 0 14px 30px rgba(15, 23, 42, 0.14);
      animation: grafia-pop-in 0.2s ease-out both;
    }
    .toast-item.success { border-left-color: #10b981; }
    .toast-item.info { border-left-color: #2563eb; }
    .toast-item.warn { border-left-color: #f59e0b; }
    .toast-item.error { border-left-color: #ef4444; }
    .toast-content {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      font-size: 0.88rem;
      color: var(--grafia-ink);
    }
    .toast-content span {
      color: var(--grafia-ink-muted);
      font-size: 0.82rem;
    }
    .toast-close {
      border: none;
      background: transparent;
      color: var(--grafia-ink-muted);
      cursor: pointer;
      padding: 2px;
      border-radius: 6px;
    }
  `,
})
export class ToastContainerComponent {
  readonly notifications = inject(NotificationService);
}
