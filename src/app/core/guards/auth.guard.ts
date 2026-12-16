import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AppAuthService } from '../../infrastructure/firebase/firebase-auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AppAuthService);
  const router = inject(Router);

  if (auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/auth']);
};
