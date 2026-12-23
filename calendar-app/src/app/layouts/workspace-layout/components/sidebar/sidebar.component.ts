import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { Router, RouterLink } from '@angular/router';
import {
  CalendarFormComponent,
  CalendarFormDialogData,
} from '../../../../features/calendar/components/calendar-form/calendar-form.component';
import { EventFormComponent } from '../../../../features/calendar/components/event-form/event-form.component';
import {
  Calendar,
  CalendarService,
} from '../../../../features/calendar/services/calendar.service';
import { EventService } from '../../../../features/calendar/services/event.service';

export interface SidebarCalendar extends Calendar {
  title?: string;
  visible: boolean;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    MatSidenavModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatIconModule,
    RouterLink,
  ],
  templateUrl: './sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./sidebar.component.scss'],
})
export class SidebarComponent implements OnInit {
  private readonly calendarService = inject(CalendarService);
  private readonly eventService = inject(EventService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  opened = true;
  calendars: SidebarCalendar[] = [];
  showCalendars = true;

  ngOnInit(): void {
    // Reactively sync sidebar whenever calendars are loaded, added, updated, or deleted
    this.calendarService.calendars$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((calendars) => {
        this.calendars = calendars.map((calendar) => ({
          ...calendar,
          color: calendar.color || '#039be5',
          visible: calendar.is_visible ?? true,
        }));
        this.emitVisibleCalendars();
      });

    // Trigger initial fetch
    this.calendarService
      .getCalendarsByUser()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (error) => console.error('Error fetching calendars:', error),
      });
  }

  toggleCalendars(): void {
    this.showCalendars = !this.showCalendars;
  }

  public toggleCalendarVisibility(calendar: SidebarCalendar): void {
    const previousVisibility = calendar.visible;
    const nextVisibility = !previousVisibility;

    // Optimistic UI update
    calendar.visible = nextVisibility;
    calendar.is_visible = nextVisibility;
    this.emitVisibleCalendars();

    // Persist visibility toggle to backend
    this.calendarService
      .updateCalendar(calendar.id, { is_visible: nextVisibility })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (err) => {
          console.error('Failed to save visibility:', err);
          // Rollback UI state on failure
          calendar.visible = previousVisibility;
          calendar.is_visible = previousVisibility;
          this.emitVisibleCalendars();
        },
      });
  }

  private emitVisibleCalendars(): void {
    const visibleCalendarIds = this.calendars
      .filter((cal) => cal.visible)
      .map((cal) => cal.id);
    this.eventService.notifyEventsChanged(visibleCalendarIds);
  }

  public openCalendarForm(calendarToEdit?: Calendar): void {
    const dialogData: CalendarFormDialogData = {
      calendar: calendarToEdit,
      existingCalendars: this.calendars,
    };

    this.dialog.open(CalendarFormComponent, {
      width: '420px',
      panelClass: 'google-calendar-dialog',
      data: dialogData,
    });
    // No manual afterClosed array push needed: CalendarService.calendars$ updates automatically
  }

  public openEventForm(): void {
    this.dialog.open(EventFormComponent, {
      data: {},
    });
  }

  public importFromCSV(): void {
    this.router.navigate(['/upload']);
  }

  public toggleSidebar(): void {
    this.opened = !this.opened;
  }
}
