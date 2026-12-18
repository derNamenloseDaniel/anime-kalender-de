<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 10 von 14), Teil 1: einleitung-fortsetzung.md -->
### Beim Styling der Erweiterung wird hingesehen, nicht gerechnet

Am 02.09.2026 sind drei Fassungen der Fußzeile hintereinander falsch
ausgeliefert worden — jede aus einer Vermutung über das CSS, jede von Daniel
mit einem Bild widerlegt. Beim dritten Mal seine Vorgabe: „prüf das styling
selbst mit playwright und screenshots.“

Der Fehler war am Ende eine **Doppelung, die ich selbst hinterlassen hatte**:
`.ak-such-fuss-links { display: none }` stand über einer älteren Regel
`.ak-such-fuss-links { display: flex }`. Bei gleicher Spezifität gewinnt die
spätere — der leere Platz belegte damit die erste Grid-Spalte, der
Prüflisten-Knopf rutschte nach rechts und aniSearch in die zweite Zeile. Aus
dem Quelltext gelesen sah beides richtig aus; ein einziger Screenshot hätte es
in der ersten Runde gezeigt.

```
npm run check:kasten
```

`tools/melder-kasten-bild.mjs` stellt den Kasten mit dem **echten**
`melder.css` in Chromium nach, misst die Lage der Elemente und schreibt
`docs/melder-kasten.png`. Es braucht weder Amazon noch Daniels Sitzung: Ob zwei
Knöpfe nebeneinander stehen, entscheidet allein das Stylesheet.

**Die Struktur darin stammt aus dem Code und veraltet ohne Pflege.** Deshalb
hält das Werkzeug die Klassennamen gegen `amazon.js` und bricht ab, wenn eine
fehlt — ein Bild von einer Struktur, die es nicht mehr gibt, ist schlimmer als
keines: Es sieht richtig aus und misst etwas anderes.

**Die Kulisse trägt Amazons Regeln mit — sonst misst sie den eigenen Stil, nicht
das Ergebnis.** Der erste Lauf meldete einen sauber zentrierten aniSearch-Knopf,
während sein Text auf der echten Seite linksbündig klebte (Daniel, mit Bild):
Amazon setzt für `a` unter anderem `display: inline` und `text-align: left`, mit
höherer Spezifität als eine Klassenregel — und wo unser `display: flex`
verliert, wirkt `justify-content` gar nicht mehr. Seitdem stellt das Werkzeug
diese Regeln nach, und die Zusicherung misst den **Textknoten** statt des
Rahmens: Ohne Fix meldet sie „links 11, rechts 89“, mit Fix 50/50.

Daraus die allgemeine Form: **Ein Stil, der in einer fremden Seite leben muss,
wird gegen deren Regeln geprüft, nicht im luftleeren Raum.** Was nur in der
eigenen Kulisse funktioniert, ist nicht geprüft, sondern nur vorgeführt.

Was es **nicht** ersetzt: alles, was an echten Seitendaten hängt —
Folgenzählung, Tonspuren, Briefkasten. Dafür bleibt Daniels Sitzung die
einzige Messstelle.
