# `tv-sichtung-ohne-folge`: Ausnahme „Folgentitel in keiner Quelle“ (19.12.2026, Auftrag N-641)

Letzter offener Fall der Art: Super Wings (10012621). Die Art `tv-sichtung-ohne-folge` (`pipeline/lib/maengel-regeln.ts`, Hersteller `auto:bau`) hatte bisher keine Ausnahme; frühere PRs haben jeden Bau-Fehler geschlossen (PR 5838, 6604, 6698, 7142, 7186, 7298). Der Rest ist datenseitig.

## Befund (Stand `zug` 19.12.2026)

- `data/tv-programm.json`: 210 Sendungen des Titels (Super RTL, TOGGO plus, 07.10. bis 18.12.2026), 95 verschiedene Folgentitel.
- Liste des Titels: Wikipedia, 144 Folgen (`data/wikipedia-folgen.json`). Nach dem Bau-Nachlauf (`sendungNeuZuordnen`, `sendungenAnhaengen`) bleiben **79 Folgentitel ohne Nummer** (89 von 105 Sichtungen je Termin).
- Von den 79 stehen 36 wörtlich in TMDB-Staffel 4 und 8 (je 18, `data/tmdb-folgen.json`), 43 in keiner Liste im Repo (kein aniSearch- oder ADN-Folgenverzeichnis zum Titel). Die übrigen Titel der Reihe (10014353, 10014354, 10016008, 10016744, 10017352) haben keine eigene Folgenliste; die Zuordnung TMDB-Staffel zu Titel ist nicht belegt. Jede Nummer wäre geraten (verworfen schon in PR 6698: Reihenfolge-Regel lieferte 145 statt einer Quelle).

## Regel

- Handliste `data/tv-folge-ohne-quelle.json` (`Kennung → Beleg`, von Hand gepflegt, Konstante `TV_FOLGE_OHNE_QUELLE_DATEI`, Kontextfeld `tvFolgeOhneQuelle`): Ein Titel, der darauf steht und eine Sichtung ohne Nummer hat, ist Ausnahme `folgentitel-in-keiner-quelle` (Zähler `ausnahme`, keine offene Zeile). Ohne Eintrag bleibt er offen.
- Aufheben: Kommt eine Liste mit der Fassung des Senders oder ein Beleg der Staffelzuordnung, Eintrag entfernen und die Nummern im Bau vergeben.
- Test: `pipeline/check-maengel-regeln.ts` (gelistet / nicht gelistet / ohne Sichtung), Prozesstest `pipeline/check-maengel-bau-lauf.ts` (Lauf 6 und 7), Mutationsliste `tools/mutationen/tv-folge-ohne-quelle.json`.
