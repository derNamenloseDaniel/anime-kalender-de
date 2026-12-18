<!-- Fortsetzung von „Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll“ (Teil 9 von 10), Teil 1: wer-einen-fehlalarm-abstellt-muss-sagen-was-der-waechter.md -->
### „Staffel gewechselt" stand auf Seiten mit genau einer Staffel

Dritter Befund vom 09.09.2026, aus einem Bild: Auf einer frisch geladenen Seite
(„2.5 Dimensional Seduction", eine Staffel) sagte der Kasten „Staffel gewechselt
— für Jahr und Staffelnummer die Seite neu laden". Neuladen half nicht; es
konnte nicht helfen.

`quelltextVeraltet()` fragt zuerst, ob Adresse und Quelltext **dieselbe** Kennung
nennen. Tun sie das nicht — der Normalfall bei Filmen und Sammelseiten, siehe
Digimon Tamers —, entscheidet ein Titelvergleich, und der schlägt an, sobald
sich `seitenTitel()` ändert. Beim Rendern ändert er sich immer. Der Rettungsanker
von 1.3 deckte also genau die Seiten ab, auf denen es nie ein Problem gab.

Seit 4.16.5 steht davor die Frage, die dieses Projekt an anderer Stelle längst
für die tragfähige hält: **Kommt die Adress-Kennung im Quelltext überhaupt vor?**
(`kennungImQuelltextBekannt()`, gemessen am 25.08.2026 — eigene Kennung 11 bis
119 Treffer, fremde 0.)

**Dem Staffelwechsel wird dadurch nichts genommen**, und das ist der zweite
Befund: Er leert über `beiStaffelwechsel()` das Titel-Kennung-Paar, und der
Serientitel bleibt derselbe — der Vergleich schlug dort **nie** an. Die Zeile hat
also nie einen Staffelwechsel gemeldet, nur Fehlalarme; sie heißt jetzt „Titel
gewechselt".

**Offen und ungemessen:** Damit zeigt der Kasten nach einem echten
Dropdown-Wechsel Jahr und Staffelnummer aus dem alten Quelltext, ohne zu warnen.
Wer das anfasst, misst zuerst, welcher Wächter dort wirklich anschlägt.

### Die Gegenprobe fällt — fünf Mängel einer Kulisse, keiner zu erraten

Am 09.09.2026 stand hier: „Bis die Gegenprobe fällt, ist es keine Prüfung — nur
eine bessere Kulisse." Sie fällt jetzt. `tools/amazon-startseite-pruefen.cjs`
meldet den `istKanalKarte`-Absturz wörtlich so, wie Daniel ihn gesehen hat:
„Cannot access 'istKanalKarte' before initialization".

Dazwischen lagen **fünf** Mängel der Kulisse, jeder einzeln gemessen — und jeder
verdeckte den nächsten:

| fehlte | Wirkung |
|---|---|
| `querySelector`, das wirklich sucht | der Kasten bekam nie sein `.ak-z-inhalt`, keine Zeile wurde eingehängt |
| `AK_PRIME_SUCHE` | `offeneSuche()` liest **diese** Liste, nicht `AK_OFFENE_AMAZON` — ohne sie kein Auftrag |
| `sessionStorage` | schon `seiteGehtUnsAn()` lief in seinen Fangzweig, die Seite galt als fremd |
| `closest` an den Trefferkarten | `suchTreffer()` warf auf oberster Ebene — das Skript endete stumm |
| `createTextNode` und `append` | dieselbe Stelle, ein Schritt weiter, in den Ankreuz-Zeilen |

**Das Vorgehen ist die eigentliche Lehre.** Vier Anläufe aus Vermutungen hatten
nichts gebracht; gefunden wurde jeder Mangel durch dieselbe Frage, gestellt an
den Ablauf statt an den Code: *Wie weit kommt er?* Gemessen wurde daran, **was
am `body` hängt** — der Übersichts-Knopf entsteht früh, der Kasten spät. „Nichts
angehängt" auf der Suchseite, während drei andere Adressen ihren Knopf haben,
zeigt die Stelle genauer als jeder Stapelauszug.

**Und ein stiller Ausstieg sieht aus wie eine bestandene Prüfung.** Alle fünf
Fälle endeten ohne rote Zeile: Der Wurf stand auf oberster Ebene des Skripts,
die Prüfung sah einen Knopf, den es vor der Absturzstelle gab, und meldete grün.
Deshalb zählt sie jetzt die Zeilen im Kasten — und wird rot, wenn er leer bleibt.

### Der fünfte `let`-Zugriff vor der Deklaration — gefangen vom Sandkasten

Der Fix darüber rief `kennungImQuelltextBekannt()` neu aus `zeigeAuftragshinweis()`
— also rund 4.000 Zeilen **vor** dem `let` seines Zwischenspeichers. Ergebnis:
`ReferenceError` beim Seitenaufbau, der Kasten war weg. Fünfter Fall dieser
Klasse nach `listenId`, `knopf`, `wiedervorlageBeantwortet` und `istKanalKarte`.

Diesmal hat ihn eine Prüfung gefangen, bevor etwas ausgeliefert war:
`amazon-suchseite.test.cjs` wurde rot, und `amazon-folgenzahl.test.cjs` nannte
die zweite Fundstelle im selben Lauf. Das ist der Beleg dafür, dass die beiden
Prüfungen vom 09.09.2026 tragen — und dazu die Bauregel:

> **Wer eine Funktion an eine frühere Stelle des Ablaufs hängt, nimmt ihren
> Zustand mit nach oben.** Der Zwischenspeicher gehört dann zu den Variablen am
> Kopf des Moduls, nicht neben seine Funktion.
