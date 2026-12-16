import { ErrorHandler, Injectable, inject, signal } from '@angular/core';

export type ToastSeverity = 'success' | 'info' | 'warn' | 'error';

export interface ToastMessage {
  id: number;
  severity: ToastSeverity;
  summary: string;
  detail?: string;
}

export interface ConfirmOptions {
  header: string;
  message: string;
  acceptLabel?: string;
  rejectLabel?: string;
  danger?: boolean;
  accept: () => void | Promise<void>;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 1;
  private readonly toastsSignal = signal<ToastMessage[]>([]);
  readonly toasts = this.toastsSignal.asReadonly();

  success(summary: string, detail?: string): void {
    this.push('success', summary, detail, 3500);
  }

  info(summary: string, detail?: string): void {
    this.push('info', summary, detail, 3500);
  }

  warn(summary: string, detail?: string): void {
    this.push('warn', summary, detail, 4500);
  }

  error(summary: string, detail?: string): void {
    this.push('error', summary, detail, 6000);
  }

  dismiss(id: number): void {
    this.toastsSignal.update((list) => list.filter((t) => t.id !== id));
  }

  private push(severity: ToastSeverity, summary: string, detail: string | undefined, lifeMs: number): void {
    const id = this.nextId++;
    this.toastsSignal.update((list) => [...list, { id, severity, summary, detail }]);
    setTimeout(() => this.dismiss(id), lifeMs);
  }
}

@Injectable({ providedIn: 'root' })
export class ConfirmationService {
  private readonly activeSignal = signal<ConfirmOptions | null>(null);
  readonly active = this.activeSignal.asReadonly();

  confirm(options: ConfirmOptions): void {
    this.activeSignal.set(options);
  }

  close(): void {
    this.activeSignal.set(null);
  }

  async accept(): Promise<void> {
    const current = this.activeSignal();
    this.activeSignal.set(null);
    if (current) {
      await current.accept();
    }
  }
}

@Injectable()
export class GrafiaErrorHandler implements ErrorHandler {
  private readonly notifications = inject(NotificationService);

  handleError(error: unknown): void {
    const message =
      error instanceof Error ? error.message : 'Ha ocurrido un error inesperado en la aplicación.';
    console.error('[Grafía Error]', error);
    this.notifications.error('Error del sistema', message);
  }
}
