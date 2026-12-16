/**
 * Nur-Doku-Erkennung (Quelle 6, Analyse N-107 Auftrag B, 11.12.2026): Ein PR, der ausschließlich Doku ändert (`docs/**`,
 * `data/patchnotes/**`, `.claude/skills/**\/*.md`), berührt weder Code noch Datenbau. Dieses Werkzeug sagt nur, OB das so ist,
 * und hält die Liste der Prüfungen fest, die solche PRs trotzdem brauchen (DOKU_PRUEFUNGEN). Verdrahtet ist es noch nicht:
 * der Schnellweg selbst (ein Job wie `modschnell`, Sollfassung in `tools/pr-kette-schnellweg.mjs`) ist ein späterer Workflow-PR.
 *
 *   node tools/pr-nur-doku.mjs <ref-a> <ref-b>     gibt `nur_doku=1` oder `nur_doku=0` aus (für $GITHUB_OUTPUT), Exit 0
 *
 * Sicherheitsregeln wie `tools/pr-nur-mod.mjs` (dessen `leseRaw` gilt hier mit): jede Datei, auch die Umbenennungsquelle, muss
 * im Doku-Bereich liegen; Symlink, Moduswechsel, nicht lesbarer Pfad, `..` im Pfad und leerer Diff sind nie Nur-Doku
 * (im Zweifel volle Kette). Nur Node-Bordmittel: das Skript läuft im Scope-Job vor jedem `npm ci`.
 *
 * `betrifftPatchnotes`: `data/patchnotes/` ist Doku im Sinn dieser Weiche, wird aber im Bau zu `public/data/patchnotes.json`
 * (pipeline/bau/13-9-patchnotes.ts). Der Schnellweg muss bei solchen PRs Bau und Datenbilanz behalten; dafür dieses Kennzeichen.
 */
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { leseRaw } from './pr-nur-mod.mjs'

const DOKU = /^docs\/[^"\\]+$/
const PATCHNOTES = /^data\/patchnotes\/[^"\\]+$/
const SKILL_TEXT = /^\.claude\/skills\/[^"\\]+\.md$/
const OHNE_SPRUNG = (pfad) => !pfad.split('/').includes('..')
const IM_BEREICH = (pfad) => OHNE_SPRUNG(pfad) && (DOKU.test(pfad) || PATCHNOTES.test(pfad) || SKILL_TEXT.test(pfad))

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

/** Berührt der Diff (auch als Umbenennungsquelle) `data/patchnotes/`? Dann bleiben Bau und Datenbilanz im Schnellweg. */
export function betrifftPatchnotes(dateien) {
  return dateien.some((d) => [d.pfad, d.quelle].some((p) => p != null && PATCHNOTES.test(p)))
}

/**
 * Prüfungen, die Doku (oder Patchnotes, Skill-Texte) wirklich aus dem Repo lesen: sie laufen auch im Doku-Schnellweg.
 * `pfad` ist die Datei aus `tools/check-logic-liste.txt` bzw. der Test aus `tools/*.test.mjs`; `liest` sagt, was sie lesen
 * (`docs`, `patchnotes`, `skills`, `baum` = `.claude/baum`, `alles` = jede getrackte Datei). Begründung je Eintrag: docs/wissen/betrieb.md,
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
  { pfad: 'tools/check-patchnotes-pflicht.mjs', liest: 'patchnotes', grund: 'Patch-Notes-Pflicht: neue Datei unter data/patchnotes oder begründete „keine“-Zeile' },
  { pfad: 'pipeline/check-patchnotes.ts', liest: 'patchnotes', grund: 'Zusicherung für data/patchnotes (Pflichtfelder, Titel, Länge, Auslieferung)' },
  { pfad: 'pipeline/check-patchnotes-stempel.ts', liest: 'patchnotes', grund: 'Stempel `_ueberarbeitet-bis.txt` gegen die echten Einträge' },
  { pfad: 'pipeline/check-patchnotes-fassung.ts', liest: 'patchnotes', grund: 'Kennungen aus den Dateinamen in data/patchnotes eindeutig und an jedem ausgelieferten Eintrag' },
  { pfad: 'pipeline/check-patchnotes-stempel-regel.ts', liest: 'patchnotes', grund: 'Stempelregel der PR-Kette liest die echten Einträge' },
  { pfad: 'pipeline/check-patchnotes-titel.ts', liest: 'patchnotes', grund: 'Titel der geänderten Einträge gegen titles.json' },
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
  ...aus('liest nur .claude/baum und .claude/agents (Wissensbaum), beides außerhalb des Doku-Bereichs', 'tools/wissensbaum-erhalt.test.mjs'),
  ...aus('nennt docs/wissen/design-regeln.md nur im Hinweistext der Meldung; geprüft wird web/src', 'tools/design-klassen.mjs'),
  ...aus('vergleicht Größe und Zeit aller Dateien vor und nach einem Lauf; kein Urteil über Inhalte', 'tools/akroot-schreibziel.test.mjs'),
  ...aus(
    KULISSE,
    'pipeline/check-lib-direkt-o.ts', 'pipeline/check-patchnotes-historie.ts', 'pipeline/check-patchnotes-render.ts', 'pipeline/check-patchnotes-stempel-flach.ts', 'pipeline/check-patchnotes-tag-grenze.ts', 'pipeline/check-patchnotes-titel-ablauf.ts', 'pipeline/check-patchnotes-vorrat.ts',
    'tools/bau-vergleich-stand.test.mjs', 'tools/bilder-ordner.test.mjs', 'tools/cartoon-termine-messen.test.mjs', 'tools/datum-sprung-bild.test.mjs', 'tools/disney-kasten-bild.test.mjs', 'tools/einstellungen-bild.test.mjs',
    'tools/kachel-titel-messen.test.mjs', 'tools/kino-kasten-bild.test.mjs', 'tools/md-groesse.test.mjs', 'tools/patchnotes-gestagt.test.mjs', 'tools/wissensbaum-pruefen.test.mjs', 'tools/wissen-bezeichner.test.mjs', 'tools/wissen-hook-pfade.test.mjs', 'tools/liegegut.test.mjs', 'tools/logik-beleg.test.mjs',
  ),
  ...aus(
    ZEICHENKETTE,
    '.claude/hooks/anleitungs-pfade-test.mjs', '.claude/hooks/befehlsregister-test.mjs', '.claude/hooks/d1-sperre-test.mjs',
    'tools/bau-eingaben.test.mjs', 'tools/bau-vergleich-protokoll.test.mjs', 'tools/buehne-umfang.test.mjs', 'tools/cloud-abgabe.test.mjs', 'tools/deploy-aus-build-holen.test.mjs', 'tools/hauptordner-sperre.test.mjs', 'tools/nacht-merger.test.mjs', 'tools/neuversuch-art.test.mjs',
    'tools/pr-aussehen-betroffen.test.mjs', 'tools/pr-einreichen.test.mjs', 'tools/pr-nachrechnen-bot-pfade.test.mjs', 'tools/pr-nur-doku.test.mjs', 'tools/pr-nur-mod.test.mjs', 'tools/pr-stufe.test.mjs', 'tools/pr-vorpruefung-hinweise.test.mjs',
    'tools/pr-vorpruefung-lauf.test.mjs', 'tools/pr-vorpruefung.test.mjs', 'tools/wissen-namen.test.mjs', 'tools/wissen-npm-skripte.test.mjs', 'tools/wissen-pfade.test.mjs', 'tools/wissen-zeilen.test.mjs', 'tools/zug.test.mjs', 'tools/zweig-kategorien.test.mjs',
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
