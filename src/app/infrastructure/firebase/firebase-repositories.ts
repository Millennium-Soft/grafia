import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from '@angular/fire/firestore';
import { createInitialSnapshot } from '../../core/data/grafia-seed.data';
import {
  AppSettings,
  BackupFileInfo,
  CURRENT_SCHEMA_VERSION,
  Contest,
  ContestResult,
  CreateContestInput,
  CreateInstitutionInput,
  CreateParticipantInput,
  CreateWordInput,
  GrafiaDatabaseSnapshot,
  Institution,
  Participant,
  RestoreStrategy,
  RestoreSummary,
  WordEntry,
} from '../../core/domain';
import {
  BackupRepository,
  ContestRepository,
  InstitutionRepository,
  ParticipantRepository,
  ResultsRepository,
  SettingsRepository,
  WordRepository,
} from '../../core/repositories';
import { validateDatabaseSnapshot } from '../../shared/utils/snapshot.utils';
import { createEntityId, normalizeSpanishWord } from '../../shared/utils/text.utils';
import { AppAuthService } from './firebase-auth.service';

@Injectable({ providedIn: 'root' })
export class FirebaseContextService {
  readonly firestore = inject(Firestore);
  private readonly auth = inject(AppAuthService);

  get ownerUid(): string {
    return this.auth.currentUser()?.uid ?? 'public';
  }

  collectionRef(name: string) {
    return collection(this.firestore, name);
  }

  docRef(name: string, id: string) {
    return doc(this.firestore, `${name}/${id}`);
  }
}

@Injectable()
export class FirebaseInstitutionRepository extends InstitutionRepository {
  private readonly ctx = inject(FirebaseContextService);

  async list(): Promise<Institution[]> {
    const q = query(
      this.ctx.collectionRef('institutions'),
      where('ownerUid', '==', this.ctx.ownerUid),
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      const seed = createInitialSnapshot();
      const first = { ...seed.institutions[0], ownerUid: this.ctx.ownerUid };
      await setDoc(this.ctx.docRef('institutions', first.id), first);
      return [seed.institutions[0]];
    }
    return snap.docs.map((d) => d.data() as Institution);
  }

  async getById(id: string): Promise<Institution | null> {
    const snap = await getDoc(this.ctx.docRef('institutions', id));
    return snap.exists() ? (snap.data() as Institution) : null;
  }

  async create(input: CreateInstitutionInput): Promise<Institution> {
    const now = new Date().toISOString();
    const entity: Institution = {
      ...input,
      id: createEntityId('inst'),
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(this.ctx.docRef('institutions', entity.id), {
      ...entity,
      ownerUid: this.ctx.ownerUid,
    });
    return entity;
  }

  async update(id: string, patch: Partial<Institution>): Promise<Institution> {
    const updatedAt = new Date().toISOString();
    await updateDoc(this.ctx.docRef('institutions', id), { ...patch, updatedAt });
    const updated = await this.getById(id);
    if (!updated) throw new Error('Institución no encontrada tras actualizar.');
    return updated;
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(this.ctx.docRef('institutions', id));
  }
}

@Injectable()
export class FirebaseWordRepository extends WordRepository {
  private readonly ctx = inject(FirebaseContextService);

  async listByInstitution(institutionId: string): Promise<WordEntry[]> {
    const q = query(
      this.ctx.collectionRef('words'),
      where('institutionId', '==', institutionId),
      where('ownerUid', '==', this.ctx.ownerUid),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WordEntry);
  }

  async getById(id: string): Promise<WordEntry | null> {
    const snap = await getDoc(this.ctx.docRef('words', id));
    return snap.exists() ? (snap.data() as WordEntry) : null;
  }

  async create(input: CreateWordInput): Promise<WordEntry> {
    const now = new Date().toISOString();
    const word = input.word.trim();
    const definition = input.definition.trim();
    const entry: WordEntry = {
      ...input,
      id: createEntityId('word'),
      word,
      definition,
      normalizedWord: normalizeSpanishWord(word),
      isIncomplete: word.length === 0 || definition.length === 0,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(this.ctx.docRef('words', entry.id), {
      ...entry,
      ownerUid: this.ctx.ownerUid,
    });
    return entry;
  }

  async createBulk(inputs: CreateWordInput[]): Promise<WordEntry[]> {
    const batch = writeBatch(this.ctx.firestore);
    const now = new Date().toISOString();
    const created: WordEntry[] = inputs.map((input) => {
      const word = input.word.trim();
      const definition = input.definition.trim();
      const entry: WordEntry = {
        ...input,
        id: createEntityId('word'),
        word,
        definition,
        normalizedWord: normalizeSpanishWord(word),
        isIncomplete: word.length === 0 || definition.length === 0,
        createdAt: now,
        updatedAt: now,
      };
      batch.set(this.ctx.docRef('words', entry.id), {
        ...entry,
        ownerUid: this.ctx.ownerUid,
      });
      return entry;
    });
    await batch.commit();
    return created;
  }

  async update(id: string, patch: Partial<WordEntry>): Promise<WordEntry> {
    const nextPatch: Record<string, unknown> = {
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    if (patch.word !== undefined) {
      nextPatch['normalizedWord'] = normalizeSpanishWord(patch.word);
    }
    await updateDoc(this.ctx.docRef('words', id), nextPatch);
    const updated = await this.getById(id);
    if (!updated) throw new Error('Palabra no encontrada tras actualizar.');
    return updated;
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(this.ctx.docRef('words', id));
  }

  async removeBulk(ids: string[]): Promise<void> {
    const batch = writeBatch(this.ctx.firestore);
    for (const id of ids) {
      batch.delete(this.ctx.docRef('words', id));
    }
    await batch.commit();
  }
}

@Injectable()
export class FirebaseParticipantRepository extends ParticipantRepository {
  private readonly ctx = inject(FirebaseContextService);

  async listByInstitution(institutionId: string): Promise<Participant[]> {
    const q = query(
      this.ctx.collectionRef('participants'),
      where('institutionId', '==', institutionId),
      where('ownerUid', '==', this.ctx.ownerUid),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Participant);
  }

  async getById(id: string): Promise<Participant | null> {
    const snap = await getDoc(this.ctx.docRef('participants', id));
    return snap.exists() ? (snap.data() as Participant) : null;
  }

  async create(input: CreateParticipantInput): Promise<Participant> {
    const now = new Date().toISOString();
    const entry: Participant = {
      ...input,
      id: createEntityId('part'),
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(this.ctx.docRef('participants', entry.id), {
      ...entry,
      ownerUid: this.ctx.ownerUid,
    });
    return entry;
  }

  async createBulk(inputs: CreateParticipantInput[]): Promise<Participant[]> {
    const batch = writeBatch(this.ctx.firestore);
    const now = new Date().toISOString();
    const created: Participant[] = inputs.map((input) => {
      const entry: Participant = {
        ...input,
        id: createEntityId('part'),
        createdAt: now,
        updatedAt: now,
      };
      batch.set(this.ctx.docRef('participants', entry.id), {
        ...entry,
        ownerUid: this.ctx.ownerUid,
      });
      return entry;
    });
    await batch.commit();
    return created;
  }

  async update(id: string, patch: Partial<Participant>): Promise<Participant> {
    await updateDoc(this.ctx.docRef('participants', id), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    const updated = await this.getById(id);
    if (!updated) throw new Error('Participante no encontrado tras actualizar.');
    return updated;
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(this.ctx.docRef('participants', id));
  }
}

@Injectable()
export class FirebaseContestRepository extends ContestRepository {
  private readonly ctx = inject(FirebaseContextService);

  async listByInstitution(institutionId: string): Promise<Contest[]> {
    const q = query(
      this.ctx.collectionRef('contests'),
      where('institutionId', '==', institutionId),
      where('ownerUid', '==', this.ctx.ownerUid),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Contest);
  }

  async getById(id: string): Promise<Contest | null> {
    const snap = await getDoc(this.ctx.docRef('contests', id));
    return snap.exists() ? (snap.data() as Contest) : null;
  }

  async create(input: CreateContestInput): Promise<Contest> {
    const now = new Date().toISOString();
    const entry: Contest = {
      ...input,
      id: createEntityId('contest'),
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(this.ctx.docRef('contests', entry.id), {
      ...entry,
      ownerUid: this.ctx.ownerUid,
    });
    return entry;
  }

  async update(id: string, patch: Partial<Contest>): Promise<Contest> {
    await updateDoc(this.ctx.docRef('contests', id), {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    const updated = await this.getById(id);
    if (!updated) throw new Error('Concurso no encontrado tras actualizar.');
    return updated;
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(this.ctx.docRef('contests', id));
  }
}

@Injectable()
export class FirebaseResultsRepository extends ResultsRepository {
  private readonly ctx = inject(FirebaseContextService);

  async listByInstitution(institutionId: string): Promise<ContestResult[]> {
    const q = query(
      this.ctx.collectionRef('results'),
      where('institutionId', '==', institutionId),
      where('ownerUid', '==', this.ctx.ownerUid),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ContestResult);
  }

  async listByContest(contestId: string): Promise<ContestResult[]> {
    const q = query(
      this.ctx.collectionRef('results'),
      where('contestId', '==', contestId),
      where('ownerUid', '==', this.ctx.ownerUid),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ContestResult);
  }

  async getById(id: string): Promise<ContestResult | null> {
    const snap = await getDoc(this.ctx.docRef('results', id));
    return snap.exists() ? (snap.data() as ContestResult) : null;
  }

  async save(result: ContestResult): Promise<ContestResult> {
    await setDoc(this.ctx.docRef('results', result.id), {
      ...result,
      ownerUid: this.ctx.ownerUid,
    });
    return result;
  }

  async remove(id: string): Promise<void> {
    await deleteDoc(this.ctx.docRef('results', id));
  }
}

@Injectable()
export class FirebaseSettingsRepository extends SettingsRepository {
  private readonly ctx = inject(FirebaseContextService);

  async get(): Promise<AppSettings> {
    const docId = `settings_${this.ctx.ownerUid}`;
    const snap = await getDoc(this.ctx.docRef('settings', docId));
    if (!snap.exists()) {
      const defaults = createInitialSnapshot().settings;
      await setDoc(this.ctx.docRef('settings', docId), {
        ...defaults,
        id: docId,
        ownerUid: this.ctx.ownerUid,
      });
      return defaults;
    }
    return snap.data() as AppSettings;
  }

  async save(settings: AppSettings): Promise<AppSettings> {
    const docId = `settings_${this.ctx.ownerUid}`;
    const next: AppSettings = {
      ...settings,
      id: docId,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(this.ctx.docRef('settings', docId), {
      ...next,
      ownerUid: this.ctx.ownerUid,
    });
    return next;
  }
}

@Injectable()
export class FirebaseBackupRepository extends BackupRepository {
  private readonly ctx = inject(FirebaseContextService);
  private readonly instRepo = inject(InstitutionRepository);
  private readonly wordRepo = inject(WordRepository);
  private readonly partRepo = inject(ParticipantRepository);
  private readonly contestRepo = inject(ContestRepository);
  private readonly resultsRepo = inject(ResultsRepository);
  private readonly settingsRepo = inject(SettingsRepository);

  async exportSnapshot(): Promise<GrafiaDatabaseSnapshot> {
    const institutions = await this.instRepo.list();
    const words: WordEntry[] = [];
    const participants: Participant[] = [];
    const contests: Contest[] = [];
    const results: ContestResult[] = [];

    for (const inst of institutions) {
      words.push(...(await this.wordRepo.listByInstitution(inst.id)));
      participants.push(...(await this.partRepo.listByInstitution(inst.id)));
      contests.push(...(await this.contestRepo.listByInstitution(inst.id)));
      results.push(...(await this.resultsRepo.listByInstitution(inst.id)));
    }

    const settings = await this.settingsRepo.get();

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      appName: 'grafia',
      institutions,
      words,
      participants,
      contests,
      results,
      settings,
    };
  }

  async importSnapshot(
    snapshot: GrafiaDatabaseSnapshot,
    _strategy: RestoreStrategy,
  ): Promise<RestoreSummary> {
    const check = validateDatabaseSnapshot(snapshot);
    if (!check.valid || !check.snapshot) {
      throw new Error(check.errors.join(' '));
    }

    const batch = writeBatch(this.ctx.firestore);
    const uid = this.ctx.ownerUid;

    for (const inst of check.snapshot.institutions) {
      batch.set(this.ctx.docRef('institutions', inst.id), { ...inst, ownerUid: uid });
    }
    for (const word of check.snapshot.words) {
      batch.set(this.ctx.docRef('words', word.id), { ...word, ownerUid: uid });
    }
    for (const part of check.snapshot.participants) {
      batch.set(this.ctx.docRef('participants', part.id), { ...part, ownerUid: uid });
    }
    for (const contest of check.snapshot.contests) {
      batch.set(this.ctx.docRef('contests', contest.id), { ...contest, ownerUid: uid });
    }
    for (const result of check.snapshot.results) {
      batch.set(this.ctx.docRef('results', result.id), { ...result, ownerUid: uid });
    }
    await batch.commit();

    return {
      institutions: check.snapshot.institutions.length,
      words: check.snapshot.words.length,
      participants: check.snapshot.participants.length,
      contests: check.snapshot.contests.length,
      results: check.snapshot.results.length,
    };
  }

  async listLocalBackups(): Promise<BackupFileInfo[]> {
    return [];
  }

  async createLocalBackup(): Promise<BackupFileInfo> {
    throw new Error('Las copias de seguridad automáticas en disco solo están disponibles en Grafía Desktop.');
  }

  async restoreLocalBackup(): Promise<RestoreSummary> {
    throw new Error('La restauración desde disco local solo está disponible en Grafía Desktop.');
  }
}
