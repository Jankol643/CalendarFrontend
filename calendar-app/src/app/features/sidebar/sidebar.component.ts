import { CommonModule } from '@angular/common';
import {
  Component,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog'; // Import MatDialog
import { MatSidenavModule } from '@angular/material/sidenav';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { EventService } from '../../event.service';
import { CalendarService } from '../../services/calendar.service';
import { EventFormComponent } from '../event-form/event-form.component';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    MatSidenavModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    RouterLink,
  ],
  templateUrl: './sidebar.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./sidebar.component.scss'],
})
export class SidebarComponent implements OnInit, OnDestroy {
  opened: boolean = true;
  calendars: { id: number; title: string; visible: boolean }[] = [];
  showCalendars: boolean = true;
  private subscriptions: Subscription = new Subscription();

  constructor(
    private calendarService: CalendarService,
    private eventService: EventService,
    private dialog: MatDialog,
    private router: Router,
  ) {} // Inject MatDialog

  ngOnInit(): void {
    this.loadCalendars();
  }

  private loadCalendars(): void {
    const calendarSubscription = this.calendarService
      .getCalendarsByUser()
      .subscribe({
        next: (response) => {
          if (response && Array.isArray(response.data)) {
            this.calendars = response.data.map((calendar: any) => ({
              ...calendar,
              visible: true,
            }));
            this.emitVisibleCalendars();
          } else {
            console.error('Unexpected response format:', response);
            this.calendars = [];
          }
        },
        error: (error) => {
          console.error('Error fetching calendars:', error);
        },
      });
    this.subscriptions.add(calendarSubscription);
  }

  toggleCalendars(): void {
    this.showCalendars = !this.showCalendars;
  }

  public toggleCalendarVisibility(calendar: {
    id: number;
    title: string;
    visible: boolean;
  }): void {
    calendar.visible = !calendar.visible;
    this.emitVisibleCalendars();
  }

  private emitVisibleCalendars(): void {
    const visibleCalendarIds = this.calendars
      .filter((cal) => cal.visible)
      .map((cal) => cal.id);
    this.eventService.notifyEventsChanged(visibleCalendarIds);
  }

  public openEventForm(): void {
    // Open the EventFormComponent as a dialog
    this.dialog.open(EventFormComponent, {
      width: '400px', // Optional: Set dialog width
      data: {}, // Optional: Pass data to the dialog if needed
    });
  }

  public importFromCSV() {
    this.router.navigate(['/upload']);
  }

  public ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  public toggleSidebar() {
    this.opened = !this.opened;
  }
}
