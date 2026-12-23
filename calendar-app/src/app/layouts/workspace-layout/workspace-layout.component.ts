import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { RouterOutlet } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { map } from 'rxjs';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { TopBarComponent } from './components/top-bar/top-bar.component';

@Component({
  selector: 'app-workspace-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, MatSidenavModule, SidebarComponent, TopBarComponent],
  template: `
    <mat-sidenav-container class="workspace-shell">
      <mat-sidenav
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="isSidebarOpen()"
        (openedChange)="manualToggle.set($event)"
      >
        <app-sidebar />
      </mat-sidenav>

      <mat-sidenav-content class="workspace-main">
        <app-top-bar (toggleSidebar)="toggleSidebar()" />
        <main class="workspace-content">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .workspace-shell {
      height: 100vh;
    }
    .workspace-main {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    .workspace-content {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }
  `]
})
export class WorkspaceLayoutComponent {
  private breakpointObserver = inject(BreakpointObserver);

  isMobile = toSignal(
    this.breakpointObserver
      .observe('(max-width: 974px)')
      .pipe(map(res => res.matches)),
    { initialValue: false }
  );

  // Muss public/protected sein, damit das Template darauf zugreifen kann
  protected manualToggle = signal<boolean | null>(null);
  isSidebarOpen = computed(() => this.manualToggle() ?? !this.isMobile());

  toggleSidebar(): void {
    this.manualToggle.set(!this.isSidebarOpen());
  }
}
