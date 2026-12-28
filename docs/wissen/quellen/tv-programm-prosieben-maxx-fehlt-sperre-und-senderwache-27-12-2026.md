## TV-Programm für ProSieben MAXX fehlt: Sperre bei tv.de, Senderwache neu gefasst (27.12.2026)

Anlass: Die TV-Karte zeigt „Läuft gerade“ nur mit bekanntem Ende, und für ProSieben MAXX endet `data/tv-programm.json` am 20.11.2026.

**Ursache:** kein Fehler im Leser. tv.de antwortet den GitHub-Runnern seit dem 06.11.2026 mit HTTP 403 (Lauf 52021724552 vom 26.12.2026: „tv.de prosieben-maxx 2026-12-25: HTTP 403“, 0 Seiten). Die letzten 72 Sendungen kamen am 13.11.2026 und reichten sieben Tage voraus, daher der 20.11. Umgangen wird die Sperre nicht (Entscheidung 12.11.2026); der Lauf fragt einmal täglich und heilt von selbst, wenn sie fällt.

| Sender | Quelle | Sendungen | ohne Ende | letzte Sendung | Lage |
|---|---|---|---|---|---|
| ProSieben MAXX | tv.de | 493 (51–63 je voller Woche) | 7 | 20.11.2026 | gesperrt |
| ProSieben FUN | tv.de | 48 (8 je Woche) | 12 | 16.11.2026 | gesperrt |
| Disney Channel | tv.de | 24 (3 je Woche) | 5 | 15.11.2026 | gesperrt |
| KiKA, Nickelodeon | tv.de | 0 | – | nie ein Treffer | gesperrt |
| TOGGO plus | RTL+ | 300 (im Dezember 24, 20, 19, 7 je Woche) | 0 | 26.12.2026 | läuft |
| Super RTL | RTL+ | 180 (bis 19.12. 12–17 je Woche) | 0 | 19.12.2026 | läuft, seither kein Anime |
| RTLZWEI | RTL+ | 2 | 0 | 25.12.2026 | läuft, Einzelsendungen |
| RTL | RTL+ | 2 | 0 | 15.11.2026 | läuft, Einzelsendungen |

Stand `zug` 27.12.2026, 120 Tage Bestand. „Ohne Ende“: letzte Anime-Sendung einer Tagesseite, Ende gleich Beginn gespeichert.

**Falsches Ende behoben:** `tvDeSendungen` nahm als Ende den Beginn der nächsten **Anime**-Sendung statt der nächsten Sendung (18.11.2026: Yashahime 05:05 bis 16:40, 695 min). Jetzt beendet jede Sendung der Seite die davor. Wirkt, sobald wieder Seiten gelesen werden; der gespeicherte Eintrag vom 18.11. fällt nach 120 Tagen heraus.

**Warum der Ausfall kaum auffiel:** Die Wache vom 04.12.2026 meldete ihn stündlich, aber nur im Laufprotokoll, und daneben RTL und Super RTL, die bloß keinen Anime zeigten. Die Wochenmeldung nannte `tv-de` bis zum 12.12.2026, seither schweigt sie (Frist 90). Der Blocker für die Statusanzeige kommt nie an: `data:check` schreibt `public/data/blocker.json` im Bestandsbau erst nach dem Commit; im Repo und live steht der Stand vom 30.09.2026 mit leerer Liste. Das zu ändern braucht einen Umbau in `bestand-bauen.yml` (offen).

**Regel der Wache jetzt:** Gemessen wird der letzte Tag, an dem ein **Programm** des Senders gelesen wurde (`senderGelesen` in `data/tv-programm.json`), nicht die letzte Anime-Sendung. Ab drei Tagen ohne Programm eine Warnzeile je Lauf, dazu eine Sammelmeldung im Posteingang beim ersten Mal und alle 28 Tage (`senderGemeldet`). Der Stand bleibt, auch wenn die letzte Sendung nach 120 Tagen aus dem Bestand fällt.

**Ersatzquelle:** seit 27.12.2026 die [TV-Guides von Anime2You](tv-guides-von-anime2you-als-sichtung-27-12-2026.md) für MAXX und FUN. Eine Programmseite weiter nicht: Die Prüfung vom 19.09.2026 (`docs/recherche-tv-quellen-2026-09-19.md`) gilt; fernsehserien.de hätte Beginn und Ende für MAXX, verlangt aber eine schriftliche Genehmigung (Anfrage offen, siehe [fernsehserien.de auf Anfrage](fernsehserien-de-als-tv-quelle-auf-anfrage-12-11-2026.md)).
