# Vorfälle aus der Erweiterung

Was der Browser-Erweiterung aufgefallen ist, seit dieser Lauf zuletzt gelesen hat.
Bis zum 10.09.2026 stand das in der Browserkonsole — also an einer Stelle, die
niemand liest: Daniel schaut dort nicht hin, und der Agent kommt gar nicht daran.

Stand: 2026-12-26 21:57 · 3 Vorfall/Vorfälle

**Ein Vorfall ist nicht zwingend ein Fehler.** „Keine Tonspur gelesen" ist ein
vorgesehener Fall — interessant wird er erst durch seine Häufigkeit.

## durchgang-zaehlung — 1×

Ende eines Netflix-Durchgangs: besucht, gemessen, wartet auf Übernahme, übersprungen. Misst er viele besuchte Titel nie, steht es hier.

| Wann | Plattform | Reihe | Folge | Was | Version |
|---|---|---|---|---|---|
| 2026-12-26 15:49 | netflix | — | — | {"besucht":42,"gemessen":41,"wartend":0,"uebersprungen":0,"nichtDa":1} | 4.32.294 |

## fremde_reihe — 1×

Der Player zeigte eine andere Reihe als erwartet. Meist steht dann ein Verweis auf der falschen Adresse.

| Wann | Plattform | Reihe | Folge | Was | Version |
|---|---|---|---|---|---|
| 2026-12-26 15:26 | netflix | 70155547 | 1 | Folge 1 gehört laut Player zu „81261227", erwartet war „70155547" | 4.32.294 |

## ohne_tonspur — 1×

Der Player lieferte binnen zwanzig Sekunden keine Tonspur. Die Folge bleibt offen und kommt beim nächsten Durchlauf wieder dran — **das ist vorgesehen**. Häufen sich diese Fälle, ist die Frist zu knapp.

| Wann | Plattform | Reihe | Folge | Was | Version |
|---|---|---|---|---|---|
| 2026-12-26 15:26 | netflix | 70155547 | 13 | Folge 13 lieferte binnen zwanzig Sekunden keine Tonspur — bleibt offen | 4.32.294 |

