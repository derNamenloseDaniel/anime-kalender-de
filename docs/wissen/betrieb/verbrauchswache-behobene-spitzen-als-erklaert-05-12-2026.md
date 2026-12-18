## Verbrauchswache: behobene Spitzen als „erklärt“ (05.12.2026)

**Anlass:** Die Wache meldete dieselbe Cron-CPU-Spitze täglich neu, solange ihr Tag im 7-Tage-Fenster lag (Läufe 47076270391 vom 03.12. und 47375864102 vom 04.12.: Warnung zum 28.11., grün, aber gelb). **Nur die Kapazitätswache wiederholt:** `tools/d1-verbrauch.mjs` misst den laufenden UTC-Tag und hat keine Wiederholung. Rot war die Cron-p99 schon seit 27.11. nicht mehr.

**Lösung:** `tools/erklaerte-spitzen.json` (Metrik, Tage `von`–`bis`, Ursache, Link, `ablauf`; Prüfung und Suche in `tools/erklaerte-spitzen.mjs`). `bewerteKapazitaet` nimmt erklärte Tage aus der Warnung und gibt sie als `erklaert` zurück; das Protokoll zeigt „ℹ … — erklärt: <Link> (Ursache; gilt bis …)“. Andere Tage und abgelaufene Einträge melden wie zuvor. Bisher nur Metrik `cronP99Ms`; neue Metriken zuerst in `METRIKEN` und in der Bewertung eintragen. Tests: `node tools/erklaerte-spitzen.test.mjs`, `node tools/erklaerte-spitzen-wache.test.mjs`.

**Offen, nicht erklärt:** Der Eintrag deckt nur den 25.–26.11. (Ursache `events.json` je Takt, siehe „Cron-CPU unter 8 ms“). Cron-p99 lag danach weiter bei 36–57 ms (28.11. bis 04.12.); dafür fehlt eine belegte Ursache, die Warnung bleibt deshalb sichtbar.
