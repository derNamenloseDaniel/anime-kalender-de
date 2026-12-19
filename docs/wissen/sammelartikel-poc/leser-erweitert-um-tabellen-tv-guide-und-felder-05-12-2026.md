## Leser erweitert um Tabellen, TV-Guide und Felder (05.12.2026, Scheibe 2 von „Anime2You automatisch lesen“)

Weiter Vorschlagsmodus, nichts geht in den Bau. Der Leser (`lib/aussagen-anime2you.ts`, neu `lib/aussagen-tabellen.ts`) liest zusätzlich:

- **Felder:** `Sendezeit:` (Aussage `tv`, Sender aus der Überschrift), `Verfügbar ab:`, `Verfügbar bis:` (`bis`), Doppelzeit
  „16:00 Uhr (OmU) und 17:00 Uhr (Dub)“ (`zeit` = Dub, `zeitOmu`; eine einzelne OmU-Zeit ist nie `zeit`), `Stream: Pluto TV`
  (`plutotv`). Anbieter ohne `PlatformId` („JustWatch TV“) stehen wörtlich in `anbieterText`.
- **Disc-Tabelle** „Titel Termin Format“ (Art `disc`) und **Verschiebungsliste** „Titel Alt Neu“ (Art `disc-verschoben`, `datum` = neu,
  `altDatum`), Verlag aus dem Kopf davor. Nur ein Jahr („2026 2027“) ergibt keinen Tag. Ein Tag ohne Jahr im Text, der mehr als
  60 Tage vor dem Artikel läge, bleibt ohne Tag (Jahresprobe); sind beide Jahre ergänzt und „neu“ liegt vor „alt“, bleibt auch das ohne Tag.
  Sprache steht nie in der Tabelle: `deutsch: unklar`.
- **TV-Guide-Zeile** `Sender · Folge a-b · Wochentag um|ab HH:MM Uhr` unter der Titelzeile (Art `tv`). Der Tag kommt aus „KW 44/2026“ der
  Überschrift plus Wochentag und trägt `datumBedeutung: abgeleitet-kw` (Konfidenz höchstens 0,8). „(OmU)“ im Titel = `deutsch: nein`,
  sonst `unklar`. Tagesbereiche („Montag bis Donnerstag“, „… und Freitag“, „täglich“) liest er nicht, er zählt sie.
- **Bestand:** Disc und TV bekommen den Status `nicht-abgeglichen` (kein „neu“, solange kein Abgleich besteht).
- **Zähler:** Jede Auslassung steht mit Grund in `aussagen.json` unter `verworfen` und im Lauf-Protokoll („Nicht übernommen“): `disc-zeile-unlesbar`,
  `disc-jahr-unsicher`, `tv-zeile-unlesbar`, `tv-zeile-ohne-titel`, `tv-ohne-kalenderwoche`, `stream-anbieter-ohne-plattform`,
  `block-feld-nicht-gelesen`, `artikel-abgang-uebersprungen` u. a. (alle Gründe: Tests `pipeline/check-sammelartikel-tabellen.ts`).
- **Grenze:** Wie die Tabellenzellen im echten WordPress-HTML stehen, ist von hier nicht prüfbar (anime2you.de ist aus der Cloud gesperrt):
  Der Leser nimmt eine Zeile „Titel 05.02. Blu-ray“ (so liegen die Volltexte im Repo) oder je drei Zeilen unter dem Kopf „Titel“ / „Termin“ / „Format“.
  Der erste Tageslauf nach dem Merge zeigt es an `verworfen` (viele `disc-zeile-unlesbar` oder `tabelle-ohne-verlagskopf` = andere Zellform).
