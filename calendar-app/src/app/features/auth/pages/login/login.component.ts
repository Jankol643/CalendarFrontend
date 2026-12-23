import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { AuthService } from '@core/auth/services/auth.service';
import { environment } from '../../../../../environments/environment';

interface GoogleCredentialResponse {
  credential: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          renderButton: (element: HTMLElement | null, options: Record<string, unknown>) => void;
          prompt: () => void;
          disableAutoSelect: () => void;
        };
      };
    };
  }
}

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterModule,
    CommonModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    MatProgressSpinnerModule,
    MatIconModule,
    MatCheckboxModule,
    MatSnackBarModule,
  ],
})
export class LoginComponent implements OnInit, AfterViewInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(false);
  readonly googleLoading = signal(false);
  readonly hidePassword = signal(true);
  readonly errorMessage = signal<string | null>(null);
  submitted = false;

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    rememberMe: [false],
  });

  get f() {
    return this.loginForm.controls;
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.loadGoogleScript();
    }
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.initializeGoogleSignIn();
    }
  }

  private loadGoogleScript(): void {
    if (this.document.getElementById('google-identity-script')) {
      return;
    }

    const script = this.document.createElement('script');
    script.id = 'google-identity-script';
    script.src = 'https://google.com';
    script.async = true;
    script.defer = true;
    script.onload = () => this.initializeGoogleSignIn();
    script.onerror = () =>
      this.showErrorMessage('Google Sign-In konnte nicht geladen werden.');
    this.document.head.appendChild(script);
  }

  private initializeGoogleSignIn(): void {
    const windowRef = this.document.defaultView;
    if (!windowRef?.google) {
      return;
    }

    windowRef.google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: (response: GoogleCredentialResponse) =>
        this.handleCredentialResponse(response),
      auto_select: false,
      cancel_on_tap_outside: false,
      context: 'signin',
      ux_mode: 'popup',
      itp_support: true,
    });

    windowRef.google.accounts.id.renderButton(
      this.document.getElementById('google-signin-button'),
      {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        shape: 'pill',
        logo_alignment: 'left',
        width: 300,
      }
    );
  }

  private handleCredentialResponse(response: GoogleCredentialResponse): void {
    this.googleLoading.set(true);
    this.errorMessage.set(null);

    this.authService
      .googleLogin(response.credential)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.googleLoading.set(false))
      )
      .subscribe({
        next: () => {
          this.snackBar.open('Erfolgreich mit Google angemeldet!', 'Schließen', {
            duration: 3000,
          });
          this.navigateAfterLogin();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            err.status === 401
              ? 'Google-Authentifizierung fehlgeschlagen.'
              : err.error?.message || 'Anmeldung mit Google fehlgeschlagen.'
          );
          this.document.defaultView?.google?.accounts.id.disableAutoSelect();
        },
      });
  }

  signInWithGoogle(): void {
    const google = this.document.defaultView?.google;
    if (google) {
      google.accounts.id.prompt();
    } else {
      this.errorMessage.set('Google Sign-In ist nicht verfügbar.');
    }
  }

  togglePasswordVisibility(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.hidePassword.update((v) => !v);
  }

  onSubmit(): void {
    this.submitted = true;
    this.errorMessage.set(null);

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    const { email, password, rememberMe } = this.loginForm.getRawValue();

    this.authService
      .login({ email: email.trim(), password, remember: rememberMe })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: () => {
          if (this.authService.isAuthenticated()) {
            this.navigateAfterLogin();
          } else {
            this.errorMessage.set('Anmeldung fehlgeschlagen.');
          }
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 401 || err.status === 403) {
            this.errorMessage.set(
              err.error?.message || 'Ungültige E-Mail-Adresse oder Passwort.'
            );
          } else if (err.status === 0 || err.status >= 500) {
            this.errorMessage.set('Serverfehler. Bitte später erneut versuchen.');
          } else {
            this.errorMessage.set(
              err.error?.message || 'Ein unerwarteter Fehler ist aufgetreten.'
            );
          }
        },
      });
  }

  private navigateAfterLogin(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    this.router.navigateByUrl(returnUrl || '/app/dashboard');
  }

  private showErrorMessage(message: string): void {
    this.errorMessage.set(message);
    this.snackBar.open(message, 'Schließen', { duration: 5000 });
  }
}
