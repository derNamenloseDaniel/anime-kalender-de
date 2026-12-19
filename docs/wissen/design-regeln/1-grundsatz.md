## 1. Grundsatz

- **Ein Akzent, Orange** (`--ak-akzent`). Er steht für „hier geht es weiter“: Klickbares mit Gewicht, der gewählte Reiter, Heute, Läuft.
  Keine zweite Markenfarbe. Teal, Violett, Blau, Gold sind **Kennfarben** mit je genau einer Bedeutung (Abschnitt 4), nie Schmuck.
- **Das Thema tragen die Tokens.** Ein `ak-*`-Token hat je Thema einen Wert; neuer Code schreibt nie `dark:`-Paare und nie `slate`/`sky`.
  Die Umbelegung von `slate`/`sky` in `styles.css` ist eine Brücke für Altbestand (26.09.2026) und wird mit den Aufträgen abgebaut (Stand 11.12.2026: `slate-` 1, `sky-` 0, `dark:` 3, ab 13.12.2026 0 Vorkommen in `web/src`, siehe Abschnitt 7; die Umbelegung selbst steht weiter in `web/src/styles.css` ab Zeile 578).
- **Farbe ist nie das einzige Merkmal.** Gewählt trägt `aria-pressed`/`aria-current`/`aria-selected` und Gewicht oder Füllung, Ausgeschlossen
  ist durchgestrichen und trägt ⊘, Links sind unterstrichen, Deaktiviertes ist blass **und** ohne Zeiger, Fokus hat einen Ring.
- **Kontrast AA**: Text 4,5:1, Zeichen/Ränder/Füllungen 3:1 — nachgerechnet, nicht geschätzt (Abschnitt 3).
- Kein neuer Hex-Wert außerhalb `styles.css`. Ausnahmen: Anbieter- und Flaggenfarben (`detail/pillen.tsx`, `filter/Flagge.tsx`, `shared/types.ts`),
  der Kino-Saal (`.ak-saal-*`, bewusst themenunabhängig).
