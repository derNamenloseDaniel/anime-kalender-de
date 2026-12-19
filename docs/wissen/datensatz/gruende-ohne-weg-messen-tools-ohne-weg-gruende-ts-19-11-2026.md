## Gründe ohne Weg messen: `tools/ohne-weg-gruende.ts` (19.11.2026)

Auftrag `gruende-ohne-weg-messen` (Hauptziel Volle Daten, F145: bis 25.11. hat jeder Titel einen Streaming-Weg oder einen belegten Grund). Das Werkzeug ruft `baueOhneWeg()` mit heutigem Datum auf `public/data` + `data/` auf (`ladeOhneWegEingabe()` in `bau/13-13-ohne-weg.ts`, dieselbe Eingabe wie der Bau) und liest nur.

```bash
npx tsx tools/ohne-weg-gruende.ts                    # Zahl je Grund, Summe, „offen“ nach Ursache, Bau-Logzeile
npx tsx tools/ohne-weg-gruende.ts --json             # dasselbe für Maschinen
npx tsx tools/ohne-weg-gruende.ts --grund nur-disc   # Kennung<TAB>Name; auch --grund offen/jw-mehrdeutig
npx tsx tools/ohne-weg-gruende.ts --heute 2026-11-19 # Stichtag festlegen
```

Gründe (`reason`, Regeln in `lib/ohne-weg.ts`): `angekuendigt` (Start in der Zukunft), `kein-dub` (Handbeleg „nur Originalton“), `nur-kauf` / `film-ohne-abo` / `abo-ohne-ton` (gültiger JustWatch-Befund), `abo-andere-staffel` (JustWatch führt das deutsche Abo an einer anderen Staffel als der des Titels, und ein Titel derselben Reihe trägt den Weg; `lib/ohne-weg-staffel.ts`, Staffelnummer aus `staffelDesTitels`; 19.11.2026 Chunibyo 14741 und Legend of the Galactic Heroes Second 100780, Summe 2, `offen` 58 → 56), `nur-disc` (Disc erschienen, JustWatch fand keinen Stream), `kein-angebot` (JustWatch fand den Titel nicht, frisch, kein Namensvetter), `offen` (kein Beleg).

Ursachen von `offen` (`lib/ohne-weg-offen.ts`, spiegelt die Reihenfolge von `grundVon`; nur Messung, der Bau liest sie nicht):

| Ursache | Bedeutung |
|---|---|
| `handbeleg-deutsch` | Handbeleg sagt deutsch, aber kein Stream-Weg im Bestand |
| `jw-kein-befund` | JustWatch-Eintrag fehlt ganz |
| `jw-kein-treffer` | `ohneTreffer`, jünger als 28 Tage, ohne erschienene Disc und **ohne gültigen Prüftag** (mit Prüftag ist es seit 19.11.2026 der Grund `kein-angebot`, nicht mehr `offen`; 19.11.2026: 326 → 0): kein Treffer der Namenssuche (auch mit `namenTreffer` ohne `gleicherName`: Suchrauschen, z. B. „Pale Cocoon“ → „Pale Rider“); für Titel mit Staffelzusatz („Staffel N“, „Teil N“, „Nth Season“) heißt das nicht „JustWatch führt ihn nicht“: DE führt nur das Franchise, seit 19.11.2026 fragt die Suche auch den Namen ohne Zusatz (`quellen.md`, Staffelname gegen Franchise); Reste wie JoJo Stone Ocean (Teilname ≠ Franchise-Name) bleiben hier |
| `jw-mehrdeutig` | `ohneTreffer` mit `namenTreffer.gleicherName` (gleichnamiger Kandidat mit anderer TMDB-Kennung, bewusst nicht zugeordnet); 19.11.2026: 10 von 117 Namenstreffern, die übrigen 107 sind Rauschen und zählen zu `jw-kein-treffer` bzw. `jw-abgelaufen` |
| `jw-fremd` | Treffer vorhanden, aber die `jwId` gehört auch einer zweiten TMDB-Reihe (`geteilteJwKennungen`) |
| `jw-verfehlt` | Befund trägt `verfehltAm`, auch zusammen mit `ohneTreffer` (seit 19.11.2026, passend zum Grund `offen`) |
| `jw-abgelaufen` | Befund (mit oder ohne Treffer) ist ≥ 28 Tage alt (`BEFUND_MAX_TAGE`): kommt mit dem JustWatch-Wochenlauf zurück |
| `jw-gilt-*` | Befund gilt, trägt aber keinen Grund: Abo mit deutschem Ton (ohne den Fall `abo-andere-staffel`, seit 19.11.2026 eigener Grund: 2 → 0), Abo ohne Tonangabe (Kino und Kauf zählen nicht mit), sonst |

Die Ursachen sind der Bau-Regel von Hand nachgebaut (Doppelpflege); `pipeline/check-ohne-weg-ursachen.ts` hält Grenztag (28/27 Tage), Reihenfolge und Randfälle fest und startet das Werkzeug als Prozess.

**Zahlen 19.11.2026:** Mit der `justwatch-audio.json` vom Bestandsbau 09:15 (Stand `7672309c`) liefert das Werkzeug exakt `public/data/ohne-weg.json` (1.057 Titel, `offen` 569, `nur-disc` 343, `nur-kauf` 76, `kein-dub` 42, `film-ohne-abo` 25, `abo-ohne-ton` 1, `angekuendigt` 1). Mit dem Lauf auf Abruf `data:justwatch` von 09:47 (`8a949295`) steht `offen` bei 418: Der Bau von 09:15 kannte diese Befunde noch nicht, der nächste Bestandsbau gleicht an. **Die Bau-Logzeile und das Werkzeug stimmen nur bei gleichem Stand der Eingabedateien überein.** Erst messen, dann die Frage „wie viele Titel fehlt ein Beleg“ beantworten: **Seit dem Grund `kein-angebot` (19.11.2026) trägt `offen` 90 statt 416 (gemessen mit `tools/ohne-weg-gruende.ts`, Summe 1.055 gleich); `jw-kein-treffer` gibt es unter `offen` nur noch bei kaputtem Prüftag; ohne Erneuerung der Befunde steigt `offen` mit `heute` 2026-11-23 auf 347, 2026-12-05 auf 497 (Grenze 600 bleibt).** Vorher war ein Großteil von `offen` `jw-kein-treffer` (326 von 416 am 19.11.2026, davon 107 mit Namenstreffer ohne `gleicherName`) und nur 10 `jw-mehrdeutig`: überwiegend schlicht kein Treffer, keine Zuordnungsfrage.
