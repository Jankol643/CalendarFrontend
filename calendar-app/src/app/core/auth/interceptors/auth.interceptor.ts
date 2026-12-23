import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpRequest } from '@angular/common/http';
import { PLATFORM_ID, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

export function authInterceptor(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
  const authService = inject(AuthService);
  const router = inject(Router);
  const document = inject(DOCUMENT);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  if (!req.url.startsWith(authService.baseUrl)) {
    return next(req);
  }

  let headers = req.headers.set('Accept', 'application/json');
  if (isBrowser && !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
    if (match) {
      headers = headers.set('X-XSRF-TOKEN', decodeURIComponent(match[1]));
    }
  }

  return next(req.clone({ withCredentials: true, headers })).pipe(
    catchError((err: HttpErrorResponse) => {
      if (isBrowser && err.status === 401 && !req.url.includes('/auth/')) {
        authService.clearAuthData();
        router.navigate(['/auth/login']);
      }
      return throwError(() => err);
    })
  );
}
