# Befehle, die Daniel ausführen soll — § 0–3 Selbst ausführen, Bash, absolute Pfade, Option statt cd

Teil 1 von 3 des Skills `befehle-fuer-daniel`; Einstieg: [SKILL.md](SKILL.md).

# Befehle, die Daniel ausführen soll

## 0 · Die erste Frage: Muss er das überhaupt selbst tun?

**Der beste Befehlsblock ist der, den es nicht gibt.** Bevor einer geschrieben
wird, gilt die Prüffrage: *Kann ich das nicht selbst ausführen?* In den meisten
Fällen lautet die Antwort ja — und dann ist ein Block an Daniel keine
Hilfestellung, sondern abgeschobene Arbeit (seine Ansage, 14.08.2026: „oder noch
besser du führst es selbst aus").

Bei ihm landet ein Befehl nur, wenn einer dieser Gründe zutrifft:

- Er **braucht seine Zustimmung** — Server starten, Geld ausgeben, Wirkung nach
  außen (siehe `.claude/baum/dirigent/arbeitsablauf.md`). Dann wird gefragt, und nach dem Ja führe
  **ich** aus.
- Es geht **nur an seinem Gerät oder in seinem Konto** — BIOS, ein Login, das
  ich nicht habe, eine Oberfläche ohne Befehlszeile.
- Er hat es **ausdrücklich so verlangt**.

Trifft nichts davon zu: ausführen, Ergebnis berichten, fertig.

Bleibt ein Block übrig, dann gelten die Regeln darunter — **und dazu gehört, wo
er ausgeführt werden soll.** Ein Befehl ohne Ort ist eine halbe Anleitung.

---

Ein Befehl in meiner Shell und ein Befehl in Daniels Terminal sehen gleich aus,
sind aber nicht dasselbe: Meine steht im Projektverzeichnis, seine steht
irgendwo.

**Prüffrage vor jedem Befehlsblock: Funktioniert er, wenn Daniel ihn in ein
frisch geöffnetes Fenster einfügt — ohne zu wissen, wo er gerade steht?**

---

## 1 · Zielschale ist Bash

Die Regel „kein PowerShell" aus `.claude/baum/betrieb/system-und-sicherheit.md` gilt nicht nur für
mich, sondern beschreibt auch, womit Daniel arbeitet: **Bash oder cmd, nicht
PowerShell.** Ein Block mit ` ```bash ` bekommt im Client außerdem einen
Ausführen-Knopf, und der führt Bash aus.

Daraus folgt unmittelbar für Pfade — und das ist der Punkt, an dem es schiefgeht:

```
✗ C:\code\ai\projekt\worker\wrangler.toml     Rückwärtsschrägstriche sind in Bash Escapes
✓ C:/code/ai/projekt/worker/wrangler.toml     funktioniert
✓ /c/code/ai/projekt/worker/wrangler.toml     ebenfalls, Git-Bash-Schreibweise
```

`&&` und `||` sind hier ausdrücklich **in Ordnung** — anders als in PowerShell,
wo sie ein Parser-Fehler wären. Ein Block darf also mehrere Schritte verketten,
solange sie zusammen eine Handlung ergeben.

**Anlass für diesen Skill (14.08.2026):** Erst standen dort relative Pfade mit
`cd worker` als Vorspann; danach schrieb ich die Regel mit
Rückwärtsschrägstrichen und dem Hinweis, `&&` zu vermeiden — beides aus der
falschen Annahme, seine Shell sei PowerShell. Daniels Korrektur:
„PowerShell soll auch grundsätzlich vermieden werden, ich hätte Bash oder cmd
benutzt."

---

## 2 · Absolute Pfade, immer

Ein relativer Pfad setzt ein Arbeitsverzeichnis voraus, das ich nicht kenne. Für
mich stimmt es, weil ich vorher hingewechselt bin; sein Fenster steht womöglich
im Benutzerordner.

```
✗ cd worker
✗ npx wrangler d1 execute anime-kalender --file=./migrations/004.sql
✓ npx wrangler d1 execute anime-kalender --config C:/code/ai/projekt/worker/wrangler.toml --file C:/code/ai/projekt/worker/migrations/004.sql
```

Pfade mit Leerzeichen kommen in doppelte Anführungszeichen.

---

## 3 · Lieber die Option des Werkzeugs als ein `cd`

Braucht ein Werkzeug ein Arbeitsverzeichnis, hat es dafür meist eine eigene
Angabe — `wrangler --config`, `npm --prefix`, `git -C`, `docker -f`. Die ist
vorzuziehen: Sie ist absolut, sie verändert Daniels Fenster nicht, und sie
überlebt das Kopieren in einen anderen Zusammenhang.

```
✓ npm --prefix C:/code/ai/projekt run build
✓ git -C C:/code/ai/projekt status
```

Gibt es keine solche Option, ist `cd "C:/code/ai/projekt" && befehl` in **einem**
Block richtig — nicht ein `cd` allein in einem Block davor. Der Ausführen-Knopf
startet jeden Block in einer eigenen Sitzung; ein einzelnes `cd` verpufft.

---
