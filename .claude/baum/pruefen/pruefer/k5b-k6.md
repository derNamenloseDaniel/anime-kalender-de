# K5b bis K6

Detail zu `.claude/agents/pruefer.md`, Klassen K5b bis K5l, K6. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- **K5b Namensabgleich:** Fall „gleicher Name, anderes Jahr“ bekommt weder Weg noch Synchro.
- **K5c Soll aus der Quelle:** Soll aus der Quellenzeile (`aussagen.json`, Beleg), nie aus der Regel des PR; Phasen-Fixtures per `AK_PHASE_ZUSTAND=<phase> AK_PHASE_TITEL=<id> npx tsx pipeline/build.ts` (nach `node tools/cache-holen.mjs`).
- **K5d Reihenfolge-Bindung:** Renderlauf mit Treffern im ersten und letzten Bereich.
- **K5e Titelabgleich:** Fälle „Film/Spin-off gegen Serie“, „Teil 2 gegen Teil 1“, „gleicher Name, andere Folgenzahl/Format“; nur kurze Köpfe prüfen lässt Folgewerke durch, „Messpunkte nach N Fällen“ ist Befund.
- **K5f Neuer Seitenpfad der Erweiterung:** Takt-Test mit ganz geladenem Skript auf dieser Pfadart.
- **K5g Knopf-Eingang:** Test am ganzen `amazon.js` (zweite Seite ohne Antwort, Neuladen); neuer Eingang in `letzterStand`.
- **K5g Keine Fenster:** Proben headless (`LAUFSTATUS_UNSICHTBAR=1`); sichtbares Fenster ist Auflage; Prozessstart unter Windows per `tasklist /V` (Fenstertitel „Nicht zutreffend“) aus einem Elternprozess ohne Konsole belegen.
- **K5h Klick auf Fremdseiten:** Ereignismessung der echten Seite, Capture-Listener mit `stopPropagation`, jeder Knopf samt Dialogen mit echter Maus in Chromium (`grep -n "addEventListener('click'" extension/*.js`); Fake-DOM ist Auflage.
- **K5i „erstmals/neu“:** welcher Weg war am Tag schon belegt (Fall „schon kaufbar, später Kanal“).
- **K5j Zeitpunkt-Funktionen:** Starttag-Morgen/-Abend, Folgetag je Art (weekly, batch, movie), ohne Uhrzeit; Zwischenform mit mehreren Terminen am Weg und künftigem Termin auf anderem Weg.
- **K5k Modell → Beleg:** 10 echte Ausgaben neben ihre Quelle legen.
- **K5l Attrappen:** Werte aus echter Ausgabe samt Zwischenzustand (`UNKNOWN`); gecachte Antwort (Edge 7200 s) braucht Attrappe mit alter Antwort; Fixture nur mit Wunschwert (`CLEAN`) ist Auflage.
- **K6 Zeit:** Lebt ein Befund-Eintrag so lange wie sein Befund? Zwei Läufe hintereinander (was hinterlässt der Lauf, was melden Wachen am Tag 2); 00:30 Berlin, Jahreswechsel, erstes gegen letztes Datum, leer/Vergangenheit/Zukunft; Fristen mit Cache-Dauer und allen Austrittsgründen, unter Last (≤ 4 Busy-Loops je ≤ 60 s); Meldungstext derselben `schluessel` vor/nach Schließen; NewsArt über zwei `baueNews`; Datumsfelder mit erster ≠ letzter Sichtung. „Wache schweigt“ erst nach `data/meldungen-an-claude.jsonl`.
