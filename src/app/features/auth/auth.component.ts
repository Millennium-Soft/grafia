import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AppStateService } from '../../core/services/app-state.service';
import { NotificationService } from '../../core/services/notification.service';
import { AppAuthService } from '../../infrastructure/firebase/firebase-auth.service';
import { GrafiaLogoComponent } from '../../shared/components/grafia-logo.component';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, InputTextModule, GrafiaLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-page">
      <div class="auth-card">
        <div class="auth-brand">
          <app-grafia-logo variant="horizontal" surface="light" [height]="44" />
        </div>

        <h2>{{ isRegister() ? 'Crear cuenta institucional' : 'Iniciar sesión en Grafía Web' }}</h2>
        <p class="auth-desc">
          Administra concursos, bancos de palabras y resultados sincronizados en la nube.
        </p>

        @if (!auth.isFirebaseConfigured) {
          <div class="local-notice">
            Este entorno está operando en modo local/escritorio sin credenciales de Firebase Web.
            Puedes ingresar directamente al panel administrativo.
            <div style="margin-top: 0.75rem">
              <a routerLink="/admin/dashboard" class="p-button p-component">Ir al Dashboard</a>
            </div>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="auth-form">
            <div class="field-group">
              <label for="email">Correo electrónico</label>
              <input id="email" type="email" pInputText formControlName="email" placeholder="nombre@institucion.edu" />
            </div>
            <div class="field-group">
              <label for="password">Contraseña</label>
              <input id="password" type="password" pInputText formControlName="password" placeholder="Mínimo 6 caracteres" />
            </div>

            <p-button
              type="submit"
              [label]="isRegister() ? 'Registrar cuenta' : 'Entrar'"
              [loading]="submitting()"
              styleClass="w-full"
            />
          </form>

          <button type="button" class="toggle-mode" (click)="isRegister.set(!isRegister())">
            {{ isRegister() ? '¿Ya tienes cuenta? Inicia sesión' : '¿Primera vez? Crea una cuenta' }}
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .auth-page {
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: linear-gradient(135deg, #eff6ff 0%, #e2e8f0 100%);
      padding: 1.5rem;
    }
    .auth-card {
      background: #ffffff;
      border-radius: 20px;
      padding: 2rem;
      width: 100%;
      max-width: 430px;
      border: 1px solid var(--grafia-border);
      box-shadow: 0 20px 45px rgba(15, 23, 42, 0.08);
    }
    .auth-brand {
      margin-bottom: 1.25rem;
    }
    h2 {
      margin: 0 0 0.4rem;
      font-size: 1.35rem;
    }
    .auth-desc {
      margin: 0 0 1.4rem;
      color: var(--grafia-ink-muted);
      font-size: 0.9rem;
    }
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .toggle-mode {
      margin-top: 1rem;
      background: none;
      border: none;
      color: var(--grafia-primary);
      cursor: pointer;
      font-weight: 600;
      padding: 0;
    }
    .local-notice {
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 1rem;
      border-radius: 12px;
      font-size: 0.9rem;
      color: #1e3a8a;
    }
  `,
})
export class AuthComponent {
  readonly auth = inject(AppAuthService);
  private readonly appState = inject(AppStateService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  readonly isRegister = signal(false);
  readonly submitting = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    try {
      const { email, password } = this.form.getRawValue();
      if (this.isRegister()) {
        await this.auth.register(email, password);
      } else {
        await this.auth.signIn(email, password);
      }
      await this.appState.loadRemoteWorkspace();
      await this.router.navigate(['/admin/dashboard']);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de autenticación';
      this.notifications.error('Acceso denegado', msg);
    } finally {
      this.submitting.set(false);
    }
  }
}
