<!-- Fortsetzung von „Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll“ (Teil 6 von 10), Teil 1: wer-einen-fehlalarm-abstellt-muss-sagen-was-der-waechter.md -->
### Beim Fernsehen ist die Erweiterung unsichtbar

Am 30.08.2026 stand über einer laufenden Folge „Heroes" unten rechts ein Knopf:
„Steht nicht auf der Prüfliste". Daniel: „i am just watching something, there
should be no elements from the extension on screen."

Der Hinweis war zwei Stunden vorher **bewusst** eingebaut worden, und für seinen
Fall zu Recht: Leitet Netflix einen Klick aus der Prüfliste woandershin, soll der
Knopf sagen, was passiert ist, statt stumm zu verschwinden. Nur galt er für
**jede** Titel- und Player-Seite statt für die eine, auf der gerade ein Auftrag
verfolgt wird.

Die Unterscheidung stand schon im Code — `kamAusListe` — und entschied bisher
nur über den **Text** des Knopfes statt über sein Dasein. Ohne Auftrag wird jetzt
gar nichts gezeichnet.

**Die allgemeine Form:** Ein Hinweis, der einen Sonderfall erklärt, gehört an den
Sonderfall. Wer ihn an die Seite hängt, auf der der Sonderfall vorkommen *kann*,
trifft alle übrigen Besuche derselben Seite mit — und das sind fast alle.
Prüffrage vor jedem eingeblendeten Element: **Wer sieht das, der es nicht
gesucht hat?**

**Und dieselbe Regel galt sechs Tage lang nur für Netflix.** Am 05.09.2026 stand
Daniel auf der Amazon-Seite eines AOC-Bildschirms, und unten rechts sagte der
Knopf „✕ nicht abrufbar — melden", darüber „Prime-Liste veraltet — neu laden":
„dont show extension on pages that are irrelevant, like this one."

Das Manifest lässt `amazon.js` auf `amazon.de/*` laufen — also auf jedem
Monitor, jeder Kaffeemaschine und jeder Bestellübersicht. Warum die Seite so
weit kam, ist der lehrreiche Teil: Die Filmerkennung fällt auf `hatLaufzeit`
zurück, und deren Muster (`\d+ Std. \d+ Min.`) trifft auch Amazons
Lieferzähler — „Bestellung innerhalb 3 Std. 38 Min." stand auf dem Bild. Eine
Heuristik für Filme, angewandt auf eine Seite, die gar kein Video ist.

`seiteGehtUnsAn()` entscheidet seit 4.12.6 vor allem anderen, und zwar an vier
Merkmalen, die jedes für sich genügen und zusammen nichts kosten: der Pfad
`/gp/video/…`, der Hydration-Block `dv-web-page-hydration-data`, der
Folgen-Reiter, oder ein Auftrag für diese Adresse. **`hatLaufzeit` gehört
bewusst nicht dazu** — siehe Lieferzähler.

**Die Lehre über dem Einzelfall:** Eine Regel, die für einen Anbieter
aufgeschrieben wurde, gilt nicht von selbst für den nächsten. Wer sie notiert,
prüft im selben Zug, wo dasselbe Problem noch existiert — hier lag zwischen
„Beim Fernsehen ist die Erweiterung unsichtbar" und derselben Frage bei Amazon
genau eine Woche.

**Und dieselbe Regel gilt in der teureren Richtung: zu viel statt zu wenig.**
Am 06.09.2026 war der Prüflisten-Knopf auf Netflix vier Tage lang unsichtbar —
im Dokument, an der richtigen Stelle, mit oberstem z-index, und
`visibility: hidden`. Die Ursache war eine Zeile in `melder.css`, geschrieben
für Amazons Hinweiskasten: Sie hält einen Knopf verborgen, solange er nicht in
den Kasten eingezogen ist. `melder.css` gilt laut Manifest aber für **alle
drei** Anbieter, und weder Netflix noch Disney+ haben diesen Kasten.

**Drei Runden Fehlersuche gingen daran vorbei, weil sie die falsche Frage
stellten.** „Ist der Knopf da?" beantworteten sie mit ja — er war es. Beantwortet
hat es erst der berechnete Stil. Der Diagnosebericht der Erweiterung trägt
seitdem `uebersicht.stil` (`getComputedStyle`) und `uebersicht.obenLiegt`
(`elementFromPoint`), denn ohne beides misst er Anwesenheit statt Sichtbarkeit
— dieselbe Unterscheidung, die die Regel „bei allem Optischen wird hingesehen,
nicht gerechnet" für die Seite längst zieht.

**Der Riegel steht in `check:logic`:** Kein Block in `melder.css` darf einen
Knopf unsichtbar schalten, ohne einen Anbieter-Anker (`.ak-amazon`) im Selektor
zu tragen. `amazon.js` setzt die Marke am `<html>`. Gegenprobe gefahren: ohne
den Anker wird die Zusicherung rot.

**Und seit es einen gemeinsamen Kasten gibt, braucht der Kasten selbst eine
Regel.** Am 11.09.2026 stand im Player von „Heroes" wieder etwas: der leere
Rahmen mit der Debug-Zeile. Melde-Knopf, Leiste und Prüflisten-Knopf hatten je
ihre eigene Regel und waren alle verschwunden — der Kasten, der sie trägt, hatte
keine. Seit 4.19.4 entscheidet `seiteGehtUnsAn()` im Sekundentakt über den
ganzen Kasten: Stöberseite ja, Player nach `playerAuftragOffen()`, Titelseite
nach der Kennung der Seite (nicht nach `gemeinteReihe()`, die auf die vorige
Reihe zurückfällt). Dazu `.ak-box[hidden] { display: none }` — ohne diese Zeile
gewann das `display: flex` der Box gegen das Attribut, gemessen in
`check:netflix-kasten`. **Wer ein neues Gerüst um bestehende Elemente legt,
gibt dem Gerüst dieselben Sichtbarkeitsregeln wie seinen Inhalten.**
