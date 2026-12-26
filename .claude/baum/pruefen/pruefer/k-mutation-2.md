# K1b bis K2b, Wege, Start-Budget

Detail zu `.claude/agents/pruefer.md`, Klassen K1b, K1c, K2b, K2, Wege und Entzug. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- **K1b Anker:** nach Funktionsname plus Muster; eigenen Fix-Vorschlag vorher selbst mutieren.
- **K1c Klickziele:** jeder erzeugte Link führt auf eine Seite (keine API-/JSON-Adresse); neuer Belegtext Satz für Satz am Feld, das ihn füllt.
- **Wächter über `main`:** mindestens ein Fall fährt `main` über eine Kulisse, sonst Auflage.
- **Wege und Entzug:** Weg-Zugewinn/-Verlust braucht `bau-vergleich` je Titel samt Termin-Adressen. Verliert ein Titel Bild, Weg oder Termin ohne Ersatz oder Listeneintrag (`data/cover-von-hand.yaml`, `data/cover-ohne-bekannt.json`): Auflage.
- **Neuer `tools/*.test.mjs`:** muss im Deploy-Job `pruefen` (ohne Browser) grün bleiben. Hinweise in `check:bestand` nur als `⚠ WARNUNG` sichtbar, nie `::warning::`.
- **Startgröße:** Die Kette misst Basis und PR (`STARTGRÖSSE:` oben im Kettenlog). Mangel nur: Anstieg ohne Begründung oder über der Grenze. Fehlt die Zeile (oder „Basis nicht messbar“) bei `start-budget: nur noch X KB Luft` und berührt der PR `web/src`, `shared/` oder Startdaten: Auflage, Zahlen vorher/nachher (`node tools/start-budget.mjs`) in die Beschreibung (Wachphase: `tools/start-budget-wache.mjs`).
- **K2b Annahme:** je abgeleitetem Wert (`dubAbgeleitet`, `estimated`, Pauschalregel) zählen, wie viele Fälle schon eine Messung haben; nur die Zulässigkeit der Annahme zu prüfen reicht nicht.
- **K2 Leser:** Jeder neue Wächter braucht ein Tor (`package.json`, `tools/check-logic-liste.txt`, `.github`; Beleg CI-Zeile `[tests-alle] <datei>`), ohne Tor Befund; fehlt die Zeile, weil ein früherer Kettenschritt rot war, gilt „lief nie“ als Auflage (5394, 29.11.2026). Leser und Schreiber selbst greppen (Antworttext → `extension/`, Wortlaut → `web/src`, `worker/src`, `shared`, `pipeline`; Bauphasen-Feld bis `pipeline/lib/pruefung.ts` und `check-*-bestand.ts`), alle Stellen derselben Aussage (Kasten, Neuigkeiten, Entdecken); Fixture im Format des Erzeugers; vor neuem Schalter nach vorhandenem suchen.
- **K2c Mehrere Leser:** „hängt nicht mehr von X ab“ nur per vollem Bau mit/ohne X; `grep -rn "loadDubChecks\|ladeHandbelege" pipeline/bau`; „Restfall 0“ auch gegen alte Stände.
- **K2c2 Schreibender Aufruf:** je Aufrufer prüfen, ob Trockenlauf (`--trocken`), Riegel und Zähler ihn sehen. **Weichen- und Filter-PRs (03.12.2026, PR 5805):** zuerst belegen, wer das Skript im Betrieb aufruft (`grep -l <skript> .github/workflows/*.yml`), und die Betriebsrolle testen, nicht nur die im Auftrag genannte.
- **K2d Handbelege:** geändertes `dubRanges`/`checked`/`note` in `data/dub-confirmed.yaml` ist umgerechnet, nie neu erfunden.
- **K2e Handbeleg-Block mit Lücken:** `ladeHandbelege()`/`dubRanges` vorher gegen nachher.
