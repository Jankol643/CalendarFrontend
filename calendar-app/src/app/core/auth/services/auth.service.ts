import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { catchError, finalize, map, shareReplay, switchMap, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';

export interface AuthUser {
  id: number;
  email: string;
  username?: string;
  profileImage?: string;
}

export interface AuthResponse {
  isSuccess: boolean;
  user?: AuthUser;
  message?: string;
  environment?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  readonly apiUrl = environment.apiUrl.replace(/\/+$/, '');
  readonly baseUrl = this.apiUrl.replace(/\/api$/, '');

  private readonly currentUserSignal = signal<AuthUser | null>(null);
  private readonly sessionCheckedSignal = signal(false);
  private inFlight$: Observable<AuthUser | null> | null = null;

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUserSignal() !== null);

  login(credentials: { email: string; password: string; remember?: boolean }): Observable<AuthResponse> {
    return this.http.get(`${this.baseUrl}/sanctum/csrf-cookie`).pipe(
      switchMap(() =>
        this.http.post<AuthResponse>(`${this.apiUrl}/auth/login`, credentials)
      ),
      tap((res) => {
        if (res.isSuccess && res.user) {
          this.currentUserSignal.set(res.user);
          this.sessionCheckedSignal.set(true);
        }
      })
    );
  }

  googleLogin(token: string): Observable<AuthResponse> {
    return this.http.get(`${this.baseUrl}/sanctum/csrf-cookie`).pipe(
      switchMap(() =>
        this.http.post<AuthResponse>(`${this.apiUrl}/auth/google`, { token })
      ),
      tap((res) => {
        if (res.isSuccess && res.user) {
          this.currentUserSignal.set(res.user);
          this.sessionCheckedSignal.set(true);
        }
      })
    );
  }

  register(payload: { email: string; password: string; password_confirmation: string }): Observable<unknown> {
    return this.http.get(`${this.baseUrl}/sanctum/csrf-cookie`).pipe(
      switchMap(() => this.http.post(`${this.apiUrl}/auth/register`, payload))
    );
  }

  fetchCurrentUser(): Observable<AuthUser | null> {
    if (!isPlatformBrowser(this.platformId)) return of(null);
    if (this.sessionCheckedSignal()) return of(this.currentUserSignal());
    if (this.inFlight$) return this.inFlight$;

    this.inFlight$ = this.http.get<AuthUser>(`${this.apiUrl}/auth/me`).pipe(
      tap((user) => this.currentUserSignal.set(user)),
      catchError(() => {
        this.currentUserSignal.set(null);
        return of(null);
      }),
      finalize(() => {
        this.sessionCheckedSignal.set(true);
        this.inFlight$ = null;
      }),
      shareReplay(1)
    );

    return this.inFlight$;
  }

  checkSession(): Observable<boolean> {
    return this.fetchCurrentUser().pipe(map((user) => user !== null));
  }

  logout(): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/auth/logout`, {}).pipe(
      catchError(() => of(null)),
      tap(() => {
        this.clearAuthData();
        this.router.navigate(['/auth/login']);
      })
    );
  }

  clearAuthData(): void {
    this.currentUserSignal.set(null);
    this.sessionCheckedSignal.set(true);
  }

    sendVerificationEmail(): Observable<unknown> {
    if (!environment.production) {
      return of({ message: 'Email verification skipped outside production.' });
    }

    return this.http.post(`${this.apiUrl}/auth/email/verification-notification`, {});
  }

}
