---
name: prueftisch
description: "Dauerauftrag: nebenbei und an Terminen Architektur, Workflows, Code, Skills und Regeln auf Schwachstellen prüfen. Lesen beim autonomen Modus und wenn Daniel eine Schwachstelle selbst fand."
---

# Prüftisch: Schwachstellen finden, bevor Daniel sie findet

Daniel, 16.10.2026: „solche improvements in zukunft selbstständig machen … prinzipiell alles
kann und sollte beobachtet und stetig verbessert werden“ — und: „ich will in zukunft solche
schwachstellen nicht mehr selber finden und anmeckern müssen“.

**Maßstab:** Jede Schwachstelle, die Daniel selbst meldet, ist ein Fehlschlag des Prüftischs
und bekommt neben den fünf Stufen (Skill `korrektur-schaerft-die-regel`) eine sechste Frage:
*Welcher Prüftisch-Bereich hätte das finden müssen, und warum nicht?* Die Antwort schärft
diese Datei (Bereich, Messgröße oder Rhythmus).

## Nebenbei beobachten — bei jeder Arbeit, nicht nur am Termin

Daniel, 19.10.2026: „sowas selbst beobachten und selbst solche vorschläge machen, ohne dass ich das
anmerken muss … performance, stabilität, effizienz, ideen“. Anlass: Er sah im Task-Manager 2 GB
Node-Last der Bauer auf seinem PC, bevor ich es tat. Die Termine unten fangen Trends; das hier fängt
das, was gerade vor Augen liegt.

**Wer:** ich und jeder Agent (Bauer, Prüfer, Analyst). Agenten bringen ihre Funde als „Vorschlag“
im Rückblick mit, **auch außerhalb des Auftrags**.

**Wann:** in jeder Wachphase, bei jedem Bericht, bei jeder Ausgabe, die ich ohnehin lese
(Laufzeiten, Logs, `gh pr checks`, Prozesse), und bei jeder Nachricht von Daniel. Daniels
Nachricht verrät oft, was ihn stört, auch wenn er nicht fragt.

**Liegegut (Daniel, 21.10.2026: „top prio punkte stehen gefühlt seit tagen auf queue“):** In jeder
Wachphase zwei Fragen: Hat eine Top-Prio-Zeile in `stand.md` einen Stand älter als 24 h? Liegt ein
offener PR mit Prüfer-Urteil „ändern“ oder Konflikt länger als 24 h ohne Besitzer? Beides bekommt
in derselben Wachphase einen Besitzer oder einen neuen Stand mit Datum. Anlass: PR 1454, 1403, 1394
lagen 4–5 Tage, während die Merge-Reihe nur „ok“-PRs sah.

**Linsen.** An jeder Stelle stelle ich kurz die fünf Fragen:

| Linse | Frage | Typische Signale |
|---|---|---|
| Performance | Was ist langsam oder schwer, und für wen? | Laufzeit über der Erwartung, Warten auf CI/Deploy, Last auf Daniels Rechner (CPU, RAM, Lüfter), Tokens je Ergebnis, Seitengewicht/Ladezeit live |
| Stabilität | Was bricht zufällig oder ganz? | Flakes, uhrzeit- oder reihenfolgeabhängige Tests, main rot, wiederholte Neustarts, Sperren und Kontingente |
| Effizienz | Was wird doppelt oder von Hand getan? | gleicher Fehler 2×, gleicher Handgriff 3×, Agenten warten aufeinander, Prüfung ohne neue Aussage (z. B. lokal, was die CI ohnehin fährt) |
| Last-Ort | Läuft es dort, wo es am wenigsten stört? | Schweres auf Daniels PC statt in Actions/Cloudflare, Abrufe von Daniels IP, Arbeit im Vordergrund |
| Ideen | Was brächte dem Projektziel oder Daniel mehr? | Lücke im Bestand, Nutzerwunsch zwischen den Zeilen, Werkzeug, das es anderswo schon gibt |

**Ein Signal wird zum Vorschlag**, wenn es messbar ist oder sich wiederholt. Der Vorschlag hat eine
Zeile: Befund mit Zahl, Vorschlag samt Untergrenze, Nutzen und Kosten.

**Entscheiden statt sammeln.** Jeder Vorschlag, von mir oder einem Agenten, bekommt im selben Zug
eine von drei Entscheidungen:
- **umsetzen:** sofort, wenn klein, sonst als Auftrag an einen Bauer;
- **„Als Nächstes“** in `stand.md`, mit Priorität;
- **verworfen**, mit Grund als Zeile in `lehren.md`.

Nur Geld, Außenwirkung, schwer Umkehrbares und die Umkehr einer Daniel-Entscheidung werden eine
F-Zeile. Ein Vorschlag ohne Entscheidung ist ein Fehler wie ein Bericht ohne Nachprüfung.

**Gegenprobe wöchentlich (montags, mit den Daniel-Funden):** Ich zähle die eigenen Vorschläge
(umgesetzt, verworfen) und die Daniel-Funde, die eine Linse hätte fangen müssen. Ziel: Die eigenen
Vorschläge steigen, die Daniel-Funde sinken.

## Rhythmus (fest, nicht nach Gefühl)

- **Täglich, erste Wachphase des autonomen Modus:** ein Bereich aus der Rotation unten an einen
  Analysten (Sonnet, Bericht nach `daniel-zum-abarbeiten/berichte/JJJJ-MM/prueftisch-<bereich>-<datum>.md`).
  Welcher Bereich dran ist, steht im Protokoll unten (ältester zuerst).
- **Täglich, Testlauf (seit 10.11.2026):** `node C:/code/ai/__assets/tools/alle-tests.mjs` fährt alle Tests unter
  `__assets/tools`; Rot bekommt einen Besitzer (Bauer-Auftrag oder Eintrag in `stand.md`).
- **Bei jedem Daniel-Fund sofort:** der zuständige Bereich außer der Reihe.
- **Wöchentlich (montags):** die Daniel-Funde der Woche zählen (Transkripte/`lehren.md`). Ziel ist
  null; steigt die Zahl, ist der Rhythmus zu dünn.

## Bereiche (Rotation)

| Bereich | Messgröße (gemessen, nicht geschätzt) |
|---|---|
| Daniel-Funde | Was hat Daniel in 7 Tagen gemeldet, das ein Mechanismus hätte fangen können? |
| Durchlaufzeit | Auftrag → live, PR → Merge, CI-Dauer, Deploy-Dauer (Median, p90) |
| Prüfung | Prüfer-Runden je PR, Befunde, die erst Runde 2+ fand, Mutationen, die überleben |
| Delegation | Agenten-Leerlauf, Doppelarbeit, Berichte ohne Beleg, Tokens je Ergebnis |
| Priorisierung | Wie lange lagen Top-Prios ohne Agenten? Was lag in „Als Nächstes“ > 3 Tage? |
| Code | `check:umfang`, Dateien > 800 / Funktionen > 80 Zeilen, tote Pfade, doppelte Helfer |
| Daten | Unzuordenbares, Lücken, Widersprüche je Quelle — Trend gegen Vorwoche |
| Tooling & Läufe | rote/abgebrochene Läufe, Flakes, Kontingente (D1, API) |
| Ressourcen & Last-Ort | Last auf Daniels PC je Agent (`prozess-inventur/inventur.mjs --alle`: Node-RAM/CPU), was davon in Actions laufen könnte, Tokens je Auftrag, Actions-Dauer |
| Skills & Regeln | Widersprüche, Doppelungen, Veraltetes, Regeln ohne Wächter, Lücken in `lehren.md` (Tage mit Daniel-Fund ohne Lehre) |
| Oberfläche, Mobil & Erweiterung | Trefferprobe (`elementFromPoint`) aller sichtbaren Links/Knöpfe, Überlappung, Lesbarkeit bei 360 px und beiden Themen, Stiländerung der Gastseite durch die Erweiterung |

**Prüfungslücke Gegenprobe (26.11.2026, PR 5101):** Eine Gegenprobe gilt erst, wenn ihr Fall nachweislich den geprüften Zweig erreicht (Fixture traf die neue Bedingung nicht, Test grün ohne Prüfwert); Bauer und Prüfer setzen je neuer Bedingung einen Mutanten und zeigen ihn rot (Skill `pruef-technik`).

**Dichte (ab 16.10.2026):** Funde wiederholen sich binnen 4 Tagen, eine Runde über 10 Bereiche
dauert 10 — darum täglich **zwei** Termine: der älteste Bereich der Rotation **und** die Klasse mit
den meisten Daniel-Funden ohne Wächter. Ausgangswert Daniel-Funde 09.–16.10.: **59** (Oberfläche 21,
Daten 18, Workflow/CI 12, Rest 8); Wochenzahl im Protokoll fortschreiben. Zählquelle (seit 01.12.2026):
`node C:/code/ai/__assets/tools/daniel-funde-zaehlen.mjs <von> <bis> <ausgabe.txt>` liefert die echten Nachrichten
ohne Kompaktier-Zusammenfassungen (sonst 3 von 4 Zeilen); Fund/Wunsch/Frage trennt der Analyst von Hand.

## Ablauf je Termin

1. Analyst misst die Messgröße, vergleicht mit dem letzten Bericht desselben Bereichs, nennt die
   drei größten Schwachstellen mit Beleg und je einen Vorschlag samt Untergrenze.
2. Ich entscheide selbst (Rahmen: Regel „Selbstständig aufs Projektziel hinarbeiten“) und setze
   um — Bauer-Auftrag, Skill- oder Regel-Schärfung; nur Geld, Außenwirkung, schwer Umkehrbares
   oder eine Umkehr einer Daniel-Entscheidung kommen als F-Zeile nach `stand.md`.
3. Jede Umsetzung wird mehrstufig beobachtet (sofort, ~5 Fälle, Tag, Woche).
4. Eine Zeile ins Protokoll unten: Datum, Bereich, Befund, Maßnahme.
5. Vorschlags-Ledger (seit 01.11.2026, PR 2611): im Hauptordner von anime-kalender-de
   `node tools/vorschlags-ledger.mjs` laufen lassen; neue Zeilen in
   `daniel-zum-abarbeiten/listen/vorschlaege-offen.md` je Zeile mit „verankern“ (Lehre an der
   passenden Stelle) oder „verwerfen“ (Grund) abschließen. Stichwortabgleich ist grob; Schwelle
   70 % am 08.11. gegen echte Treffer nachmessen.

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

- 21.10.2026, Code (Termin): check:umfang grün, Überlänge pipeline 13.239 → 9.425 seit 26.09.; Funde: 62× „heute“ in UTC trotz Zeitzonenregel (kein Wächter), ~27 lokale `norm`, 12 tote Exporte. Maßnahmen: Bauer Wächter + Umstellung auf `todayIso()`, Rest „Als Nächstes“.
- 05.11.2026, Daten (Termin, erstmals): 15 Releases mit `sources: []` im fertigen `releases.json` (niemand prüft den fertigen Datensatz, `data:validate` nur Kuratiertes); Netflix-Prüfliste 5 → 71 in einer Woche, `22-belege-ohne-fundstelle` 27 → 93; ADN 8 Tage ohne Erfolg. Maßnahmen: Bauer Quellen-Wächter am fertigen Datensatz; Wächter „Restliste wächst“ und Bündelung der Beleglisten in Als Nächstes. Bericht `berichte/prueftisch-daten-2026-11-05.md`.
- 10.11.2026, Oberfläche, Mobil & Erweiterung (Termin, erstmals): live 360 px, beide Themen, 5 Routen: 0 echte Trefferprobe-Befunde, kein Überlauf; Kontrast < 4,5:1 nur hell (News 97 Verdachtsfälle, Messung grob), 148 Textknoten < 12 px in der Datenbank. Die gemeldete Überlappung „Im Fernsehen anzeigen“ × „+1 um 22:10“ ist ein Messartefakt (nach dem Scroll der Trefferprobe liegt der geklebte Kopf über der Reihe; frisch geladen keine Überlappung). Maßnahme: Trefferprobe um Monat/News/Quellen und Mehrzeilen-Links erweitert. Ausgangswert „59“ (Daniel-Funde) gilt für 09.–16.10.; eine Zählquelle für Daniel-Funde fehlt (Vorschlag offen). Bericht `berichte/prueftisch-oberflaeche-2026-11-10.md`.
- 11.11.2026, Skills & Regeln (Termin, erstmals): 20 von 33 harten Regeln ohne Wächter; Hook-Meldungen, Skills und Regeln zeigten auf den seit G4 leeren globalen Regelordner (13 Stellen) und auf einen nicht vorhandenen Hook, zwei überholte Skills (Footer, Sitzungswechsel) lagen noch im Bestand. Maßnahme: Verweise nachgezogen, Skills gelöscht, Wächter `.claude/hooks/anleitungs-pfade.js` (Pfade in Anleitungen und Hook-Texten müssen existieren, bekannte Reste als sinkende Liste). Offen: bauer.md, pruefer.md, delegieren-und-parallelisieren (PRs 3248/3413/3414), Memory-Widersprüche, Größe bauer.md 115 KB. Bericht `berichte/prueftisch-skills-regeln-2026-11-11.md`.
- 19.11.2026, Prüfung (Termin): 571 von 1278 Prüfer-Kommentaren „nicht beurteilt, Kette lief noch“; 29 % der PRs „ändern“ (28 mehrfach); Überlebende Mutanten nicht ablesbar. Maßnahmen: PR 4271 Prüfer schweigt bei laufender Kette, PR 4270 „Überlebende: N von M“, Fehlalarm-Liste vorab für neue Erkennungswerkzeuge (`bauer.md`/`pruefer.md`). Bericht `berichte/2026-11/prueftisch-pruefung-2026-11-19.md`.
- 24.11.2026, Durchlaufzeit (Termin): 17.–23.11., 361 Hand-PRs: offen → Merge Median 44 min, p90 192 (Agent-PRs 92/366); offen → live 65/211 min (16.10.: 74). Kette 8,4 min, Prüfer 3,2, Deploy 11,8, Deploy-Stau 0. Die Zeit liegt in Ketten-Wiederholungen (Median 2, p90 5 Läufe je PR; 230 von 1248 abgebrochen, 107 rot) und im Warten nach Grün (Median 10, p90 71 min, Tagesmedian 5 → 34 min bei 43 → 102 Hand-Merges). Maßnahmen: rote Läufe nach Schritt auszählen (Als Nächstes), `tage.jsonl` um p90 und Läufe je PR ergänzen; Auto-Merge für Stufe 0 verworfen (Entscheidung 19.10.: nichts mergt von selbst). Messfalle: `gh run list --limit 1000` kappt still, je Tag mit `--created` holen. Bericht `daniel-zum-abarbeiten/berichte/2026-11/prueftisch-durchlaufzeit-2026-11-24.md`.
- 30.11.2026, Priorisierung (Termin, erstmals): 76 von 80 Zeilen in „Als Nächstes“ älter als 3 Tage (2–33 T); alle fünf kritischen „In Arbeit“-Punkte 48–68 h ohne Agent — die Liegegut-Regel sieht nur PRs, nicht Stand-Zeilen; `naechster.mjs` sortiert Art vor Ziel (Daten-Punkte hinter Autonomie-Aufträgen). Maßnahmen: Abgleich der kritischen Zeilen sofort (Analyst), Ziel vor Art in `naechster.mjs` (Cloud), Leerlauf-Wache für Stand-Zeilen und Verfall „angefangen ohne Agent > 14 T“ in Als Nächstes. Bericht `daniel-zum-abarbeiten/berichte/2026-11/prueftisch-priorisierung-2026-11-30.md`.
- 01.12.2026, Daniel-Funde 24.–30.11. (Termin): 32 Funde aus 111 echten Nachrichten, 25 ohne Wächter (78 %; 16.10.: 59/30). Klassen Daten 11, Oberfläche 8, Workflow/Betrieb 6, Arbeitsweise 5, Rest 2. Maßnahmen: Zählwerkzeug `daniel-funde-zaehlen.mjs` abgelegt; Oberfläche-Pflichtzeile in der Auftragsvorlage (Skill `delegieren-und-parallelisieren`); Daten-Zähler-Ratchet (gleiche Adresse bei mehreren Pillen, „deutsch“ ohne Beleg), Frischewache im Cloudflare-Wecker und die Frage, warum `tools/uhr-in-tests.mjs` den Datumstest vom 26.11. nicht fing, gehen in den Orchester-Nachtrag 01.12. Bericht `berichte/prueftisch-daniel-funde-2026-12-01.md`.
- 05.12.2026, Delegation (Rotation, ältester Bereich): 8 von 38 Lehren (30.11.–04.12.) aus Aufträgen mit falschen Vorbedingungen (gemergter PR, nicht versionierte Datei, falsches Skript); Runde-1-Quote 85,8 → 78,9 %; Bauer-Leerlauf 10,6 % der Wandzeit. Maßnahmen: Auftrags-Vorflug (Cloud-Bauer, PR 6008); Runde-1-Quote am 12.12. nachmessen, weil PR 5983 (Vorprüfung: Werkzeug ohne Test rot) erst seit 05.12. wirkt; Leerlauf verworfen, weil ein neuer Bauer je Nachbesserung teurer ist als das Warten bis zum Prüfer-„ok“ (`runden.md`). Bericht `berichte/prueftisch-delegation-2026-12-05.md`.
- 05.12.2026, Daten (Rotation, meiste Daniel-Funde ohne Wächter): tv-de 29 Tage gesperrt ohne Blocker; „offen“ in `data/maengel.json` sinkt durch Ausnahmen (bild-fremdsprachig −181 offen, +181 Ausnahme, 0 behoben); 14 `folgenzahl-widerspruch` unverändert seit 16.11., Prime-Kanal ohne Urteil 103 → 105. Maßnahmen: tv-de kein Bau (bewusste Frist 30 Tage, Besitzer F129); Δ-Ausnahme/Δ-behoben in `tools/maengel.mjs` (Cloud-Bauer); Alterswache und Prime-Wächter in die Queue. Funde vom 01.12. nicht gemessen (Bericht nicht versioniert). Bericht `berichte/2026-12/prueftisch-daten-2026-12-05.md` (PR 6006).
- 06.12.2026, Tooling & Läufe (Termin): 29.11.–05.12., Stichprobe 5129 Läufe (Suche kappt bei 1000 je Fenster, 05.12. fehlt; Abrufbudget um ~64 überschritten): 168 rot (4,4 %), 188 abgebrochen, 0 timed_out; Mutationsprobe 95 der 168 roten (38 % ihrer Läufe), 13 Flakes (Vorbericht 19.10.: 0); `aussehen-pruefen` 32 von 47 abgebrochen. Logs, Fehlschritte und Kontingente nicht gemessen; Vorbericht nicht versioniert, Wirkung früherer Maßnahmen nicht belegbar. Maßnahmen: Messwerkzeug `laeufe-messen.mjs` mit Fensterhalbierung und Budgetzähler, Schritt-Auszählung roter Läufe, Rot-Arten der Mutationsprobe trennen, `aussehen-pruefen` früher aussteigen. Bericht `berichte/2026-12/prueftisch-tooling-laeufe-2026-12-06.md`.
- 06.12.2026, Ressourcen & Last-Ort (Termin, lokal gemessen 12:50): CPU 10 %, RAM 40 %, 3 bash und 1 node, 0 Waisen, 0 Fristüberzieher (`inventur.mjs --alle`), 1 Worktree. Fund: Zwei Worktrees waren ohne `worktree-junction.sh --weg` abgebaut; zurück blieben Ordner mit `node_modules`-Junction auf den Hauptordner (behoben, Lehre in `lehren.md`, Regel stand schon in `delegieren-und-parallelisieren`). Bauer liefen alle in der Cloud, lokal nur Prüfer. Keine Maßnahme nötig.

- **Marke gestrichen? Reihenfolge der Schreiber nachrechnen (29.11.2026, PR 5388):** Die Ausgabedatei zeigt nicht, welche Quelle eine Marke gesetzt hat. Wer eine Marke streicht, sucht alle Schreiber (`grep "deErstausgabe = "`) und rechnet die Rückrechnung in deren Bau-Reihenfolge, sonst zählt er Titel, die eine frühere Quelle schon trägt (96 behauptet, höchstens 11 betroffen).
