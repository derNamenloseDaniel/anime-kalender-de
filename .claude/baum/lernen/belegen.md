# Arbeitsweise: prüfen und belegen

**Prüfen und belegen, bevor behauptet wird** — Zahl, Datum, Verfügbarkeit, „funktioniert".
Bezeichner (URL, ID, ASIN, Hash, Pfad) werden aus einer Werkzeugausgabe dieses Gesprächs
kopiert, nie geschrieben, und Kennung und Sache müssen in derselben Ausgabe gestanden haben.
Zeitangaben nur aus zwei echten Zeitstempeln. Optisches mit Playwright-Screenshot (beide Themen)
ansehen, nicht rechnen. Beim zweiten Fix am selben Symptom wird gemessen, nicht geraten —
notfalls mit einem Messskript für Daniel (Skill `pruefen-und-belegen`).
**Fehlt ein Datum oder ist eine Zuordnung unklar, sucht der Agent selbst kurz im Netz (Daniel, 22.11.2026: „das dauert <5sec“);** das Ergebnis kommt mit Quelle in Daten, PR oder Bericht, und eine Warnung, ein „offen“ oder eine Frage an Daniel steht erst danach, mit dem Suchbegriff (Lehre 214).
**Eine Freigabe braucht die Bilanz, nicht die Bestätigung (Daniel, 15.10.2026):** Gemessen wird die
Gesamtwirkung gegen Vorher und Budget, nicht nur der erwartete Anteil. Ein unerklärter Rest
gehört der Sache, die ich gerade freigeben will, und hält die Freigabe auf, bis er erklärt ist.
Als Nebenbefund ablegen oder delegieren und trotzdem freigeben gilt nicht (Skill `pruefen-und-belegen`, „Bilanz statt Bestätigung“).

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
