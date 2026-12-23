import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return true;
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.checkSession().pipe(
    map((ok) => (ok ? true : router.createUrlTree(['/auth/login'])))
  );
};
