import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Auth,
  User,
  authState,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from '@angular/fire/auth';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AppAuthService {
  private readonly firebaseAuth = inject(Auth, { optional: true });
  private readonly userSignal = signal<User | null>(null);
  private readonly readySignal = signal<boolean>(false);
  private resolveReady!: () => void;
  private readonly readyPromise = new Promise<void>((resolve) => {
    this.resolveReady = resolve;
  });

  readonly isFirebaseConfigured = Boolean(
    environment.platformTarget !== 'desktop' &&
      environment.firebase.apiKey &&
      environment.firebase.projectId,
  );
  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthReady = this.readySignal.asReadonly();
  readonly isAuthenticated = computed(() => {
    if (!this.isFirebaseConfigured || (typeof window !== 'undefined' && Boolean(window.grafiaApi))) {
      return true;
    }
    return this.userSignal() !== null;
  });

  constructor() {
    if (this.firebaseAuth && this.isFirebaseConfigured) {
      authState(this.firebaseAuth).subscribe((user) => {
        this.userSignal.set(user);
        if (!this.readySignal()) {
          this.readySignal.set(true);
          this.resolveReady();
        }
      });
    } else {
      this.readySignal.set(true);
      this.resolveReady();
    }
  }

  waitUntilReady(): Promise<void> {
    return this.readyPromise;
  }

  async signIn(email: string, password: string): Promise<void> {
    if (!this.firebaseAuth) {
      throw new Error('Firebase Authentication no está configurado en este entorno.');
    }
    await signInWithEmailAndPassword(this.firebaseAuth, email, password);
  }

  async register(email: string, password: string): Promise<void> {
    if (!this.firebaseAuth) {
      throw new Error('Firebase Authentication no está configurado en este entorno.');
    }
    await createUserWithEmailAndPassword(this.firebaseAuth, email, password);
  }

  async logout(): Promise<void> {
    if (!this.firebaseAuth) return;
    await signOut(this.firebaseAuth);
  }
}
