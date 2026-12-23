-- „Gesehen bis“ je Abo (22.12.2026): Text `12:7,15:3` (Kennung:Folge), abgeglichen über `/favorites`.
--
-- Bisher lag der Stand nur im Browser; Handy und PC mit demselben Newsletter zeigten deshalb ein verschiedenes „Verpasst?“.
-- **Muss vor dem Worker laufen:** `GET /favorites` liest die Spalte, ohne sie schlüge auch der Favoriten-Abgleich fehl.
-- Additiv, mit Vorgabewert: D1 schreibt dabei keine Zeilen.
ALTER TABLE subscribers ADD COLUMN gesehen TEXT NOT NULL DEFAULT '';
