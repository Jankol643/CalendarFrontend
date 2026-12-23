import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  inject,
  isDevMode,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subject, Subscription, forkJoin } from 'rxjs';
import {
  CalendarEvent,
  CalendarModule,
  CalendarView,
  DAYS_OF_WEEK,
} from 'angular-calendar';

import { EventService } from '@features/calendar/services/event.service';
import { CalendarStateService } from '@features/calendar/services/calendar-state.service';
import { EventDetailComponent } from '@features/calendar/components/event-detail/event-detail.component';
import { ScheduledTaskService } from '@features/tasks/services/scheduled-task.service';
import { ModalService } from '@core/services/modal.service';
import { EventFactory } from '@shared/utils/event-factory';

@Component({
  selector: 'app-calendar',
  standalone: true,
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.scss'],
  imports: [CommonModule, CalendarModule, EventDetailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarComponent implements OnInit, OnDestroy {
  private readonly eventService = inject(EventService);
  private readonly scheduledTaskService = inject(ScheduledTaskService);
  private readonly modalService = inject(ModalService);
  private readonly router = inject(Router);
  private readonly calendarStateService = inject(CalendarStateService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly isDevMode = isDevMode();
  readonly locale = 'de';
  readonly weekStartsOn: number = DAYS_OF_WEEK.MONDAY;
  readonly CalendarView = CalendarView;

  calendarView: CalendarView = CalendarView.Month;
  hasLoadedWeek = false;

  events: CalendarEvent[] = [];
  scheduledTasks: CalendarEvent[] = [];
  allEvents: CalendarEvent[] = [];
  visibleEvents: CalendarEvent[] = [];

  selectedEvent: CalendarEvent | null = null;
  viewDate: Date = new Date();
  refresh = new Subject<void>();

  isLoading = false;
  lastLoadError: string | null = null;

  private readonly subscriptions = new Subscription();

  ngOnInit(): void {
    this.subscriptions.add(
      this.calendarStateService.view$.subscribe((view) => {
        if (this.calendarView === view) {
          return;
        }
        this.calendarView = view;
        if (view === CalendarView.Week) {
          this.hasLoadedWeek = true;
        }
        this.cdr.markForCheck();
      })
    );

    this.subscriptions.add(
      this.calendarStateService.navigationAction$.subscribe((action) => {
        if (action) {
          this.handleNavigation(action);
        }
      })
    );

    this.subscriptions.add(
      this.eventService.getEventDeletedObservable().subscribe((calendarId) => {
        this.loadEvents([calendarId]);
      })
    );

    this.subscriptions.add(
      this.eventService.eventsChangedEvent.subscribe((calendarIds) => {
        this.loadEvents(calendarIds);
      })
    );

    this.loadEvents([1]);
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  private loadEvents(calendarIds: number[]): void {
    if (!calendarIds?.length) {
      this.events = [];
      this.scheduledTasks = [];
      this.allEvents = [];
      this.visibleEvents = [];
      this.cdr.markForCheck();
      return;
    }

    this.isLoading = true;
    this.lastLoadError = null;
    this.cdr.markForCheck();

    forkJoin({
      regularEvents: forkJoin(calendarIds.map((id) => this.eventService.getEvents(id))),
      scheduledTasks: this.scheduledTaskService.getScheduledTasksByCalendar(calendarIds[0]),
    }).subscribe({
      next: (results) => {
        const regularEvents = results.regularEvents.flat();
        const convertedTasks = EventFactory.fromScheduledTasks(results.scheduledTasks);

        this.events = this.validateAndFixEvents(regularEvents);
        this.scheduledTasks = this.validateAndFixEvents(convertedTasks);
        this.allEvents = [...this.events, ...this.scheduledTasks];
        this.updateVisibleEvents();

        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (error) => {
        if (this.isDevMode) {
          console.error('Error fetching events:', error);
        }
        this.lastLoadError =
          error?.error?.message || 'Termine konnten nicht geladen werden.';
        this.isLoading = false;
        this.events = [];
        this.scheduledTasks = [];
        this.allEvents = [];
        this.visibleEvents = [];
        this.cdr.markForCheck();
      },
    });
  }

  /**
   * Filtert Termine auf ein Zeitfenster von +-35 Tagen um viewDate,
   * damit angular-calendar nicht Hunderte irrelevante Termine berechnet.
   */
  private updateVisibleEvents(): void {
    const centerTime = this.viewDate.getTime();
    const windowMs = 35 * 24 * 60 * 60 * 1000;
    const minTime = centerTime - windowMs;
    const maxTime = centerTime + windowMs;

    this.visibleEvents = this.allEvents.filter((event) => {
      const start = event.start.getTime();
      const end = event.end ? event.end.getTime() : start;
      return end >= minTime && start <= maxTime;
    });
  }

  private validateAndFixEvents(events: any[]): CalendarEvent[] {
    if (!events?.length) {
      return [];
    }

    const defaultColor = { primary: '#4f46e5', secondary: '#eef2ff' };

    return events.map((event) => {
      const start = event.start instanceof Date ? event.start : new Date(event.start || Date.now());
      const end = event.end instanceof Date
        ? event.end
        : event.end
          ? new Date(event.end)
          : new Date(start.getTime() + 3_600_000);

      return {
        ...event,
        start,
        end,
        color: event.color ?? defaultColor,
        title: event.title?.trim() || 'Unbenannter Termin',
      };
    });
  }

  handleEvent(action: string, event: CalendarEvent): void {
    if (action === 'Clicked') {
      this.selectedEvent = event;
      this.modalService.showItemDetail(event);
      this.cdr.markForCheck();
    }
  }

  onEditEvent(event: CalendarEvent): void {
    this.router.navigate(['/event/edit'], { state: { event } });
  }

  private handleNavigation(action: string): void {
    switch (action) {
      case 'previous':
        this.viewDate = this.calendarStateService.adjustViewDate(
          new Date(this.viewDate),
          this.calendarView,
          -1
        );
        break;
      case 'today':
        this.viewDate = new Date();
        break;
      case 'next':
        this.viewDate = this.calendarStateService.adjustViewDate(
          new Date(this.viewDate),
          this.calendarView,
          1
        );
        break;
    }

    this.updateVisibleEvents();
    this.cdr.markForCheck();
  }

  refreshScheduledTasks(): void {
    const uploadId = localStorage.getItem('upload_id');
    if (!uploadId) {
      return;
    }

    this.scheduledTaskService.getScheduledTasks(uploadId).subscribe({
      next: (tasks) => {
        const converted = EventFactory.fromScheduledTasks(tasks);
        this.scheduledTasks = this.validateAndFixEvents(converted);
        this.allEvents = [...this.events, ...this.scheduledTasks];
        this.updateVisibleEvents();
        this.cdr.markForCheck();
      },
      error: (error) => {
        if (this.isDevMode) {
          console.error('Error refreshing scheduled tasks:', error);
        }
      },
    });
  }

  logAllEvents(): void {
    if (!this.isDevMode) {
      return;
    }
    console.group('All Events Debug');
    console.log('Total Events:', this.allEvents.length);
    console.log('Visible Events (±35d):', this.visibleEvents.length);
    console.log('View Date:', this.viewDate);
    console.log('Calendar View:', this.calendarView);
    console.groupEnd();
  }

  forceRefresh(): void {
    this.loadEvents([1]);
  }
}
