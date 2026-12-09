import { mockup } from '../register.ts'

/*
  Preisaktion im Disc-Bereich (Daniel, 09.12.2026): Akiba Pass Shop, Banana Fish, Adventskalender-Türchen 8, Ende 08.12.2026 23:59
  (Anime2You 1082439, Eintrag in `data/aktionen.yaml`). Kein Ersatz: Nachher ist das echte Bauteil des Zweigs, Vorher der Stand von `main`.
  Zwei Zeitpunkte am Aktionstag (die Bühne kennt nur Zeiten eines Tages); dass der Bereich um 00:00 verschwindet, belegt `pipeline/check-preisaktion.ts`.
*/
mockup({
  name: 'preisaktion',
  titel: 'Preisaktion im Disc-Bereich – Akiba Pass Shop, Banana Fish',
  ausschnitt: 'detailpanel',
  faelle: ['banana-fish-disc'],
  zeiten: {
    '08.12. 18:00 Aktion läuft': '2026-12-08T18:00:00+01:00',
    '08.12. 23:59 letzte Minute': '2026-12-08T23:59:00+01:00',
  },
  varianten: {
    A: {
      ersatz: {},
      notiz: 'Eigener Bereich (Rahmen und Grund Warnung, Preisschild) über den Disc-Gruppen: Kopfzeile „Aktion bei Akiba Pass Shop bis 08.12. 23:59“, darunter was reduziert ist; die Vol.-1-Pillen tragen das Zeichen samt Hinweis und führen zum Shop (ohne ref=).',
    },
  },
})
