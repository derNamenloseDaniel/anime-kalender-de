## Sprünge im Detail-Panel bei direkt geöffneten Titeln (25.12.2026, N11)

Befund (Handy 412x823, CPU 4-fach, Stichprobe 40 Titel): 7 bis 8 von 40 lagen über CLS 0,1, 18 über 0,05, höchster Wert 0,26 (`?t=14076`). Kein Tor maß solche Titel, `cls-detail` kannte nur `?t=21`.

- **Kopf** (bis 0,24): `franchises.json` kommt mit Absicht nach `titles.json` (N-442, N-640). Dann wird aus „Bleach: The Movie - Hell Verse“ der Reihenname „Bleach“ mit Unterzeile; der Name braucht eine Zeile weniger, alles darunter rückte 8 bis 42 px. 1.606 von 2.933 Titeln ändern dabei ihren Kopf. Seitdem hält `kopf-platz.tsx` die Höhe des ersten Zeichnens: dieselben Zeilen unsichtbar in derselben Rasterzelle, ohne Pixelhöhe und ohne Textknoten.
- **Abschnitte** (bis 0,12): Disc-Ausgaben, Folgenliste, Handlung, Neuigkeiten und Geschichte kommen aus eigenen Dateien und schoben die schon sichtbaren Abschnitte weg. Seitdem erscheint jeder erst, wenn über ihm nichts mehr dazukommt (`panel-ruhe.ts`, `invisible` bis zur Stufe, höchstens 3 s). Die Abrufe sind dieselben.
- **Bleibt:** Die Reiter der Reihe schieben Kasten und Handlung um 51 px (rund 0,015), Name und Metazeile rücken im Kopf nach oben (bis 0,03). Der erste Teil einer Reihe ohne FSK bekommt seine Unterzeile weiter erst mit der Reihe.
- **Messfalle:** `#/datenbank?t=…` erwartet die eigene Kennung. Ein `dist/` aus einem fremden Ausgabeordner trägt AniList-Kennungen und misst andere Titel. Auf einem ausgelasteten Rechner reicht eine feste Wartezeit nicht: `cls-detail` wartet auf `franchises.json`.
