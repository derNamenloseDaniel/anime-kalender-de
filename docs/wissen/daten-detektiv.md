# Daten-Detektiv — Datensatz gegen sich selbst und gegen Zweitquellen (PoC, 08.10.2026)

**Was er tut.** `npm run detektiv` (= `tsx tools/daten-detektiv.ts`) liest `public/data/*` und die Zweitquellen
aus `data/` (`link-check.json`, `anisearch-dubs.json`, `anisearch-dub-ids.json`, `anisearch-folgen.json`,
`anisearch.json`, `justwatch-audio.json`, `motn-tonspur.json`, `crunchyroll-dub.json`, `dub-confirmed.yaml`,
`urteile.json`, `tmdb-poster.json`, `anisearch-cover.json`), prüft 25 Regeln und schreibt
`daniel-zum-abarbeiten/listen/daten-detektiv.md` (lesbar) und `.json` (vollständig, mit Delta zum vorigen Lauf;
bis 06.12.2026 lag beides direkt in `daniel-zum-abarbeiten/`).
Sortierung: **Hebel = Nutzerwirkung (1–3) × Sicherheit (1 − Fehlalarmquote der Handstichprobe)**, dann
Trefferzahl. Nur lesen, Exit 0, nicht in den Bau eingehängt. Module: `tools/daten-detektiv/`
(`ls tools/daten-detektiv/`). **Datenstand (N-576):** `datenstand.ts` meldet „ÄLTER“, wenn `generatedAt` vor dem jüngsten Handdaten-Commit ist (`data/*.yaml`, `data/curated`); Zeile im Vollauf, Feld bei `--wache`.

**Aufbau:** Diese Datei ist nur der Einstieg. Der Inhalt liegt in `docs/wissen/daten-detektiv/`, ein `##`-Abschnitt je Datei (je ≤ 5 KB). Erst das passende Verzeichnis lesen, dann nur den Teil. Suche: `grep -rn "<Stichwort>" docs/wissen/daten-detektiv/`. Neue Erkenntnis: neue Teildatei plus eine Zeile im jüngsten Verzeichnis.

Dateikopf (Zweck, Wann lesen, Kurzlage im Rest): [einleitung](daten-detektiv/einleitung.md).

## Verzeichnisse

- [verzeichnis-1](daten-detektiv/verzeichnis-1.md) — 14 Abschnitte: Einleitung … Wochenwache 12.12.2026 (Nachtrag zu 11.12.): Rest nach…
