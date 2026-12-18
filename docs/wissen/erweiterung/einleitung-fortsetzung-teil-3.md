<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 3 von 14), Teil 1: einleitung-fortsetzung.md -->
### Der Quelltext veraltet beim Staffelwechsel — und das ist die Wurzel

**Amazon tauscht beim Wechsel über das Auswahlfeld den Quelltext nicht aus.** Adresse und ASIN
wandern mit, die JSON-Fracht im Skriptblock bleibt die der geladenen Seite. Gemessen am
24.08.2026 mit `tools/amazon-diagnose.js`, an zwei Titeln unabhängig:

```
GOSICK, Staffel 1 → 2
ms     adrAsin       adrStaffel   qtAsin        qtStaffel
262    B0B8MTPWRN    —            B0B8MTPWRN    1
7261   B0B8XVGL62    2            B0B8MTPWRN    1
8519   B0B8XVGL62    2            B0B8MTPWRN    1

Captain Tsubasa, Staffel 1 → 2 → 3
263    B07C1D8JXX    —            B07C1D8JXX    1
12018  B07CZRCQ6V    2            B07C1D8JXX    1
19766  B07DNKH81W    3            B07C1D8JXX    1
```

Nach zwanzig Sekunden und zwei Wechseln steht der Quelltext unverändert auf Staffel 1.
Folgenzahl, Staffelnummer, Kennung und Abschnitts-Tokens gehören danach alle zur **alten**
Staffel.

**Daraus folgt für jede Auswertung dieser Seite:** Nach einem Dropdown-Wechsel ist der
Quelltext wertlos. Verlässlich bleibt allein die Adresse — sie trägt `?ref_=…_sN` und die ASIN
der gewählten Staffel.

Die Erweiterung verlangt deshalb seit dem 24.08.2026 ein Neuladen, sobald Adresse und
Quelltext verschiedene Staffelnummern nennen. Das ist keine Notlösung: Sie kann nicht wissen,
was Staffel 3 enthält, wenn Amazon es nirgends hinschreibt.

**Überholt am 15.09.2026: Sie holt es sich selbst.** Der Mitleser lud die Folgen einer neuen
Staffel längst über `getDetailWidgets` nach — Zugang, Kanal, Jahr und Staffelnummer kamen aber
weiter aus dem alten Block, und kein Wächter schlug an. Daniel an Bungo Stray Dogs (Staffel 3 →
Auswahlfeld Staffel 1): ohne Neuladen „🇩🇪 Deutsch · 12 Folgen · Staffel 1 · Abo + Kauf · ⚠
Kanal", nach dem Neuladen „✕ kein Deutsch" auf einer Seite, die in der Region nicht verfügbar
ist. „fix das es direkt ohne neuladen klappt." Seit 4.20.9 ruft der Leser nach jedem
Adresswechsel innerhalb der Seite die neue Adresse einmal im Hintergrund ab
(`ausNachgeholterSeite()` in `amazon-leser.js`) und schickt den Quelltext mit; `seitenHtml()`
liefert diesen Stand (`ersatzQuelltext`), solange er zur Adresse gehört. Das bildet das Neuladen nach, statt Amazons
interne Anfragen zu erraten. Im Tagebuch des Berichts steht `quelltext-nachgeholt` oder der
Grund, warum es nicht geklappt hat.

**Und der erste Anlauf dazu hat nur die halbe Quelle erwischt.** 4.20.8 holte den Quelltext
für `amazon.js` nach; Zugang und Kanal stimmten danach, „🇩🇪 Deutsch" blieb. Daniels Bericht
zeigte es auf die Zehntelsekunde: 19,896 s nach dem Wechsel „✕ kein Deutsch", 0,18 s später
wieder „Deutsch" mit zwölf Folgen „Deutsch Dialogue Boost" — die Tonspuren von Staffel 3. Der
**Mitleser** (`amazon-leser.js`) las den Hydration-Block aus dem DOM und stempelte ihn mit der
neuen Adresse; `hydrationFinger()` (11.12.: entfallen, Commit 141e692d8) enthält den Pfad, also las er bei jedem Wechsel denselben
alten Block „neu". Seit 4.20.9 liest er den DOM-Block nur auf der geladenen Seite
(`startPfad`); nach einem Wechsel holt `ausNachgeholterSeite()` die neue Seite, liest den Block aus
der Antwort und reicht den Quelltext an `amazon.js` weiter — ein Abruf statt zwei.
**Wer eine veraltete Quelle ersetzt, sucht jeden Leser dieser Quelle** — hier waren es zwei
Welten (Content-Skript und Seitenskript), die denselben Block unabhängig lasen.

**Eine leere Tonspurliste ist Schweigen — auch zwischen zwei eigenen Quellen.** Minuten
später, Staffel 3 frisch geladen: „✕ kein Deutsch", obwohl dieselbe Seite eben noch „Deutsch"
zeigte. Der zweite Bericht: Die Seitendaten meldeten zwölf Folgen mit Deutsch, 0,54 s danach
lieferte `getDetailWidgets` dieselben Folgen mit **leeren** `audioTracks` (Aniverse-Kanal ohne
Abo) und überschrieb die Liste. Beim Laden davor kamen beide Antworten andersherum an. Seit
4.20.10 überschreibt eine leere Liste keine gefüllte. Die Regel „aus Schweigen folgt kein Nein"
galt bisher für fremde Quellen; sie gilt genauso, wenn zwei Abrufe desselben Anbieters
nacheinander eintreffen. **Ein Befund, der von der Ankunftsreihenfolge abhängt, ist ein
Wettlauf — Prüfgriff: denselben Bericht zweimal ziehen und die Reihenfolge im Tagebuch
vergleichen.**
