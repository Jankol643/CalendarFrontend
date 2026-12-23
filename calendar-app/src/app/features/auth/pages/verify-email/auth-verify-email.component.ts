import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { AuthService } from '@core/auth/services/auth.service';
import { finalize } from 'rxjs/operators';
import { environment } from '../../../../../environments/environment';

@Component({
  selector: 'app-auth-verify-email',
  templateUrl: './auth-verify-email.component.html',
  styleUrls: ['./auth-verify-email.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule],
})
export class AuthVerifyEmailComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  loading = false;
  message = '';

  ngOnInit(): void {
    if (!environment.production) {
      this.router.navigate([
        this.authService.isAuthenticated() ? '/app/dashboard' : '/auth/login',
      ]);
    }
  }

  resendVerificationEmail(): void {
    if (!environment.production || this.loading) {
      return;
    }

    this.loading = true;
    this.message = '';

    this.authService
      .sendVerificationEmail()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => (this.loading = false))
      )
      .subscribe({
        next: () => {
          this.message = 'Verification email sent! Please check your inbox.';
        },
        error: () => {
          this.message =
            'There was an error sending the email. Please try again later.';
        },
      });
  }
}
