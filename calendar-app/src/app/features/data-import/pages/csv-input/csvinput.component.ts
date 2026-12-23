import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { environment } from '../../../../../environments/environment';
import { UploadService } from '../../services/upload.service';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-csvinput',
  standalone: true,
  imports: [MatProgressBarModule, MatIconModule, MatButtonModule],
  templateUrl: './csvinput.component.html',
  styleUrl: './csvinput.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CSVInputComponent {
  private uploadService = inject(UploadService);
  private destroyRef = inject(DestroyRef);

  uploadType = input<'event' | 'task'>('event');
  adjustToCurrentDate = input<boolean>(false);

  readonly requiredFileType = ['txt', 'csv'];

  fileName = signal<string | null>(null);
  currentUploadId = signal<string | null>(null);
  private progressMap = signal<Record<string, number>>({});

  uploadProgress = computed(() => {
    const id = this.currentUploadId();
    return id ? (this.progressMap()[id] ?? 0) : null;
  });

  onFileSelected(event: Event, type: 'event' | 'task' = this.uploadType()): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;

    this.executeUpload(type, file, file.name, this.adjustToCurrentDate());
    inputEl.value = ''; // Reset input so the same file can be re-selected if needed
  }

  uploadText(
    type: 'event' | 'task',
    adjustToCurrentDate: boolean = this.adjustToCurrentDate(),
    textContent: string = '',
  ): void {
    if (!textContent.trim()) return;

    const blob = new Blob([textContent], { type: 'text/plain' });
    this.executeUpload(type, blob, 'Text Input', adjustToCurrentDate);
  }

  cancelUpload(id: string): void {
    this.uploadService.cancelUpload(id);
    this.clearUploadState(id);
    localStorage.removeItem('upload_id');
  }

  reset(): void {
    this.fileName.set(null);
    this.progressMap.set({});
    this.currentUploadId.set(null);
    localStorage.removeItem('upload_id');
  }

  private executeUpload(
    type: 'event' | 'task',
    payload: Blob,
    displayName: string,
    adjustDate: boolean,
  ): void {
    this.fileName.set(displayName);

    const formData = new FormData();
    formData.append(
      `${type}_input`,
      payload,
      payload instanceof File ? payload.name : 'text_input.txt',
    );
    formData.append('adjustToCurrentDate', String(adjustDate));

    const uploadItem = this.uploadService.startUpload(
      formData,
      `${environment.apiUrl}/CSVInput`,
      type,
    );

    this.currentUploadId.set(uploadItem.id);

    uploadItem.progress$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((progress: number) => {
        if (progress >= 100) {
          this.clearUploadState(uploadItem.id);
        } else {
          this.progressMap.update((map) => ({ ...map, [uploadItem.id]: progress }));
        }
      });
  }

  private clearUploadState(id: string): void {
    this.progressMap.update(({ [id]: _, ...rest }) => rest);
    if (this.currentUploadId() === id) {
      this.currentUploadId.set(null);
    }
  }
}
