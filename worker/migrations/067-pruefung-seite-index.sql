-- Welche gewählten Prime-Karten schon gemeldet sind: Suche nach Seitenkennung (06.12.2026).
--
-- `gemeldeteKarten` (`pruefung-zaehlen.ts`) fragt `seiten_kennung IN (…)` ohne Zeitgrenze. Bisher führte kein Index
-- diese Spalte vorn (`pruefung_folge` beginnt mit `url`), die Abfrage wäre ein Durchlauf über die ganze Tabelle.
-- Teilindex nur für Zeilen mit Kennung: Meldungen ohne sie kosten keine Indexzeile (Migration 047: jede Indexzeile
-- zählt im kostenlosen D1-Plan als geschriebene Zeile). Ohne diese Migration läuft die Abfrage trotzdem, nur mit Durchlauf.
CREATE INDEX IF NOT EXISTS pruefung_seite ON pruefung (seiten_kennung) WHERE seiten_kennung IS NOT NULL;
