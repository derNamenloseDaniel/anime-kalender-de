## Ein Crunchyroll-Block trägt oft mehrere unserer Titel (22.12.2026)

**Befund.** `data/termine-ausgelassen.json` führte 45 Fälle „Folgenzahl geht nicht auf“. Bei 21 davon enthält ein Block mehrere unserer Titel: zwei Cours in einer Staffel (Spy × Family 12 + 13 = 25, NieR:Automata 12 + 12 = 24), eine Filmreihe (The Garden of Sinners, 8 Filme) oder Serie plus OVA (Sound! Euphonium 13 + 1). Dazu hängen die Titel oft an verschiedenen Adressen derselben Serienkennung; je Adresse gerechnet sah die Ableitung nur einen Teil.

**Regel** (`pipeline/lib/cr-sammelblock.ts`, Aufruf in `alleTermine`): je Serienkennung einmal, mit den Titeln aller Adressen. Geteilt wird nur, wenn alle datierten Blöcke restlos in alle belegten Titel aufgehen. In einem geteilten Block zählen die Folgen lückenlos, die Titel gehören zur selben Reihe und haben dasselbe Format; Serie und OVA nur, wenn alles an einem Tag kam.

**Verworfen und gezählt** wird ein Teil, dessen Tage kein deutscher Verlauf sind:

- Die letzte Folge liegt höchstens einen Tag neben dem japanischen Ende (Orient 2022, Fire Force, auch einzelne Specials wie Persona 5 „Dunkle Sonne“): das Datum der Untertitelfassung.
- Eine spätere Folge trägt einen früheren Tag („Folgentage laufen rückwärts“: Yashahime Staffel 1, Vanitas Teil 1, No Guns Life Teil 2): Der früheste Tag ist nicht der Start.

**Überholter Abruf.** Psyren stand unter `…/GT00371866/psyren` auf dem 02.11. (2 Folgen) und unter `…/GT00371866` auf dem 21.12. (6 Folgen). Als die Folgenzahl 10 dazukam, fiel der alte Eintrag als „2 datiert, 10 laut Bestand“ durch: Das war der 45. Fall. Kennt ein jüngerer Abruf derselben Kennung alle Folgen des alten und mehr, gilt der jüngere (`juengsterStand`).

**Nicht lösbar aus vorhandenen Daten:** Blöcke mit einer Folge mehr (Rückblick, Bonusfolge) oder mit fehlenden Folgen, und Adressen, die zu einem anderen Werk führen (Record of Lodoss War zeigt auf „Record of Grancrest War“).
