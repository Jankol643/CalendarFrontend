import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CalendarComponent } from '@features/calendar/pages/calendar-view/calendar.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CalendarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-calendar />`
})
export class DashboardComponent {}
