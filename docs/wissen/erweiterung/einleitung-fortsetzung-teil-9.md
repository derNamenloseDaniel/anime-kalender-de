<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 9 von 14), Teil 1: einleitung-fortsetzung.md -->
### Ein Film braucht den Mitleser nicht — die Tonspuren stehen im DOM

Am 28.08.2026 blieben zwei Filme dauerhaft hängen: „Blood-C: The Last Dark" auf
„Tonspuren nicht gefunden — Seite neu laden", „Have A Nice Day" auf „Folgen
werden geladen …". Neu laden half nicht, und das war der Hinweis: Der Quelltext
war nie das Problem.

**Zwei Ursachen, beide gemessen.** Die erste steht im Ablauf: Der Film-Zweig in
`zeichnen()` verlangte `quelltextVeraltet()`, die beiden folgenden Zweige waren
durch `!istFilmSeite()` gesperrt. Für einen Film mit **frischem** Quelltext gab
es damit gar keinen Zweig — der Ablauf fiel bis zum Warte-Zweig durch und blieb
dort stehen.

Die zweite steht in den Daten. Anonym von amazon.de geholt (die Seiten sind ohne
Anmeldung lesbar):

| Titel | Adresse | pageTitleId | audioTracks |
|---|---|---|---|
| Blood-C: The Last Dark | B0GQJFL1XG | **B0GQJ8WYJD** | Deutsch, 日本語 |
| Have A Nice Day | B0FYSH898T | **B0FWK8XMDJ** | Deutsch |
| Avatar Aang (geht) | B0H6QYBZFS | B0H6QYBZFS | Deutsch, English |

Der Block ist vollständig, `entityType` sagt „Movie", die Tonspuren stehen im
Klartext — und trotzdem kam am Knopf nichts an. Der Zählstand im Bericht zeigt
warum: **`gesamt: 1` bei `fuerAdresse: null`**. Diese Eins stammt aus dem
Seitengerüst (die Stelle, die sie setzt, solange keine Antwort da ist), nicht vom
Mitleser. Der hat für diese Seiten nie geliefert.

**Statt die Nachrichtenkette zu reparieren, entfällt sie für Filme.** Mitleser
und Erweiterung teilen sich das DOM; das `<script>` mit dem Block ist für beide
dasselbe Element. Bei einem Film ist ohnehin nichts nachzuladen — keine
Abschnitte, keine Folgenliste, ein einziger Satz Tonspuren. Der Umweg über eine
Nachricht hat dort nie etwas hinzugefügt, nur eine Fehlerquelle. `filmAusSeite()`
liest den Block direkt, einmal je Adresse zwischengespeichert (er ist 145 bis
204 KB groß — ihn je Takt zu parsen wäre genau die Arbeit, die am selben Tag
schon einmal die Seite lahmgelegt hat).

**Überholt am 15.09.2026 (Umbau Phase 2):** Seit dem Leser-Umbau schickt `amazon-leser.js`
einen Film zuverlässig als eine Folge samt `seite` im Schnappschuss; der Handschlag
`ak-amazon-anfrage` behebt das Problem, an dem die Nachricht damals scheiterte.
`filmAusSeite()` parst den Block deshalb nicht mehr selbst, sondern liest `gesehen.seite`. Den
Rückfall für ein leeres `headerDetail` hat der Leser übernommen (Zusicherung in
`amazon-film.test.cjs`, ohne ihn rot).

**Die abweichende `pageTitleId` ist dabei kein Titelwechsel.** Prime führt einen
Film regelmäßig unter einer anderen Kennung als die Adresse — dasselbe Bild wie
bei Digimon Tamers weiter oben. Die Adress-Kennung kommt im Quelltext trotzdem
vor (11×), der Zugehörigkeits-Wächter greift also zu Recht nicht.

### Ein geschluckter Fehler sieht aus wie ein langsamer Rechner

Am 28.08.2026 meldete Daniel: „die extension friert den pc ein … download von
diagnose dauert jetzt schon 3min … warum zerstört die extension meine
performance". In der Fehlerliste der Erweiterung stand:

    Uncaught (in promise) ReferenceError:
    Cannot access 'knopf' before initialization    amazon.js (zeigeAuftragshinweis)

`const knopf = document.createElement('button')` steht rund 950 Zeilen **unter**
dem Zugriff. `const` hebt den Namen hoch, aber nicht den Wert — **derselbe
Fehler wie bei `listenId` am 25.08.2026**, nur an anderer Stelle.

**Warum daraus ein eingefrorener Rechner wird, und keine Fehlermeldung:** Der
Wurf passiert in einem `await`-Zweig. Er wird zur abgelehnten Zusage, niemand
fängt sie, der Ablauf bricht still ab — und der Takt versucht es 500 Millisekunden
später wieder. Chrome hält zu jeder abgelehnten Zusage einen Stapelauszug fest.
Sichtbar ist davon nichts außer der Trägheit.

**Zwei Prüfungen fangen es künftig, und beide fehlten aus verschiedenen Gründen:**

1. `tools/amazon-startseite-pruefen.cjs` gibt es seit dem 25.08.2026 genau für
   diese Fehlerklasse — sie **lief nur in keiner Kette**. Jetzt hängt sie in
   `check:extension`. Und ihr Sandkasten war unvollständig: Er brach mit
   „URLSearchParams is not defined" ab, also an seiner eigenen Umgebung, und
   verdeckte damit den Fehler, den er finden sollte.
2. Eine statische Zusicherung sucht Zugriffe vor der Deklaration
   (`amazon-folgenzahl.test.cjs`). Sie kennt Funktionsparameter gleichen Namens
   und lässt Zugriffe in einem `try` durch. Die Gegenprobe hält: Vor dem Fix
   meldete sie genau die Zeile.

**Die Lehre über dem Einzelfall:** Ein Vorsatz hat diesen Fehler zweimal nicht
verhindert. Beim zweiten Mal ist nicht der Fehler das Problem, sondern dass die
Prüfung, die es gekonnt hätte, nirgends aufgerufen wurde.
