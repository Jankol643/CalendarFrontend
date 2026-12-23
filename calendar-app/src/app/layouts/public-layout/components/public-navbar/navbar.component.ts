import { Component, ChangeDetectionStrategy, inject, signal, HostListener } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

export interface NavItem {
  path: string;
  label: string;
  order: number;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush, // Performanter als Eager
})
export class NavbarComponent {
  private router = inject(Router);

  isMenuOpen = signal<boolean>(false);
  navItems = signal<NavItem[]>([]);

  constructor() {
    this.loadDynamicRoutes();
  }

  private loadDynamicRoutes(): void {
    // Sucht den Public-Layout-Zweig in app.routes.ts
    const publicRoot = this.router.config.find((r) => r.path === '' && r.children);
    if (!publicRoot?.children) return;

    const items: NavItem[] = publicRoot.children
      .filter((route) => route.data?.['showInNav'] === true && route.path)
      .map((route) => ({
        path: `/${route.path}`,
        label: route.data?.['navLabel'] || (typeof route.title === 'string' ? route.title : route.path!),
        order: route.data?.['navOrder'] ?? 99,
      }))
      .sort((a, b) => a.order - b.order);

    this.navItems.set(items);
  }

  toggleMenu(): void {
    this.isMenuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.isMenuOpen.set(false);
  }

  // EN 301 549 / WCAG 2.1.1: Mobile Menü muss per Escape-Taste schließbar sein
  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isMenuOpen()) {
      this.closeMenu();
    }
  }
}
