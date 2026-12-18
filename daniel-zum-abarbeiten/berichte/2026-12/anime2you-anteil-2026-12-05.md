# Anime2You: Claude-Anteil vorher/nachher (Stand 05.12.2026)

**Urteil: Nachbau nötig – der Router ist nie scharf geschaltet worden.** Seit dem Merge von #3102 (B) liest Claude weiter jeden Anime2You-Artikel; die Regel erspart ihm bisher keinen einzigen (0 von 253 protokollierten Artikeln, auch nicht im Schattenmodus „würde ersparen“).

## Mergedaten (REST `gh api repos/.../pulls/<n>`, `merged_at`; `gh pr view` scheitert in Cloud-Sitzungen an GraphQL)

| PR | Teil | gemergt (UTC) | Basis |
|---|---|---|---|
| 3102 | B Schattenlauf der Regel | 07.11.2026 20:55 | main |
| 3119 | C Artikel-Router (Schalter aus) | 09.11.2026 11:21 | main |
| 3128 | D Episoden-/Simulcast-Blöcke an Claude | 09.11.2026 16:27 | main |

Vorher-Fenster: zwei Wochen vor dem ersten Merge = 24.10.–06.11.2026. Nachher: 08.11.–05.12.2026 (Sa, KW 49 unvollständig).

## Wo die Entscheidung fällt

- `pipeline/anime2you-router.ts` + `pipeline/lib/anime2you-router-lauf.ts` im Schritt „Artikel-Router“ von `.github/workflows/claude-anime2you-extraktion.yml`. Scharf nur mit Repository-Variable `ANIME2YOU_ROUTER_SCHARF=ja` (Workflow: `ROUTER_SCHARF: ${{ vars.… }}`); sonst Schatten, `claude=<alle Artikel>`.
- **Gezählt wird es:** `data/proposals/anime2you-schatten.json` führt je Lauf `am`, `artikel` und (ab 09.11.) `router {scharf, artikel, erspart, stichprobe, rest}`. Dazu Zeile `Router (…)` im Laufprotokoll/Step Summary.
- Gelesene Artikel insgesamt: `data/proposals/anime2you-extraktion.json` → `gelesen` (je Artikel `am`; Vermerk `durch: regel` für Regel-Artikel).

## Tabelle je Woche

Nachher-Spalten aus `anime2you-schatten.json` (Läufe). „Gelesen (Gesamt)“ aus `extraktion.json` (jede Woche vorhanden, auch vorher).

| KW | Zeitraum | Läufe im Log | Artikel im Log | per Regel (erspart+Stichprobe) | an Claude lt. Log | Anteil Claude | Gelesen laut `extraktion.json` |
|---|---|---|---|---|---|---|---|
| 43 | 19.–25.10. | – | – | – | – | – | 69 |
| 44 | 26.10.–01.11. | – | – | – | – | – | 77 |
| 45 | 02.–08.11. | 3 (nur 08.11.) | 8 | 0 (kein Router-Feld) | 8 | 100 % | 87 |
| 46 | 09.–15.11. | 33 | 70 | 0 | 70 | 100 % | 81 |
| 47 | 16.–22.11. | 31 | 78 | 0 | 78 | 100 % | 91 |
| 48 | 23.–29.11. | 33 | 81 | 0 | 82 | 100 % | 98 |
| 49 | 30.11.–05.12. | 27 | 69 | 0 | 69 | 100 % | 84 |

Vorher (24.10.–06.11.): 157 gelesene Artikel in 14 Tagen (≈ 79/Woche), alle an Claude, 0 per Regel. Nachher (08.11.–05.12.): 364 in 28 Tagen (≈ 91/Woche), alle an Claude, 0 per Regel (`scharf: false` in allen 124 Läufen mit Router-Feld; `erspart 0`, `stichprobe 0`). Verhältnis nachher/vorher ≈ 1,16 – die Last ist nicht gesunken.

## Methode

1. Code gelesen (Router, Workflow, Lauf-Bibliothek, Wissensabschnitt `docs/wissen/quellen/anime2you-ohne-claude-artikel-router-07-11-2026.md` „Anime2You ohne Claude: Artikel-Router“).
2. Wochensummen aus `anime2you-schatten.json` (127 Läufe, 08.11.–05.12., Wochen nach ISO-KW des Feldes `am`).
3. Vorher-Zahlen aus `extraktion.json`/`gelesen` (kein Router-Log vor dem 08.11.; vor dem Router las Claude per Konstruktion alles, Regel-Anteil also 0).
4. Mergedaten per REST; Variablenstand nicht lesbar (Actions-Pfade sind per Proxy gesperrt), stattdessen aus dem Log abgeleitet: `scharf:false` in jedem Lauf.

## Grenzen

- `gelesen` ist höher als die Summe im Schattenlog (KW46 81 gegen 70, KW47 91/78, KW48 98/82, KW49 84/69): enthält Handlesungen (`von Hand gelesen`, 97 Einträge insgesamt) und Läufe ohne Logzeile (Schattenschritt ist `continue-on-error`). Ob die Differenz allein dort liegt, ist nicht einzeln geprüft.
- `gelesen` ist ein Bestand aus dem Neubau vom 04.12.; Datum `am` = Lesetag, nicht Veröffentlichungstag.
- KW49 ist am 05.12. unvollständig; Läufe nach 14:06 fehlen.
- 08.11. (Läufe vor Merge von #3119) hat kein Router-Feld, nur Schattenlauf.
- Der Router-Schatten zählt nur Artikel *im Lauf*; er sagt nichts über Artikel, die der Feed-Filter vorher aussortiert.
- Keine Abrufe bei anime2you.de.

## Warum 0 – Befund, kein Fehler

Auch im Schattenmodus „würde ersparen“ der Router nichts: Die Allowlist-Bedingungen (nur `Sprache:`/`Stream:`/`Laufzeit:` im Block, jeder Titel hat Behauptung, kein Datum außerhalb der gelesenen Stellen) erklären lt. PR 3128 nach der Verschärfung 0 von 232 Messartikeln (Obergrenze 5 von 232, 3 erspart, wenn Simulcast-/Episoden-Formen gelesen würden). Selbst scharf geschaltet wäre die Ersparnis bei ≈ 0 %. Der Schalter allein ändert nichts.

## Nachbau nötig: Leseregeln für Simulcast-/Episoden-Blöcke (und ggf. Folgenschreibweise)

- Entscheidung nötig (steht als offene F-Zeile im PR 3128): Sind `start`, `sprachfassung` und `folgen` für diesen Zweck gleichwertig? Dann Leseregel für „Simulcast: Jeden WT um HH:MM Uhr“ (Obergrenze 3 von 232 erspart ≈ 1,3 %).
- Realistisch bleibt der Anteil unter ≈ 2 %; „Claude liest kaum noch Anime2You“ ist mit Regelleser allein nicht erreichbar. Alternativen: Claude nur für Artikel mit Titel-Treffern im Bestand oder Stichproben/Kurzmodell; vor dem Bau eine eigene Messung.
- Erst danach `ANIME2YOU_ROUTER_SCHARF=ja` (Daniel setzt die Variable; Bedingung steht im PR 3119).

Verbrauch: 9 GitHub-REST-Abrufe (3 gescheiterte `gh pr view` mitgezählt, 1 Variablen-Abruf 403, 1 Fetch).
