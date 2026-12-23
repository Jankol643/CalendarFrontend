import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

export interface PricingPlan {
  id: 'free' | 'pro' | 'team';
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number; // Preis pro Monat bei jährlicher Zahlung
  highlighted?: boolean;
  badge?: string;
  features: string[];
  ctaText: string;
  ctaAriaLabel: string;
  // Platzhalter für spätere Stripe / LemonSqueezy Integration
  priceIdMonthly?: string;
  priceIdYearly?: string;
}

@Component({
  selector: 'app-pricing',
  standalone: true,
  imports: [],
  templateUrl: './pricing.component.html',
  styleUrl: './pricing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PricingComponent {
  private router = inject(Router);

  // Standard: Jährliche Abrechnung (20 % Rabatt)
  isYearly = signal<boolean>(true);
  statusMessage = signal<string | null>(null);

  plans: PricingPlan[] = [
    {
      id: 'free',
      name: 'Basis (Gratis)',
      description: 'Ideal zum Kennenlernen und für einfache Tagespläne.',
      monthlyPrice: 0,
      yearlyPrice: 0,
      features: [
        '1 Kalender-Verbindung (Google oder Outlook)',
        'Bis zu 30 Aufgaben pro Monat',
        'Manuelle Aufgaben-Planung rund um Termine',
        'Standard-Erinnerungen'
      ],
      ctaText: 'Kostenlos starten',
      ctaAriaLabel: 'Basis-Plan kostenlos starten'
    },
    {
      id: 'pro',
      name: 'Pro',
      description: 'Für alle, die ihren Tag vollautomatisch optimieren möchten.',
      monthlyPrice: 9,
      yearlyPrice: 7, // 84 € / Jahr
      highlighted: true,
      badge: 'Am beliebtesten',
      features: [
        'Unbegrenzte Kalender-Verbindungen',
        'Unbegrenzte Aufgaben',
        'Automatische Aufgaben-Einteilung (Smart Scheduling)',
        'Automatische Pufferzeiten vor und nach Terminen',
        'Wiederkehrende Aufgaben und Routinen'
      ],
      ctaText: '14 Tage kostenlos testen',
      ctaAriaLabel: 'Pro-Plan 14 Tage kostenlos testen',
      priceIdMonthly: 'price_PLACEHOLDER_PRO_MONTHLY',
      priceIdYearly: 'price_PLACEHOLDER_PRO_YEARLY'
    },
    {
      id: 'team',
      name: 'Team',
      description: 'Für Teams, die Termine und Aufgaben gemeinsam koordinieren.',
      monthlyPrice: 19,
      yearlyPrice: 15, // 180 € / Jahr pro Person
      features: [
        'Alle Funktionen aus dem Pro-Plan',
        'Gemeinsame Team-Kalender und Verfügbarkeiten',
        'Aufgaben an Teammitglieder zuweisen',
        'Zentrale Abrechnung und Benutzerverwaltung',
        'Priorisierter E-Mail-Support'
      ],
      ctaText: 'Team-Plan wählen',
      ctaAriaLabel: 'Team-Plan auswählen',
      priceIdMonthly: 'price_PLACEHOLDER_TEAM_MONTHLY',
      priceIdYearly: 'price_PLACEHOLDER_TEAM_YEARLY'
    }
  ];

  faqs = [
    {
      question: 'Kann ich mein Abo jederzeit kündigen?',
      answer: 'Ja. Du kannst deinen Tarif jederzeit mit einem Klick in den Einstellungen kündigen. Dein Zugang bleibt bis zum Ende des bereits bezahlten Zeitraums aktiv.'
    },
    {
      question: 'Was passiert nach der 14-tägigen Testphase?',
      answer: 'Wenn du dich nicht aktiv für ein kostenpflichtiges Abo entscheidest, wirst du automatisch und ohne Kosten auf den dauerhaften Gratis-Plan zurückgestuft. Deine Daten bleiben erhalten.'
    },
    {
      question: 'Welche Zahlungsmethoden werden akzeptiert?',
      answer: 'Sobald die Bezahlfunktion live ist, unterstützen wir gängige Kredit- und Debitkarten (Visa, Mastercard) sowie SEPA-Lastschrift.'
    }
  ];

  setBillingCycle(yearly: boolean): void {
    this.isYearly.set(yearly);
  }

  selectPlan(plan: PricingPlan): void {
    const billingCycle = this.isYearly() ? 'yearly' : 'monthly';

    if (plan.id === 'free') {
      this.router.navigate(['/auth/register'], {
        queryParams: { plan: 'free' }
      });
      return;
    }

    // VORBEREITUNG FÜR SPÄTERE LIVE-ANBINDUNG:
    // Aktuell wird der Nutzer mit dem vorausgewählten Plan zur Registrierung geleitet.
    // Später wird hier für eingeloggte Nutzer direkt die Stripe-Checkout-Session gestartet.
    const selectedPriceId = this.isYearly() ? plan.priceIdYearly : plan.priceIdMonthly;

    this.statusMessage.set(
      `Ausgewählt: ${plan.name} (${this.isYearly() ? 'Jährliche Abrechnung' : 'Monatliche Abrechnung'}). Weiterleitung zur Registrierung wird vorbereitet…`
    );

    setTimeout(() => {
      this.router.navigate(['/auth/register'], {
        queryParams: {
          plan: plan.id,
          billing: billingCycle,
          priceId: selectedPriceId
        }
      });
    }, 800);
  }
}
