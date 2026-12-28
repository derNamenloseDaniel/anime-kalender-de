-- Die offenen Rohfolgen aus `pruefung` kommen aus einem Teilindex (28.12.2026).
--
-- `?rohfolgen=1` liest `WHERE id > ? AND roh_uebernommen = 0 ORDER BY id LIMIT 5000`. Für `prime_folge` gibt es dafür seit
-- Migration 051 den Teilindex `prime_folge_offen`, für `pruefung` fehlte er: Jeder Bau durchsuchte die ganze Tabelle.
-- Gemessen am 28.12.2026 (`d1 insights`, UTC-Tag): 21 Abrufe zu 23.947 Zeilen = 502.889, der größte Leser des Tages.
--
-- Schreiblast: ein Eintrag nur für Zeilen mit offener Rohfolge, beim Abhaken entfällt er. Einmalig liest das Anlegen die Tabelle.
CREATE INDEX IF NOT EXISTS pruefung_roh_offen ON pruefung (id) WHERE roh_uebernommen = 0;
