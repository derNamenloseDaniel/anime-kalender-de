# Protokoll (1): ab 16.10.2026

*Teil des Skills `prueftisch` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: um den letzten Befund eines Bereichs nachzulesen.*

## Protokoll

- 16.10.2026, Durchlaufzeit (angestoßen durch Daniel): Auftrag→live Median 74 min → Vorprüfung,
  Deploy-Abbruch-Fix, Prüfkette parallel, Deploy aus geprüftem Build.
- 16.10.2026, Daniel-Funde: 59 Funde in 7 Tagen, 30 ohne Wächter ([Bericht](../../../../code/ai/anime-kalender-de/daniel-zum-abarbeiten/berichte/2026-10/prueftisch-daniel-funde-2026-10-16.md)).
  Maßnahmen: Kalender-Plausibilitätsprüfung (nur sinkender Zähler), Trefferprobe auf alle Links/Knöpfe
  und den Erweiterungskasten, Prüfer-Vorgaben „Screenshot mobil bei web/src“ und „Mod/Hook/Workflow
  braucht Test“, Bereich Oberfläche ergänzt, zwei Termine je Tag.
- 16.10.2026, Durchlaufzeit (eigener Fund): drei PRs (1345, 1348, 1352) hängen am selben Textkonflikt
  in `.github/workflows/pr-pruefer.yml`, weil jede Prüfer-Vorgabe ans selbe Prompt-Ende angehängt
  wird. Maßnahme offen: Vorgaben als eigene Dateien außerhalb von `workflows/` (eine je Vorgabe,
  vom Workflow eingelesen) — beseitigt Konflikte.
- 16.10.2026, Prüfung (eigener Fund): Der CI-Prüfer gab die parallele Kette frei, obwohl der
  Cache-Schlüssel den Lock-Abgleich von `npm ci` verschluckte und acht Workflow-Mutationen grün
  blieben; erst der Agent-Prüfer fand das. Maßnahme: Vorgabe in `agents/pruefer.md` (Cache ersetzt
  Prüfung; YAML-Mutationen). Bei CI-Freigaben für Workflows und Tooling bleibt der Agent-Prüfer Pflicht.
- 18.10.2026, Delegation (Daniel-Fund): Opus-Agenten ohne `effort` erbten `medium` aus der
  Frontmatter; die Skill-Zeile „effort immer mitgeben“ war Vorsatz. Maßnahme: Hook
  `agenten-grenze.js` lehnt Opus ohne `effort` ab (getestet), beide Agenten mit high neu gestartet.
- 19.10.2026, Ressourcen (Daniel-Fund): 2,1 GB Node und 20 % CPU auf Daniels PC durch lokale
  `check:logic --alle` und Mutationsproben der Bauer. Keiner der Bereiche hatte den Last-Ort im Blick.
  Maßnahmen: F40 (schwere Prüfungen in die PR-Kette), Bereich „Ressourcen & Last-Ort“, Abschnitt
  „Nebenbei beobachten“ mit Linsen für mich und alle Agenten.
- 19.10.2026, Tooling & Läufe (eigener Termin, Anlass Verklemmung): vier main-weite Ursachen, jede
  Fix-PR an der Pflicht-Kette der anderen gescheitert; Bestandsbau 26 % der Woche rot, 13 h ohne
  Deploy, 0 Flakes. Ursache: Bestandsprüfungen laufen erst nach dem Merge, kein zeitgesteuerter
  Wächter. Maßnahmen: PR 1386 fertig, Listenprüfung vor dem Bau-Commit, Wächter in
  `wecker-wache.yml` (stand.md „Als Nächstes“ 🔴); Ausnahmeliste „bekannt rot“ verworfen.
