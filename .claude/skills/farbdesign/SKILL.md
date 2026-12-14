---
name: farbdesign
description: "Vor jeder Farbwahl, jedem neuen Farbtoken, jeder Hervorhebung (Rand, Reiter, Marke, Status) und jeder Farbprüfung der Webseite: Entscheidungsweg, Prüfliste mit Schwellen, Projekt-Tokens, Rechenskript, typische Verstöße."
---

# Farbdesign — erst Rolle, dann Token, dann rechnen

Das Warum mit Quellen: `docs/wissen/farblehre.md`. Rollen und Kontrasttabelle: `docs/wissen/design-regeln.md` §2, §3, §5. Alle Werte stehen in `web/src/styles.css` (`--ak-*`, dunkel `html.dark`, hell `html:not(.dark)`; Tailwind-Tokens `--color-ak-*` oben in der Datei).

## 1. Entscheidungsweg für eine neue Farbe

1. **Rolle benennen**: Fläche, Rand, Text, Zeichen/Füllung, Fokus oder Status? Gibt es dafür schon ein Token (Liste unten)? Dann dieses nehmen, nichts Neues.
2. **Bedeutung prüfen** (design-regeln §5): Hat die Farbe in der App schon eine Bedeutung (Grün gut, Rot Fehler, Bernstein Warnung, Blau Info, Gold Favorit, Rot-Orange Akzent)? Eine Farbe, eine Bedeutung. Neue Bedeutung = neues Token, kein Zweitjob für ein altes.
3. **Rangfolge über Helligkeit/Sättigung**, nicht über den Farbton: stärkere Stufe = mehr Kontrast zur Fläche und satter; schwächere Stufe = nahe an der Schwelle und blasser. Dazu immer ein zweites Merkmal (Wort, Strichstärke, Füllung, Zeichen).
4. **Token je Thema anlegen**: dunkel und hell getrennt (hell braucht meist einen dunkleren Wert), Text-Variante (`-text`) getrennt vom Rand-/Füllwert; Tailwind-Token `--color-ak-…` ergänzen.
5. **Rechnen**, nicht schätzen: `node tools/farbe-pruefen.mjs "<vorne>" "<hinten>" --min <Schwelle>` (beide Themen, gegen Fläche **und** Grund); Paare in `PAARE` von `tools/design-kontrast.mjs` eintragen und `node tools/design-kontrast.mjs --schreiben` fahren.
6. **Unterscheidbarkeit** zweier Stufen: `node tools/farbe-pruefen.mjs "<a>" "<b>" --paar`; ΔE×100 mindestens 8 in allen vier Sichten (normal, Protanopie, Deuteranopie, Tritanopie).
7. Im PR: Hex-Werte mit gerechneten Kontrasten nennen.

## 2. Prüfliste (messbar)

| Was | Schwelle |
|---|---|
| Text (normal) auf seiner Fläche | ≥ 4,5:1 |
| Großer Text (≥ 24 px oder ≥ 18,66 px fett) | ≥ 3:1 |
| Rand, Ring, Symbol, Füllung gegen Fläche **und** Grund (Karte auf Seite) | ≥ 3:1 |
| Fokusring (`ak-fokus`, `outline` 2 px, Abstand 2 px) gegen alle Nachbarflächen | ≥ 3:1, nie durch Hervorhebungsring ersetzt |
| Text auf gefülltem Reiter/Knopf (`ak-auf-…`) | ≥ 4,5:1 |
| Zwei Stufen derselben Rolle | ΔE×100 ≥ 8 in allen vier Sichten und mindestens ein zweites Merkmal |
| Bedeutung nur über Farbe? | nein: Wort, Form, Strichstärke oder Zeichen dabei (WCAG 1.4.1) |
| Beide Themen geprüft | ja, Werte einzeln, nicht „sieht ähnlich aus“ |
| Kein neuer Hex-Wert außerhalb `styles.css` | `node tools/design-klassen.mjs` bleibt unter der Grenze |
| Tabelle in design-regeln §3 aktuell | `node tools/design-kontrast.mjs` Exit 0 |

## 3. Projekt-Tokens (Rolle)

Grund `ak-grund` (Seite) · Fläche `ak-flaeche`, `-2`, `-3` (Karten, Felder, Hover) · Pille `ak-pille`, `-hover` · Linie `ak-rand`, `ak-linie` · Text `ak-text`, `ak-leise`, `ak-sehr-leise` · Akzent `ak-akzent`, `-hover`, `-text`, `ak-link`, `ak-auf-akzent` · Gewählt `ak-gewaehlt`, `ak-auf-gewaehlt` · Fokus `ak-fokus` · Gut `ak-gut`, `-text`, `-grund`, `ak-auf-gut` · Fehler `ak-fehler`, `-text`, `-grund`, `ak-auf-fehler` · Warnung `ak-warnung`, `-text`, `-grund` · Info `ak-info`, `-text`, `-grund` · TV `ak-tv`, `-grund`, `-rand` · Katalog `ak-katalog`, `-text` · Favorit `ak-favorit`, `-text`, `-rand` · Finale `ak-finale`, `-text` · Marke `ak-marke` · Heute-Spalte `ak-heute` · Verpasst `ak-verpasst-heute`, `ak-auf-verpasst-heute`, `ak-verpasst-gestern`, `ak-verpasst-gestern-text` · dunkle Fenster `.ak-immer-dunkel`. Vollständig und mit Verwendung: design-regeln §2; die aktuelle Liste liefert `grep -o "^  --ak-[a-z0-9-]*" web/src/styles.css | sort -u`.

## 4. Werkzeuge

- `tools/farbe-pruefen.mjs` — Kontrast zweier Hex-Farben (auch unter Farbfehlsichtigkeit), `--paar` für den Abstand, `--min` als Wächter (Exit 1). Test: `tools/farbe-pruefen.test.mjs`.
- `tools/design-kontrast.mjs` — Kontrastpaare der Tokens aus `styles.css`, erzeugt die Tabelle in design-regeln §3.
- `tools/design-klassen.mjs --liste` — alte Farbklassen und Hex-Werte außerhalb von `styles.css`.

## 5. Typische Verstöße und Suchmuster

| Verstoß | Suche |
|---|---|
| Fester Hex-Wert in Komponenten | `grep -rnE "#[0-9a-fA-F]{3,8}\b" web/src --include=*.tsx --include=*.ts` (Ausnahmen: `pillen.tsx`, `Flagge.tsx`, `types.ts`) |
| Tailwind-Palette statt Token | `grep -rnE "\b(text\|bg\|border\|ring)-(amber\|yellow\|orange\|red\|green\|emerald\|rose\|sky\|slate\|gray)-[0-9]" web/src` |
| Gelb/Gold als Text auf hellem Grund (unter 4,5:1) | `grep -rn "text-ak-favorit\b\|text-ak-warnung\b" web/src` (nur `-text` für Schrift) |
| `dark:`-Zweig statt Token | `grep -rn "dark:" web/src` |
| Deckkraft als Abblendung (`opacity-30…60`) | `grep -rnE "opacity-(30\|40\|50\|60)" web/src` |
| Farbe als einziges Merkmal | Bei jeder Hervorhebung fragen: was sieht jemand in Graustufen? Kein Wort, kein Zeichen, keine Strichstärke = Verstoß |
| `ring-*` als Fokusanzeige | `grep -rn "focus-visible:ring" web/src` (Fokus ist `outline`) |
| Zwei Bedeutungen, eine Farbe | Token gegen design-regeln §5 halten; Gold nicht für Warnung, Bernstein nicht für Favorit |

## 6. Ergänzen

Neue Farberkenntnis (Quelle, Messwert) als `##`-Abschnitt mit Datum in `docs/wissen/farblehre.md`; hier nur die Schwelle oder den Suchbefehl nachführen.
