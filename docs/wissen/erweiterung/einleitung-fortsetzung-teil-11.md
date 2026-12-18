<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 11 von 14), Teil 1: einleitung-fortsetzung.md -->
### Ein Zwischenspeicher, dessen Schlüssel sich ständig ändert, ist keiner

Im selben Zug gefunden, bevor es jemandem auffiel: `filmAusSeite()` (3.82) nahm
`location.pathname + location.search` als Schlüssel. **Prime schreibt den
`ref_`-Parameter laufend um** — die Adresse ist bei jedem Takt eine andere, der
Zwischenspeicher greift nie, und 145 bis 440 KB JSON werden alle 500 ms geparst.

Drei Riegel stehen jetzt davor, und jeder einzelne wäre allein zu wenig:

- Der **Pfad** ist der Schlüssel, nicht die Adresse — der Verweis-Parameter sagt
  nichts über den Inhalt.
- **Seiten mit Folgen-Reiter fassen den Block gar nicht an.** Sie sind keine
  Filmseiten, und sie sind die teuersten (Pokémon mit 57 Staffeln).
- **Höchstens einmal je fünf Sekunden**, komme was wolle. Ein Riegel, der von
  einer Annahme über fremde Adressen abhängt, braucht einen zweiten ohne
  Annahmen.

**Und derselbe Fehlgriff ist am 02.09.2026 ein zweites Mal passiert, mit dieser
Lehre im Repo.** `kastenSkelett()` (4.11.0) nahm `location.pathname +
location.search` als Kennzeichen dafür, zu welcher Seite der Hinweiskasten
gehört — wortwörtlich der Ausdruck aus dem Absatz darüber. Der Vergleich
schlug bei jedem Takt fehl, der Kasten wurde zweimal je Sekunde verworfen und
neu gebaut, und mit ihm verschwanden die Knöpfe darin. Daniel sah eine
Erweiterung, die fast nichts mehr anzeigte.

**Warum die geschriebene Lehre nicht getragen hat:** Der Ausdruck stand schon
vorher im Code, und dort war er harmlos — die alte Fassung baute den Kasten
ohnehin bei jedem Takt neu und brauchte den Schlüssel gar nicht. Beim Umbau
wurde er übernommen, nicht neu gewählt. **Ein Ausdruck wechselt seine
Bedeutung, wenn der Code um ihn herum eine andere Frage stellt**, und beim
Kopieren prüft man ihn deshalb wie eine neue Zeile.

Der Griff dagegen ist billig: **Vor jedem Vergleich zweier Adressen die Frage,
welche Teile davon der Betreiber verändert, während niemand navigiert.** Bei
Prime sind das `ref_`, `qid`, `sr` und `pageTypeId`. Gebraucht wird fast nie
mehr als der Pfad; hier kam der Suchbegriff `k` dazu, weil jede Prime-Suche
unter `/s` liegt.

**Offen und ungemessen:** Der Mitleser stempelt seine Antworten weiterhin mit
`location.pathname + location.search` (`gesehen.fuerAdresse`, fünf Stellen in
`amazon.js`). Nach demselben Befund müsste das ebenso brechen — es tut es
sichtbar nicht, und warum, ist nicht gemessen. Wer dort etwas ändert, misst es
zuerst.

### Der Briefkasten ist die einzige Quelle für „schon gemeldet"

Bis 3.81 führte die Erweiterung zwei eigene Speicher: `amazonErledigt` für
Titelseiten, `amazonSuche` für Suchadressen. Am 28.08.2026 hat das zweimal
gekostet:

- Ein Werkzeug zum gezielten Zurücksetzen räumte nur den ersten, meldete Erfolg —
  und in der Liste änderte sich nichts, weil die über den zweiten filtert
  (Daniel: „der command sagt in console die sind wieder offen aber sind sie
  nicht").
- Was auf einem Rechner abgehakt war, war es auf keinem anderen.

Daniels Vorgabe: „gemeldet/nicht gemeldet sollte ebenfalls synchron remote
abgeglichen werden, kein lokales zurücksetzen only, kein localstorage dafür …
single source of truth."

Der Briefkasten weiß es ohnehin — jede Meldung landet dort, und
`?zaehlen=1` gibt die Adressen zurück, die noch nicht übernommen sind. Genau
diesen Weg geht `disney.js` seit dem 26.08.2026; `amazon.js` hatte ihn nur nie
übernommen.

**Der lokale Speicher bleibt, aber nur als Überbrückung.** Zwischen dem Klick auf
„melden" und der nächsten Antwort liegen Sekunden; ohne ihn stünde der Titel
solange wieder als offen da. Gelesen wird er nur, **solange der Briefkasten
schweigt** — sobald dessen Liste da ist, entscheidet sie, und zwar in beide
Richtungen: Was dort nicht mehr steht, ist offen, auch wenn es lokal abgehakt
ist. Ein Netzfehler blendet nichts aus; lieber ein Titel zu viel in der Liste
als einer, den niemand mehr sieht.
