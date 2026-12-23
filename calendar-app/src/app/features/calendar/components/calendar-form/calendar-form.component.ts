import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Inject,
  OnInit,
  Optional,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Calendar, CalendarService } from '../../services/calendar.service';

export interface CalendarColorOption {
  label: string;
  hex: string;
  isLight?: boolean;
}

export interface CalendarFormDialogData {
  calendar?: Calendar;
  existingCalendars?: Calendar[];
}

interface CalendarFormControls {
  name: FormControl<string>;
  color: FormControl<string>;
}

function noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (typeof value === 'string' && value.length > 0 && value.trim().length === 0) {
    return { whitespace: true };
  }
  return null;
}

function uniqueCalendarNameValidator(
  getCalendars: () => Calendar[],
  ignoreCalendarId?: number
): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = control.value;
    if (typeof raw !== 'string' || !raw.trim()) {
      return null;
    }

    const normalized = raw.trim().toLowerCase();
    const isDuplicate = getCalendars().some(
      (cal) => cal.id !== ignoreCalendarId && cal.name.trim().toLowerCase() === normalized
    );

    return isDuplicate ? { duplicateName: true } : null;
  };
}

@Component({
  selector: 'app-calendar-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
  ],
  templateUrl: './calendar-form.component.html',
  styleUrls: ['./calendar-form.component.scss'],
})
export class CalendarFormComponent implements OnInit {
  @ViewChild('nameInput') nameInput?: ElementRef<HTMLInputElement>;
  @ViewChild('errorBanner') errorBanner?: ElementRef<HTMLDivElement>;
  @ViewChildren('swatchBtn') swatchButtons!: QueryList<ElementRef<HTMLButtonElement>>;

  private readonly fb = inject(FormBuilder);
  private readonly calendarService = inject(CalendarService);
  private readonly dialogRef = inject(MatDialogRef<CalendarFormComponent>);
  private readonly destroyRef = inject(DestroyRef);

  readonly presetColors: readonly CalendarColorOption[] = [
    { label: 'Indigo (Markenfarbe)', hex: '#4f46e5' },
    { label: 'Pfau (Blau)', hex: '#039be5' },
    { label: 'Lavendel', hex: '#7986cb' },
    { label: 'Salbei (Grün)', hex: '#33b679', isLight: true },
    { label: 'Basilikum', hex: '#0b8043' },
    { label: 'Flamingo', hex: '#e67c73', isLight: true },
    { label: 'Tomate (Rot)', hex: '#d50000' },
    { label: 'Mandarine', hex: '#f4511e' },
    { label: 'Banane (Gelb)', hex: '#f6bf26', isLight: true },
    { label: 'Weintraube (Violett)', hex: '#8e24aa' },
    { label: 'Graphit', hex: '#616161' },
  ];

  readonly editingCalendar?: Calendar;
  readonly isEditMode: boolean;
  existingCalendars: Calendar[] = [];

  calendarForm: FormGroup<CalendarFormControls>;
  isSubmitting = false;
  errorMessage: string | null = null;

  constructor(@Optional() @Inject(MAT_DIALOG_DATA) data?: CalendarFormDialogData) {
    this.editingCalendar = data?.calendar;
    this.isEditMode = Boolean(this.editingCalendar);
    this.existingCalendars = data?.existingCalendars ?? this.calendarService.currentCalendars;

    this.calendarForm = this.fb.nonNullable.group({
      name: [
        this.editingCalendar?.name ?? '',
        [
          Validators.required,
          noWhitespaceValidator,
          Validators.maxLength(255),
          uniqueCalendarNameValidator(() => this.existingCalendars, this.editingCalendar?.id),
        ],
      ],
      color: [this.editingCalendar?.color ?? this.presetColors[0].hex, [Validators.required]],
    });
  }

  ngOnInit(): void {
    // Keep known calendars synced so duplicate validation is always accurate
    this.calendarService.calendars$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((calendars) => {
        if (calendars.length > 0) {
          this.existingCalendars = calendars;
          this.calendarForm.controls.name.updateValueAndValidity({ emitEvent: false });
        }
      });

    if (this.existingCalendars.length === 0) {
      this.calendarService
        .ensureCalendarsLoaded()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe();
    }
  }

  get nameControl(): FormControl<string> {
    return this.calendarForm.controls.name;
  }

  get dialogTitle(): string {
    return this.isEditMode ? 'Kalender bearbeiten' : 'Neuen Kalender erstellen';
  }

  get submitButtonLabel(): string {
    if (this.isSubmitting) {
      return this.isEditMode ? 'Wird gespeichert…' : 'Wird erstellt…';
    }
    return this.isEditMode ? 'Änderungen speichern' : 'Kalender erstellen';
  }

  get liveStatusMessage(): string {
    if (!this.isSubmitting) {
      return '';
    }
    return this.isEditMode
      ? 'Kalender wird gespeichert, bitte warten.'
      : 'Kalender wird erstellt, bitte warten.';
  }

  isSelectedColor(hex: string): boolean {
    return this.calendarForm.controls.color.value.toLowerCase() === hex.toLowerCase();
  }

  selectColor(hex: string): void {
    if (this.isSubmitting) {
      return;
    }
    this.calendarForm.controls.color.setValue(hex);
  }

  onSwatchKeydown(event: KeyboardEvent, currentIndex: number): void {
    if (this.isSubmitting) {
      return;
    }

    const total = this.presetColors.length;
    let nextIndex: number | null = null;

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (currentIndex + 1) % total;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (currentIndex - 1 + total) % total;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = total - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextColor = this.presetColors[nextIndex];
    this.selectColor(nextColor.hex);

    const buttons = this.swatchButtons.toArray();
    buttons[nextIndex]?.nativeElement.focus();
  }

  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    if (this.calendarForm.invalid) {
      this.calendarForm.markAllAsTouched();
      this.nameInput?.nativeElement.focus();
      return;
    }

    this.setSubmittingState(true);
    this.errorMessage = null;

    const payload = {
      name: this.nameControl.value.trim(),
      color: this.calendarForm.controls.color.value,
    };

    const request$ =
      this.isEditMode && this.editingCalendar
        ? this.calendarService.updateCalendar(this.editingCalendar.id, payload)
        : this.calendarService.createCalendar(payload);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (savedCalendar) => {
        this.setSubmittingState(false);
        this.dialogRef.close(savedCalendar);
      },
      error: (err) => {
        this.setSubmittingState(false);
        this.errorMessage =
          err?.error?.message ||
          err?.message ||
          (this.isEditMode
            ? 'Kalender konnte nicht gespeichert werden.'
            : 'Kalender konnte nicht erstellt werden.');

        // Move focus to the alert banner so keyboard & screen-reader users hear the failure immediately
        setTimeout(() => this.errorBanner?.nativeElement.focus());
      },
    });
  }

  onCancel(): void {
    if (!this.isSubmitting) {
      this.dialogRef.close();
    }
  }

  private setSubmittingState(submitting: boolean): void {
    this.isSubmitting = submitting;
    this.dialogRef.disableClose = submitting;
  }
}
