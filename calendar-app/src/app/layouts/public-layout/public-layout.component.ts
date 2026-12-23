import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/public-navbar/navbar.component';

@Component({
    selector: 'app-public-layout',
    standalone: true,
    imports: [RouterOutlet, NavbarComponent],
    template: `
    <div class="public-shell">
      <app-navbar />
      <main class="public-content">
        <router-outlet />
      </main>
    </div>
  `,
    styles: [`
    .public-shell {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }
    .public-content {
      flex: 1;
    }
  `]
})
export class PublicLayoutComponent { }
