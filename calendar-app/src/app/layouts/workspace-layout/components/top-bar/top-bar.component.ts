import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
  input,
  isDevMode,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { CalendarView } from 'angular-calendar';
import { finalize } from 'rxjs';

import { AuthService } from '../../../../core/auth/services/auth.service';
import { ErrorHandlerService } from '../../../../core/services/error-handler.service';
import { CalendarStateService } from '../../../../features/calendar/services/calendar-state.service';
import { ExportService } from '../../../../features/calendar/services/export.service';

@Component({
  selector: 'app-top-bar',
  templateUrl: './top-bar.component.html',
  styleUrls: ['./top-bar.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TopBarComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly calendarStateService = inject(CalendarStateService);
  private readonly errorHandlerService = inject(ErrorHandlerService);
  private readonly exportService = inject(ExportService);

  readonly isSidebarOpen = input(false);
  readonly toggleSidebar = output<void>();

  readonly isDevMode = isDevMode();
  readonly CalendarView = CalendarView;

  readonly user = this.authService.currentUser;
  readonly view = toSignal(this.calendarStateService.view$, {
    initialValue: CalendarView.Month,
  });
  readonly isExporting = signal(false);
  readonly isProfileOpen = signal(false);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isProfileOpen()) {
      this.isProfileOpen.set(false);
    }
  }

  onViewChange(newView: CalendarView): void {
    if (this.view() === newView) {
      return;
    }

    const previousView = this.view();
    const startTime = performance.now();

    this.calendarStateService.setView(newView);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const duration = performance.now() - startTime;
        console.log(
          `[Performance] ${previousView} -> ${newView}: ${duration.toFixed(1)} ms`
        );
      });
    });
  }

  onToggleSidebar(): void {
    this.toggleSidebar.emit();
  }

  onNavigationChange(action: 'previous' | 'today' | 'next'): void {
    this.calendarStateService.setNavigationAction(action);
  }

  toggleProfileMenu(): void {
    this.isProfileOpen.update((open) => !open);
  }

  generateMockData(): void {
    // Dev-mode mock data hook
  }

  export(): void {
    if (this.isExporting()) {
      return;
    }

    this.isExporting.set(true);
    this.exportService
      .exportCalendarCsv()
      .pipe(finalize(() => this.isExporting.set(false)))
      .subscribe({
        error: (err: unknown) => this.errorHandlerService.handleError(err),
      });
  }

  goToSettings(): void {
    this.isProfileOpen.set(false);
    this.router.navigate(['/app/settings']);
  }

  logout(): void {
    this.isProfileOpen.set(false);
    this.authService.logout().subscribe({
      error: (err: unknown) => this.errorHandlerService.handleError(err),
    });
  }
}
