<!-- Fortsetzung von „Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll“ (Teil 10 von 10), Teil 1: wer-einen-fehlalarm-abstellt-muss-sagen-was-der-waechter.md -->
### Ein Helfer im Modulscope ist eine `function`, keine `const`-Pfeilfunktion

Am 09.09.2026 war die Erweiterung auf jeder Amazon-Suchseite komplett weg.
Daniels Bild aus der Fehlerliste:

    Uncaught (in promise) ReferenceError:
    Cannot access 'istKanalKarte' before initialization    amazon.js:4943

**Vierter Fall dieser Klasse in vier Wochen** — `listenId` (25.08.), `knopf`
(28.08.), `wiedervorlageBeantwortet` (01.09.) —, und der erste, den ich selbst
eingebaut habe, während die Lehre dazu im Repo stand. Beim Herausziehen eines
Blocks in eine Funktion wurde der Helfer daneben als `const` mit Pfeilfunktion
angelegt. Der Name wird gehoben, der Wert nicht.

**Und die drei vorhandenen Prüfungen fangen ihn alle nicht — jede aus einem
eigenen Grund:**

| Prüfung | warum sie schweigt |
|---|---|
| `extension-laden-pruefen.cjs` | lädt die Datei; der Zweig läuft erst auf einer Suchseite mit Trefferkarten |
| `amazon-startseite-pruefen.cjs` | kannte `/s?k=…` nicht — jetzt schon, erreicht den Zweig aber ohne echte Karten trotzdem nicht |
| statische Zusicherung in `amazon-folgenzahl.test.cjs` | sucht `name.` (Zugriff als Objekt), nicht `name(` (Aufruf) |

Die naheliegende Schärfung — auch den Aufruf zählen — ist **gemessen und
verworfen**: Sie fängt genau diesen Fall nicht, denn der Aufruf steht im Text
*unter* der Deklaration und wird nur zur Laufzeit früher erreicht. Dafür meldet
sie `suchOffen()` (Zeile 820, deklariert bei 5303) — dieselbe Bauform, dort
harmlos, weil der Diagnosebericht erst auf Knopfdruck läuft. Textlich sind die
beiden nicht zu trennen; dasselbe Ergebnis wie am 01.09.2026, und dieselbe
Entscheidung: zurückgenommen, weil eine Prüfung, die zuverlässig zu Unrecht rot
wird, schlimmer ist als keine.

**Was bleibt, ist die Bauregel — und sie kostet nichts:**

> Ein Helfer im Modulscope, der von mehr als einer Stelle gerufen wird, ist eine
> `function`-Deklaration. Sie wird vollständig gehoben und kann nicht zu früh
> gelesen werden.

`const` bleibt richtig für Werte und für Funktionen, die nachweislich erst nach
ihrer Zeile laufen. Die Frage vor jedem neuen Helfer lautet deshalb nicht „was
ist schöner", sondern: **Kann irgendetwas ihn rufen, bevor diese Zeile
gelaufen ist?** Bei einem Modul mit Takt, Beobachtern und Klick-Behandlern
lautet die Antwort fast immer ja.

**Der Sandkasten ist am 09.09.2026 nachgezogen worden — und reicht noch nicht.**
Er kennt jetzt die Suchseite (`/s?k=…`), zwei echte Trefferkarten
(`article[data-testid="card"]` mit `data-card-title` und Verweis), einen
Suchauftrag als Kulisse und löst den Takt einmal aus, statt ihn nur zu sammeln.
Jeder dieser vier Schritte war nötig; keiner allein genügte.

**Die Gegenprobe bleibt trotzdem grün** — den Fehler wieder einzubauen meldet
nichts. Der Zweig mit den Ankreuz-Feldern wird also weiterhin nicht erreicht,
und woran es jetzt noch hängt, ist ungemessen (Verdacht: Der Kasten wartet auf
die Briefkasten-Antwort, und der `fetch`-Mock liefert ein leeres Objekt).

**Bis die Gegenprobe fällt, ist es keine Prüfung** — nur eine bessere Kulisse.
Wer hier weitermacht, misst zuerst, wo der Ablauf aussteigt: eine Ausgabe je
Zweig im Takt, nicht ein weiterer Anlauf aus einer Vermutung.

