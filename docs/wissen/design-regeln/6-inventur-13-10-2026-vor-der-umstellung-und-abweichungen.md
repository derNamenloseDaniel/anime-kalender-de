## 6. Inventur 13.10.2026 (vor der Umstellung) und Abweichungen

Gemessen über `web/src` (225 Dateien): 1.477 Farbklassen-Vorkommen, 372 verschiedene; `slate` 550, `white` 158, `ak-*` 393, `sky` 86, `amber` 83,
`emerald` 69, `rose` 52, `blue`/`indigo`/`violet` 35, `red` 9; 395 `dark:`-Varianten, 159 `hover:`, **7 `focus-visible:`**; harte Hex-Werte in
`.tsx`: 15 × die Tokenwerte `#0d0f14`/`#f2f1ee` abgetippt (Werkzeugleiste, KalenderKopf, PosterKarte, Marken, db-karte), der Rest Anbieter-/Flaggenfarben.
Bilder: Scratchpad `design-regeln/bilder/vorher-*` (Woche, Panel, Filter, Suche, Abo, Patch Notes; 375/1280 px; hell/dunkel).

| Bedeutung | heute | Regel |
|---|---|---|
| Gewählt (eins von n) | fünf Formen: Akzent-Füllung (Woche/Monat), Text-Füllung schwarz/weiß (News-Chips, Patch-Notes-Pillen, Stream/Disc), Akzent-Unterstrich (Navigation), grüner Rand (Filter-Pillen) | Akzent-Füllung; Navigation Unterstrich; Filter-Pillen grüner Rand (Mehrfachauswahl). Umgesetzt 14.10.2026 (Woche/Monat, News-Chips, Patch-Notes-Pillen, Stream/Disc, Saison-Reiter, Navigation); ebenfalls 14.10.2026: Datumssprung (Monat, Tag) und UND/ODER-Schalter; Panel-Reiter in `folgen-bereich.tsx` (Paket-Reiter) ebenfalls Gewählt-Füllung, umgesetzt 25.11.2026 (die Reiter der Reihenliste entfielen am 20.10.2026) |
| Fokus | `ring-sky-400` in `ui.tsx` (= `#ff7a5c` in beiden Themen, hell 2,6:1 auf Weiß); Patch Notes eigener Outline; die meisten Knöpfe ohne eigene Regel (Browser-Standard) | ein Ring `ak-fokus`, überall |
| Hover-Fläche | fünf Werte (`ak-flaeche-2`, `white/10`, `slate-100`, `slate-50`, `slate-900/60`) | `ak-flaeche-2`, auf Fläche 2 `ak-flaeche-3`. **Umgesetzt 14.10.2026** (`hover:bg-slate/white/sky`, `dark:hover:`, `hover:brightness` = 0; Pillen mit Anbieterfarbe nehmen `hover:bg-ak-flaeche-2`, Meldungs-Chips der News einen inneren Ring `ak-leise`) |
| Hover-Rand | vier Werte (`ak-leise`, `slate-400`, `white/40`, `ak-akzent`) | `ak-leise`; Akzent nur bei Verweis-Chips im Panel. **Umgesetzt 14.10.2026**; Text bei Hover: `ak-text` (Links, Textknöpfe) |
| Amber | vier Bedeutungen: Warnung/Hinweis, Favoriten-Stern, Bugfix, Sonne im Themaknopf | Warnung; Stern → `ak-favorit-text`; Bugfix → `ak-warnung`; Sonne → `ak-favorit`. **Umgesetzt 14.10.2026** (`amber-` in `web/src` = 0); „Sprache offen“, TBA und „ungeklärt“ sind `ak-leise`; Mond → `ak-info` |
| Rot | `rose` (Ausschluss, Beleg-Dialog, Kino-Knopf) neben `red` (Fehler, Abo beenden) | `ak-fehler`; Kino-Knopf verliert das Rot. **Umgesetzt 14.10.2026** (`rose-`, `red-` = 0); Kino-Knopf ist Sekundärknopf, Kino-Punkt in den Neuigkeiten und Plakette auf dem Cover nehmen den Akzent |
| Grün | Pille gewählt, ✓ Deutsch, Feature | `ak-gut` für alle (eine Bedeutung: „ja/belegt“). **Umgesetzt 14.10.2026** (`emerald-` = 0) |
| Blau | Schnellfilter-Band, Nachtrag, Panel-Karte, Neuigkeiten-Marken | `ak-info`. **Umgesetzt 14.10.2026** (`blue-`, `indigo-`, `violet-`, `teal-` = 0): Violett (Nachtrag „Zusage“, „Geplant“, Stufe „angekündigt“, Karten Neuigkeiten/Reihe) ist Info, „angekündigt“ heißt überall Info; Violett bleibt allein `ak-katalog` |
| Deaktiviert | `opacity-30/40/50/60` | `disabled:opacity-45 disabled:cursor-default`. **Umgesetzt 14.10.2026** (`opacity-30/40/50/60` = 0); Zahlen in Chips stehen auf `opacity-70` statt `ak-sehr-leise`, weil `ak-sehr-leise` auf der gewählten dunklen Pille nur 3,9:1 hat (gemessen); noch nicht erschienene Cover (Saison, Reihe) auf `opacity-45` |
| Neutral | `slate` mit `dark:`-Paar an 550 Stellen | `ak-text`/`ak-leise`/`ak-flaeche-*` ohne `dark:` |
