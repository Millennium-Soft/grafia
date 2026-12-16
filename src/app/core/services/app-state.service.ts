import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { createInitialSnapshot } from '../data/grafia-seed.data';
import { AppSettings, Institution, VisualProfile } from '../domain';
import { InstitutionRepository, SettingsRepository } from '../repositories';
import { AppAuthService } from '../../infrastructure/firebase/firebase-auth.service';
import { detectPersistenceRuntime } from '../../infrastructure/repository-providers';

@Injectable({ providedIn: 'root' })
export class AppStateService {
  private readonly institutionRepo = inject(InstitutionRepository);
  private readonly settingsRepo = inject(SettingsRepository);
  private readonly auth = inject(AppAuthService);

  private readonly institutionsSignal = signal<Institution[]>([]);
  private readonly settingsSignal = signal<AppSettings | null>(null);
  private readonly initializedSignal = signal(false);
  private lastLoadedUid: string | null = null;
  private workspaceLoadPromise: Promise<void> | null = null;

  readonly runtimeMode = detectPersistenceRuntime();
  readonly isDesktop = typeof window !== 'undefined' && Boolean(window.grafiaApi?.isDesktop);
  readonly institutions = this.institutionsSignal.asReadonly();
  readonly settings = this.settingsSignal.asReadonly();
  readonly initialized = this.initializedSignal.asReadonly();

  readonly activeInstitution = computed<Institution | null>(() => {
    const list = this.institutionsSignal();
    const activeId = this.settingsSignal()?.activeInstitutionId;
    return list.find((i) => i.id === activeId) ?? list[0] ?? null;
  });

  readonly activeProfile = computed<VisualProfile>(() => {
    return (
      this.activeInstitution()?.preferences.defaultProfile ??
      this.settingsSignal()?.defaultVisualProfile ??
      'bachillerato'
    );
  });

  constructor() {
    if (this.runtimeMode === 'firebase-web') {
      effect(() => {
        if (!this.auth.isAuthReady()) return;
        const user = this.auth.currentUser();
        const uid = user?.uid ?? null;
        if (!uid && this.lastLoadedUid !== null) {
          this.lastLoadedUid = null;
          this.workspaceLoadPromise = null;
          this.institutionsSignal.set([]);
          this.settingsSignal.set(createInitialSnapshot().settings);
        }
      });
    }
  }

  async initialize(): Promise<void> {
    if (this.initializedSignal()) return;

    if (this.runtimeMode === 'firebase-web') {
      await this.auth.waitUntilReady();
      if (!this.auth.currentUser()) {
        this.settingsSignal.set(createInitialSnapshot().settings);
        this.initializedSignal.set(true);
        return;
      }
    }

    await this.loadRemoteWorkspace();
    this.initializedSignal.set(true);
  }

  async loadRemoteWorkspace(): Promise<void> {
    const uid = this.runtimeMode === 'firebase-web' ? (this.auth.currentUser()?.uid ?? null) : 'local';
    if (!uid) return;

    if (this.lastLoadedUid === uid && this.institutionsSignal().length > 0) {
      return;
    }
    if (this.workspaceLoadPromise) {
      return this.workspaceLoadPromise;
    }

    this.workspaceLoadPromise = (async () => {
      const [institutions, settings] = await Promise.all([
        this.institutionRepo.list(),
        this.settingsRepo.get(),
      ]);
      this.institutionsSignal.set(institutions);

      if (
        institutions.length > 0 &&
        !institutions.some((i) => i.id === settings.activeInstitutionId)
      ) {
        const fixed = await this.settingsRepo.save({
          ...settings,
          activeInstitutionId: institutions[0].id,
        });
        this.settingsSignal.set(fixed);
      } else {
        this.settingsSignal.set(settings);
      }
      this.lastLoadedUid = uid;
    })();

    try {
      await this.workspaceLoadPromise;
    } finally {
      this.workspaceLoadPromise = null;
    }
  }

  async refreshInstitutions(): Promise<void> {
    const list = await this.institutionRepo.list();
    this.institutionsSignal.set(list);
  }

  async setActiveInstitution(institutionId: string): Promise<void> {
    const current = this.settingsSignal();
    if (!current) return;
    const updated = await this.settingsRepo.save({
      ...current,
      activeInstitutionId: institutionId,
    });
    this.settingsSignal.set(updated);
  }

  async updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    const current = this.settingsSignal() ?? (await this.settingsRepo.get());
    const updated = await this.settingsRepo.save({ ...current, ...patch });
    this.settingsSignal.set(updated);
    return updated;
  }
}
