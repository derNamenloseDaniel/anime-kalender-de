## Sammeln und Zusammenführen sind zwei Läufe — nur der zweite darf rot werden

Daniel am 30.08.2026: „mach die läufe stabil. wöchentlich und stündlich sollte nie
rot sein können, alles was sie machen ist sammeln und liefern. sie müssen keine
merge conflicts etc fixen, sie können irgendwo erstmal alles ablegen, das mergen
in bestand muss separat passieren.“

Der Anlass waren zwei rote Läufe an einem Tag, beide mit fertiger Arbeit:

| Lauf | woran er starb | woran es **nicht** lag |
|---|---|---|
| Wöchentlich (33313062428) | `check:bestand` fand einen Widerspruch im gebauten Datensatz | 58 Minuten Abrufe von fünf fremden Servern, alle durchgelaufen |
| Stündlich (33312972636) | eine doppelte `url:`-Zeile, geschrieben von einem **früheren** Lauf | der Lauf selbst hatte nichts falsch gemacht |

Seitdem gilt:

- **Die drei planmäßigen Läufe holen und reichen ein — sie schreiben nicht auf
  `main`.** `tools/quellen-pr.sh` legt den Fund auf einen Zweig `daten/<lauf>`,
  öffnet einen Pull Request und mergt ihn **nur**, wenn GitHub `MERGEABLE`
  sagt. Jeder Abruf trägt `continue-on-error`; fällt eine Quelle aus, macht der
  Rest weiter.
- **Probebau vor dem Merge (`daten-auf-abruf.yml` 31.10.2026, `refresh-hourly`/`refresh-data`/`refresh-weekly` 09.11.2026).** Daten-PRs
  überspringen die PR-Kette, der App-Merge ist ein Bypass: PR 2524 (`data:cartoons`)
  kam ohne Bau auf `main` und machte den Bestandsbau rot (adn-729, Cartoon-Häkchen
  ohne Handbeleg). Die Aktion `einreichen` kennt die Eingabe `bauprobe`; mit ihr
  fährt `tools/quellen-bauprobe.sh` nach `check:logic` und vor `gh pr create` den
  Datensatz-Bau mit dem Fund (`npm run data:bauprobe` = dieselben Schritte wie der
  Job PR-Datenbau). Rot = Marke `[Prüfung rot]`, Label, kein Merge, Grund in
  der Zusammenfassung des Laufs. Scheitert der Bau, läuft derselbe Bau
  (`data:bauprobe-basis`) auf HEAD^1 = main: scheitert er dort auch, ist das Rot
  geerbt und der Fund geht durch (Warnung „main ist schon rot“); ein Fund, der
  main repariert, baut grün. Binär, nicht je Fehler. Kosten: rund 2,5–4 Minuten
  je Lauf mit Fund (PR-Datenbau, gemessen 31.10.2026), bei rotem Bau etwa eine
  Minute mehr für die Basis. Messung 09.11.2026 (Bestandsbau seit 14.10.: 34 Rot-Folgen,
  19 mit nur Daten-Commits davor): Sendezeiten 12,5, Tagesquellen 2,5, Tiefendurchlauf 2,5,
  ADN 1, Anime2You 0,5 (je Folge geteilt, wenn mehrere Sammler davor lagen). Darum
  haben Tages- (`refresh-data`) und Wochenlauf (`refresh-weekly`) den Probebau;
  ADN laufende, Anime2You und die übrigen Einreicher noch nicht. Die anderen
  15 Rot-Folgen kamen von Code-Pushes oder hatten keinen Commit davor.
  **Nicht im Stundenlauf (09.11.2026, Prüfer PR 3282):** `refresh-hourly` hat `timeout-minutes: 59`
  bei 49 min Schrittgrenzen; Prüfung (bis 14 min) und Probebau (bis 15 + 10 min) passen im
  ungünstigsten Fall nicht hinein (49 + 25 = 74 min), und ein Hänger frisst den nächsten
  Stundenlauf. Der Wächter `sammler-pruefschritt-waechter` verlangt `bauprobe` an jedem
  Einreicher von Tages- und Wochenlauf und verbietet es im Stundenlauf (die reine
  Fristrechnung sieht den Stundenlauf nicht, sie zählt die Schrittgrenzen davor nicht mit).
  Sendezeiten, mit 12,5 der 34 Rot-Folgen der größte Anteil, bleiben damit ohne Probebau;
  ein leichter Probebau für den Stundenlauf wäre ein eigener Auftrag.
  **Folgelauf bei rotem Probebau (09.11.2026, `tools/quellen-pr.sh`, `tools/rote-sammler-prs.mjs`):**
  Der rote Fund wird als PR „[Prüfung rot]“ mit Label eingereicht und nicht gemergt; der Lauf
  endet grün. Der Fund-Schlüssel (Workflow/Job/Nachricht) ist je Fund fest: ein neuer roter PR
  desselben Funds schließt die älteren („Abgelöst durch …“, Zweig bleibt), es liegt je Fund
  höchstens einer offen, kein Stau. Der nächste Lauf holt auf main alles neu (der rote Fund
  ist dort nicht angekommen), legt einen eigenen Zweig an (Lauf-ID im Namen, kein Konflikt mit
  dem alten) und ist wieder rot oder, wenn der Fehler auf main behoben ist, grün und gemergt.
  In diesem Fall bleibt der alte rote PR offen, bis ihn die Wachphase (`rote-sammler-prs`,
  `laeufe-aufraeumen.mjs`) meldet; er wird nicht automatisch geschlossen.
- **Bleibt ein Pull Request wegen eines Konflikts offen, übernimmt
  `Claude — Daten-PR zusammenführen`** — der einzige Ort im Projekt, an dem ein
  Konflikt in Datendateien aufgelöst wird. Daniel dazu: „So ist es sicherer.
  Weil wenn die läufe committen könnte es trotzdem zu conflicts führen.“
