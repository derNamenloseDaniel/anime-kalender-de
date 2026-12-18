# Lighthouse-Kante 2750: Datenbank-Performance (18.12.2026)

**Anlass:** Fahrt-PR 7292, Lauf 50356458960 (Versuch 1), `Datenbank: performance 54 < 55 [benchmark 2841]`, TBT 950 grün. Die Fahrten davor (7282, 7265) hatten Performance 53 und 51 bei benchmark 2650 und 2491, also im Band „langsam“ (Grenze 48). Die Seite wurde nicht schlechter, der Runner lag knapp über der Kante 2750 und bekam `performance-mittel: 55`.

**Messung (18.12.2026):** 50 Nachlauf-Läufe (`nachlauf.yml`, Job „Budgets“, Profil `pr`, 4.–18.12., über die Liste verteilt; Tabellenzeilen mit eigenem benchmark je Seite). Das Abrufbudget (200 REST-Abrufe, 2 je Lauf) ließ nicht die geforderten 30 je Band zu: 10 Läufe liegen je Seite im Band mittel (Datenbank 2752–3042), davon nur 1 in 2750–2900 (plus der rote Lauf selbst). Die Aussage trägt deshalb über die Steigung der Performance gegen benchmark, nicht über ein Perzentil der Gruppe.

| Datenbank, benchmark | n | Performance |
|---|---|---|
| 2200–2400 | 4 | 52–53 |
| 2400–2600 | 16 | 49–53 (meist 51) |
| 2750–2900 (1 Lauf, dazu Fahrt 7292 bei 2841) | 1 + 1 | 55; 54 |
| 2900–3050 | 9 | 56–59 |
| ≥ 3200 | 20 | 61–69 |

Die Performance steigt glatt mit dem benchmark (etwa +1 je 150), ohne Stufe an der Kante. Am unteren Rand des Bands mittel liegt sie bei 54–55 mit ±2 Streuung; die Grenze 55 lag auf dem Wert selbst. Titel (Grenze 49, niedrigster Wert im Band mittel 51) und Kalender (95, niedrigster 99) haben Abstand und bleiben.

**Entscheidung:** `performance-mittel` Datenbank 55 → **51** (niedrigster Wert an der Kante 54 − 3), in `pr` und `live` über `LOCKERUNGEN` (14 Tage ab 18.12.). Die Reihenfolge schnell 59 ≥ mittel 51 ≥ langsam 48 bleibt. Gegenprobe im Test (`tools/lighthouse-urteil.test.mjs`): Lauf 50356458960 wäre grün (54 ≥ 51), Performance 50 und 45 im Band mittel bleiben rot, das schnelle Band bleibt bei 59. Gegen den alten Stand läuft der Test rot.

**Nicht gemacht:** TBT-Bänder unverändert (TBT 950 war grün). Eine Kante bei 2870 oder eine Bandwahl nach Median mit Puffer wäre ein Umbau und braucht erst einen zweiten, größeren Wochensatz (≥ 30 Läufe je Band; die Sammelwerkzeuge `tools/lighthouse-laeufe-sammeln.ts` speichern bisher nur den Median-benchmark je Lauf, nicht den je Seite).
