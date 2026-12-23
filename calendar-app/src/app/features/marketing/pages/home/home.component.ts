import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';

interface Feature {
  icon: string;
  title: string;
  description: string;
}

interface Testimonial {
  content: string;
  name: string;
  role: string;
  company: string;
  avatar: string;
}

interface Benefit {
  icon: string;
  title: string;
  description: string;
}

interface PricingHighlight {
  id: 'free' | 'pro' | 'team';
  name: string;
  priceLabel: string;
  billingNote?: string;
  description: string;
  highlighted?: boolean;
  badge?: string;
  ctaText: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent {
  private router = inject(Router);

  features: Feature[] = [
    {
      icon: 'auto_schedule',
      title: 'Intelligente Zeitplanung',
      description:
        'Automatische Aufgaben-Einteilung, die optimale Zeitfenster rund um deine bestehenden Termine findet.',
    },
    {
      icon: 'sync',
      title: 'Kalender-Integration',
      description:
        'Nahtlose Synchronisation mit Google Kalender, Outlook und weiteren Plattformen.',
    },
    {
      icon: 'groups',
      title: 'Team-Zusammenarbeit',
      description:
        'Koordiniere Termine, Verfügbarkeiten und Aufgaben mühelos im gesamten Team.',
    },
    {
      icon: 'analytics',
      title: 'Produktivitäts-Einblicke',
      description:
        'Behalte deine Fokuszeiten und erledigten Aufgaben jederzeit klar im Blick.',
    },
    {
      icon: 'notifications_active',
      title: 'Smarte Erinnerungen',
      description:
        'Rechtzeitige Benachrichtigungen und automatische Pufferzeiten vor und nach Terminen.',
    },
    {
      icon: 'security',
      title: 'Datenschutz & Sicherheit',
      description:
        'DSGVO-konforme Verarbeitung und verschlüsselte Übertragung deiner Kalenderdaten.',
    },
  ];

  pricingHighlights: PricingHighlight[] = [
    {
      id: 'free',
      name: 'Basis (Gratis)',
      priceLabel: '0 € / Monat',
      billingNote: 'Dauerhaft kostenlos',
      description:
        'Ideal zum Kennenlernen: 1 Kalender-Verbindung und bis zu 30 Aufgaben pro Monat.',
      ctaText: 'Kostenlos starten',
    },
    {
      id: 'pro',
      name: 'Pro',
      priceLabel: '7 € / Monat',
      billingNote: 'bei jährlicher Zahlung (84 € / Jahr) oder 9 € monatlich',
      description:
        'Unbegrenzte Kalender & Aufgaben, Smart Scheduling, Pufferzeiten und Routinen.',
      highlighted: true,
      badge: 'Am beliebtesten',
      ctaText: '14 Tage kostenlos testen',
    },
    {
      id: 'team',
      name: 'Team',
      priceLabel: '15 € / Monat',
      billingNote: 'pro Person jährlich (180 € / Jahr) oder 19 € monatlich',
      description:
        'Alle Pro-Funktionen plus gemeinsame Team-Kalender, Aufgabenzuweisung und zentrale Abrechnung.',
      ctaText: 'Team-Plan ansehen',
    },
  ];

  testimonials: Testimonial[] = [
    {
      content:
        'Dieses Tool spart unserem Team allein bei der Terminplanung über 10 Stunden pro Woche.',
      name: 'Sarah Chen',
      role: 'Operations Managerin',
      company: 'TechCorp',
      avatar: 'SC',
    },
    {
      content:
        'Als Berater ist Zeit mein wertvollstes Gut. Die automatische Aufgabenplanung optimiert meinen Tag perfekt.',
      name: 'Michael Rodriguez',
      role: 'Senior Consultant',
      company: 'StrategyPlus',
      avatar: 'MR',
    },
    {
      content:
        'Die automatische Einteilung von Fokuszeiten und Pufferzeiten ist ein echter Gewinn für unser Remote-Team.',
      name: 'Jessica Williams',
      role: 'Projektleiterin',
      company: 'RemoteFirst',
      avatar: 'JW',
    },
  ];

  benefits: Benefit[] = [
    {
      icon: 'schedule',
      title: '8+ Stunden pro Woche sparen',
      description:
        'Reduziere manuellen Planungsaufwand durch automatische Einordnung deiner Aufgaben.',
    },
    {
      icon: 'trending_up',
      title: 'Mehr Fokuszeit gewinnen',
      description:
        'Bündele zusammenhängende Arbeitsblöcke und minimiere ständige Kontextwechsel.',
    },
    {
      icon: 'event_available',
      title: 'Keine Engpässe mehr',
      description:
        'Automatische Pufferzeiten sorgen für realistische Tagespläne ohne Terminstress.',
    },
    {
      icon: 'hub',
      title: 'Flexibel mitwachsen',
      description:
        'Vom kostenlosen Einzel-Account bis zur kompletten Team-Koordination skalierbar.',
    },
  ];

  startFreeTrial(): void {
    this.router.navigate(['/auth/register'], {
      queryParams: {
        plan: 'pro',
        billing: 'yearly',
      },
    });
  }

  scrollToFeatures(): void {
    const featuresSection = document.getElementById('features');
    if (!featuresSection) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    featuresSection.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });

    // Fokus für Tastatur- und Screenreader-Nutzer auf den Zielbereich setzen (WCAG 2.4.3)
    featuresSection.focus({ preventScroll: true });
  }
}