# Vorfälle aus der Erweiterung

Was der Browser-Erweiterung aufgefallen ist, seit dieser Lauf zuletzt gelesen hat.
Bis zum 10.09.2026 stand das in der Browserkonsole — also an einer Stelle, die
niemand liest: Daniel schaut dort nicht hin, und der Agent kommt gar nicht daran.

Stand: 2026-12-26 00:16 · 3 Vorfall/Vorfälle

**Ein Vorfall ist nicht zwingend ein Fehler.** „Keine Tonspur gelesen" ist ein
vorgesehener Fall — interessant wird er erst durch seine Häufigkeit.

## durchgang-zaehlung — 1×

Ende eines Netflix-Durchgangs: besucht, gemessen, wartet auf Übernahme, übersprungen. Misst er viele besuchte Titel nie, steht es hier.

| Wann | Plattform | Reihe | Folge | Was | Version |
|---|---|---|---|---|---|
| 2026-12-25 23:40 | netflix | — | — | {"besucht":1,"gemessen":0,"wartend":0,"uebersprungen":0,"nichtDa":0} | 4.32.292 |

## ohne_tonspur — 1×

Der Player lieferte binnen zwanzig Sekunden keine Tonspur. Die Folge bleibt offen und kommt beim nächsten Durchlauf wieder dran — **das ist vorgesehen**. Häufen sich diese Fälle, ist die Frist zu knapp.

| Wann | Plattform | Reihe | Folge | Was | Version |
|---|---|---|---|---|---|
| 2026-12-25 23:40 | netflix | 81397437 | 5 | Folge 5 lieferte binnen zwanzig Sekunden keine Tonspur — bleibt offen | 4.32.292 |

## stoerung — 1×

Netflix hat den Durchlauf abgebrochen. `M7…` meint die Wiedergabe (zu viele Streams, Netz), `E1…`/`UI…`/`NSES-…` den Titel selbst.

| Wann | Plattform | Reihe | Folge | Was | Version |
|---|---|---|---|---|---|
| 2026-12-25 23:40 | netflix | 81397437 | 5 | Netflix meldet M7020 — Durchlauf abgebrochen | 4.32.292 |

