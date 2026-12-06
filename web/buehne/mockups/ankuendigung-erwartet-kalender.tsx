import { ALLE } from '../faelle.ts'
import { mockup } from '../register.ts'

/**
 * Synchro erwartet im Kalender (Daniel, 06.12.2026, ak 26491): Die Vorstaffel lief bei Netflix auf Deutsch, die Staffel 4–6 startet dort am 25.06.2027.
 * Der Starttag steht als Termin im Wochenkalender, gekennzeichnet „Synchro erwartet“ (Tooltip erklärt). Vorher = Stand der Basis (kein Termin).
 * Gezeigt wird Freitag, 25.06.2027; das Panel dazu zeigt das Mockup `ankuendigung-katalogtitel`.
 */
mockup({
  name: 'ankuendigung-erwartet-kalender',
  titel: 'Synchro erwartet: Starttag im Wochenkalender',
  ausschnitt: 'ganz',
  faelle: [ALLE],
  zeiten: { 'Freitag 25.06.2027': '2027-06-25T10:00:00+02:00' },
  varianten: {
    A: {
      ersatz: {},
      notiz: 'Gebaut: die echte Woche. Der Termin am 25.06.2027 trägt die Marke „Synchro erwartet“; belegt ist der Start bei Netflix, nicht die deutsche Fassung.',
    },
  },
})
