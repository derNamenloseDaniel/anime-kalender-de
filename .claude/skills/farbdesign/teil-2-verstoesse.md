# Farbdesign — erst Rolle, dann Token, dann rechnen — Typische Verstöße, Ergänzen

Teil 2 von 2 des Skills `farbdesign`; Einstieg: [SKILL.md](SKILL.md).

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
