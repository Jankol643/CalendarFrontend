import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  AbstractControlOptions,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '@core/auth/services/auth.service';
import { finalize } from 'rxjs/operators';
import { environment } from '../../../../../environments/environment';

export interface SelectedPlanInfo {
  id: 'free' | 'pro' | 'team';
  name: string;
  billingLabel: string;
  priceInfo: string;
  priceId?: string;
}

@Component({
  selector: 'app-registration',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './registration.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./registration.component.scss'],
})
export class RegistrationComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly authService = inject(AuthService);
  private readonly el = inject(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly platformId = inject(PLATFORM_ID);

  registrationForm!: FormGroup;
  passwordFieldType: 'password' | 'text' = 'password';
  confirmPasswordFieldType: 'password' | 'text' = 'password';
  isLoading = false;
  successMessage = '';
  errorMessage = '';

  // Ausgelesener Tarif aus der URL (?plan=...&billing=...)
  selectedPlan = signal<SelectedPlanInfo | null>(null);

  // Getter für Template-Kompatibilität (aria-pressed in registration.component.html)
  get showPassword(): boolean {
    return this.passwordFieldType === 'text';
  }

  get showConfirmPassword(): boolean {
    return this.confirmPasswordFieldType === 'text';
  }

  ngOnInit(): void {
    this.initRegistrationForm();
    this.listenToPlanQueryParams();
  }

  private initRegistrationForm(): void {
    this.registrationForm = this.fb.group(
      {
        email: ['', [Validators.required, Validators.email]],
        password: [
          '',
          [
            Validators.required,
            Validators.minLength(environment.production ? 8 : 6),
          ],
        ],
        password_confirmation: ['', Validators.required],
      },
      {
        validators: this.passwordMatchValidator,
      } as AbstractControlOptions
    );
  }

  private listenToPlanQueryParams(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const planParam = params.get('plan');
        const billingParam = params.get('billing');
        const priceIdParam = params.get('priceId') ?? undefined;

        if (!planParam) {
          this.selectedPlan.set(null);
          return;
        }

        const isYearly = billingParam === 'yearly';

        if (planParam === 'pro') {
          this.selectedPlan.set({
            id: 'pro',
            name: 'Pro (14 Tage kostenlos testen)',
            billingLabel: isYearly
              ? 'Jährliche Abrechnung'
              : 'Monatliche Abrechnung',
            priceInfo: isYearly
              ? 'danach 7 € / Monat (84 € / Jahr)'
              : 'danach 9 € / Monat',
            priceId: priceIdParam,
          });
        } else if (planParam === 'team') {
          this.selectedPlan.set({
            id: 'team',
            name: 'Team',
            billingLabel: isYearly
              ? 'Jährliche Abrechnung'
              : 'Monatliche Abrechnung',
            priceInfo: isYearly
              ? '15 € / Monat pro Person'
              : '19 € / Monat pro Person',
            priceId: priceIdParam,
          });
        } else {
          this.selectedPlan.set({
            id: 'free',
            name: 'Basis (Gratis)',
            billingLabel: 'Dauerhaft kostenlos',
            priceInfo: '0 € / Monat',
          });
        }
      });
  }

  get email(): AbstractControl | null {
    return this.registrationForm.get('email');
  }

  get password(): AbstractControl | null {
    return this.registrationForm.get('password');
  }

  get confirmPassword(): AbstractControl | null {
    return this.registrationForm.get('password_confirmation');
  }

  get passwordIconClass(): string {
    return this.passwordFieldType === 'password' ? 'bi-eye' : 'bi-eye-slash';
  }

  get confirmPasswordIconClass(): string {
    return this.confirmPasswordFieldType === 'password'
      ? 'bi-eye'
      : 'bi-eye-slash';
  }

  passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password');
    const confirmPassword = control.get('password_confirmation');

    if (
      password &&
      confirmPassword &&
      password.value !== confirmPassword.value
    ) {
      return { passwordMismatch: true };
    }
    return null;
  }

  togglePasswordVisibility(): void {
    this.passwordFieldType =
      this.passwordFieldType === 'password' ? 'text' : 'password';
  }

  toggleConfirmPasswordVisibility(): void {
    this.confirmPasswordFieldType =
      this.confirmPasswordFieldType === 'password' ? 'text' : 'password';
  }

  onSubmit(): void {
    if (this.registrationForm.invalid) {
      this.markFormGroupTouched(this.registrationForm);

      // EN 301 549: Fokus auf das erste ungültige Eingabefeld setzen
      const firstInvalidControl: HTMLElement | null =
        this.el.nativeElement.querySelector('input.ng-invalid');
      firstInvalidControl?.focus();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.cdr.markForCheck();

    // Gewählten Tarif für nach der E-Mail-Verifizierung / dem ersten Login merken
    if (isPlatformBrowser(this.platformId)) {
      const chosenPlan = this.selectedPlan();
      if (chosenPlan && chosenPlan.id !== 'free') {
        sessionStorage.setItem(
          'pending_subscription_plan',
          JSON.stringify(chosenPlan)
        );
      } else {
        sessionStorage.removeItem('pending_subscription_plan');
      }
    }

    const payload = {
      email: String(this.registrationForm.value.email ?? '').trim(),
      password: String(this.registrationForm.value.password ?? ''),
      password_confirmation: String(
        this.registrationForm.value.password_confirmation ?? ''
      ),
    };

    this.authService
      .register(payload)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => {
          this.successMessage = environment.production
            ? 'Registrierung erfolgreich! Bitte überprüfe dein Postfach, um deine E-Mail-Adresse zu bestätigen.'
            : 'Registrierung erfolgreich! Dein Konto wurde automatisch aktiviert. Du wirst zur Anmeldung weitergeleitet…';
          this.registrationForm.reset();
          this.selectedPlan.set(null);
          this.cdr.markForCheck();

          const redirectDelayMs = environment.production ? 5000 : 1500;
          setTimeout(() => {
            this.successMessage = '';
            this.cdr.markForCheck();
            this.router.navigate(['/auth/login']);
          }, redirectDelayMs);
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage = this.extractErrorMessage(err);
          this.cdr.markForCheck();
        },
      });
  }

  private extractErrorMessage(err: HttpErrorResponse): string {
    const validationErrors = err.error?.error_message ?? err.error?.errors;
    if (validationErrors && typeof validationErrors === 'object') {
      const firstFieldErrors = Object.values(validationErrors)[0];
      if (Array.isArray(firstFieldErrors) && firstFieldErrors.length > 0) {
        return String(firstFieldErrors[0]);
      }
    }

    return (
      err.error?.message ||
      'Die Registrierung ist fehlgeschlagen. Bitte versuche es erneut.'
    );
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.values(formGroup.controls).forEach((control) => {
      control.markAsTouched();
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }
}
