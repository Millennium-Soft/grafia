import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppStateService } from '../services/app-state.service';
import { AppAuthService } from '../../infrastructure/firebase/firebase-auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AppAuthService);
  const appState = inject(AppStateService);
  const router = inject(Router);

  await auth.waitUntilReady();

  if (auth.isAuthenticated()) {
    await appState.loadRemoteWorkspace();
    return true;
  }
  return router.createUrlTree(['/auth']);
};
