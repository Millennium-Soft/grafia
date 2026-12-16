import { EnvironmentProviders, Provider, makeEnvironmentProviders } from '@angular/core';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getAuth, provideAuth } from '@angular/fire/auth';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { environment } from '../../environments/environment';
import {
  BackupRepository,
  ContestRepository,
  InstitutionRepository,
  ParticipantRepository,
  ResultsRepository,
  SettingsRepository,
  WordRepository,
} from '../core/repositories';
import './electron/electron-bridge.types';
import {
  FirebaseBackupRepository,
  FirebaseContestRepository,
  FirebaseInstitutionRepository,
  FirebaseParticipantRepository,
  FirebaseResultsRepository,
  FirebaseSettingsRepository,
  FirebaseWordRepository,
} from './firebase/firebase-repositories';
import {
  JsonBackupRepository,
  JsonContestRepository,
  JsonInstitutionRepository,
  JsonParticipantRepository,
  JsonResultsRepository,
  JsonSettingsRepository,
  JsonWordRepository,
} from './json/json-repositories';
import {
  BrowserStorageJsonDriver,
  ElectronIpcJsonDriver,
  JsonStoreDriver,
} from './json/json-store.driver';

export type PersistenceRuntime = 'electron-json' | 'firebase-web' | 'browser-local';

export function detectPersistenceRuntime(): PersistenceRuntime {
  if (typeof window !== 'undefined' && window.grafiaApi?.isDesktop) {
    return 'electron-json';
  }
  if (
    environment.platformTarget !== 'desktop' &&
    Boolean(environment.firebase.apiKey) &&
    Boolean(environment.firebase.projectId)
  ) {
    return 'firebase-web';
  }
  return 'browser-local';
}

export function provideGrafiaPersistence(): EnvironmentProviders {
  const runtime = detectPersistenceRuntime();

  if (runtime === 'firebase-web') {
    const providers: (Provider | EnvironmentProviders)[] = [
      provideFirebaseApp(() => initializeApp(environment.firebase)),
      provideAuth(() => getAuth()),
      provideFirestore(() => getFirestore()),
      { provide: InstitutionRepository, useClass: FirebaseInstitutionRepository },
      { provide: WordRepository, useClass: FirebaseWordRepository },
      { provide: ParticipantRepository, useClass: FirebaseParticipantRepository },
      { provide: ContestRepository, useClass: FirebaseContestRepository },
      { provide: ResultsRepository, useClass: FirebaseResultsRepository },
      { provide: SettingsRepository, useClass: FirebaseSettingsRepository },
      { provide: BackupRepository, useClass: FirebaseBackupRepository },
    ];
    return makeEnvironmentProviders(providers);
  }

  return makeEnvironmentProviders([
    {
      provide: JsonStoreDriver,
      useClass: runtime === 'electron-json' ? ElectronIpcJsonDriver : BrowserStorageJsonDriver,
    },
    { provide: InstitutionRepository, useClass: JsonInstitutionRepository },
    { provide: WordRepository, useClass: JsonWordRepository },
    { provide: ParticipantRepository, useClass: JsonParticipantRepository },
    { provide: ContestRepository, useClass: JsonContestRepository },
    { provide: ResultsRepository, useClass: JsonResultsRepository },
    { provide: SettingsRepository, useClass: JsonSettingsRepository },
    { provide: BackupRepository, useClass: JsonBackupRepository },
  ]);
}
