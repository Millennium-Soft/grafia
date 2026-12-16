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

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

@Injectable({ providedIn: 'root' })
export class FirebaseContextService {
  readonly firestore = inject(Firestore);
  private readonly auth = inject(AppAuthService);

  get ownerUid(): string {
    const uid = this.auth.currentUser()?.uid;
    if (!uid) {
      throw new Error('Se requiere una sesión autenticada para acceder a Firestore.');
    }
    return uid;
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
    const uid = this.ctx.ownerUid;
    const q = query(this.ctx.collectionRef('institutions'), where('ownerUid', '==', uid));
    const snap = await getDocs(q);
    if (snap.empty) {
      return [await this.seedWorkspaceForUser(uid)];
    }
    return snap.docs.map((d) => d.data() as Institution);
  }

  private async seedWorkspaceForUser(uid: string): Promise<Institution> {
    const seed = createInitialSnapshot();
    const uidPrefix = uid.slice(0, 10);
    const instId = `inst_${uidPrefix}_demo`;
    const first: Institution = {
      ...seed.institutions[0],
      id: instId,
    };

    const batch = writeBatch(this.ctx.firestore);
    batch.set(this.ctx.docRef('institutions', instId), stripUndefined({ ...first, ownerUid: uid }));

    const wordIdMap = new Map<string, string>();
    for (const w of seed.words) {
      const nextWordId = `${w.id}_${uidPrefix}`;
      wordIdMap.set(w.id, nextWordId);
      batch.set(
        this.ctx.docRef('words', nextWordId),
        stripUndefined({
          ...w,
          id: nextWordId,
          institutionId: instId,
          ownerUid: uid,
        }),
      );
    }

    const partIds: string[] = [];
    for (const p of seed.participants) {
      const nextPartId = `${p.id}_${uidPrefix}`;
      partIds.push(nextPartId);
      batch.set(
        this.ctx.docRef('participants', nextPartId),
        stripUndefined({
          ...p,
          id: nextPartId,
          institutionId: instId,
          ownerUid: uid,
        }),
      );
    }

    for (const c of seed.contests) {
      const nextContestId = `${c.id}_${uidPrefix}`;
      batch.set(
        this.ctx.docRef('contests', nextContestId),
        stripUndefined({
          ...c,
          id: nextContestId,
          institutionId: instId,
          wordIds: c.wordIds.map((wid) => wordIdMap.get(wid) ?? wid),
          participantIds: partIds,
          ownerUid: uid,
        }),
      );
    }

    await batch.commit();
    return first;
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
    await setDoc(
      this.ctx.docRef('institutions', entity.id),
      stripUndefined({
        ...entity,
        ownerUid: this.ctx.ownerUid,
      }),
    );
    return entity;
  }

  async update(id: string, patch: Partial<Institution>): Promise<Institution> {
    const updatedAt = new Date().toISOString();
    const { id: _id, createdAt: _createdAt, ...safePatch } = patch;
    await updateDoc(
      this.ctx.docRef('institutions', id),
      stripUndefined({ ...safePatch, updatedAt }),
    );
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
    await setDoc(
      this.ctx.docRef('words', entry.id),
      stripUndefined({
        ...entry,
        ownerUid: this.ctx.ownerUid,
      }),
    );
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
      batch.set(
        this.ctx.docRef('words', entry.id),
        stripUndefined({
          ...entry,
          ownerUid: this.ctx.ownerUid,
        }),
      );
      return entry;
    });
    await batch.commit();
    return created;
  }

  async update(id: string, patch: Partial<WordEntry>): Promise<WordEntry> {
    const { id: _id, institutionId: _inst, createdAt: _createdAt, ...safePatch } = patch;
    const nextPatch: Record<string, unknown> = {
      ...safePatch,
      updatedAt: new Date().toISOString(),
    };
    if (patch.word !== undefined) {
      nextPatch['normalizedWord'] = normalizeSpanishWord(patch.word);
    }
    await updateDoc(this.ctx.docRef('words', id), stripUndefined(nextPatch));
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
    await setDoc(
      this.ctx.docRef('participants', entry.id),
      stripUndefined({
        ...entry,
        ownerUid: this.ctx.ownerUid,
      }),
    );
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
      batch.set(
        this.ctx.docRef('participants', entry.id),
        stripUndefined({
          ...entry,
          ownerUid: this.ctx.ownerUid,
        }),
      );
      return entry;
    });
    await batch.commit();
    return created;
  }

  async update(id: string, patch: Partial<Participant>): Promise<Participant> {
    const { id: _id, institutionId: _inst, createdAt: _createdAt, ...safePatch } = patch;
    await updateDoc(
      this.ctx.docRef('participants', id),
      stripUndefined({
        ...safePatch,
        updatedAt: new Date().toISOString(),
      }),
    );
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
    await setDoc(
      this.ctx.docRef('contests', entry.id),
      stripUndefined({
        ...entry,
        ownerUid: this.ctx.ownerUid,
      }),
    );
    return entry;
  }

  async update(id: string, patch: Partial<Contest>): Promise<Contest> {
    const { id: _id, institutionId: _inst, createdAt: _createdAt, ...safePatch } = patch;
    await updateDoc(
      this.ctx.docRef('contests', id),
      stripUndefined({
        ...safePatch,
        updatedAt: new Date().toISOString(),
      }),
    );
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
    await setDoc(
      this.ctx.docRef('results', result.id),
      stripUndefined({
        ...result,
        ownerUid: this.ctx.ownerUid,
      }),
    );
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
    const uid = this.ctx.ownerUid;
    const docId = `settings_${uid}`;
    const snap = await getDoc(this.ctx.docRef('settings', docId));
    if (!snap.exists()) {
      const defaults = createInitialSnapshot().settings;
      const created: AppSettings = {
        ...defaults,
        id: docId,
        activeInstitutionId: `inst_${uid.slice(0, 10)}_demo`,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(
        this.ctx.docRef('settings', docId),
        stripUndefined({
          ...created,
          ownerUid: uid,
        }),
      );
      return created;
    }
    return snap.data() as AppSettings;
  }

  async save(settings: AppSettings): Promise<AppSettings> {
    const uid = this.ctx.ownerUid;
    const docId = `settings_${uid}`;
    const next: AppSettings = {
      ...settings,
      id: docId,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(
      this.ctx.docRef('settings', docId),
      stripUndefined({
        ...next,
        ownerUid: uid,
      }),
    );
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
      batch.set(this.ctx.docRef('institutions', inst.id), stripUndefined({ ...inst, ownerUid: uid }));
    }
    for (const word of check.snapshot.words) {
      batch.set(this.ctx.docRef('words', word.id), stripUndefined({ ...word, ownerUid: uid }));
    }
    for (const part of check.snapshot.participants) {
      batch.set(
        this.ctx.docRef('participants', part.id),
        stripUndefined({ ...part, ownerUid: uid }),
      );
    }
    for (const contest of check.snapshot.contests) {
      batch.set(
        this.ctx.docRef('contests', contest.id),
        stripUndefined({ ...contest, ownerUid: uid }),
      );
    }
    for (const result of check.snapshot.results) {
      batch.set(
        this.ctx.docRef('results', result.id),
        stripUndefined({ ...result, ownerUid: uid }),
      );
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
    throw new Error(
      'Las copias de seguridad automáticas en disco solo están disponibles en Grafía Desktop.',
    );
  }

  async restoreLocalBackup(): Promise<RestoreSummary> {
    throw new Error('La restauración desde disco local solo está disponible en Grafía Desktop.');
  }
}
