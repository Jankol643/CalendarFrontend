import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTabsModule } from '@angular/material/tabs';
import { catchError, tap, throwError } from 'rxjs';
import { ScheduleService } from '@features/calendar/services/schedule.service';
import { CSVInputComponent } from '@features/data-import/pages/csv-input/csvinput.component';
import { UploadService } from '@features/data-import/services/upload.service';
import { LineNumberedTextareaComponent } from '@shared/components/line-numbered-textarea/line-numbered-textarea.component';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [
    MatProgressBarModule,
    MatIconModule,
    MatTabsModule,
    MatSlideToggleModule,
    ReactiveFormsModule,
    LineNumberedTextareaComponent,
    CSVInputComponent,
  ],
  templateUrl: './upload.component.html',
  styleUrl: './upload.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UploadComponent implements OnInit, OnDestroy {
  private scheduleService = inject(ScheduleService);
  private router = inject(Router);
  private uploadService = inject(UploadService);
  private destroyRef = inject(DestroyRef);

  // Target both CSVInput instances individually via template refs (#eventCsv, #taskCsv)
  private eventCsv = viewChild.required<CSVInputComponent>('eventCsv');
  private taskCsv = viewChild.required<CSVInputComponent>('taskCsv');

  hasUploadId = signal(false);

  form = new FormGroup({
    eventText: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    taskText: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    adjustToCurrentDate: new FormControl(false, { nonNullable: true }),
  });

  // Arrow function preserves 'this' AND keeps the exact same function reference for removal
  private handleStorageChange = (event: StorageEvent): void => {
    if (event.key === 'upload_id') {
      this.checkUploadId();
    }
  };

  constructor() {
    this.form.controls.adjustToCurrentDate.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => {
        console.log(`Adjust dates to current date: ${value}`);
      });
  }

  ngOnInit(): void {
    this.checkUploadId();
    window.addEventListener('storage', this.handleStorageChange);
  }

  ngOnDestroy(): void {
    window.removeEventListener('storage', this.handleStorageChange);
    localStorage.removeItem('upload_id');
  }

  get adjustToCurrentDate(): boolean {
    return this.form.controls.adjustToCurrentDate.value;
  }

  triggerUploadText(type: 'event' | 'task'): void {
    const control =
      type === 'event'
        ? this.form.controls.eventText
        : this.form.controls.taskText;

    // Trigger EN 301 549 aria-invalid error message if empty
    if (control.invalid) {
      control.markAsTouched();
      return;
    }

    const targetCsv = type === 'event' ? this.eventCsv() : this.taskCsv();
    targetCsv.uploadText(type, this.adjustToCurrentDate, control.value);
  }

  startScheduling(): void {
    this.scheduleService
      .startScheduling()
      .pipe(
        tap((response) => {
          console.log('Scheduling completed:', response);
          this.router.navigate(['/dashboard']);
        }),
        catchError((error) => {
          console.error('Scheduling error:', error);
          return throwError(() => error);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private checkUploadId(): void {
    const exists = !!localStorage.getItem('upload_id');
    this.hasUploadId.set(exists);

    if (exists) {
      this.form.controls.adjustToCurrentDate.disable({ emitEvent: false });
    } else {
      this.form.controls.adjustToCurrentDate.enable({ emitEvent: false });
    }
  }
}
