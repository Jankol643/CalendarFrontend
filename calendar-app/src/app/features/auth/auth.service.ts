import { HttpClient, HttpHeaders, HttpErrorResponse, HttpContext } from '@angular/common/http';
import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { catchError, retry, tap, finalize, filter, take, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthCredentials, AuthResponseModel, UserModel } from '../../model/models';
import { ErrorHandlerService } from '../../services/error-handler.service';
import { BehaviorSubject, Observable, Subject, timer, throwError, of } from 'rxjs';

export interface TokenStorage {
  getToken(): string | null;
  setToken(token: string): void;
  clearToken(): void;
}

export class BrowserTokenStorage implements TokenStorage {
  constructor(private readonly key: string, private useLocal: boolean = false) { }

  setPersistence(rememberMe: boolean): void {
    this.useLocal = rememberMe;
  }

  getToken(): string | null {
    return localStorage.getItem(this.key) ?? sessionStorage.getItem(this.key);
  }

  setToken(token: string): void {
    this.clearToken();
    const storage = this.useLocal ? localStorage : sessionStorage;
    storage.setItem(this.key, token);
  }

  clearToken(): void {
    localStorage.removeItem(this.key);
    sessionStorage.removeItem(this.key);
  }
}

export const HTTP_LOGGING_CONTEXT = new HttpContext();

export interface AuthState {
  isAuthenticated: boolean;
  user?: UserModel | null;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly baseEndpoint = `${environment.apiUrl}/auth`;
  private readonly TOKEN_KEY = 'auth_token';
  private readonly TOKEN_REFRESH_THRESHOLD = 300; // 5 minutes in seconds
  private readonly isBrowser: boolean;
  private readonly tokenStorage: BrowserTokenStorage;

  private isAuthenticatedSubject: BehaviorSubject<boolean>;
  public isAuthenticated$: Observable<boolean>;

  private currentUserSubject = new BehaviorSubject<UserModel | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  private authStateChangedSubject = new Subject<AuthState>();
  public authStateChanged$ = this.authStateChangedSubject.asObservable();

  constructor(
    private http: HttpClient,
    private router: Router,
    private errorHandlerService: ErrorHandlerService,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
    this.tokenStorage = new BrowserTokenStorage(this.TOKEN_KEY);

    const initialAuth = this.isBrowser ? this.isTokenValid() : false;
    this.isAuthenticatedSubject = new BehaviorSubject<boolean>(initialAuth);
    this.isAuthenticated$ = this.isAuthenticatedSubject.asObservable();
  }

  private createHeaders(withAuth = false): HttpHeaders {
    let headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    });

    if (withAuth) {
      const token = this.getToken();
      if (token) {
        headers = headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return headers;
  }

  /**
   * Only retry transient network errors (status 0) or 5xx server errors—never 401/403/422.
   */
  private retryTransientErrors<T>() {
    return retry<T>({
      count: 2,
      delay: (error: HttpErrorResponse, retryCount: number) => {
        if (error.status === 0 || error.status >= 500) {
          return timer(retryCount * 500);
        }
        return throwError(() => error);
      },
    });
  }

  public register(user: AuthCredentials): Observable<AuthResponseModel> {
    if (!this.validateRegistrationData(user)) {
      return throwError(() => new Error('Invalid registration data'));
    }

    return this.http
      .post<AuthResponseModel>(`${this.baseEndpoint}/register`, user, {
        headers: this.createHeaders(),
      })
      .pipe(
        tap((response) => {
          const token = response?.authorisation?.token;
          if (response?.isSuccess && token) {
            this.handleSuccessfulAuth(token);
          }
        }),
        catchError((error: HttpErrorResponse) => this.handleAuthError(error))
      );
  }

  public login(credentials: AuthCredentials, rememberMe = false): Observable<AuthResponseModel> {
    if (!this.validateCredentials(credentials)) {
      return throwError(() => new Error('Invalid credentials'));
    }

    this.tokenStorage.setPersistence(rememberMe);

    return this.http
      .post<AuthResponseModel>(
        `${this.baseEndpoint}/login`,
        { email: credentials.email, password: credentials.password },
        { headers: this.createHeaders() }
      )
      .pipe(
        this.retryTransientErrors(),
        tap((response) => {
          const token = response?.authorisation?.token;
          if (response?.isSuccess && token) {
            this.handleSuccessfulAuth(token);
          } else {
            throw new Error('Invalid response from server');
          }
        }),
        catchError((error: HttpErrorResponse) => this.handleAuthError(error))
      );
  }

  public googleLogin(googleToken: string): Observable<AuthResponseModel> {
    if (!googleToken) {
      return throwError(() => new Error('Google Sign-In is not configured'));
    }

    return this.http
      .post<AuthResponseModel>(
        `${this.baseEndpoint}/google`,
        { token: googleToken },
        { headers: this.createHeaders() }
      )
      .pipe(
        tap((response) => {
          const token = response?.authorisation?.token;
          if (response?.isSuccess && token) {
            this.handleSuccessfulAuth(token);
          }
        }),
        catchError((error: HttpErrorResponse) => this.handleAuthError(error))
      );
  }

  public sendVerificationEmail(): Observable<void> {
    return this.http
      .post<void>(`${this.baseEndpoint}/verification-notification`, {}, {
        headers: this.createHeaders(true),
      })
      .pipe(catchError((error: HttpErrorResponse) => this.handleAuthError(error)));
  }

  public logout(): Observable<void> {
    const token = this.getToken();

    // Clear local state immediately so interceptors never try to refresh a dying token
    this.clearAuthState();

    if (!token) {
      return of(void 0);
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`,
    });

    return this.http
      .post<void>(`${this.baseEndpoint}/logout`, {}, {
        headers,
        context: HTTP_LOGGING_CONTEXT,
      })
      .pipe(
        catchError(() => of(void 0)) // Swallow backend logout errors since local state is already cleared
      );
  }


  public getToken(): string | null {
    return this.isBrowser ? this.tokenStorage.getToken() : null;
  }

  public isTokenValid(): boolean {
    const token = this.getToken();
    if (!token) return false;

    const payload = this.decodeJwtPayload(token);
    if (!payload?.exp) return false;

    const nowInSeconds = Math.floor(Date.now() / 1000);
    return payload.exp > nowInSeconds;
  }

  public isLoggedIn(): boolean {
    return this.isTokenValid();
  }

  public shouldRefreshToken(): boolean {
    const token = this.getToken();
    if (!token) return false;

    const payload = this.decodeJwtPayload(token);
    if (!payload?.exp) return false;

    const nowInSeconds = Math.floor(Date.now() / 1000);
    return payload.exp - nowInSeconds < this.TOKEN_REFRESH_THRESHOLD;
  }

  private decodeJwtPayload(token: string): { exp?: number; sub?: string } | null {
    try {
      const base64Url = token.split('.')[1];
      if (!base64Url) return null;
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(base64));
    } catch {
      return null;
    }
  }

  private handleSuccessfulAuth(token: string): void {
    if (this.isBrowser) {
      this.tokenStorage.setToken(token);
    }
    this.isAuthenticatedSubject.next(true);
    this.authStateChangedSubject.next({
      isAuthenticated: true,
      user: this.currentUserSubject.value,
    });
  }

  public clearAuthState(): void {
    if (this.isBrowser) {
      this.tokenStorage.clearToken();
    }
    this.currentUserSubject.next(null);
    this.isAuthenticatedSubject.next(false);
    this.authStateChangedSubject.next({ isAuthenticated: false, user: null });
  }

  private validateCredentials(credentials: AuthCredentials): boolean {
    return Boolean(credentials?.email?.includes('@') && credentials?.password?.length >= 6);
  }

  private validateRegistrationData(user: AuthCredentials): boolean {
    return this.validateCredentials(user);
  }

  private handleAuthError(error: HttpErrorResponse): Observable<never> {
    const message = error.error?.message || error.message || 'Authentication error';
    return throwError(() => new Error(message));
  }

  // Helper method for HTTP interceptors to add token
  public addAuthHeader(headers: HttpHeaders): HttpHeaders {
    const token = this.getToken();
    if (token && this.isTokenValid()) {
      return headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  // Utility method to get user roles from token
  public getUserRoles(): string[] {
    const token = this.getToken();
    if (!token) return [];

    try {
      const payload = this.decodeToken(token);
      return payload?.roles || [];
    } catch {
      return [];
    }
  }

  public decodeToken(token: string): { exp?: number; sub?: string; roles?: string[]; [key: string]: unknown } | null {
    try {
      const base64Url = token.split('.')[1];
      if (!base64Url) return null;
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(base64));
    } catch {
      return null;
    }
  }

  // Check if user has specific role
  public hasRole(role: string): boolean {
    return this.getUserRoles().includes(role);
  }

  // Check if user has any of the specified roles
  public hasAnyRole(roles: string[]): boolean {
    const userRoles = this.getUserRoles();
    return roles.some(role => userRoles.includes(role));
  }

  private refreshTokenInProgress = false;
  private refreshTokenSubject = new BehaviorSubject<string | null>(null);

  /**
   * Returns true if no token exists or the JWT exp timestamp has passed.
   */
  public isTokenExpired(): boolean {
    return !this.isTokenValid();
  }

  /**
   * Alias for clearAuthState() used by AuthInterceptor.
   */
  public clearAuthData(): void {
    this.clearAuthState();
  }

  /**
   * Refreshes the JWT token while deduplicating concurrent 401 refresh requests.
   */
  public refreshToken(): Observable<AuthResponseModel> {
    if (this.refreshTokenInProgress) {
      return this.refreshTokenSubject.pipe(
        filter((token): token is string => token !== null),
        take(1),
        map((token) => ({
          isSuccess: true,
          authorisation: {
            token,
            type: 'bearer',
            expires_in: 3600,
          },
        } as AuthResponseModel))
      );
    }

    this.refreshTokenInProgress = true;
    this.refreshTokenSubject.next(null);

    return this.http
      .post<AuthResponseModel>(`${this.baseEndpoint}/refresh`, {}, {
        headers: this.createHeaders(true),
      })
      .pipe(
        tap((response) => {
          const newToken = response?.authorisation?.token;
          if (response?.isSuccess && newToken) {
            this.handleSuccessfulAuth(newToken);
            this.refreshTokenSubject.next(newToken);
          } else {
            this.clearAuthState();
          }
        }),
        catchError((error: HttpErrorResponse) => {
          this.clearAuthState();
          return this.handleAuthError(error);
        }),
        finalize(() => {
          this.refreshTokenInProgress = false;
        })
      );
  }

}