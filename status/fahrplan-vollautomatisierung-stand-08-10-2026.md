### Fahrplan Vollautomatisierung (Stand 08.10.2026)

Ziel (Daniel, 08.10.2026): Daten aktuell halten und Neuigkeiten einarbeiten, ohne dass er eingreift. Messung, stille Ausfälle und Begründung: [docs/autonomie-plan.md](../docs/autonomie-plan.md), Abschnitt „Fahrplan zur Vollautomatisierung“. **Diese zehn Schritte gehen den übrigen Queue-Zeilen vor**, nach Hebel sortiert; Aufwand S unter 1 h, M ein Tag, L Wochen. Gleiche Gegenstände weiter unten (Doppelbau, Lineup-Artikel, Meldemodell, Sammelartikel) sind hier die Reihenfolge, dort die Einzelheiten.

| # | Schritt | Aufwand | Beleg | Bauer allein |
|---|---|---|---|---|
| 1 | **Gebaut im PR (feat/wecker-monat-wache), offen:** nach Merge Worker ausliefern, danach prüfen, dass `wecker-wache` den Lauf nachholt und `motn` wieder frisch ist. Ursache des Ausfalls: Lauf vom 02.10. nach 4 s von außen abgebrochen (keine Jobs gestartet), kein Nachhol-Start | S | autonomie-plan Abschnitt 3.1; `source-health.json` | ja |
| 2 | Register der Zugänge und Token samt Ablaufwächter und Wächter für „Claude-Lauf endet nach 1 s“; Dauerauftrag „Crunchyroll-Zugangspaket“ (Weiche seit 16.09.) umschreiben | S–M | `betrieb.md` „Claude-Läufe scheitern …“; `refresh-data.yml:89–100` | ja (Ablaufdaten liest Daniel ab: nein) |
| 3 | „Wache durchsehen“: **Skriptteil gebaut im PR** (Wochenwache in `delta-wache.yml`, ohne Claude-Kontingent); das Urteil als Claude-Lauf mit Pull Request in `00-wache-auswertung.md` fehlt noch, der Dauerauftrag bleibt bis dahin | M | Stempel 02.10. überfällig | ja |
| 4 | Invarianten am Ergebnis im Bau (B-07, Zählworte aus `COUNT`) | M | `befund-2026-10-02.md`, `architektur-bewertung.md` Hebel 1 | ja |
| 5 | Erweiterung: Hintergrund-Aufträge für Netflix und Disney+ (Wiedervorlage ohne Klick), Prime ausgenommen | L | autonomie-plan Phase 7; `erweiterung.md` 4.24.0 | nein (Abnahme in Daniels Sitzung) |
| 6 | Sammelartikel: Titel aus dem Katalog ergänzen, `nicht-zugeordnet.json` abbauen, Handeinträge ableiten | M | Zeile „Abend 04.10.“ unten | ja |
| 7 | Crunchyroll-Lineup-Artikel automatisch lesen (Zeile in „In Arbeit“) | M | `ankuendigungen.yaml` von Hand | ja (Rechte: Daniel) |
| 8 | Doppelbau verengen (Zeile in „In Arbeit“); Issues „Push abgelehnt“ (#299, #333) schließen sich nach grünem Bau selbst | S–M | Issues #299, #333 | ja |
| 9 | Wiedervorlage nach Alter für Urteile und Handbelege (180 Tage) | M | Zeile „Meldemodell in vier Stufen“ | ja |
| 10 | Meldemodell Stufe 3: Setzstellen durch das Urteil ersetzen (Deckung 74 %) | L | Zeile „Meldemodell in vier Stufen“ | ja |

