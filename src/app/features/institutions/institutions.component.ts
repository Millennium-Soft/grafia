import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CreateInstitutionInput, Institution, VisualProfile } from '../../core/domain';
import { InstitutionRepository } from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { NotificationService } from '../../core/services/notification.service';
import { slugifyText } from '../../shared/utils/text.utils';

@Component({
  selector: 'app-institutions',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    TagModule,
    ToggleSwitchModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-header">
      <div>
        <h1 class="page-title">Instituciones</h1>
        <p class="page-subtitle">
          Cada institución mantiene su banco de palabras, participantes, concursos e identidad visual aislados.
        </p>
      </div>
      <p-button label="Nueva institución" icon="pi pi-plus" (onClick)="openCreate()" />
    </section>

    <div class="inst-grid">
      @for (inst of appState.institutions(); track inst.id) {
        <article class="card-panel inst-card" [class.is-active]="inst.id === appState.activeInstitution()?.id">
          <div class="inst-top">
            <div class="inst-identity">
              @if (inst.logoUrl) {
                <img [src]="inst.logoUrl" [alt]="inst.name" class="inst-logo" />
              } @else {
                <div class="inst-avatar" [style.background]="inst.branding.primaryColor">
                  {{ inst.name.slice(0, 2).toUpperCase() }}
                </div>
              }
              <div>
                <h3>{{ inst.name }}</h3>
                <span class="sub-meta">{{ inst.contact.city || 'Sin ciudad' }} · {{ inst.preferences.locale }}</span>
              </div>
            </div>
            @if (inst.id === appState.activeInstitution()?.id) {
              <p-tag value="Activa" severity="success" />
            }
          </div>

          <p class="inst-desc">{{ inst.description || 'Sin descripción institucional.' }}</p>

          <div class="color-swatches">
            <span class="swatch" [style.background]="inst.branding.primaryColor" title="Color primario"></span>
            <span class="swatch" [style.background]="inst.branding.secondaryColor" title="Color secundario"></span>
            <span class="swatch" [style.background]="inst.branding.accentColor" title="Color acento"></span>
            <span class="profile-chip">Perfil base: {{ inst.preferences.defaultProfile }}</span>
          </div>

          <div class="inst-actions">
            @if (inst.id !== appState.activeInstitution()?.id) {
              <p-button
                label="Activar"
                size="small"
                (onClick)="activateInstitution(inst)"
              />
            }
            <p-button label="Editar" size="small" severity="secondary" (onClick)="openEdit(inst)" />
            @if (appState.institutions().length > 1) {
              <p-button
                label="Eliminar"
                size="small"
                severity="danger"
                [text]="true"
                (onClick)="confirmDelete(inst)"
              />
            }
          </div>
        </article>
      }
    </div>

    <p-dialog
      [visible]="dialogOpen()"
      (visibleChange)="dialogOpen.set($event)"
      [modal]="true"
      [header]="editingId() ? 'Editar institución' : 'Nueva institución'"
      [style]="{ width: 'min(740px, 95vw)' }"
    >
      <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
        <div class="form-grid">
          <div class="field-group">
            <label for="instName">Nombre de la institución *</label>
            <input id="instName" pInputText formControlName="name" placeholder="Ej. Colegio Nacional / Universidad..." />
            @if (form.controls.name.invalid && form.controls.name.touched) {
              <span class="field-error">Ingresa al menos 3 caracteres.</span>
            }
          </div>

          <div class="field-group">
            <label for="instLocale">Configuración regional *</label>
            <p-select
              inputId="instLocale"
              [options]="localeOptions"
              optionLabel="label"
              optionValue="value"
              formControlName="locale"
            />
          </div>
        </div>

        <div class="field-group">
          <label for="instDesc">Descripción</label>
          <textarea id="instDesc" pTextarea rows="2" formControlName="description"></textarea>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label for="instProfile">Perfil visual predeterminado</label>
            <p-select
              inputId="instProfile"
              [options]="profileOptions"
              optionLabel="label"
              optionValue="value"
              formControlName="defaultProfile"
            />
          </div>

          <div class="field-group">
            <label for="instLogoFile">Logotipo institucional (PNG/JPG/SVG, máx. 500 KB)</label>
            <input id="instLogoFile" type="file" accept="image/*" (change)="onLogoSelected($event)" />
          </div>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label for="cPrimary">Color primario</label>
            <input id="cPrimary" type="color" formControlName="primaryColor" class="color-picker" />
          </div>
          <div class="field-group">
            <label for="cSecondary">Color secundario</label>
            <input id="cSecondary" type="color" formControlName="secondaryColor" class="color-picker" />
          </div>
          <div class="field-group">
            <label for="cAccent">Color acento</label>
            <input id="cAccent" type="color" formControlName="accentColor" class="color-picker" />
          </div>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label for="instEmail">Correo de contacto</label>
            <input id="instEmail" pInputText formControlName="email" />
          </div>
          <div class="field-group">
            <label for="instPhone">Teléfono</label>
            <input id="instPhone" pInputText formControlName="phone" />
          </div>
          <div class="field-group">
            <label for="instCity">Ciudad</label>
            <input id="instCity" pInputText formControlName="city" />
          </div>
          <div class="field-group">
            <label for="instCountry">País</label>
            <input id="instCountry" pInputText formControlName="country" />
          </div>
        </div>

        <div class="switch-row">
          <p-toggleswitch formControlName="showGrafiaWatermark" inputId="wmSwitch" />
          <label for="wmSwitch">Mostrar sello discreto "Grafía" en escenarios del concurso</label>
        </div>

        <div class="modal-footer">
          <p-button label="Cancelar" severity="secondary" type="button" (onClick)="dialogOpen.set(false)" />
          <p-button label="Guardar institución" type="submit" [loading]="saving()" />
        </div>
      </form>
    </p-dialog>
  `,
  styles: `
    .inst-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(310px, 1fr));
      gap: 1.15rem;
    }
    .inst-card {
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }
    .inst-card.is-active {
      border-color: var(--grafia-primary);
      box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
    }
    .inst-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.75rem;
    }
    .inst-identity {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .inst-identity h3 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 800;
    }
    .sub-meta {
      font-size: 0.8rem;
      color: var(--grafia-ink-muted);
    }
    .inst-logo,
    .inst-avatar {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      object-fit: cover;
      flex-shrink: 0;
    }
    .inst-avatar {
      color: #ffffff;
      font-weight: 800;
      display: grid;
      place-items: center;
    }
    .inst-desc {
      margin: 0;
      color: var(--grafia-ink-muted);
      font-size: 0.88rem;
      line-height: 1.45;
      flex: 1;
    }
    .color-swatches {
      display: flex;
      align-items: center;
      gap: 0.45rem;
    }
    .swatch {
      width: 20px;
      height: 20px;
      border-radius: 6px;
      border: 1px solid rgba(15, 23, 42, 0.15);
    }
    .profile-chip {
      margin-left: auto;
      font-size: 0.78rem;
      font-weight: 600;
      background: var(--grafia-surface-alt);
      padding: 0.2rem 0.6rem;
      border-radius: 8px;
    }
    .inst-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding-top: 0.4rem;
      border-top: 1px solid var(--grafia-border);
    }
    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .color-picker {
      width: 100%;
      height: 40px;
      border: 1px solid var(--grafia-border);
      border-radius: 8px;
      background: #ffffff;
      cursor: pointer;
    }
    .switch-row {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      font-size: 0.9rem;
    }
    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
      margin-top: 0.5rem;
    }
  `,
})
export class InstitutionsComponent {
  readonly appState = inject(AppStateService);
  private readonly institutionRepo = inject(InstitutionRepository);
  private readonly notifications = inject(NotificationService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly fb = inject(FormBuilder);

  readonly dialogOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  private pendingLogoUrl = '';

  readonly localeOptions = [
    { label: 'Español (Colombia) — es-CO', value: 'es-CO' },
    { label: 'Español (España) — es-ES', value: 'es-ES' },
    { label: 'Español (México) — es-MX', value: 'es-MX' },
    { label: 'Español (Argentina) — es-AR', value: 'es-AR' },
    { label: 'Español (Internacional) — es-419', value: 'es-419' },
  ];

  readonly profileOptions: { label: string; value: VisualProfile }[] = [
    { label: 'Primaria (colorido y lúdico)', value: 'primaria' },
    { label: 'Bachillerato (moderno y dinámico)', value: 'bachillerato' },
    { label: 'Adultos / Universidad (sobrio y editorial)', value: 'adultos' },
  ];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    description: [''],
    locale: ['es-CO', Validators.required],
    defaultProfile: ['bachillerato' as VisualProfile, Validators.required],
    primaryColor: ['#1E3A8A'],
    secondaryColor: ['#0F172A'],
    accentColor: ['#F59E0B'],
    email: [''],
    phone: [''],
    city: [''],
    country: ['Colombia'],
    showGrafiaWatermark: [true],
  });

  openCreate(): void {
    this.editingId.set(null);
    this.pendingLogoUrl = '';
    this.form.reset({
      name: '',
      description: '',
      locale: 'es-CO',
      defaultProfile: 'bachillerato',
      primaryColor: '#1E3A8A',
      secondaryColor: '#0F172A',
      accentColor: '#F59E0B',
      email: '',
      phone: '',
      city: '',
      country: 'Colombia',
      showGrafiaWatermark: true,
    });
    this.dialogOpen.set(true);
  }

  openEdit(inst: Institution): void {
    this.editingId.set(inst.id);
    this.pendingLogoUrl = inst.logoUrl;
    this.form.reset({
      name: inst.name,
      description: inst.description,
      locale: inst.preferences.locale,
      defaultProfile: inst.preferences.defaultProfile,
      primaryColor: inst.branding.primaryColor,
      secondaryColor: inst.branding.secondaryColor,
      accentColor: inst.branding.accentColor,
      email: inst.contact.email,
      phone: inst.contact.phone,
      city: inst.contact.city,
      country: inst.contact.country,
      showGrafiaWatermark: inst.preferences.showGrafiaWatermark,
    });
    this.dialogOpen.set(true);
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      this.notifications.warn('Imagen demasiado grande', 'El logotipo no debe superar 500 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.pendingLogoUrl = reader.result;
        this.notifications.info('Logotipo cargado', 'Guarda los cambios para aplicarlo.');
      }
    };
    reader.readAsDataURL(file);
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    try {
      const val = this.form.getRawValue();
      const payload: CreateInstitutionInput = {
        name: val.name.trim(),
        slug: slugifyText(val.name),
        description: val.description.trim(),
        logoUrl: this.pendingLogoUrl,
        branding: {
          primaryColor: val.primaryColor,
          secondaryColor: val.secondaryColor,
          accentColor: val.accentColor,
        },
        contact: {
          email: val.email.trim(),
          phone: val.phone.trim(),
          website: '',
          city: val.city.trim(),
          country: val.country.trim(),
        },
        preferences: {
          defaultProfile: val.defaultProfile,
          showGrafiaWatermark: val.showGrafiaWatermark,
          locale: val.locale,
          timezone: 'America/Bogota',
        },
        status: 'active',
      };

      const id = this.editingId();
      if (id) {
        await this.institutionRepo.update(id, payload);
        this.notifications.success('Institución actualizada', payload.name);
      } else {
        const created = await this.institutionRepo.create(payload);
        await this.appState.setActiveInstitution(created.id);
        this.notifications.success('Institución creada', `${created.name} está ahora activa.`);
      }
      await this.appState.refreshInstitutions();
      this.dialogOpen.set(false);
    } finally {
      this.saving.set(false);
    }
  }

  async activateInstitution(inst: Institution): Promise<void> {
    await this.appState.setActiveInstitution(inst.id);
    this.notifications.success('Institución activa', inst.name);
  }

  confirmDelete(inst: Institution): void {
    this.confirmation.confirm({
      header: 'Eliminar institución',
      message: `Se eliminará "${inst.name}" junto con sus palabras, concursos, participantes y resultados asociados. ¿Continuar?`,
      acceptLabel: 'Sí, eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        await this.institutionRepo.remove(inst.id);
        await this.appState.refreshInstitutions();
        const first = this.appState.institutions()[0];
        if (first && this.appState.activeInstitution()?.id === inst.id) {
          await this.appState.setActiveInstitution(first.id);
        }
        this.notifications.success('Institución eliminada', inst.name);
      },
    });
  }
}
