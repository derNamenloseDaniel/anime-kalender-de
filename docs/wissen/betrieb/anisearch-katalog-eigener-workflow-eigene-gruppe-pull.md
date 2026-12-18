## aniSearch-Katalog: eigener Workflow, eigene Gruppe, Pull Request (04.10.2026)

Daniel: „Kannst du den Lauf nicht so anpassen, dass er nix blockiert, nur von aniSearch sammelt und zB PR anlegt?" Der Katalog-Block
(rund 2.800 Seiten im Sechs-Sekunden-Takt, knapp fünf Stunden) war ein Cron von „Datenlauf auf Abruf" in der Gruppe `daten` und hielt
Bestandsbau und stündliche Läufe an. Seitdem: `.github/workflows/anisearch-katalog.yml`, Gruppe `anisearch-katalog`, Beginn 06:00 UTC
(nach dem Tageslauf von 04:17 UTC mit höchstens 75 Minuten, damit nie zwei Läufe zugleich bei aniSearch abrufen — der Takt ist eine Zusage), Ergebnis als Pull
Request über `tools/quellen-pr.sh` (squash-Merge, wenn GitHub `MERGEABLE` sagt). Der Bestandsbau läuft währenddessen; was der Katalog holt, baut der nächste
planmäßige Lauf nach dem Merge. Auf Abruf bleibt `data:anisearch` mit `katalog` in „Datenlauf auf Abruf" möglich (dann wieder Gruppe `daten`).
**Offen:** Der Takt-Schutz zwischen *anderen* aniSearch-Läufen und dem Katalog beruht auf der Uhrzeit, nicht auf einer Sperre; ein Lauf, der länger als zwei Stunden
über 06:00 hinaus bei aniSearch hängt, würde sich mit ihm überschneiden.
