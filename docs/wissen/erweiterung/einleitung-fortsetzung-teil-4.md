<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 4 von 14), Teil 1: einleitung-fortsetzung.md -->
**Und die Frage dahinter stellt Daniel, nicht der dritte Fix.** Daniel am 15.09.2026 nach drei
Anläufen an einem Vormittag: „warum ist das so kompliziert … es ist ein simples scraping …
mitbekommen wann ein wechsel passiert, bisherige scraping data entsprechend zurücksetzen und
scraping erneut starten … ich versteh nicht wo die schwierigkeit oder komplexität sein soll."
Die Schwierigkeit lag nicht bei Amazon, sondern im Aufbau: Mehrere Quellen (DOM-Block,
Quelltext-Muster, `getDetailWidgets`, nachgeholte Seite) schreiben in **einen** Zählstand, und
jede Fehlerrunde seit dem 24.08. hat einen Wächter dazugebaut statt eine Quelle wegzunehmen.
**Prüffrage vor jedem weiteren Fix an der Amazon-Erweiterung: Entsteht der Fehler, weil zwei
Quellen dasselbe beantworten?** Dann ist der Fix, eine davon zu streichen — nicht, eine
Vorrangregel zwischen ihnen zu erfinden.

**Umgebaut am 15.09.2026 (4.20.11, Phase 1): der Leser ist die eine Quelle.**
`amazon-leser.js` hält je Seite **einen** Zustand, geschlüsselt über Pfad und Staffel aus der
Adresse. Beim Laden liest er den Hydration-Block aus dem DOM, nach einem Wechsel aus der
nachgeholten Seite; die übrigen Abschnitte holt er über die Tokens aus demselben Quelltext.
Gesendet wird an **einer** Stelle, immer der ganze Zustand (`schnappschuss: true`), und
`amazon.js` ersetzt seinen Zählstand damit. Gestrichen sind das Mitlesen von Amazons eigenen
`fetch`/XHR-Anfragen, der gezielte Staffel-Abruf (`holeStaffel`; entfernt mit Commit 141e692d8, dort gelöscht), der Muster-Rückfall und die
Wechselerkennung über das erste Token. `amazon-nachladen.test.cjs` prüft das Modell an der
echten Digimon-Antwort, `amazon.test.cjs` hält fest: eine Sendestelle, ein neuer Zustand je
Wechsel, keine Hooks auf `fetch`/XHR. Phase 2 räumt die Stellen in `amazon.js` auf, die Angaben
weiterhin selbst aus dem Quelltext ziehen (Liste in `status.md`).

**Phase 2 ist am 15.09.2026 abgeschlossen (4.20.15–4.20.19).** Aus dem Schnappschuss kommen
jetzt Tonspuren, Film, Kennung, Staffel, Abos (`seite.zugaenge`) sowie Kauf und Leihe
(`seite.kaufbar`/`leihbar` aus `actionType: TRANSACT` im Aktionsblock). Gestrichen sind
`spuren()`, `sprachnamen()` (entfernt mit fc9b07e3e8), `teilBereich` und das zweite Parsen in `filmAusSeite()`. Die
Quelltext-Wächter bleiben bewusst: Sie bewachen nur noch, was wirklich aus dem Seitentext
kommt (Titel-Rückfälle, Zahl über der Liste).

**Und das alte Kaufmuster war eine Fehlanzeige — gemessen am selben Abend.** Golden Kamuy
(`0QG5UD99TZDIAQSBIEJD3EXG2Y`) meldete am 27.08. `zugang=abo_und_kauf`, mit 4.20.19 `abo`.
Anonym nachgemessen: Der Aktionsblock nennt nur `SUBSCRIBE`, kein `TRANSACT`; die sieben
Treffer für „Als Kauftitel verfügbar" im Quelltext stehen alle in `focusMessage`/`glanceMessage`
— den Hinweisen auf Kacheln **fremder** Titel in den Empfehlungsleisten. Dieselbe Falle wie bei
`benefitId`: Ein Muster über den ganzen Quelltext liest die Nachbarn mit. **Die Seite war davon
nicht betroffen:** Der Bau rechnet die Zugangsart selbst (`shared/zugangsart.ts`) und liest
`zugang=` aus der Notiz nicht; Golden Kamuy stand im Datensatz schon auf `abo`. Die
465 `zugang=abo_und_kauf` und 226 `zugang=kauf_oder_leihe` in `data/dub-confirmed.yaml`
(gezählt am 15.09.2026) sind deshalb nur Notiztext und kein Beleg für einen Kaufweg.

**Ein Rückfall verdeckt die Fehler der Quelle, die er ersetzt.** Phase 2 (15.09.2026) nahm
`staffelAusSeite()` den Muster-Rückfall — und zwei Zusicherungen wurden rot, weil
`beiStaffelwechsel()` die Staffelnummer aus dem Schnappschuss sofort wieder leerte:
`staffelKennung()` liest sie, also galt jeder neue Schnappschuss selbst als Wechsel. Seit
Wochen lief das so, und der Rückfall fand die Nummer jedes Mal im Quelltext wieder. Gefunden
hat es erst eine Messung in einer Testkopie (Diagnose des Knopfs nach dem ersten Takt), nicht
der zweite Fix-Versuch. **Wer einen Rückfall streicht, rechnet damit, dass darunter ein
Fehler zum Vorschein kommt — und misst, statt die Kulisse umzubauen, bis der Test grün ist.**

**Was das an einem Abend gekostet hat**, gehört dazu: ein Dutzend Fehler, die alle wie
verschiedene Fehler aussahen — falsche Folgenzahl, verschluckte Meldungen, „nicht abrufbar"
bei vorhandenen Titeln, hängende Knöpfe. Dagegen wurden nacheinander sechs Wächter gebaut
(Beruhigungsfristen, Signaturvergleiche, Zustandsprüfungen), von denen drei zurückgenommen
werden mussten, weil sie neue Fehler erzeugten — und einer brachte den Tab mit „Out of Memory"
zum Absturz, weil jede neue Prüfung den 1,6 MB großen Quelltext ein weiteres Mal las.
