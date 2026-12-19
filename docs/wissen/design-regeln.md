# Design-Regeln der Website (Farbrollen und Zustände)

Festgelegt 13.10.2026 (Fable, Daniels Auftrag: „Orange auf Schwarz ist gut, muss aber überall einheitlich sein“).
Gilt für alles unter `web/src`. Die Werte stehen **an genau einer Stelle**: `web/src/styles.css` (`html.dark` / `html:not(.dark)`,
Tailwind-Namen `bg-ak-…`, `text-ak-…`, `border-ak-…`). Dieses Dokument nennt die Rollen und die Regeln; die Kontrasttabelle unten
erzeugt `node tools/design-kontrast.mjs --schreiben`, und `check:logic` rechnet sie nach.

**Aufbau:** Diese Datei ist nur der Einstieg. Der Inhalt liegt in `docs/wissen/design-regeln/`, ein `##`-Abschnitt je Datei (je ≤ 5 KB). Erst das passende Verzeichnis lesen, dann nur den Teil. Suche: `grep -rn "<Stichwort>" docs/wissen/design-regeln/`. Neue Erkenntnis: neue Teildatei plus eine Zeile im jüngsten Verzeichnis.

Dateikopf (Zweck, Wann lesen, Kurzlage im Rest): [einleitung](design-regeln/einleitung.md).

## Verzeichnisse

- [verzeichnis-1](design-regeln/verzeichnis-1.md) — 20 Abschnitte: Einleitung … Schleier hinter Fenstern: `ak-schleier-*` (02.12.2026)
