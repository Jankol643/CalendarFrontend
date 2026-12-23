import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, EMPTY, tap } from 'rxjs';
import { environment } from '@env/environment';
import { TaskModel } from '@core/models/models';

@Injectable({
  providedIn: 'root'
})
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly baseEndpoint = `${environment.apiUrl}/calendars`;

  private deletedTask: { task: TaskModel; calendarId: number } | null = null;

  private readonly taskDeletedSubject = new Subject<number>();
  private readonly tasksChangedSubject = new Subject<number[]>();

  public readonly taskDeleted$ = this.taskDeletedSubject.asObservable();
  public readonly tasksChanged$ = this.tasksChangedSubject.asObservable();

  getTasks(calendarId: number): Observable<TaskModel[]> {
    return this.http.get<TaskModel[]>(`${this.baseEndpoint}/${calendarId}/tasks`);
  }

  getTaskById(calendarId: number, id: number): Observable<TaskModel> {
    return this.http.get<TaskModel>(`${this.baseEndpoint}/${calendarId}/tasks/${id}`);
  }

  createTask(calendarId: number, task: Partial<TaskModel>): Observable<TaskModel> {
    return this.http.post<TaskModel>(`${this.baseEndpoint}/${calendarId}/tasks`, task).pipe(
      tap(() => this.notifyTasksChanged([calendarId]))
    );
  }

  updateTask(calendarId: number, id: number, task: Partial<TaskModel>): Observable<TaskModel> {
    return this.http.put<TaskModel>(`${this.baseEndpoint}/${calendarId}/tasks/${id}`, task).pipe(
      tap(() => this.notifyTasksChanged([calendarId]))
    );
  }

  deleteTask(calendarId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseEndpoint}/${calendarId}/tasks/${id}`).pipe(
      tap(() => {
        this.taskDeletedSubject.next(id);
        this.notifyTasksChanged([calendarId]);
      })
    );
  }

  public notifyTasksChanged(calendarIds: number[]): void {
    this.tasksChangedSubject.next(calendarIds);
  }

  public storeDeletedTask(task: TaskModel, calendarId: number): void {
    this.deletedTask = { task, calendarId };
  }

  public undoDelete(): Observable<TaskModel> {
    if (!this.deletedTask) {
      return EMPTY;
    }

    const { task, calendarId } = this.deletedTask;
    this.deletedTask = null;

    return this.http.post<TaskModel>(`${this.baseEndpoint}/${calendarId}/tasks`, task).pipe(
      tap(() => this.notifyTasksChanged([calendarId]))
    );
  }
}
