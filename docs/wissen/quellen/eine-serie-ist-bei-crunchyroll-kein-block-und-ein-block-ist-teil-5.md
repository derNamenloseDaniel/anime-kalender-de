<!-- Fortsetzung von „Eine Serie ist bei Crunchyroll kein Block — und ein Block ist kein Beleg über die Serie“ (Teil 5 von 7), Teil 1: eine-serie-ist-bei-crunchyroll-kein-block-und-ein-block-ist.md -->
### Eine Abfrage mit LIMIT beantwortet eine andere Frage als die gestellte

Am 26.08.2026 stand nach Daniels Disney-Durchgang die Frage, ob eine Meldung
angekommen ist. Der Briefkasten-Abruf `GET /pruefung?token=…` gab 497 Einträge
zurück, darunter keinen für „Undead Unluck" — also, so der Schluss, ist die
Meldung verlorengegangen.

Sie war da. Die Abfrage trägt `LIMIT 500`, und der Briefkasten hielt 563
Meldungen. Aufgefallen ist es erst, weil eine Testmeldung die Antwort
`{"ok":true,"offen":563}` zurückgab — die einzige Stelle, die die **ganze**
Zahl nennt.

Der Schaden ging über die falsche Auskunft hinaus: Beim Aufräumen der
Testmeldung traf der Löschbefehl `{url, nummern:[1]}` auch die echte Folge 1
derselben Serie. Zwei Einträge weg, einer davon Daniels Arbeit.

**Zum Zählen ist `?zaehlen=1` da**, nicht die Liste. Sie zählt über den ganzen
Bestand; die Liste ist zum Ansehen einzelner Einträge gedacht und deshalb
begrenzt.

**Und die Prüffrage gilt für jede Abfrage, die eine Zahl liefern soll:** *Kann
diese Antwort abgeschnitten sein?* Ein `LIMIT`, eine Seitengröße, ein
Standardwert von 100 — sie machen aus „so viele gibt es" ein „so viele habe ich
geholt", und die beiden sehen gleich aus.

### Disney+ sagt auf drei Arten Nein — und nur eine davon ist ein Befund

Am 26.08.2026 beim Durchgehen der Prüfliste dreimal aufgetreten, jedes Mal
anders zu bewerten:

| Was zu sehen ist | Was es heißt | Was zu tun ist |
|---|---|---|
| `/de-de/error?src=bap`, „Sorry, something went wrong" | **nichts** — kann auch eine Störung sein | zweiter Versuch |
| „Je nach Standort, Einstellungen für die Altersfreigabe oder Abodetails …" | unklar, drei mögliche Gründe | Suche entscheidet |
| die Suche im deutschen Katalog findet ihn nicht | der Titel wird hier nicht geführt | `available: false` |

**Die Fehlerseite ist der gefährlichste Fall**, weil sie am eindeutigsten
aussieht. „Bright Sun: Dark Shadows" landete dort, und derselbe Klick eine
Minute später führte auf die Seite (Daniel: „erneuter klick auf link in liste
führt korrekt zur seite"). Eine Meldung, die daraus entstanden war, musste aus
dem Briefkasten verworfen werden.

**Die Verfügbarkeitsmeldung nennt drei Gründe und sagt nicht, welcher gilt** —
Standort, Altersfreigabe oder Abo. Entschieden wird sie mit zwei Griffen: die
**Suche** im deutschen Katalog, und die **Altersfreigabe des Profils**. Bei
„Children of the Sea" war die Suche leer und die Freigabe stand auf 18, der
höchsten Stufe; damit blieb nur die Region übrig.

**Die Erweiterung meldet deshalb nichts davon von selbst (Ausnahme seit 4.31.11: der Durchgang bei dem Hinweis, siehe unten).** Sie bietet auf einer
Fehlerseite einen zweiten Versuch an; „nichts da" bleibt ein Klick von Hand. Auch der
Durchgang (▶ alle durchgehen) meldet bei Startseiten-Umleitung oder dem Hinweis „nicht in
deinem Gebiet verfügbar" nichts an den Worker: Er merkt den Titel nur lokal und öffnet ihn
7 Tage lang nicht wieder (`erweiterung.md`, 4.30.9; Entscheidung 13.10.2026, Prüfer zu PR 1147). **Seit 4.31.11 (21.10.2026) meldet der Durchgang den Hinweis „nicht in deinem Gebiet verfügbar“ selbst** (Dirigent, Anlass sechs von Hand geprüfte Titel); Startseiten-Umleitung und Zeitablauf melden weiterhin nichts (`erweiterung.md`).

### Disney+ führt dieselbe Serie unter zwei Adressen

Unser Bestand hat 27 Verweise der Form `/browse/entity-<uuid>` und 19 der Form
`/series/<slug>/<id>`. **Die zweite leitet auf die erste um**: „Bright Sun: Dark
Shadows" steht bei uns als `/series/summer-time-rendering/3AHbeFV7Lqvn`, der
Klick landet auf `/browse/entity-ad803e91-…`. Dieselbe Serie, andere Kennung —
und die neue steht in keiner Liste.

Gelöst über den Klick: Wer aus der Prüfliste heraus öffnet, hinterlegt für zehn
Minuten, welcher Titel gemeint war. Kennt die Zielseite ihre Kennung nicht, erbt
sie ihn. Gemeldet wird trotzdem unter der Adresse aus unserem Bestand — die ist
es, nach der die Pipeline sucht.

Dieselbe Notiz trägt den Fehlerseiten-Fall, wo überhaupt keine Kennung mehr in
der Adresse steht.
