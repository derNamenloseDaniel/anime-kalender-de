/**
 * Teil der Vorprüfung (`pr-vorpruefung.mjs`), 22.12.2026: fährt vor dem Push die Prüfungen, die der Diff betrifft, bis die Zeit um ist.
 * Anlass: 27 von 215 Urteilen „aendern“ seit dem 14.12.2026 hießen „Kette rot durch den PR selbst“ (Test mit altem Wortlaut, Wissensdatei gewachsen, falscher Titel in Patch Notes).
 *
 *   node tools/pr-vorpruefung-betroffen.mjs <Basis-Ref> <Sekunden>
 *
 * Ein fester Wächter, der selbst abstürzt (technischer Fehler, kein Fund), ist immer rot, auch wenn er auf der Basis ebenso abstürzt.
 * Auswahl: (1) feste Wächter je Pfad (`WAECHTER`), (2) Tests, die der Diff ändert, (3) Tests, die eine geänderte Datei beim Namen nennen (Regel K2f), seltene Namen zuerst.
 * Nicht dabei: Nacht-Prüfungen (tools/pruefung-ort.json), Bestandsprüfungen (brauchen den Bau) und Tests über HOECHSTENS_S laut tools/pruef-dauern.json.
 * Ein roter Test läuft einmal gegen die Basis: ist er auch dort rot, gibt es nur einen Hinweis (16 Urteile kamen aus einem roten zug, nicht aus dem PR).
 * Was nicht mehr lief, nennt ein Hinweis; das Urteil fällt weiter die Kette. In der Cloud vier zugleich, auf dem Rechner einer nach dem anderen (Daniel, 29.11.2026: leise).
 * Exit 1 bei mindestens einem Test, der nur am Kopf rot ist; Hinweise stehen auf stdout, Befunde auf stderr.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { letzteZeilen, NETZ_EXIT, starteMitWiederholung } from './arbeiterpool.mjs'
import { listenEintraege } from './liste-pruefen.mjs'
import { leseOrt } from './pruefung-ort.mjs'
import { sperreUmgebung } from './sperre-umgebung.mjs'
import { tempLauf } from './temp-lauf.mjs'
import { dauerVon, leseDauern } from './tests-teil.mjs'

/** Längere Prüfungen bleiben der Kette (Sekunden laut tools/pruef-dauern.json). */
export const HOECHSTENS_S = 20
/** Schaltet den Lauf ab; gesetzt für die Tests selbst, damit eine getestete Vorprüfung nicht wieder Tests startet. */
export const AUS = 'VORPRUEFUNG_TESTS'
/** Eingaben von pr-einreichen.sh: gelten der Vorprüfung, nie den Tests (mit PR_BASIS=zug war extension-version.test falsch rot, 22.12.2026). */
const EINGABEN = ['PR_BASIS', 'PR_TEXT', 'PR_ZIEL']

const WEB_CODE = /^web\/src\/.*\.tsx?$/
const STUMM_CODE = /^(?:pipeline|tools|worker|shared)\/.*\.(?:[cm]?js|ts|tsx)$/

/**
 * Feste Wächter: laufen, sobald eine Datei des Diffs auf `wenn` passt (gemessen 23.12.2026: je unter 6 s).
 * `basisAls`: Umgebungsvariable, in der nur dieser Wächter die Basis bekommt. `nur`: die passenden Dateien des Diffs werden angehängt
 * (`ohneLeer`: ohne solche Datei kein Lauf). `liste`: bei Rot nennt ein Lauf mit `--liste` die Fundstellen in Dateien des Diffs.
 * `ganz`: Meldung mit den letzten Zeilen statt nur den Fehlerzeilen. `tun`: was zu tun ist.
 */
export const WAECHTER = [
  { skript: 'tools/md-groesse.mjs', args: ['--pruefen'], wenn: /\.md$/ },
  { skript: 'tools/wissen-zeilen.mjs', args: [], wenn: /./ },
  { skript: 'tools/wissensbaum-pruefen.mjs', args: [], wenn: /^(?:\.claude\/|CLAUDE\.md$)/ },
  { skript: 'tools/wissensbaum-erhalt.test.mjs', args: [], wenn: /^(?:\.claude\/|CLAUDE\.md$)/ },
  { skript: 'tools/bestand-marken.test.mjs', args: [], wenn: /^(?:tools\/check-bestand-liste\.txt|tools\/bestand-ohne-marke\.json|pipeline\/check-.*-bestand\.ts)$/ },
  { skript: 'tools/mutantenname-zeile.test.mjs', args: [], wenn: /^tools\/mutationen\// },
  { skript: 'pipeline/check-patchnotes-titel.ts', args: [], basisAls: 'PATCHNOTES_BASIS', wenn: /^data\/patchnotes\/[^/]+\.yaml$/ },
  { skript: 'tools/check-logic-vollstaendig.mjs', args: [], wenn: /^(?:pipeline|tools)\/(?:check-[^/]+\.(?:ts|mjs)|[^/]+\.test\.(?:mjs|ts))$|^tools\/check-(?:logic|bestand)-liste[^/]*\.txt$|^package\.json$/, tun: 'Neue Prüfdatei in tools/check-logic-liste.txt eintragen (oder mit Grund in tools/check-logic-liste-ausnahmen.txt).' },
  { skript: 'pipeline/check-beleg-href.ts', args: [], wenn: /^web\/src\/.*\.tsx?$|^pipeline\/(?:check-beleg-href|lib\/href-scan)\.ts$/, tun: 'Ziel über belegLink/istLink führen oder den href mit Grund in ERLAUBT (pipeline/check-beleg-href.ts) eintragen.' },
  { skript: 'node_modules/eslint/bin/eslint.js', args: [], nur: WEB_CODE, ohneLeer: true, ganz: true, wenn: WEB_CODE, tun: 'eslint-Fehler in der genannten Datei beheben (eslint.config.js).' },
  { skript: 'tools/stumme-pfade.mjs', args: ['--dateien'], nur: STUMM_CODE, liste: true, wenn: /^(?:pipeline|tools|worker|shared)\/.*\.(?:[cm]?js|ts|tsx)$|^\.github\/(?:workflows|actions)\/|^tools\/stumme-pfade-grenzen\.json$/, tun: 'Im neuen catch loggen oder werfen; neues „|| true“ mit „# stumm: <Grund>“.' },
  { skript: 'tools/shared-ungetestet.mjs', args: [], liste: true, wenn: /^(?:shared|pipeline\/lib)\/|\.test\.[^/]+$|^pipeline\/check-[^/]+\.(?:ts|mjs)$|^tools\/shared-ungetestet-grenzen\.json$/, tun: 'Für die neue exportierte Funktion einen Test schreiben, der sie beim Namen nennt.' },
]

/** Steht `name` im Text als ganzer Dateiname (davor kein Namenszeichen: `x.ts` steht nicht in `abc-x.ts`)? */
export function nenntDatei(text, name) {
  for (let i = text.indexOf(name); i >= 0; i = text.indexOf(name, i + 1)) if (i === 0 || !/[\w-]/.test(text[i - 1])) return true
  return false
}

/** Auswahl in Startreihenfolge: `{ auftraege: [{ skript, args }], zuLang: [skript] }`. `tests` = Map Pfad → Quelltext, `dauer(pfad)` in Sekunden. */
export function waehle({ dateien, tests, dauer, gibtEs = () => true }) {
  const fest = WAECHTER.filter((w) => dateien.some((d) => w.wenn.test(d)) && gibtEs(w.skript)).flatMap(({ wenn, nur, ...auftrag }) => {
    const anhang = nur ? dateien.filter((d) => nur.test(d) && gibtEs(d)) : []
    return auftrag.ohneLeer && !anhang.length ? [] : [{ ...auftrag, fest: true, ...(nur && { anhang }) }]
  })
  const schon = new Set(fest.map((w) => w.skript))
  const rang = new Map() // Test → kleinste Zahl von Tests, die dieselbe geänderte Datei nennen (0 = selbst geändert)
  for (const d of dateien) if (tests.has(d)) rang.set(d, 0)
  for (const d of dateien.filter((x) => !tests.has(x))) {
    const nenner = [...tests].filter(([, text]) => nenntDatei(text, basename(d))).map(([p]) => p)
    for (const p of nenner) rang.set(p, Math.min(rang.get(p) ?? Infinity, nenner.length))
  }
  const reihe = [...rang].filter(([p]) => !schon.has(p)).sort((a, b) => a[1] - b[1] || dauer(a[0]) - dauer(b[0]) || (a[0] < b[0] ? -1 : 1)).map(([p]) => p)
  const kurz = reihe.filter((p) => dauer(p) <= HOECHSTENS_S)
  return { auftraege: [...fest, ...kurz.map((skript) => ({ skript, args: [] }))], zuLang: reihe.filter((p) => dauer(p) > HOECHSTENS_S) }
}

/** Tests der PR-Kette mit Quelltext: Logik-Liste, tools/*.test.mjs, Hook-Tests; ohne Nacht-Einträge. */
function ladeTests(wurzel) {
  const lies = (p) => readFileSync(join(wurzel, p), 'utf8')
  const ordner = (o, muster) => (existsSync(join(wurzel, o)) ? readdirSync(join(wurzel, o)).filter((n) => muster.test(n)).map((n) => `${o}/${n}`) : [])
  const liste = 'tools/check-logic-liste.txt'
  const logik = existsSync(join(wurzel, liste)) ? listenEintraege(lies(liste)) : []
  const ort = leseOrt(wurzel)
  const nachts = (p) => (ort.logik?.[p] ?? ort.tests?.[p])?.ort === 'nachts'
  const pfade = new Set([...logik, ...ordner('tools', /\.test\.mjs$/), ...ordner('.claude/hooks', /-test\.mjs$/)])
  return new Map([...pfade].filter((p) => !nachts(p) && existsSync(join(wurzel, p))).map((p) => [p, lies(p)]))
}

/** Dauer je Prüfung aus tools/pruef-dauern.json (beide Arten); unbekannte zählen als kurz. */
function dauerLeser(wurzel) {
  const logik = leseDauern(wurzel, 'logik')
  const tests = leseDauern(wurzel, 'tests')
  return (p) => Math.max(dauerVon(logik, p), dauerVon(tests, p.replace(/^tools\//, '').replace(/^\.claude\//, '../.claude/')))
}

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', windowsHide: true, timeout: 60_000, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] })

const FEHLERZEILE = /✖|✗|FEHLER(?!: 0)|(?:Error|Fehler)(?: \[|:)/

/** Höchstens acht Zeilen für die Meldung: die Fehlerzeilen, ohne solche die letzten (rote Tests drucken danach oft noch grüne Zeilen). */
export function fehlerZeilen(zeilen) {
  const fehler = zeilen.filter((z) => FEHLERZEILE.test(z) && !z.includes('✓'))
  return (fehler.length ? fehler : zeilen).slice(-8)
}

/** Abgestürzt statt geurteilt: Node endet dann mit seiner Versionszeile; Exit 2 heißt bei eslint „Lauf oder Konfiguration kaputt“. */
export const istTechnisch = (status, zeilen) => status === 2 || zeilen.some((z) => /^Node\.js v\d+/.test(z))

/** Zeilen der Fundstellenliste, die eine Datei des Diffs nennen. */
export const fundstellen = (zeilen, dateien) => zeilen.filter((z) => z.split(/[\s:]+/).some((wort) => dateien.includes(wort))).slice(0, 8)

/** Startet einen Auftrag in `ordner`; `offen`, wenn die Zeit nicht reichte oder das Netz fehlte. `diff` = Dateien des PR (für die Fundstellen). */
async function starte(auftrag, ordner, basisSha, umgebung, restS, diff = []) {
  const { skript, args, basisAls, fest, anhang, ohneLeer, liste, ganz } = auftrag
  // In der Basis fehlen neue Dateien; ohne eine einzige wäre der Aufruf ein anderer (eslint ohne Datei liest alles)
  const da = (anhang ?? []).filter((d) => existsSync(join(ordner, d)))
  if (ohneLeer && !da.length) return { ...auftrag, rot: false, offen: false, ende: [] }
  const env = basisAls ? { ...umgebung, [basisAls]: basisSha } : umgebung
  const tsx = /\.tsx?$/.test(skript) ? [createRequire(join(ordner, 'package.json')).resolve('tsx/cli')] : []
  const lauf = async (mehr, anzahl) => {
    const e = await starteMitWiederholung({ befehl: process.execPath, args: [...tsx, skript, ...args, ...da, ...mehr], cwd: ordner, env }, restS)
    return { e, zeilen: letzteZeilen(e.teile, anzahl) }
  }
  const { e, zeilen } = await lauf([], 400)
  const offen = e.status === NETZ_EXIT || (e.status !== 0 && (e.sekunden ?? 0) >= restS)
  const rot = e.status !== 0 && !offen
  const technisch = Boolean(fest) && rot && istTechnisch(e.status, zeilen)
  let ende = ganz || technisch ? zeilen.filter((z) => z.trim()).slice(-8) : fehlerZeilen(zeilen)
  if (rot && !technisch && liste) ende = [...ende, ...fundstellen((await lauf(['--liste'], 100_000)).zeilen, diff).map((z) => `Fundstelle: ${z}`)]
  return { ...auftrag, rot, offen, technisch, ende }
}

/** Fährt die Aufträge bis `bis` (ms, `performance.now()`), höchstens `n` zugleich. Ergebnis in Startreihenfolge; nicht gestartete sind `offen`. `jetzt` ist die Uhr (austauschbar für Tests). */
export async function fahre(auftraege, { bis, n, lauf, jetzt = () => performance.now() }) {
  const ergebnisse = auftraege.map((a) => ({ ...a, rot: false, offen: true, ende: [] }))
  let naechster = 0
  const arbeiter = async () => {
    while (naechster < auftraege.length && bis - jetzt() > 1000) {
      const i = naechster++
      ergebnisse[i] = await lauf(auftraege[i], (bis - jetzt()) / 1000)
    }
  }
  await Promise.all(Array.from({ length: n }, arbeiter))
  return ergebnisse
}

/** Klon der Basis (geteilte Objekte, ohne Netz) mit den node_modules des Kopfs. */
function basisKlon(wurzel, basisSha) {
  const ordner = mkdtempSync(join(tmpdir(), 'vorpruefung-basis-'))
  git(wurzel, 'clone', '-q', '--shared', '--no-checkout', wurzel, ordner)
  git(ordner, 'checkout', '-q', '--detach', basisSha)
  // Der Klon hielte sonst die Zweige des Arbeitsordners für origin; Ratschen vergleichen hier die Basis mit sich selbst.
  for (const zweig of ['main', 'zug']) git(ordner, 'update-ref', `refs/remotes/origin/${zweig}`, basisSha)
  if (existsSync(join(wurzel, 'node_modules')) && !existsSync(join(ordner, 'node_modules'))) symlinkSync(join(wurzel, 'node_modules'), join(ordner, 'node_modules'), 'junction')
  return ordner
}

/** Skripte, die auch auf der Basis rot sind; neue Dateien und alles, was nicht mehr lief, zählen nicht dazu. */
async function rotAufBasis(rote, wurzel, basisSha, env, bis) {
  if (!rote.length || bis - performance.now() < 15_000) return new Set() // Klon und Auschecken brauchen rund 8 s (gemessen 22.12.2026)
  const ordner = basisKlon(wurzel, basisSha)
  try {
    // Ein abgestürzter Wächter hat nicht geurteilt: „auf der Basis auch rot“ entschuldigt ihn nicht
    const da = rote.filter((r) => !r.technisch && existsSync(join(ordner, r.skript))).map((r) => ({ ...r, liste: false }))
    const e = await fahre(da, { bis, n: 1, lauf: (a, s) => starte(a, ordner, basisSha, env, s) })
    return new Set(e.filter((x) => x.rot).map((x) => x.skript))
  } finally {
    if (existsSync(join(ordner, 'node_modules'))) unlinkSync(join(ordner, 'node_modules')) // erst den Verweis lösen, nie sein Ziel löschen
    rmSync(ordner, { recursive: true, force: true })
  }
}

const befehl = (r) => `${r.skript.endsWith('.ts') ? 'npx tsx' : 'node'} ${[r.skript, ...r.args, ...(r.anhang ?? [])].join(' ')}`

function meldung(e) {
  const kopf = e.technisch ? 'Wächter nicht gelaufen (technischer Fehler, kein Urteil; reparieren oder melden)' : 'Betroffene Prüfung rot'
  const zeilen = [...e.ende, ...(e.tun && !e.technisch ? [`Tun: ${e.tun}`] : [])]
  return `${kopf}: ${befehl(e)}\n${zeilen.map((z) => `    ${z}`).join('\n')}`
}

/** Befunde und Hinweise als Text: `{ rot: string[], gelb: string[] }`. */
export function bericht(ergebnisse, basisRot, zuLang) {
  const rote = ergebnisse.filter((e) => e.rot)
  const eigene = rote.filter((e) => !basisRot.has(e.skript))
  const offen = [...ergebnisse.filter((e) => e.offen).map((e) => e.skript), ...zuLang]
  const gelb = rote.filter((e) => basisRot.has(e.skript)).map((e) => `${e.skript} ist rot, auf der Basis aber auch (nicht von diesem PR); in den PR-Text schreiben, sonst fragt der Prüfer nach.`)
  if (offen.length) gelb.push(`${offen.length} betroffene Prüfungen liefen nicht (Zeit, Länge oder Netz), sie laufen in der Kette: ${offen.slice(0, 6).join(', ')}${offen.length > 6 ? ', …' : ''}`)
  return { rot: eigene.map(meldung), gelb }
}

async function main() {
  if (process.env[AUS] === 'aus') return
  const [basisRef, sekunden] = process.argv.slice(2)
  const bis = performance.now() + Number(sekunden) * 1000
  const wurzel = process.cwd()
  const basisSha = git(wurzel, 'merge-base', basisRef, 'HEAD').trim()
  const dateien = git(wurzel, 'diff', '--name-only', '--no-renames', basisSha, 'HEAD').split('\n').filter(Boolean)
  const { auftraege, zuLang } = waehle({ dateien, tests: ladeTests(wurzel), dauer: dauerLeser(wurzel), gibtEs: (p) => existsSync(join(wurzel, p)) })
  const temp = tempLauf()
  const env = temp.umgebung({ ...sperreUmgebung(), [AUS]: 'aus' })
  for (const name of EINGABEN) delete env[name]
  const n = process.env.CLAUDE_CODE_REMOTE === 'true' || process.env.CI === 'true' ? 4 : 1
  const ergebnisse = await fahre(auftraege, { bis, n, lauf: (a, s) => starte(a, wurzel, basisSha, env, s, dateien) })
  const basisRot = await rotAufBasis(ergebnisse.filter((e) => e.rot), wurzel, basisSha, env, bis)
  const { rot, gelb } = bericht(ergebnisse, basisRot, zuLang)
  for (const g of gelb) console.log(g)
  for (const r of rot) console.error(r)
  if (rot.length) process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
