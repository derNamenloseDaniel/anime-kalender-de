<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 5 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
- **Was auf der Titelseite läuft, ist nicht die Serie.** Der Player führt dort eine Sitzung
  namens `motion-billboard-…` — die Vorschau des Hero-Elements der **Startseite**, die hinter
  dem Titel-Overlay weiterläuft. Für „Pokémon Sonne & Mond", eine Reihe ohne eine einzige
  abrufbare Folge, meldete sie 18 Sprachen samt Deutsch: die des Films im Hintergrund
  (`movieId 82819831` gegen Reihe `80186475`). Die Erweiterung verwirft Sitzungen mit
  `motion-billboard`, `trailer` oder `preview` im Namen und liest nur auf `/watch/`.
- **Ein Fehlercode ist keine Auskunft — bei YouTube kostete das neun Preisangaben.** Neun
  Verweise antworten bei oEmbed mit HTTP 401. Der Lauf legte das als „kostenpflichtig" ab, und
  weil `zugangsart()` das Feld nie las, standen sie als **kostenlos** im Kalender: „Your Name",
  „FF7 Advent Children", „Fireworks". Beim Nachmessen an den Videoseiten (24.08.2026) stellte
  sich heraus, dass auch die Ablage falsch war — **sechs** der neun tragen eine `offerId`, also
  ein echtes Kaufangebot, drei nicht. Der 401 hat mehrere Ursachen (Kaufangebot,
  Altersfreigabe, Einbettungssperre), und oEmbed nennt keine davon.

  Zwei Folgen, und die zweite war der eigentliche Fund:

  - **Belegt wird der Kauf über `offerId`**, nicht über den Fehlercode. Sein Fehlen ist
    Schweigen. Zwei Zusicherungen in `check:zugangsart` halten beide Richtungen fest.
  - **Der Videotitel nennt die Fassung, wenn niemand ihn liest.** Zwei der drei heißen „Tokyo
    Ghoul, 2. Staffel, 1. Episode, **OmU**" und „My Hero Academia, Episode 01, **OmU**" —
    Untertitel statt Synchro, also genau die Trennlinie dieses Projekts, ausgesprochen vom
    Uploader selbst. `pipeline/lib/titel-muster.mjs` erkennt sie, ebenso eine fremde
    Synchronfassung („English Dub"). Ein `dub: false` folgt daraus **nicht** von selbst; die
    Fälle stehen ganz oben in `daniel-zum-abarbeiten/listen/09-youtube-liste.md`.

  **Beim Preis wiegt ein Irrtum schwerer als beim Termin.** Wer „kostenlos" liest und an einer
  Kasse landet, ist schlechter dran als jemand, der gar keine Auskunft bekommen hätte.

- **Aus dem Fragezeichen wird ein Häkchen nur durch Nachsehen.** Geprüfte Fälle stehen in
  `data/dub-confirmed.yaml`, mit Datum. `dub: false` ist genauso wertvoll wie `true`.
- **Was ein Mensch geprüft hat, schlägt jede Ableitung** — der Eintrag gilt auch gegen ein
  automatisch gesetztes `true`.
- **Und gegen jede Ergänzung: ein Titel ohne Verweis ist nicht dasselbe wie ein Titel ohne
  geprüften Verweis.** Der Schutz in `build.ts` bestand bis zum 25.08.2026 nur aus drei
  `if (stream.dub !== undefined) continue` — der schützt einen **vorhandenen** Verweis vor
  Überschreibung. Eine Ergänzung, die einen entfernten Verweis neu **anlegt**, läuft daran
  vorbei: Dort gibt es kein `stream`, dessen `dub` man prüfen könnte.

  Genau das ist passiert. Ein Lauf gab 14 Titeln ohne Weg einen Verweis, weil TMDB einen
  Anbieter nannte und das MOTN-Archiv eine Adresse dazu hatte. Fünf davon hatten ihren Verweis
  aus gutem Grund nicht — Daniel hatte sie geprüft und als „ohne deutsche Tonspur" oder „nicht
  verfügbar" eingetragen, woraufhin der Bau sie entfernt. „Kino's Journey" auf Netflix etwa,
  geprüft am 22.08.2026: Folgen 1 bis 13 ohne deutschen Ton.

  **Ein fehlender Verweis ist deshalb selbst eine Angabe**, und `data/dub-confirmed.yaml` ist
  der Ort, an dem steht, ob er fehlt, weil niemand nachgesehen hat, oder weil jemand
  nachgesehen hat. Wer etwas hinzufügt, fragt die Datei genauso wie jemand, der etwas ändert.

  Gefangen hat es `check:handbelege`; der Deploy wurde rot, bevor etwas ausgeliefert war. Das
  ist die Prüfung, die genau dafür gebaut ist — und der Beleg, dass eine Zusicherung mehr wert
  ist als der Vorsatz, an die Regel zu denken.
- **Nie raten, auch nicht bei starken Indizien.** Eine YouTube-Playlist des deutschen
  Crunchyroll-Kanals ist ein Hinweis, kein Beleg; dieselbe Playlist enthält auch untertitelte
  Folgen.
- `npm run data:dub-checks` erzeugt aus dem aktuellen Stand die Arbeitsliste
  `daniel-zum-abarbeiten/listen/07-alle-anbieter.md` — nach hinten sortiert von heute, ohne Künftiges (das kann niemand
  nachsehen) und ohne bereits Geprüftes. Eine Zeile ist eine **Reihe auf einem Anbieter**: Wer
  den Verweis öffnet, sieht dort in aller Regel alle Staffeln auf einmal.

**Kurzschrift für Daniels Antworten** (12.08.2026) — sie steht auch im Kopf der Liste:
