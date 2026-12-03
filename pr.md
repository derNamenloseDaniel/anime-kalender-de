<!-- titel: Wächter meldet Stand-Zeilen, die auf einen lokalen Platz warten -->
Basis: zug

Remote zuerst (Daniel 13.11./21.11.2026): `agenten-grenze.js` prüft nur den Start eines Agenten, nicht das geplante Warten. Dieses zweite Tor fängt das Warten selbst in `stand.md`.

Geänderte Dateien:
- `.claude/hooks/stand-waechter.js`: neue Funktion `lokalWarten()`, eingehängt in `waechterAbschnitte()`. Meldet Handzeilen in „In Arbeit“ und „Als Nächstes“, die auf „lokalen Platz“ / „freien lokalen“ warten, außer sie tragen „Lokal nötig:“.
- `tools/stand-waechter.test.mjs`: drei Fälle (gemeldet; mit „Lokal nötig:“ nicht; „beim nächsten freien Platz“ ohne „lokal“ nicht).

Beleg: neuer Test gegen origin/zug rot (erster Fall schlägt fehl), mit der Änderung grün.
