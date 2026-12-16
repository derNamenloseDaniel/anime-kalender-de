# Erkenntnisse festhalten — § 6–8 Korrektur, Beispiele, Kernregel

Teil 4 von 4 des Skills `erkenntnisse-festhalten`; Einstieg: [SKILL.md](SKILL.md).

## 6 · Wenn eine frühere Erkenntnis falsch war

Passiert und ist normal. Dann:

- Den alten Eintrag **korrigieren, nicht stillschweigend überschreiben.** Ein Satz dazu, was
  daran nicht stimmte und woran man es gemerkt hat.
- Prüfen, ob die falsche Annahme **anderswo Folgen hatte** — Code, der sich darauf stützt, Tests,
  die sie einzementieren, andere Notizen, die sie zitieren.
- Eine Erkenntnis mit Datum ist leichter zu korrigieren als eine ohne. Deshalb steht das Datum
  immer dabei.

---

## 7 · Beispiele aus der Praxis

Alle drei sind echt und zeigen, wie unterschiedlich das Ziel sein kann.

> **In den Werkzeug-Skill** (`flux-bildgenerierung`)
> `aspect_ratio` existiert bei FLUX.2 nicht und wird **kommentarlos verschluckt** — kein Fehler,
> kein Warnhinweis, das Bild kommt als 1024×1024 und kostet trotzdem. Auflösung ausschließlich
> über `width`/`height`. Verifiziert am 31.07.2026 gegen das OpenAPI-Schema.
> *Zusätzlich abgesichert:* `submit()` wirft, wenn der Parameter im Request steht.

> **In die Learnings** (Kategorie 17, Escaping)
> Skripte, die Quelltext schreiben, gehören in eine Datei — nicht in ein Shell-Heredoc. Ein
> Heredoc schiebt eine zusätzliche Escaping-Ebene zwischen Absicht und Interpreter. Real am
> 25.07.2026: `'\\n'` wurde unterwegs zu einem echten Zeilenumbruch mitten in einem
> String-Literal. Das Skript meldete Erfolg, `tsc` fand es in Sekunden.

> **Als Kommentar neben den Code**
> ```ts
> // "scarred" und "burn scar" haben die Content-Moderation ausgeloest (Violence,
> // 31.07.2026). Dieselbe Figur ohne die Reizwoerter kam durch. Der Filter sieht
> // das Wort, nicht die Absicht.
> ```
> *Zusätzlich abgesichert:* ein Test, der jedes Charakterblatt gegen die bekannten Reizwörter
> prüft.

---

## 8 · Die eine Regel, falls alles andere vergessen wird

**Jede Hürde, die Geld, Zeit oder Nerven gekostet hat, darf genau einmal kosten.**
Beim zweiten Mal ist es kein Pech mehr, sondern eine nicht aufgeschriebene Erkenntnis.
