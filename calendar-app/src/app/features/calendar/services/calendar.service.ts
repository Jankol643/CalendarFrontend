import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '@env/environment';
import { ErrorHandlerService } from '@core/services/error-handler.service';

export interface Calendar {
  id: number;
  user_id: number;
  name: string;
  description?: string | null;
  color: string;
  timezone: string;
  is_primary: boolean;
  is_visible: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface CreateCalendarPayload {
  name: string;
  description?: string | null;
  color: string;
  timezone?: string;
  is_visible?: boolean;
}

export type UpdateCalendarPayload = Partial<CreateCalendarPayload>;

@Injectable({
  providedIn: 'root',
})
export class CalendarService {
  private readonly http = inject(HttpClient);
  private readonly errorHandlerService = inject(ErrorHandlerService);
  private readonly baseEndpoint = `${environment.apiUrl}/calendars`;

  private readonly calendarsSubject = new BehaviorSubject<Calendar[]>([]);
  private hasLoaded = false;

  /** Shared reactive stream of the current user's calendars */
  readonly calendars$ = this.calendarsSubject.asObservable();

  /** Synchronous snapshot of currently cached calendars */
  get currentCalendars(): Calendar[] {
    return this.calendarsSubject.getValue();
  }

  /** Ensures calendars are loaded at least once without duplicate network calls */
  ensureCalendarsLoaded(): Observable<Calendar[]> {
    if (this.hasLoaded && this.currentCalendars.length > 0) {
      return of(this.currentCalendars);
    }
    return this.getCalendarsByUser();
  }

  getCalendarsByUser(): Observable<Calendar[]> {
    return this.http.get<ApiResponse<Calendar[]> | Calendar[]>(this.baseEndpoint).pipe(
      map((res) => (Array.isArray(res) ? res : res?.data ?? [])),
      tap((calendars) => {
        this.hasLoaded = true;
        this.calendarsSubject.next(calendars);
      }),
      catchError((err) => this.errorHandlerService.handleError(err))
    );
  }

  createCalendar(payload: CreateCalendarPayload): Observable<Calendar> {
    return this.http.post<ApiResponse<Calendar> | Calendar>(this.baseEndpoint, payload).pipe(
      map((res) => ('data' in res ? res.data : res)),
      tap((created) => {
        const normalized: Calendar = {
          ...created,
          color: created.color || payload.color,
          is_visible: created.is_visible ?? true,
        };
        this.calendarsSubject.next([...this.currentCalendars, normalized]);
      }),
      catchError((err) => this.errorHandlerService.handleError(err))
    );
  }

  getCalendarById(id: number): Observable<Calendar> {
    return this.http.get<ApiResponse<Calendar> | Calendar>(`${this.baseEndpoint}/${id}`).pipe(
      map((res) => ('data' in res ? res.data : res)),
      catchError((err) => this.errorHandlerService.handleError(err))
    );
  }

  updateCalendar(id: number, payload: UpdateCalendarPayload): Observable<Calendar> {
    return this.http.put<ApiResponse<Calendar> | Calendar>(`${this.baseEndpoint}/${id}`, payload).pipe(
      map((res) => ('data' in res ? res.data : res)),
      tap((updated) => {
        const nextList = this.currentCalendars.map((cal) =>
          cal.id === id ? { ...cal, ...updated } : cal
        );
        this.calendarsSubject.next(nextList);
      }),
      catchError((err) => this.errorHandlerService.handleError(err))
    );
  }

  deleteCalendar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseEndpoint}/${id}`).pipe(
      tap(() => {
        this.calendarsSubject.next(this.currentCalendars.filter((cal) => cal.id !== id));
      }),
      catchError((err) => this.errorHandlerService.handleError(err))
    );
  }

  /** Clear cached state on logout */
  clearCache(): void {
    this.hasLoaded = false;
    this.calendarsSubject.next([]);
  }
}
