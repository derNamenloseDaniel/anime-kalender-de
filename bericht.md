# Bericht waechter-lokal-warten-0312
- Neue Funktion `lokalWarten()` in `.claude/hooks/stand-waechter.js`, in `waechterAbschnitte()` eingehängt (In Arbeit + Als Nächstes).
- Muster: `lokale[nr]? Platz` und `freien lokalen`; Ausnahme: „Lokal nötig:“ in der Zeile.
- Test: `tools/stand-waechter.test.mjs`, drei Fälle; gegen origin/zug rot, danach grün (nur dieser Test lokal gelaufen).
- Code-Zweig `fix/waechter-lokal-warten-0312` gepusht (Basis origin/zug); kein PR eröffnet.
- Rückblick: stand-prs.js meldete beim Start einen ENOENT auf `stand.md.pr-sperre` (Windows-Pfad in der Cloud) — unbeachtet, nicht Teil des Auftrags.
