import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { retry, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ExportService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly apiUrl = environment.apiUrl;

  exportCalendarCsv(): Observable<Blob> {
    return this.http
      .get(`${this.apiUrl}/export`, { responseType: 'blob' })
      .pipe(
        retry(2),
        tap((blob) => this.triggerBrowserDownload(blob, 'kalender-export.csv'))
      );
  }

  private triggerBrowserDownload(blob: Blob, filename: string): void {
    const windowRef = this.document.defaultView;
    if (!windowRef) return;

    const url = windowRef.URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    windowRef.URL.revokeObjectURL(url);
  }
}
