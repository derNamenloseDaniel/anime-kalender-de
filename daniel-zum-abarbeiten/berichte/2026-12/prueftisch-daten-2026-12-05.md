# Prüftisch Bereich Daten — 05.12.2026

Stand der Messung: 05.12.2026 ~06:10 UTC, Zweig `origin/zug` (f2dcdd7e), Klon ist flach (`git rev-parse --is-shallow-repository` = true).

## Messgrößen und Trend

| Größe | 28.11. | 05.12. | Quelle |
|---|---|---|---|
| Titel | 2927 | 2926 | `data/bestand-historie.jsonl` |
| Titel mit Verweis | 1735 | 1734 | dito |
| Titel ohne Urteil (`ohneUrteil`) | 140 | 133 | dito |
| Titel mit Synchro | 1698 | 1700 | dito |
| Prime-Kanal ohne Urteil | 103 | 105 | dito, `kanalOhneUrteil.primevideo` |
| Kanal-Titel ohne Synchro | 18 | 21 | dito, `kanalTitelOhneSynchro` |
| Releases / Termine | 944 / 4696 | 951 / 4717 | dito |
| Releases mit `sources: []` | 15 (05.11.) | 0 von 951 | `public/data/releases.json` |
| Mängel offen gesamt | nicht gemessen | 1956 (W3: 353) | `data/maengel.json` |

- Mängel-Trend gegen die Vorwoche: **nicht gemessen** — `git log -- data/maengel.json` reicht im flachen Klon nur bis 04.12. (6 Commits). Tagesvergleich 04.→05.12.: nur `bild-fremdsprachig` bewegt sich (offen 337 → 156, Ausnahme 512 → 693).
- Quellen: 49 in `data/source-health.json`; 5 Blocker in `public/data/blocker.json` (adn, anisearch-cover-eigen, cinestar, cr-einzelwerke, cr-filmbloecke).
- Offline gelaufen und grün: `check-invarianten.ts`, `check-quellen-schreiber.ts` (48 Fristen, 87 Schreiber, 0 ohne Schreiber), `check-sources.ts` (Exit 0, meldet 5 stumme Quellen).
- Einschränkung: `check-stumme-quellen.ts` hat beim Lauf selbst Abrufe versucht (tv.de HTTP 403, RTL+ HTTP 500). Verbotene Hosts (aniSearch, fernsehserien.de, wunschliste.de, joyn) wurden nicht abgerufen; der Lauf war trotzdem nicht „ohne Netz“.

## Wächter zu den Funden vom 01.12.

`daniel-zum-abarbeiten/berichte/2026-12/prueftisch-daniel-funde-2026-12-01.md` ist im Repo **nicht vorhanden** (Ordner ignoriert, im Klon nicht ausgecheckt). Die elf Daten-Funde sind damit **nicht gemessen**, eine Wächter-Zuordnung je Fund war nicht möglich.
Ersatz: Funde aus dem Protokoll 05.11.2026 (Daten):
- „Releases mit `sources: []`“: heute 0 von 951 (`public/data/releases.json`). Ein Wächter am fertigen Datensatz ist nicht eindeutig gefunden: `grep` nach „ohne sources“ in `pipeline/lib/invarianten*.ts` liefert keinen Treffer; `pipeline/bau/eigene-titel.ts:78` prüft nur Handeinträge. Der Wert 0 ist also gemessen, aber nicht belegt abgesichert.
- „ADN 8 Tage ohne Erfolg“: Wächter vorhanden und wirksam, `public/data/blocker.json` führt `adn` (seit 02.12.04:07 UTC, „keine Folge mit vde gefunden“).
- „Grün, aber leer“: Wächter `tools/quellen-leer.mjs` (`LEER_TAGE = 3`), `check-sources.ts:58` ruft ihn auf; meldet heute `tmdb-banner` (4,6 Tage leer).

## Die drei größten Schwachstellen

### 1. Gesperrte Quelle ohne Blocker (tv-de) und lange stumme Quellen

Beleg: `data/source-health.json`: `tv-de` letzter Erfolg vor 29,3 Tagen, Lauf vor 0,3 Tagen, Fehler „gesperrt (HTTP 403)“; `link-check` ebenfalls `gesperrt: true` (letzter Erfolg vor 4,7 Tagen). Beide stehen **nicht** in `public/data/blocker.json` (5 Einträge, ohne tv-de). Stumm gelistet, aber ohne Besserung: `anisearch-cover-eigen` 30,7 Tage, `cr-einzelwerke` und `cr-filmbloecke` je 21,5 Tage, `cinestar` 12,0 Tage, `adn` 3,1 Tage (`lastCount` 0).
Wirkung: Fernsehtermine kommen seit rund vier Wochen nicht aus dieser Quelle; ob die Statusanzeige die Sperre anderswo zeigt: nicht gemessen.
Vorschlag: Eine Quelle mit `gesperrt` oder Fehler und `lastOk` älter als 7 Tage wird Blocker; ab 21 Tagen ohne Erfolg eigene Zeile in „Als Nächstes“ mit Entscheidung „reparieren oder abschalten“.
Untergrenze: Test in `pipeline/check-sources.ts` (oder `tools/quellen-leer.mjs`) mit dem Fall tv-de (gesperrt, 29 Tage) muss ohne die Änderung rot sein (Mutante: Schwelle auf 365 Tage → rot); `blocker.json` heute 5 → mindestens 7 Einträge, danach nie mehr „gesperrt ≥ 7 Tage“ ohne Blocker.

### 2. „Offen“ sinkt durch Ausnahmen, nicht durch Reparatur

Beleg: `data/maengel.json`, Vergleich Stand 04.12. (c1e5a8ed) gegen 05.12.: `bild-fremdsprachig` offen 337 → 156 (−181), Ausnahme 512 → 693 (+181), behoben unverändert. Gleichzeitig: `kein-weg` 186 offen + `erstausgabe-ohne-weg` 162 offen (W3, nach `node tools/maengel.mjs`); davon ≤ 2020 je 132 zurückgestellt. Offene W3-Zeilen gesamt 353.
Titel-Beispiele der W3-Spitze (`node tools/maengel.mjs --top 20`): 13709 AFRO SAMURAI Movie, 4073 Angriff der Dino Monster, 130253 Beyblade Burst QuadDrive, 2827 Calimero, 10014215 Demon Slayer: Kimetsu no Yaiba – Das Band der Geschwister — alle „kein Termin“, „kein-weg“.
Wirkung: Die Wochenzahl „offen“ taugt nicht als Trend; ein Sprung nach unten kann nur eine Verschiebung sein.
Vorschlag: `tools/maengel.mjs` weist Ausnahme-Zuwachs und Behoben-Zuwachs je Art getrennt aus (Spalten Δ-Ausnahme, Δ-behoben seit Vorstand) und meldet in der Wochenwache, wenn Δ-Ausnahme > Δ-behoben.
Untergrenze: Fixture mit −100 offen / +100 Ausnahme / 0 behoben muss die Warnung auslösen; heute (04.→05.12.) würde sie für `bild-fremdsprachig` auslösen (+181 gegen 0).

### 3. Widersprüche und Zuordnungslücken wandern nicht

Beleg: `folgenzahl-widerspruch` 14 offen (11 Ausnahme), alle 14 mit „seit 2026-11-16“ (`data/maengel.json`), u. a. 508 Hamtaro, 2043 Cat’s Eye, 98873 Overlord (Movies), 131586 86: Eighty Six – Teil 2, 146984 Attack on Titan: Final Season – The Final Chapters, 188055 Tayo: Der Kleine Bus 2. `titel-de` 5 offen (u. a. 109002 Code Geass: Boukoku no Akito 2 Picture Drama), `tv-sichtung-ohne-folge` 3 (15 Eyeshield 21, 5027 Yuna & Stitch, 10012621 Super Wings). `public/data/meta.json`/Historie: `ohneUrteil` 133 (28.11.: 140, −7), aber `kanalOhneUrteil.primevideo` 103 → 105 und `kanalTitelOhneSynchro` 18 → 21.
Wirkung: Widersprüche stehen länger als die Lebensdauer des Registers (19 Tage) unverändert; Prime-Kanal-Lücke wächst langsam.
Vorschlag: Für Mängelarten mit `wer: hand:…` eine Alterswache: Zeile offen > 14 Tage → Eintrag in „Als Nächstes“ mit Titel-ID; Prime-Kanal-Lücke als Wächter „darf nicht über den Stand der Vorwoche wachsen“.
Untergrenze: Alterswache meldet heute genau die 14 `folgenzahl-widerspruch`-Zeilen (Messprobe), Prime-Kanal-Wächter ist rot bei 105 > 103 (Vorwochenwert aus `data/bestand-historie.jsonl`); beide Tests werden ohne die Neuerung rot (Mutante: Schwelle 999).

## Nicht gemessen

- Mängel-Trend gegen die Vorwoche (flacher Klon, Historie ab 04.12.).
- Daten-Funde vom 01.12. und ihre Wächter (Bericht fehlt im Repo).
- Ob die Statusanzeige die tv-de-Sperre außerhalb von `blocker.json` zeigt.
- Widersprüche je Quelle über die Mängelart `folgenzahl-widerspruch` hinaus; Namen der Titel 1941, 2108, 108972, 129610, 154147 (keine Titelauflösung gelungen).
- `lehren.md` 28.11.–04.12.: nur die ersten 400 Zeichen je Eintrag gelesen (18 Zeilen); keine Zeile davon handelt von Quellenausfällen.
