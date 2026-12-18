# Zielgerichtet messen statt der Reihe nach vermuten

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: ab dem zweiten Fix am selben Symptom und bei Fehlersuche.*

## Zielgerichtet messen statt der Reihe nach vermuten

Daniel am 25.08.2026, nach einer Nacht mit sieben Fassungen einer Chrome-Erweiterung: „in
zukunft weniger raten, und mehr zielgerichtete diagnose. du hast dafür genügend tools zur
verfügung, ich kann skripte ausführen wo du nicht automatisch ran darfst."

**Was vorgefallen war.** Zwischen 00:30 und 02:30 entstanden sieben Fassungen, jede als Antwort
auf einen Screenshot. Drei davon erzeugten einen neuen Fehler: erst zeigte der Knopf 15 Folgen
statt 13, dann 3 statt 24, dann „nicht abrufbar" über einer Seite mit 48 sichtbaren Folgen. Die
Zählmechanik wurde dabei blind geändert; was dabei herauskam, war erst am nächsten Screenshot
zu sehen. Ein Messskript für dieselbe Seite lag im Repo — vom Vortag, wo es ein Dutzend
scheinbar verschiedener Fehler auf **eine** Ursache zurückgeführt hatte.

**Der Auslöser, an dem man es merkt: der zweite Fix am selben Symptom.** Der erste Versuch aus
einer Vermutung ist normal — man hat eine Beobachtung und eine plausible Erklärung. Trägt sie
nicht, ist die Erklärung widerlegt, und die nächste Vermutung ist nicht besser als die erste
war. **Ab dem zweiten Anlauf wird gemessen, nicht geraten.**

Drei Fragen, die den Unterschied ausmachen:

- **Welche Zahl müsste ich sehen, damit meine Erklärung stimmt?** Wer sie nicht nennen kann,
  hat keine Erklärung, sondern eine Hoffnung.
- **Wo entsteht diese Zahl — und kann ich dort hinsehen?** Wenn nein: Wer kann es, und was
  braucht die Person dafür von mir?
- **Was kostet die Messung gegen den nächsten Blindflug?** Ein Messskript ist in zehn Minuten
  geschrieben. Sieben Fassungen kosten zwei Stunden und hinterlassen drei neue Fehler.

**Wie ein Messskript für Daniel aussieht.** Es misst und schreibt, es ändert nichts. Es gibt
eine **Tabelle** aus, keine Prosa — Spalten, die man zwischen zwei Zeitpunkten vergleichen
kann. Es läuft mehrfach hintereinander, damit ein Verlauf sichtbar wird statt einer
Momentaufnahme. Und es hat einen Namen, den man aufrufen kann, statt eines Blocks, den man
erneut einfügen muss. Vorbild: `tools/amazon-diagnose.js` in `anime-kalender-de` — einfügen,
dann nach jedem Schritt `akDiagnose()` rufen.

**Das Ergebnis landet in der Zwischenablage — mit `copy()`, nicht mit `navigator.clipboard`.**
Ein Messergebnis, das Daniel von Hand aus der Konsole herausklauben muss, kostet ihn bei jedem
Durchlauf Handarbeit; bei einem langen JSON ist es zusätzlich fehleranfällig. Er hat es am
25.08.2026 zweimal anmahnen müssen: „schon wieder nicht automatisch im clipboard".

**Warum der naheliegende Weg scheitert:** `navigator.clipboard.writeText()` verlangt ein
fokussiertes Dokument. Wer in der DevTools-Konsole tippt, hat den Fokus **dort** — der Aufruf
schlägt fehl, und zwar still, weil er ein abgelehntes Promise liefert statt einer Ausnahme.
Genau deshalb sah es aus, als hätte das Skript nichts getan.

**Der Griff, der trägt**, ist Chromes eigene Konsolen-Funktion. Sie kennt keinen Fokus und kein
Recht:

```js
copy(JSON.stringify(ergebnis, null, 1))
console.log('— in der Zwischenablage —')
```

**Aber `copy()` kann trotzdem ausbleiben, und dafür gibt es zwei Gründe.** Der erste ist eine
**Berechtigungsabfrage**: Chrome fragt beim ersten Mal „www.amazon.de wants to see text and
images copied to the clipboard" — solange dort niemand auf „Allow" geklickt hat, passiert
nichts. Das ist am 25.08.2026 zweimal so ausgegangen, und beide Male sah es aus, als hätte das
Skript versagt. Der zweite: `copy` ist **nur im direkten Konsolenaufruf** definiert, nicht in
einem `setTimeout`- oder `setInterval`-Rückruf und nicht im Seitenkontext.

**Deshalb der zweistufige Weg für alles, was verzögert fertig wird** — er umgeht beide:

```js
window.__mess = JSON.stringify(ergebnis, null, 1)
console.log(window.__mess)
console.log('→ zum Kopieren:  copy(__mess)')
```

Daniel tippt dann eine kurze Zeile, statt einen langen Text zu markieren — und der Aufruf steht
im direkten Konsolenkontext, wo `copy` existiert. Ein Skript, das sofort fertig ist, darf
`copy()` gleich rufen; eines mit Timer oder `await` legt ab und weist hin.

**Gilt für jede Ausgabe, die an mich zurückgeht** — Messergebnisse, Protokolle, Befunde. Nicht
für Zwischenstände, die nur auf dem Bildschirm stehen sollen.
