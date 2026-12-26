/**
 * Nur-Doku-Erkennung (Quelle 6, Analyse N-107 Auftrag B, 11.12.2026; verdrahtet 16.12.2026): Ein PR, der ausschließlich Markdown-Texte ändert
 * (`.md` unter `.claude/skills/`, `.claude/baum/`, `.claude/handgriffe/`, `.claude/agents/`, `.claude/dirigent/` oder `docs/`), berührt weder Code noch Daten
 * noch Seite. Jeder solche PR belegte die volle Kette (~35 Runner-Minuten, gemessen an PR 7037). Jetzt fährt `scope` dieses Werkzeug, und der Job
 * `dokuschnell` (Sollfassung `tools/pr-kette-schnellweg.mjs`) fährt nur die Prüfungen aus `tools/check-doku-liste.txt` (Begründung je Prüfung: DOKU_PRUEFUNGEN).
 * Urteil: `tools/kette-urteil.mjs`. Anders als beim Mod-Schnellweg prüft weiter der Modell-Prüfer (Regeltexte brauchen inhaltliche Prüfung).
 *
 *   node tools/pr-nur-doku.mjs <ref-a> <ref-b>     gibt `nur_doku=1` oder `nur_doku=0` aus (für $GITHUB_OUTPUT), Exit 0
 *
 * Sicherheitsregeln wie `tools/pr-nur-mod.mjs` (dessen `leseRaw` gilt hier mit): jede Datei, auch die Umbenennungsquelle, muss
 * im Doku-Bereich liegen; Symlink, Moduswechsel, nicht lesbarer Pfad, `..` im Pfad und leerer Diff sind nie Nur-Doku
 * (im Zweifel volle Kette). Nur Node-Bordmittel: das Skript läuft im Scope-Job vor jedem `npm ci`.
 *
 * Nicht Teil der Weiche (volle Kette): `data/patchnotes/` (wird im Bau zu `public/data/patchnotes.json`, pipeline/bau/13-9-patchnotes.ts), `.claude/rules/`,
 * `CLAUDE.md`, Nicht-Markdown unter `docs/` (mockups mit Seitencode; `docs/` löst einen Deploy aus, tools/pr-stufe.mjs).
 */
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { leseRaw } from './pr-nur-mod.mjs'

const DOKU = /^(?:\.claude\/(?:skills|baum|handgriffe|agents|dirigent)|docs)\/[^"\\]+\.md$/
const OHNE_SPRUNG = (pfad) => !pfad.split('/').includes('..')
const IM_BEREICH = (pfad) => OHNE_SPRUNG(pfad) && DOKU.test(pfad)

/** @param {{pfad: string, quelle?: string|null, symlink?: boolean, modus?: boolean, unlesbar?: boolean}[]} dateien */
export function istNurDoku(dateien) {
  if (dateien.length === 0) return false
  for (const d of dateien) {
    if (d.symlink || d.modus || d.unlesbar) return false
    for (const pfad of [d.pfad, d.quelle].filter((p) => p != null)) {
      if (!IM_BEREICH(pfad)) return false
    }
  }
  return true
}

/**
 * Prüfungen, die Doku (oder Patchnotes, Skill-Texte) wirklich aus dem Repo lesen: sie laufen auch im Doku-Schnellweg.
 * `pfad` ist die Datei aus `tools/check-logic-liste.txt` bzw. der Test aus `tools/*.test.mjs`; `liest` sagt, was sie lesen
 * (`docs`, `patchnotes`, `skills`, `baum` = `.claude/baum`, `alles` = jede getrackte Datei). Begründung je Eintrag: docs/wissen/betrieb/pruefungen-die-doku-lesen-stand-11-12-2026.md,
 * Abschnitt „Prüfungen, die Doku lesen (Stand 11.12.2026)“. Der Wächter `tools/pr-nur-doku-inventar.test.mjs` hält die Liste vollständig.
 */
export const DOKU_PRUEFUNGEN = [
  { pfad: 'tools/wissen-pfade.mjs', liest: 'docs', grund: 'prüft jeden Pfad in docs/wissen, docs/konzept und den Wurzel-.md gegen `git ls-files`' },
  { pfad: 'tools/wissen-zeilen.mjs', liest: 'docs', grund: 'prüft `pfad:zeile`-Belege der Doku gegen die echte Datei' },
  { pfad: 'tools/wissen-kopf.mjs', liest: 'docs', grund: 'prüft Kurzlage und erzeugtes Inhaltsverzeichnis am Kopf der großen Wissensdateien' },
  { pfad: 'tools/wissen-namen.mjs', liest: 'docs', grund: 'prüft „`name` steht in `pfad`“-Sätze der Doku gegen die echte Datei' },
  { pfad: 'tools/wissen-npm-skripte.mjs', liest: 'docs', grund: 'prüft `npm run`-Namen in Doku, CLAUDE.md und Agenten gegen package.json' },
  { pfad: 'tools/wissen-bezeichner.mjs', liest: 'docs', grund: 'prüft Code-Namen in Backticks in docs/wissen gegen die versionierten Dateien außerhalb von docs/' },
  { pfad: 'tools/wissen-hook-pfade.mjs', liest: 'docs', grund: 'prüft Rechner-Hook-Pfade in docs/wissen, .claude/baum, .claude/rules, .claude/skills und CLAUDE.md gegen .claude/hooks im Repo' },
  { pfad: 'tools/design-kontrast.mjs', liest: 'docs', grund: 'Kontrasttabelle in docs/wissen/design-regeln.md ist erzeugt und muss zur Quelle passen' },
  { pfad: 'pipeline/check-tbt-drift.ts', liest: 'docs', grund: 'liest docs/wissen/lighthouse-laeufe-2026-11-21.tsv (fester Messstand)' },
  { pfad: 'tools/zugangs-waechter.test.mjs', liest: 'docs', grund: 'zählt die Befunde in docs/wissen/betrieb.md gegen das Zugangsregister' },
  { pfad: 'pipeline/check-patchnotes.ts', liest: 'patchnotes', grund: 'Zusicherung für data/patchnotes (Pflichtfelder, Titel, Länge, Auslieferung)' },
  { pfad: 'pipeline/check-patchnotes-stempel.ts', liest: 'patchnotes', grund: 'Stempel `_ueberarbeitet-bis.txt` gegen die echten Einträge' },
  { pfad: 'pipeline/check-patchnotes-fassung.ts', liest: 'patchnotes', grund: 'Kennungen aus den Dateinamen in data/patchnotes eindeutig und an jedem ausgelieferten Eintrag' },
  { pfad: 'pipeline/check-patchnotes-stempel-regel.ts', liest: 'patchnotes', grund: 'Stempelregel der PR-Kette liest die echten Einträge' },
  { pfad: 'pipeline/check-patchnotes-titel.ts', liest: 'patchnotes', grund: 'Titel der geänderten Einträge gegen titles.json' },
  { pfad: 'tools/wissensbaum-pruefen.mjs', liest: 'baum', grund: 'prüft Größe der Kerne, Blätter und Indizes, Verweise und Handgriffe im Wissensbaum (.claude/baum, .claude/agents, .claude/handgriffe, Wurzel in .claude/rules); der Pfad wird aus Ordnernamen zusammengesetzt, das Netz des Inventars fing ihn bisher nicht' },
  { pfad: 'tools/wissensbaum-erhalt.test.mjs', liest: 'baum', grund: 'liest .claude/baum und .claude/agents: Erhalt der Regeln beim Umbau des Wissensbaums' },
  { pfad: '.claude/hooks/anleitungs-pfade-test.mjs', liest: 'baum', grund: 'Anleitungen, Hook-Meldetexte und Wissensbaum nennen nur Repo-Pfade, die es gibt: der Test liest die echten Blätter, Handgriffe, Skills und Agenten (Spur 16.12.2026: 85 Blätter, 16 Handgriffe)' },
  { pfad: 'tools/wissen-namen.test.mjs', liest: 'docs', grund: 'Test der Namensbelege fährt auch gegen die echte Doku (Spur 16.12.2026: 39 Markdown-Dateien unter docs/)' },
  { pfad: 'tools/wissen-kopf.test.mjs', liest: 'docs', grund: 'Test des Kopfs der großen Wissensdateien liest die echten Dateien (Spur 16.12.2026: 5 Markdown-Dateien unter docs/wissen); der Text nennt DATEIEN nur als Import, das Netz fing ihn nicht' },
  { pfad: 'tools/wissensbaum-pruefen.test.mjs', liest: 'baum', grund: 'Test des Wissensbaum-Wächters fährt auch gegen den echten Baum (Spur 16.12.2026: 85 Blätter, 3 Kerne, 16 Handgriffe)' },
  { pfad: 'tools/mutationsanker-alle.test.mjs', liest: 'baum', grund: 'kein toter Anker in Mutationslisten: Listen zielen auch auf Markdown im Wissensbaum und in den Agenten (Spur 16.12.2026: 8 solche Dateien); ein Doku-PR kann einen Anker töten' },
  { pfad: 'tools/mutationsanker-zeilen.test.mjs', liest: 'baum', grund: 'Ratsche verrutschter Anker: dieselben Listen, dieselben Markdown-Ziele (Spur 16.12.2026: 8 Dateien in baum und agents)' },
  { pfad: 'tools/pr-stufe-kette.test.mjs', liest: 'baum', grund: 'prüft Dateien unter .claude/baum, .claude/agents und .claude/skills auf Dasein und Art (Spur 16.12.2026: nur stat, kein Inhalt); billig, daher lieber mit' },
  { pfad: 'tools/claude-global-privat.test.mjs', liest: 'skills', grund: 'liest jede Datei unter .claude/ (auch Skill-Texte) auf private Namen und Kontopfade; der Pfad entsteht zur Laufzeit, das Netz des Inventars fängt ihn nicht' },
  { pfad: 'pipeline/check-privatkennungen.ts', liest: 'alles', grund: '`git grep` über jede getrackte Datei: keine privaten Namen, Mails oder lokalen Pfade, auch nicht in Doku' },
  { pfad: 'tools/pr-nur-doku-inventar.test.mjs', liest: 'docs', grund: 'Wächter dieser Weiche: der Abschnitt in docs/wissen/betrieb.md nennt jede Prüfung der Liste' },
  { pfad: 'tools/pr-kettenlog-budget.test.mjs', liest: 'skills', grund: 'liest die Start-Budget-Regel des Prüfers aus .claude/baum/pruefen/pruefer/pruefer-klassen-1.md; ein Umbau des Blatts kann das Urteil ändern' },
  { pfad: 'tools/prtext-im-baum.mjs', liest: 'alles', grund: 'kein getrackter Pfad unter prtext/, auch nicht unter docs/' },
  { pfad: 'tools/check-pfade.mjs', kette: 'check:pfade', liest: 'alles', grund: 'Pfadlänge und doppelte Ordnernamen für jede getrackte Datei (neue Doku-Dateien)' },
]


const KULISSE = 'arbeitet in Wegwerf-Wurzel, Wegwerf-Repo oder mit Fixture und liest die echte Doku nicht: ein Doku-PR kann sein Urteil nicht ändern'
const ZEICHENKETTE = 'nennt einen Doku-Pfad nur als Eingabewert einer Regel (Zeichenkette in einem Fall), liest die echte Doku nicht'
const CODE_NUR = 'listet per `git ls-files` und liest nur Code-Dateien (Endung .ts/.mjs/.js o. ä.), nie Markdown, Patchnotes oder docs/'
const aus = (grund, ...pfade) => pfade.map((pfad) => ({ pfad, grund }))

/**
 * Prüfungen, die einen Doku-Bereich oder `git ls-files` nennen, ohne dass ein Doku-PR ihr Urteil ändern kann: Je Eintrag `grund`.
 * Ein Eintrag ohne Fund im Quelltext ist veraltet und lässt den Wächter rot werden.
 */
export const DOKU_AUSNAHMEN = [
  ...aus(CODE_NUR, 'pipeline/check-leerzeichen-gleich.ts', 'pipeline/check-prime-zugeordnet-leser.ts', 'tools/heute-utc.mjs', 'tools/shared-ungetestet.mjs', 'tools/skript-aufrufer-wache.mjs', 'tools/start-pruefung-wacht.mjs', 'tools/title-tooltips.mjs', 'tools/uhr-in-tests.mjs', 'tools/werkzeug-ohne-test-wache.mjs'),
  ...aus('Patch-Notes-Pflicht greift nur bei sichtbaren Pfaden (SICHTBAR in der Datei: web/src, shared, data/curated, Handdateien in data/); Markdown unter docs/ und .claude/ gehört nie dazu, und die Prüfung braucht im PR-Ereignis GH_TOKEN (Kommentare des PR)', 'tools/check-patchnotes-pflicht.mjs'),
  ...aus('nennt docs/wissen/design-regeln.md nur im Hinweistext der Meldung; geprüft wird web/src', 'tools/design-klassen.mjs'),
  ...aus('baut Diffs aus erfundenen Dateiobjekten (Pfade wie docs/wissen/gross.md sind Prüfwerte); liest keine Doku des Repos', 'tools/pr-diff-bauen.test.mjs'),
  ...aus('vergleicht Größe und Zeit aller Dateien vor und nach einem Lauf; kein Urteil über Inhalte', 'tools/akroot-schreibziel.test.mjs'),
  ...aus('listet alle Dateien für den Abhängigkeitsgraphen; gelesen werden nur Quelldateien (istQuelle), keine Doku', 'tools/abhaengigkeits-graph.test.mjs'),
  ...aus('schreibt .md-Dateien in einen Temp-Baum (git init im Systemtemp) und misst deren Größe; liest keine Doku des Repos', 'tools/token-kennzahl.test.mjs'),
  ...aus(
    KULISSE,
    'pipeline/check-lib-direkt-o.ts', 'pipeline/check-patchnotes-historie.ts', 'pipeline/check-patchnotes-render.ts', 'pipeline/check-patchnotes-stempel-flach.ts', 'pipeline/check-patchnotes-tag-grenze.ts', 'pipeline/check-patchnotes-themen.ts', 'pipeline/check-patchnotes-titel-ablauf.ts', 'pipeline/check-patchnotes-vorrat.ts',
    'tools/bau-vergleich-stand.test.mjs', 'tools/bilder-ordner.test.mjs', 'tools/cartoon-termine-messen.test.mjs', 'tools/datum-sprung-bild.test.mjs', 'tools/disney-kasten-bild.test.mjs', 'tools/einstellungen-bild.test.mjs',
    'tools/kachel-titel-messen.test.mjs', 'tools/kino-kasten-bild.test.mjs', 'tools/md-groesse.test.mjs', 'tools/wissen-abschnitt.test.mjs', 'tools/wissen-aufteilen.test.mjs', 'tools/patchnotes-gestagt.test.mjs', 'tools/wissen-bezeichner.test.mjs', 'tools/wissen-hook-pfade.test.mjs', 'tools/liegegut.test.mjs', 'tools/logik-beleg.test.mjs', 'tools/zug-tests-lauf.test.mjs',
    '.claude/hooks/meldungen-drosseln-test.mjs', '.claude/hooks/watch-test.mjs', 'tools/kontextlast.test.mjs', 'tools/urteile-aus-kopie.test.mjs',
  ),
  ...aus(
    ZEICHENKETTE,
    '.claude/hooks/befehlsregister-test.mjs', '.claude/hooks/d1-sperre-test.mjs',
    'tools/bau-eingaben.test.mjs', 'tools/bau-vergleich-protokoll.test.mjs', 'tools/buehne-umfang.test.mjs', 'tools/cloud-abgabe.test.mjs', 'tools/deploy-aus-build-holen.test.mjs', 'tools/hauptordner-sperre.test.mjs', 'tools/nacht-merger.test.mjs', 'tools/neuversuch-art.test.mjs', 'tools/ohne-wirkung.test.mjs',
    'tools/pr-aussehen-betroffen.test.mjs', 'tools/pr-einreichen.test.mjs', 'tools/pr-nachrechnen-bot-pfade.test.mjs', 'tools/pr-nur-doku.test.mjs', 'tools/pr-nur-mod.test.mjs', 'tools/pr-stufe.test.mjs', 'tools/pr-vorpruefung-betroffen.test.mjs', 'tools/pr-vorpruefung-hinweise.test.mjs',
    'tools/pr-vorpruefung-lauf.test.mjs', 'tools/pr-vorpruefung.test.mjs', 'tools/union-listen.test.mjs', 'tools/urteilsformat-tor.test.mjs', 'tools/wissen-npm-skripte.test.mjs', 'tools/wissen-pfade.test.mjs', 'tools/wissen-zeilen.test.mjs', 'tools/zug.test.mjs', 'tools/zweig-kategorien.test.mjs',
  ),
]

function main(a, b) {
  const r = spawnSync('git', ['diff', '--raw', '--no-renames', '-z', `${a}`, `${b}`], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true })
  const nur = r.status === 0 && istNurDoku(leseRaw(r.stdout))
  if (r.status !== 0) console.error(`pr-nur-doku: git diff fehlgeschlagen (${r.stderr}), volle Kette`)
  console.log(`nur_doku=${nur ? 1 : 0}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 4) {
    console.error('Aufruf: node tools/pr-nur-doku.mjs <ref-a> <ref-b>')
    process.exit(2)
  }
  main(process.argv[2], process.argv[3])
}
