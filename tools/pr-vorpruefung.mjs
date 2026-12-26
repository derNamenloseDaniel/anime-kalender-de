/**
 * Vorprüfung vor dem Einreichen eines PR (16.10.2026): fängt mechanisch, was der CI-Prüfer sonst mit „ändern“ zurückgibt
 * (Bericht workflow-engpass-2026-10-16: 57 % Beschreibung passt nicht zum Diff, 26 % Form, dazu fehlende Patch Notes).
 *
 *   node tools/pr-vorpruefung.mjs [--titel "<Titel>"] [--text "<PR-Text>"]
 *
 * Der PR-Text kommt aus `--text`, sonst der Umgebungsvariable PR_TEXT, sonst gilt der Titel (`--titel`), siehe `eingabeVon`. pr-einreichen.sh gibt immer `--titel` mit und
 * setzt PR_TEXT (Text des Aufrufs bzw. Beschreibung des offenen PR), deshalb ist der Text dort nie leer. Einzeln ohne alle drei Angaben meldet das Werkzeug „PR-Text ist leer“
 * (Stand 06.12.2026: kein Lesen von stdin oder Datei, kein Rückgriff auf Commit-Betreffe); einzeln also `--text "<Text>"` oder `PR_TEXT=…` angeben.
 * Berührt der Diff eine Kettendatei, fährt sie auch den Bot-Pfade-Wächter (pr-vorpruefung-bot-pfade.mjs).
 * Für geänderte Code-Dateien fährt sie den Lint der Kette (aus package.json) und `test-netz-wache.mjs --dateien` (pr-vorpruefung-lint.mjs, seit 24.12.2026).
 * Berührt der Diff eine Datei, die eine Mutationsliste ankert, rechnet sie den Bestand „verrutschte Anker nur sinkend“ wie die Kette nach (pr-vorpruefung-anker-zeilen.mjs, seit 16.12.2026).
 * Seit 22.12.2026 nach Auswertung von 215 Urteilen „aendern“ (docs/wissen/betrieb/vorpruefung-haeufigste-auflagen-22-12-2026.md): Rot-Beleg neuer Tests und Verdrahtung
 * (pr-vorpruefung-rotbeleg.mjs), Ankerziele (pr-vorpruefung-ankerziel.mjs), Diff-Größe (pr-vorpruefung-diffgroesse.mjs) und betroffene Prüfungen in der Restzeit (pr-vorpruefung-betroffen.mjs).
 * Ändert der Diff die News-Historie von Hand, nennt sie den Weg über den Altbestand von Hand (news-historie-hand.mjs, seit 26.12.2026).
 * Der Diff ist `git diff origin/<Basis>...HEAD` (nur Committetes; Basis wie in pr-einreichen.sh: PR_BASIS, sonst `zug` bei gelegtem Schalter tools/zug-aktiv.json, sonst main).
 * Exit 1 bei jedem roten Befund, Hinweise (gelb) brechen nicht ab.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bewerte, neueEintraege, neueVorratEintraege } from './check-patchnotes-pflicht.mjs'
import { PRTEXT } from './cloud-abgabe.mjs'
import { anhebungRot } from './extension-version.mjs'
import { listenEintraege, listenFehler } from './liste-pruefen.mjs'
import { leerraumRot } from './lib/leerraum-diff.mjs'
import { ankerRot } from './mutationsanker.mjs'
import { gitInhaltRunner } from './pr-diff-bauen.mjs'
import { zeilenAnkerRot } from './pr-vorpruefung-anker-zeilen.mjs'
import { ankerZielRot } from './pr-vorpruefung-ankerziel.mjs'
import { AUS } from './pr-vorpruefung-betroffen.mjs'
import { diffGroesseRot, quellenDesPruefers } from './pr-vorpruefung-diffgroesse.mjs'
import { mutantenOhneTestsHinweise, neuerTestBasisHinweise, stempelHinweise } from './pr-vorpruefung-hinweise.mjs'
import { heuteBerlin } from './patchnotes-stempel-alter.mjs'
import { BOT_PFADE_TEST, botPfadeRot } from './pr-vorpruefung-bot-pfade.mjs'
import { kindFristRot } from './pr-vorpruefung-kind-frist.mjs'
import { lastRot } from './pr-vorpruefung-last.mjs'
import { lintNetzRot } from './pr-vorpruefung-lint.mjs'
import { rotBeleg, verdrahtungHinweise } from './pr-vorpruefung-rotbeleg.mjs'
import { newsHistorieRot } from './news-historie-hand.mjs'
import { leckschutzRot } from './pr-leckschutz-privat.mjs'
import { UEBERHOLT } from './wissen-pfade.mjs'
import { werkzeugOhneTestRot } from './pr-vorpruefung-werkzeug.mjs'
import { FREIGABE, leseDateien } from './werkzeug-ohne-test-wache.mjs'
import { leseZugAktiv, schalterDatei, ZUG } from './zug-aktiv.mjs'

const PRUEFLISTEN = ['tools/check-logic-liste.txt', 'tools/check-bestand-liste.txt']

/** Dubletten der Prüflisten (Reihenfolge ist egal), gleiche Regel wie check:logic (tools/liste-pruefen.mjs); `lies` liefert den Text oder null. */
export function listenRot(lies, listen = PRUEFLISTEN) {
  return listen.flatMap((name) => {
    const text = lies(name)
    return text === null ? [] : listenFehler(listenEintraege(text), name)
  })
}

// Pfade in Fließtext: mindestens ein Ordner, Endung; ohne Platzhalter (`*`, `<slug>`) und ohne URL-Anteile.
const PFAD = /(?<![\w./@:-])((?:[\w.@-]+\/)+[\w.@-]*\w\.[a-z0-9]{1,5})(?![\w/])/gi
// Stichwort im Text, das einen Ordner als erwähnt gelten lässt, obwohl der Pfad nicht dasteht.
// Lokal per .git/info/exclude ausgeschlossen: im Worktree nicht prüfbar, ob es die Datei gibt.
const LOKAL = /^daniel-zum-abarbeiten\//
const BEREICH_WORT = { 'data/patchnotes': /patch[- ]?notes/i }

// Vermerkwörter von tools/wissen-pfade.mjs (UEBERHOLT: überholt, entfernt, gelöscht, noch nicht angelegt) plus „entfällt“ und „fällt weg“ (ganzes Wort).
export const ENTFAELLT = /(?<!\p{L})(?:[eE]ntfällt|[fF]ällt weg)(?!\p{L})/u
const VERMERK = [UEBERHOLT, ENTFAELLT]

/** Trägt jede Zeile des Textes, die den Pfad nennt, ein Vermerkwort (der PR benennt, was entfällt)? Ohne Zeile mit dem Pfad: nein. */
export function istVermerkt(pfad, text) {
  const zeilen = text.split('\n').filter((z) => z.includes(pfad))
  return zeilen.length > 0 && zeilen.every((z) => VERMERK.some((v) => v.test(z)))
}

/** Pfade, die der Text als Datei nennt (Inline-Code-Zeichen gestrichen). */
export function genanntePfade(text) {
  return [...new Set([...text.replaceAll('`', ' ').matchAll(PFAD)].map((m) => m[1]))]
}

function elternPfade(datei) {
  const teile = datei.split('/')
  return teile.slice(0, -1).map((_, i) => teile.slice(0, i + 1).join('/'))
}

/** Erwähnt der Text die Datei: voller Pfad, Dateiname, Name ohne Endungen, ein Elternordner oder ein Stichwort für den Bereich. */
export function istErwaehnt(datei, text) {
  const name = basename(datei)
  if (text.includes(datei) || text.includes(name)) return true
  const kern = name.split('.')[0]
  if (kern.length >= 4 && text.includes(kern)) return true
  return elternPfade(datei).some((eltern) => {
    const wort = BEREICH_WORT[eltern]
    if (wort?.test(text)) return true
    return eltern.includes('/') ? text.includes(eltern) : text.includes(`${eltern}/`)
  })
}

/** Meldung bei leerem Text; nennt die drei Eingabewege, damit der Einzelaufruf nicht rätselt (Bericht Q9ag: einzeln „leer“, im Einreichen grün). */
export const LEER_MELDUNG = 'PR-Text ist leer (Eingabe: --text, sonst Umgebung PR_TEXT, sonst --titel; pr-einreichen.sh liefert --titel und PR_TEXT).'

/** Titel und Text aus Argumenten und Umgebung: Text = `--text` (nicht leer), sonst PR_TEXT, sonst Titel; `quelle` sagt, woher er kam. */
export function eingabeVon(argv = process.argv, env = process.env) {
  const wert = (name) => {
    const i = argv.indexOf(name)
    return i >= 0 ? argv[i + 1] : undefined
  }
  const titel = wert('--titel') ?? ''
  const arg = wert('--text')
  if (arg) return { titel, text: arg, quelle: '--text' }
  if (env.PR_TEXT) return { titel, text: env.PR_TEXT, quelle: 'PR_TEXT' }
  return { titel, text: titel, quelle: '--titel' }
}

/** Befunde zu Text und Diff: `rot` bricht das Einreichen ab, `gelb` ist ein Hinweis. */
export function pruefeText({ dateien, text, existiert }) {
  const rot = []
  const gelb = []
  if (!text.trim()) rot.push(LEER_MELDUNG)
  const ungenannt = dateien.filter((d) => !istErwaehnt(d, text))
  if (ungenannt.length) {
    const zeige = ungenannt.slice(0, 8).join(', ')
    rot.push(`Geänderte Dateien, die der PR-Text nicht erwähnt (${ungenannt.length}): ${zeige}${ungenannt.length > 8 ? ', …' : ''}`)
  }
  for (const pfad of genanntePfade(text)) {
    if (dateien.some((d) => d === pfad || d.endsWith(`/${pfad}`))) continue
    if (LOKAL.test(pfad)) continue
    if (istVermerkt(pfad, text)) continue
    if (existiert(pfad)) gelb.push(`Text nennt ${pfad}, die Datei ist aber nicht Teil des Diffs.`)
    else rot.push(`Text nennt ${pfad}, die es weder im Diff noch im Repo gibt.`)
  }
  return { rot, gelb }
}

/** Regeln aus dem Prüfer-Prompt, die sich am Dateinamen entscheiden. */
export function pruefeDateien({ dateien, text, zweig }) {
  const rot = []
  const daten = /^daten\//.test(zweig)
  const cache = dateien.filter((d) => d.startsWith('data/cache/'))
  if (cache.length && !daten) rot.push(`Dateien unter data/cache/ gehören nicht in einen PR: ${cache.slice(0, 3).join(', ')}`)
  const workflows = dateien.some((d) => d.startsWith('.github/workflows/'))
  if (workflows && !/workflow/i.test(text)) rot.push('Workflows geändert, der PR-Text benennt das nicht ausdrücklich („Workflow“).')
  const pruefungen = dateien.some((d) => /(^|\/)(check-[^/]+|pruefung\.ts)$/.test(d) || d === 'package.json')
  if (pruefungen && !/pr[uü]fung|check|package\.json/i.test(text)) rot.push('Prüfungen oder package.json geändert, der PR-Text benennt das nicht ausdrücklich.')
  return { rot }
}

/**
 * Abgabe-Texte (pr.md, bericht.md) gehören in den eigenen Zweig `prtext/<auftrag>` der Cloud-Abgabe, nie als Ordner prtext/ in einen PR
 * (drei bericht.md rutschten so bis 28.11.2026 in den Baum). Rot ist jede Datei unter prtext/, die der Diff anlegt oder ändert; Löschen bleibt frei.
 */
export function prtextRot(nameStatus) {
  const zeilen = nameStatus.split('\n').map((z) => z.split('\t'))
  const pfade = zeilen.filter(([status, pfad]) => status !== 'D' && pfad?.startsWith(PRTEXT)).map(([, pfad]) => pfad)
  if (!pfade.length) return []
  return [`Dateien unter ${PRTEXT} gehören nicht in einen PR, Abgabe-Texte nur in den Zweig ${PRTEXT}<auftrag>: ${pfade.join(', ')}`]
}

/** Gesamturteil über alle mechanischen Regeln (ohne Umfang, der läuft als eigener Prozess). */
export function vorpruefe({ dateien, neu, vorrat = [], text, zweig, existiert, titel = '', lies }) {
  const patch = bewerte({ dateien, neu, vorrat, beschreibung: text, zweig, titel })
  const t = pruefeText({ dateien, text, existiert })
  const d = pruefeDateien({ dateien, text, zweig })
  const rot = [...(patch.ok ? [] : [`Patch-Notes-Pflicht: ${patch.grund}`]), ...t.rot, ...d.rot, ...newsHistorieRot({ dateien, zweig, text }), ...ankerRot(dateien ?? [], lies)]
  return { rot, gelb: t.gelb }
}

/** Gibt es den Pfad im Repo: voll, auf der Platte oder als Endstück eines bekannten Pfads (Text kürzt gern `pipeline/` weg). */
export function existiertIn(bekannt, aufPlatte) {
  return (pfad) => bekannt.has(pfad) || aufPlatte(pfad) || [...bekannt].some((b) => b.endsWith(`/${pfad}`))
}

/** Alle gelben Hinweise: die der Text-Prüfung, neue Mutanten ohne `tests`, neuer Test ohne Basisbeleg, alter Patch-Notes-Stempel. */
export function hinweiseVon({ gelb, dateien, nameStatus, text, lies, liesBasis, heute = heuteBerlin() }) {
  return [...gelb, ...mutantenOhneTestsHinweise(dateien, lies, liesBasis), ...neuerTestBasisHinweise(nameStatus, text, lies), ...stempelHinweise(nameStatus, lies('data/patchnotes/_ueberarbeitet-bis.txt'), heute)]
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 })

/** Fährt einen Wächter als eigenen Prozess im Repo-Wurzelordner; rot = Exit ≠ 0, samt Ausgabe. */
function waechterRot(skript, name, args = []) {
  try {
    execFileSync(process.execPath, [skript, ...args], { encoding: 'utf8', stdio: 'pipe' })
    return []
  } catch (e) {
    return [`${name} rot:\n${String(e.stdout ?? '') + String(e.stderr ?? '')}`.trimEnd()]
  }
}

/** Text eines Git-Objekts (`ref:pfad`) oder null. */
function lies(objekt) {
  try {
    return git('show', objekt)
  } catch {
    return null
  }
}

/** Der PR darf die Version der Erweiterung nicht selbst anheben (zählt nach dem Merge der Workflow). */
function versionRot(basisRef) {
  const pfad = 'extension/manifest.json'
  const basis = git('merge-base', basisRef, 'HEAD').trim()
  const rot = anhebungRot(lies(`${basis}:${pfad}`), lies(`HEAD:${pfad}`), lies(`origin/main:${pfad}`))
  return rot === null ? [] : [rot]
}

const umfangRot = () => waechterRot('tools/umfang-pruefen.mjs', 'check:umfang')
/** Fundstellen (`datei:zeile`) aus `--liste`, die in einer Datei des Diffs stehen. */
export function fundeImDiff(liste, dateien) {
  return liste.split('\n').filter((z) => z && dateien.includes(z.slice(0, z.lastIndexOf(':'))))
}

/** Dieselbe Grenze wie die Kette (tools/uhr-in-tests-grenzen.json); bei Rot kommen die Fundstellen in den Dateien des Diffs dazu. */
function uhrRot(dateien) {
  const rot = waechterRot('tools/uhr-in-tests.mjs', 'Uhr in Tests (new Date()/Date.now())')
  if (!rot.length) return rot
  const liste = execFileSync(process.execPath, ['tools/uhr-in-tests.mjs', '--liste'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const eigene = fundeImDiff(liste, dateien)
  return [eigene.length ? `${rot[0]}\nEchte Uhr in Dateien dieses PR: ${eigene.join(', ')}` : rot[0]]
}

/** Die Uhr-Prüfung liest nur Code und ihre Grenzdatei; bei reinem Daten- oder Doku-Diff entfallen ihre rund 15 s. */
export const uhrBetroffen = (dateien) => dateien.some((d) => /\.[cm]?[jt]sx?$/.test(d) || d === 'tools/uhr-in-tests-grenzen.json')

/** Die Vorprüfung endet spätestens nach so vielen Sekunden (Auftrag 22.12.2026: höchstens zwei Minuten); betroffene Prüfungen bekommen den Rest. */
const GESAMT_S = 110

/** Betroffene Prüfungen in der Restzeit (eigener Prozess): Befunde und Hinweise. */
function betroffen(basisRef) {
  if (process.env[AUS] === 'aus') return { rot: [], gelb: [] }
  const rest = Math.floor(GESAMT_S - performance.now() / 1000)
  if (rest < 5) return { rot: [], gelb: ['Betroffene Prüfungen nicht gefahren: keine Zeit übrig, sie laufen in der Kette.'] }
  const r = spawnSync(process.execPath, [join(import.meta.dirname, 'pr-vorpruefung-betroffen.mjs'), basisRef, String(rest)], { encoding: 'utf8', windowsHide: true, timeout: (rest + 10) * 1000, maxBuffer: 1 << 28 })
  return { rot: r.status === 0 ? [] : [r.stderr.trimEnd() || `Betroffene Prüfungen abgebrochen (${r.error?.message ?? r.signal})`], gelb: r.stdout.split('\n').filter(Boolean) }
}

/** Diff mit Umbenennungen, wie ihn der Prüfer bekommt, gegen dessen Größengrenze. */
function diffGroesse(basisRef) {
  const quellen = quellenDesPruefers(lies)
  if (quellen === null) return []
  const diff = git('-c', 'core.quotepath=false', 'diff', '--no-color', '--no-ext-diff', '-M', `${basisRef}...HEAD`)
  return diffGroesseRot(diff, quellen, gitInhaltRunner(git('rev-parse', 'HEAD').trim()))
}

/** Basiszweig wie in pr-einreichen.sh: gesetztes PR_BASIS gewinnt, sonst `zug` bei gelegtem Sammelzug-Schalter, sonst main. */
export function basisZweigVon(env = process.env, zugAktiv = leseZugAktiv(schalterDatei(env))) {
  return env.PR_BASIS || (zugAktiv ? ZUG : 'main')
}

function main() {
  const { titel, text } = eingabeVon()
  const basisZweig = basisZweigVon()
  const basisRef = `origin/${basisZweig}`
  git('fetch', '-q', 'origin', basisZweig)
  const nameStatus = git('diff', '--name-status', '--no-renames', `${basisRef}...HEAD`)
  const dateien = nameStatus.split('\n').filter(Boolean).map((z) => z.split('\t')[1])
  const bekannt = new Set(git('ls-tree', '-r', '--name-only', basisRef).split('\n'))
  const zweig = git('rev-parse', '--abbrev-ref', 'HEAD').trim()
  const urteil = vorpruefe({
    dateien,
    neu: neueEintraege(nameStatus),
    vorrat: neueVorratEintraege(nameStatus),
    text,
    zweig,
    titel,
    existiert: existiertIn(bekannt, existsSync),
  })
  const lies = (name) => (existsSync(name) ? readFileSync(name, 'utf8') : null)
  const diffNull = git('diff', '-U0', '--no-renames', `${basisRef}...HEAD`)
  const leerraum = leerraumRot(diffNull, text)
  const leck = leckschutzRot({ diff: diffNull, text, wurzel: process.cwd() })
  const botPfade = botPfadeRot(dateien, process.cwd(), () => waechterRot(BOT_PFADE_TEST, 'Bot-Pfade-Wächter (Dateinamen von Bot-Dateien in Tests der Kette)'))
  const kindFrist = kindFristRot(dateien, () => waechterRot('tools/test-kind-frist.mjs', 'Kindprozess in Tests ohne Frist (test-kind-frist)'))
  const werkzeug = werkzeugOhneTestRot({ nameStatus, dateien: leseDateien(process.cwd()), freigabeText: lies(FREIGABE) })
  const zeilenAnker = zeilenAnkerRot(dateien, { wurzel: process.cwd(), basisRef })
  const liesBasis = (name) => {
    try {
      return git('show', `${basisRef}:${name}`)
    } catch (e) {
      // Neue Datei: auf der Basis gibt es sie nicht; jeder andere Fehler soll laut werden
      if (/does not exist in|exists on disk, but not in/.test(String(e.stderr ?? e.message))) return null
      throw e
    }
  }
  const beleg = rotBeleg({ nameStatus, diff: diffNull, text, lies })
  const ankerZiel = ankerZielRot({ nameStatus, diff: diffNull, text, lies, liesBasis })
  const rot = [...urteil.rot, ...listenRot(lies), ...werkzeug, ...umfangRot(), ...(uhrBetroffen(dateien) ? uhrRot(dateien) : []), ...botPfade, ...kindFrist, ...zeilenAnker, ...lintNetzRot(dateien, process.cwd(), waechterRot), ...lastRot(dateien, (s, n, m) => waechterRot(s, n, m.length ? ['--dateien', ...m] : [])), ...versionRot(basisRef), ...leerraum, ...leck, ...prtextRot(nameStatus), ...beleg.rot, ...ankerZiel, ...diffGroesse(basisRef)]
  const pruefungen = betroffen(basisRef)
  rot.push(...pruefungen.rot)
  const hinweise = [...hinweiseVon({ gelb: urteil.gelb, dateien, nameStatus, text, lies, liesBasis }), ...beleg.gelb, ...verdrahtungHinweise({ nameStatus, diff: diffNull }), ...pruefungen.gelb]
  for (const h of hinweise) console.log(`  ! Hinweis: ${h}`)
  for (const r of rot) console.error(`  ✖ Vorprüfung: ${r}`)
  if (rot.length) {
    console.error(`Vorprüfung rot (${rot.length}): der CI-Prüfer würde „ändern“ sagen. Text/Commit anpassen, dann erneut einreichen.`)
    process.exit(1)
  }
  console.log(`  ✓ Vorprüfung: ${dateien.length} Dateien, Beschreibung, Patch Notes, Umfang und Uhr in Tests passen.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
