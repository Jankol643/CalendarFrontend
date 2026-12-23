import { Routes } from '@angular/router';
import { authGuard } from './core/auth/guards/auth.guard';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import { WorkspaceLayoutComponent } from './layouts/workspace-layout/workspace-layout.component';

export const routes: Routes = [
    // =========================================================================
    // 1. ÖFFENTLICHE WEBSITE & AUTHENTIFIZIERUNG (PublicLayoutComponent)
    // =========================================================================
    {
        path: '',
        component: PublicLayoutComponent,
        children: [
            { path: '', redirectTo: 'home', pathMatch: 'full' },
            {
                path: 'home',
                loadComponent: () =>
                    import('./features/marketing/pages/home/home.component').then((m) => m.HomeComponent),
                title: 'Startseite',
                data: { showInNav: true, navLabel: 'Startseite', navOrder: 1 }
            },
            {
                path: 'about',
                loadComponent: () =>
                    import('./features/marketing/pages/about/about.component').then((m) => m.AboutComponent),
                title: 'Funktionen',
                data: { showInNav: true, navLabel: 'Funktionen', navOrder: 2 }
            },
            {
                path: 'pricing',
                loadComponent: () =>
                    import('./features/marketing/pages/pricing/pricing.component').then((m) => m.PricingComponent),
                title: 'Preise',
                data: { showInNav: true, navLabel: 'Preise', navOrder: 3 }
            },
            {
                path: 'auth',
                children: [
                    { path: '', redirectTo: 'login', pathMatch: 'full' },
                    {
                        path: 'login',
                        loadComponent: () =>
                            import('./features/auth/pages/login/login.component').then((m) => m.LoginComponent),
                        title: 'Anmelden'
                    },
                    {
                        path: 'register',
                        loadComponent: () =>
                            import('./features/auth/pages/registration/registration.component').then((m) => m.RegistrationComponent),
                        title: 'Registrieren'
                    },
                    {
                        path: 'verify-email',
                        loadComponent: () =>
                            import('./features/auth/pages/verify-email/auth-verify-email.component').then((m) => m.AuthVerifyEmailComponent),
                        title: 'E-Mail bestätigen'
                    }
                ]
            }
        ]
    },

    // =========================================================================
    // 2. EINGELOGGTER ARBEITSBEREICH (WorkspaceLayoutComponent)
    // =========================================================================
    {
        path: 'app',
        component: WorkspaceLayoutComponent,
        canActivate: [authGuard],
        children: [
            { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
            {
                path: 'dashboard',
                loadComponent: () =>
                    import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
                title: 'Übersicht'
            },
            {
                path: 'calendar',
                children: [
                    {
                        path: '',
                        loadComponent: () =>
                            import('./features/calendar/pages/calendar-view/calendar.component').then((m) => m.CalendarComponent),
                        title: 'Kalender'
                    },
                    {
                        path: 'event/new',
                        loadComponent: () =>
                            import('./features/calendar/components/event-form/event-form.component').then((m) => m.EventFormComponent),
                        title: 'Neuer Termin'
                    },
                    {
                        path: 'event/:id',
                        loadComponent: () =>
                            import('./features/calendar/components/event-detail/event-detail.component').then((m) => m.EventDetailComponent),
                        title: 'Termindetails'
                    },
                    {
                        path: 'event/:id/edit',
                        loadComponent: () =>
                            import('./features/calendar/components/calendar-item-edit/calendar-item-edit.component').then((m) => m.CalendarItemEditComponent),
                        title: 'Termin bearbeiten'
                    }
                ]
            },
            {
                path: 'tasks',
                children: [
                    {
                        path: '',
                        loadComponent: () =>
                            import('./features/tasks/pages/task-list/tasks.component').then((m) => m.TasksComponent),
                        title: 'Aufgaben'
                    },
                    {
                        path: ':id',
                        loadComponent: () =>
                            import('./features/tasks/components/task-detail/task-detail.component').then((m) => m.TaskDetailComponent),
                        title: 'Aufgabendetails'
                    }
                ]
            },
            {
                path: 'import',
                children: [
                    { path: '', redirectTo: 'upload', pathMatch: 'full' },
                    {
                        path: 'upload',
                        loadComponent: () =>
                            import('./features/data-import/pages/upload/upload.component').then((m) => m.UploadComponent),
                        title: 'Daten hochladen'
                    },
                    {
                        path: 'csv',
                        loadComponent: () =>
                            import('./features/data-import/pages/csv-input/csvinput.component').then((m) => m.CSVInputComponent),
                        title: 'CSV-Import'
                    }
                ]
            },
            {
                path: 'settings',
                loadComponent: () =>
                    import('./features/settings/settings.component').then((m) => m.SettingsComponent),
                title: 'Einstellungen'
            }
        ]
    },

    // =========================================================================
    // 3. ABWÄRTSKOMPATIBLE WEITERLEITUNGEN
    // =========================================================================
    { path: 'login', redirectTo: 'auth/login', pathMatch: 'full' },
    { path: 'register', redirectTo: 'auth/register', pathMatch: 'full' },
    { path: 'verify-email', redirectTo: 'auth/verify-email', pathMatch: 'full' },
    { path: 'dashboard', redirectTo: 'app/dashboard', pathMatch: 'full' },
    { path: 'tasks', redirectTo: 'app/tasks', pathMatch: 'full' },
    { path: 'upload', redirectTo: 'app/import/upload', pathMatch: 'full' },
    { path: 'event/:id/edit', redirectTo: 'app/calendar/event/:id/edit', pathMatch: 'full' },

    // 4. Fallback
    { path: '**', redirectTo: 'home' }
];
