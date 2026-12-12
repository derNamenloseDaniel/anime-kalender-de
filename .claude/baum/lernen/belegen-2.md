# Arbeitsweise: erst belegen, dann bauen

Fortsetzung von `.claude/baum/lernen/belegen.md`; die Absätze sind wörtlich von dort verschoben (N-213).

**Erst belegen, dann bauen.** Bei wackligen oder tragenden Umsetzungen zuerst ein PoC mit
kritischen Stichproben und Gegenproben von Hand; Sonderfälle sind Befunde, keine Störung. Jede
Annahme über fremdes Verhalten wird an einem echten Fall gemessen, bevor Code darauf baut.
Vor nicht-trivialer Umsetzung: recherchieren (gibt es das schon, hier oder anderswo?), planen,
dann bauen. **Jede nicht-triviale Architektur-, Code- oder Datenplanung nennt die Untergrenze
(einfachster denkbarer Weg) und vergleicht mindestens zwei erprobte, gemessene Ansätze, bevor
einer gebaut wird; tragende Aufgaben bekommen vorher den Gegenentwurf eines Agenten, der nur das
Ziel kennt, und jeder volle Lauf einen Probelauf mit Hochrechnung** (Daniel, 14.10.2026; Skill
`pruefen-und-belegen`, Abschnitt „Ansatzvergleich“). **Ein Probelauf gegen ein Kontingent hat
vorher jeden berührten Codeweg lokal in Produktionsgröße gemessen, einen harten Riegel je Anfrage
im Dienst und den ersten Messpunkt nach einem Titel** (Daniel, 15.10.2026, D1-Tageslimit).
**Erst der schnelle Beweis, dann der lange Weg (Daniel, 25.10.2026):** Bevor ein Fix in einen langen Weg geht (Bau, CI, Deploy, Lauf) oder ich „ist bald live“ sage, zeigt ein Schnellweg in Sekunden das Endergebnis — die betroffenen Funktionen direkt auf echten Daten aufrufen und die Ausgabe gegen die Erwartung halten, vorher rot, nachher grün; fehlt so ein Weg, baue ich ihn zuerst (Skill `pruefen-und-belegen`, „Schnellweg vor dem langen Weg“).
**Kreislauf-Nachweis an jeder Adresse (07.12.2026):** Steht ein Titel unter zwei Adressen, wird die Meldung an jeder nachgestellt (Call of the Night, PR 6158).
