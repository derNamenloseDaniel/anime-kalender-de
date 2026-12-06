import { mockup } from '../register.ts'

/**
 * Start bei offener Fassung, Titel nur im Katalog (Daniel, 06.12.2026, ak 26491): Der Kasten nennt „Netflix ab 25.06.2027 · deutsche
 * Fassung noch offen“ samt Quellenlink, die News-Abschnitte des Panels zeigen die Meldung. Vorher = Stand der Basis (Zeile „Netflix · Synchro offen“
 * ohne Datum und Quelle, keine Meldung); beide Bilder entstehen aus zwei Bühnen-Bauten desselben Falls (`BUEHNE_DIST`).
 */
mockup({
  name: 'ankuendigung-katalogtitel',
  titel: 'Start ohne deutsche Fassung: Datum und Quelle im Panel, Meldung bei belegter Reihe',
  ausschnitt: 'detailpanel',
  faelle: ['jojo-sbr-4-6'],
  zeiten: { 'Sonntag 06.12.2026': '2026-12-06T10:00:00+01:00' },
  varianten: {
    A: {
      ersatz: {},
      notiz: 'Gebaut: das echte Panel. Netflix-Start 25.06.2027 mit Quelle (Tudum, Stand 04.12.2026); die Vorstaffel lief bei Netflix auf Deutsch (Beleg 25.09.2026), deshalb „deutsche Synchro erwartet“ samt Grund und die Meldung in den News.',
    },
  },
})
