import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { finalize, startWith } from 'rxjs/operators';
import { EventModel, TimezoneModel } from '@core/models/models';
import { DateTimeService } from '@core/services/date-time.service';
import { TimezoneService } from '@core/services/timezone.service';
import { CalendarService } from '@features/calendar/services/calendar.service';
import { EventService } from '@features/calendar/services/event.service';

export interface CalendarOption {
  id: number;
  title: string;
}

/** Prüft, ob das Enddatum/-zeit nach dem Startdatum/-zeit liegt */
const dateRangeValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const startDate = group.get('startDate')?.value;
  const endDate = group.get('endDate')?.value;
  if (!startDate || !endDate) return null;

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (!group.get('allDay')?.value) {
    const startTime = group.get('startTime')?.value;
    const endTime = group.get('endTime')?.value;
    if (startTime instanceof Date) start.setHours(startTime.getHours(), startTime.getMinutes(), 0, 0);
    if (endTime instanceof Date) end.setHours(endTime.getHours(), endTime.getMinutes(), 0, 0);
  } else {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  }

  return end < start ? { invalidDateRange: true } : null;
};

@Component({
  selector: 'app-event-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatAutocompleteModule,
    MatDatepickerModule,
    MatSelectModule,
    MatCheckboxModule,
    MatDialogModule,
    MatButtonModule,
    MatTimepickerModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './event-form.component.html',
  styleUrl: './event-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private eventService = inject(EventService);
  private calendarService = inject(CalendarService);
  private timezoneService = inject(TimezoneService);
  private dateTimeService = inject(DateTimeService);
  private destroyRef = inject(DestroyRef);
  readonly dialogRef = inject(MatDialogRef<EventFormComponent>);

  calendars = signal<CalendarOption[]>([]);
  timezones = signal<TimezoneModel[]>([]);
  loading = signal(false);
  submitError = signal<string | null>(null);
  statusMessage = signal('');

  eventForm = this.fb.nonNullable.group(
    {
      calendar: [null as number | null, Validators.required],
      title: ['', Validators.required],
      description: [''],
      startDate: [null as Date | null, Validators.required],
      startTime: [null as Date | string | null, Validators.required],
      endDate: [null as Date | null, Validators.required],
      endTime: [null as Date | string | null, Validators.required],
      timezone: ['Europe/Vienna'],
      allDay: [false],
      location: [''],
    },
    { validators: [dateRangeValidator] }
  );

  private timezoneQuery = toSignal(
    this.eventForm.controls.timezone.valueChanges.pipe(startWith('Europe/Vienna')),
    { initialValue: 'Europe/Vienna' }
  );

  filteredTimezones = computed(() => {
    const query = this.timezoneQuery().toLowerCase().trim();
    const list = this.timezones();
    if (!query) return list;

    return list.filter(
      (tz) =>
        tz.name.toLowerCase().includes(query) ||
        tz.utcOffset.toLowerCase().includes(query)
    );
  });

  ngOnInit(): void {
    this.loadCalendars();
    this.loadTimezones();
    this.setupAllDayToggle();
  }

  private setupAllDayToggle(): void {
    this.eventForm.controls.allDay.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isAllDay) => {
        const { startTime, endTime } = this.eventForm.controls;
        if (isAllDay) {
          startTime.clearValidators();
          endTime.clearValidators();
        } else {
          startTime.setValidators(Validators.required);
          endTime.setValidators(Validators.required);
        }
        startTime.updateValueAndValidity();
        endTime.updateValueAndValidity();
      });
  }

  private loadCalendars(): void {
    this.calendarService
      .ensureCalendarsLoaded()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (calendars) => {
          const items: CalendarOption[] = calendars.map((cal) => ({
            id: cal.id,
            title: cal.name,
          }));
          this.calendars.set(items);

          if (items.length === 1) {
            this.eventForm.controls.calendar.setValue(items[0].id);
          }
        },
        error: () => {
          this.submitError.set('Kalender konnten nicht geladen werden.');
        },
      });
  }

  private loadTimezones(): void {
    this.timezoneService
      .getTimezones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.timezones.set(list ?? []),
        error: () => {
          this.submitError.set('Zeitzonen konnten nicht geladen werden.');
        },
      });
  }

  onNoClick(): void {
    this.dialogRef.close();
  }

  randomiseForm(): void {
    const start = new Date();
    start.setHours(10, 0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const firstCalendarId = this.calendars()[0]?.id ?? null;

    this.eventForm.patchValue({
      calendar: firstCalendarId,
      title: `Projekt-Besprechung #${Math.floor(Math.random() * 100)}`,
      description: 'Automatisch generierter Testeintrag.',
      startDate: start,
      startTime: start,
      endDate: end,
      endTime: end,
      timezone: 'Europe/Vienna',
      allDay: false,
      location: 'Konferenzraum A',
    });

    this.statusMessage.set('Formular wurde mit Beispieldaten ausgefüllt.');
  }

  addEvent(): void {
    this.submitError.set(null);

    if (this.eventForm.invalid || this.eventForm.controls.calendar.value === null) {
      this.eventForm.markAllAsTouched();
      const message = this.eventForm.hasError('invalidDateRange')
        ? 'Das Enddatum darf nicht vor dem Startdatum liegen.'
        : 'Bitte füllen Sie alle markierten Pflichtfelder aus.';
      this.submitError.set(message);
      return;
    }

    this.loading.set(true);
    const raw = this.eventForm.getRawValue();
    const calendarId = Number(raw.calendar);

    const formattedStartDate: Date = this.dateTimeService.parseDateTime(
      raw.startDate,
      raw.allDay ? '00:00' : raw.startTime
    );
    const formattedEndDate: Date = this.dateTimeService.parseDateTime(
      raw.endDate,
      raw.allDay ? '23:59' : raw.endTime
    );

    const event: EventModel = {
      title: raw.title.trim(),
      description: raw.description.trim(),
      startDate: formattedStartDate,
      endDate: formattedEndDate,
      timezone: raw.timezone,
      isAllDay: raw.allDay,
      location: raw.location.trim(),
      calendarId,
    };

    this.eventService
      .createEvent(event)
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (createdEvent) => {
          event.id = createdEvent.id;
          this.eventService.notifyEventsChanged([calendarId]);
          this.dialogRef.close(createdEvent);
        },
        error: () => {
          this.submitError.set(
            'Der Termin konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.'
          );
        },
      });
  }
}
