# Daten-Detektiv: Deckung je Regel (N-594, 19.12.2026)

Teil von [daten-detektiv.md](daten-detektiv.md). Wer eine Regel anfasst oder eine Wache vergibt, liest hier zuerst, was schon trägt (N-593: DD-03 war als „ungedeckt“ vergeben, obwohl `check:tote-adressen` sie hart deckt).

**Arten der Deckung.** *Bau* = Invariante, der Bau bricht ab (`pipeline/lib/invarianten.ts` an Releases und Terminen, `pipeline/lib/invarianten-auslieferung.ts` an den geschriebenen Dateien; Gegenprobe `pipeline/check-invarianten.ts`). *Bestand* = harte Prüfung am gebauten Bestand, Glied von `check:bestand` (`tools/check-bestand-liste.txt`, `check:tote-adressen` in `package.json`). *Wache* = die Wochenwache (`WEICHE_REGELN` in `tools/daten-detektiv/wache.ts`, Bekannt-Liste `data/detektiv-bekannt.json`) meldet neue Funde.

| Regel | Deckung | Datei der Bestandsprüfung |
|---|---|---|
| DD-01, DD-13, DD-14, DD-21, DD-23 | Bau | `invarianten.ts` |
| DD-06, DD-15 | Bau | `invarianten-auslieferung.ts` |
| DD-02 | Wache, Bestand | `check-release-folgen-bestand.ts` |
| DD-03 | Wache, Bestand | `check-tote-adressen.ts` (Glied von `check:bestand`) |
| DD-07 | Wache, Bestand | `check-doppelte-werke-bestand.ts` |
| DD-08 | Wache, Bestand | `check-jw-ton-ohne-weg-bestand.ts` |
| DD-10 | Wache, Bestand | `check-lebenszeichen-bestand.ts` |
| DD-11 | Wache, Bestand | `check-premiere-erstausgabe-bestand.ts` |
| DD-12 | Wache, Bestand | `check-dub-widerspruch-bestand.ts` |
| DD-16 | Wache, Bestand | `check-disc-ohne-produktseite-bestand.ts` |
| DD-17 | Wache, Bestand | `check-news-verweise-bestand.ts` |
| DD-19 | Wache, Bestand | `check-termin-ohne-weg-bestand.ts` |
| DD-20 | Wache, Bestand | `check-ankuendigung-frische-bestand.ts` |
| DD-18 | Bestand: Bereiche über der Folgenzahl, `sharedWith` (seit 20.12.2026, N-845; der weiche Teil des Detektivs zählt seit N-847 wie die harte Prüfung nur den Hauptbestand und nur Wege mit Adresse, vorher 51 Fehlfunde: 43 Toggle, 8 leere Adressen); `entferntAm` ist Vermerk, kein Fehler | `check-bereich-folgenzahl-bestand.ts`, `check-geteilt-vermerk-bestand.ts` |
| DD-24 | Wache, Bestand (Ratsche, Handbelege) | `check-ohne-jeden-beleg-bestand.ts`, `check-detektiv-handbeleg-bestand.ts` |
| DD-05 | Warnung für Titel ohne Cover, nicht für „Zweitquelle kennt eines“ | `check-cover-luecken-bestand.ts` |
| DD-04, DD-09, DD-22, DD-25 | keine (Kennzahlen, `daten-detektiv/betrieb-umgesetzt-08-10-2026-pr-funde-des-daten-detektivs.md` „Nicht laufen lassen“) | — |

Alle Prüfdateien liegen unter `pipeline/`.

**Text-Aufbau (N-594).** Kopf (Kennung, Name, Folge, Nenner am leeren Bestand, Reihenfolge der drei Sammlungen) und Meldungstext je Regel prüfen `tools/daten-detektiv-regel-kopf.test.mjs` und `tools/daten-detektiv-regel-texte.test.mjs` mit je zwei Treffern und zwei Nicht-Treffern; die Mutationsliste `tools/mutationen/dd-regeltexte.json` hält die Mutanten fest, die vorher überlebten. DD-24 ist ausgenommen (eigener Auftrag, Wache von DD-24). Fünf Mutanten sind äquivalent (toter Rückfallwert oder Sortierung, die die Reihenfolge ganzzahliger Objektschlüssel nicht ändert) und stehen nicht in der Liste: Zeilen 53, 65 und 102 in `regeln-termine.ts`, Zeilen 57 und 73 in `regeln-titel.ts` (die sechste, `?? 1` an der Nutzerzahl, entfiel mit der Umstellung von DD-18 auf `geteiltVermerkAbweichungen`).

Wochenwache 19.12.2026 (Zahlen je Regel, Verbleib, offene Disc-Liste in `--wache`): [daten-detektiv-wache-2026-12-19.md](daten-detektiv-wache-2026-12-19.md).
