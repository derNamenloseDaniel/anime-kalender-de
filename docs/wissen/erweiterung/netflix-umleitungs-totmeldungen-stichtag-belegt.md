## Netflix-Umleitungs-Totmeldungen: Stichtag belegt, Textvergleich-Falle (18.11.2026)

- Stichtag `UMLEITUNG_GILT_AB` = `2026-11-17T18:15:04Z`: Merge von PR 4144 (18:14:41Z), danach „Version gezählt“ 4.32.151 (71e1278e, 18:15:04Z; der Bericht nannte 4.32.150, die liegt mit 17:05Z vor dem Merge). Vorher geschätzt `2026-11-20`; dadurch blieben 152 Meldungen aus Daniels Durchgang vom 18.11. (Erweiterung 4.32.157) zurückgestellt.
- Falle: `gemeldet_am` hat zwei Formen (Worker `jetztIso()`: `…T…Z`; SQLite/Kopie: `… …`). Ein Textvergleich `' ' < 'T'` ist am selben Tag immer wahr. `gemeldetMs()` normalisiert; leeres/unlesbares `gemeldet_am` bleibt zurückgestellt und steht in der Logzeile („davon N mit unlesbarem gemeldet_am“).
