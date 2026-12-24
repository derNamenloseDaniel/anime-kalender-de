/**
 * Datenbilanz des PR gegen die Basis (Job PR-Datenbau, 05.12.2026, Auftrag kette-bilanz-0512): misst, was der PR am gebauten Datensatz ändert
 * (Termine, Wege, Sprache/Synchro, neue/weggefallene Titel je Kennung), hält jede Änderung gegen PR-Text und Handdateien
 * (tools/pr-datenbilanz-erklaeren.mjs) und endet rot bei einem unerklärten Rest. Anlass: Prüfer-Mängel 13.11.2026, Vorschlag 2.
 *
 * Basis ist der in der Basis (HEAD^1) committete `public/data` (kein zweiter Vollbau). Kann der Stand dort hinter den Quellen zurückliegen
 * (der Bestandsbau committet erst nach dem Merge), steht bei einem Rest `--basis-bau`: dann wird die Basis einmal gebaut und die Bilanz
 * gegen diesen Bau wiederholt; nur was auch dann bleibt, ist Wirkung des PR.
 *
 * Aufruf: node tools/pr-datenbilanz.mjs --basis-ref HEAD^1 [--pr-dir public/data] [--ereignis <event.json>] [--text <datei>]
 *         [--bericht <md-datei>] [--summary] [--kommentar] [--basis-bau]
 * Lokal ohne `data/cache` (N-736): node tools/pr-datenbilanz.mjs --basis-ref origin/zug --lokal [--kopf-ref <ref>] --text <pr-text-datei> [--bericht <md-datei>]
 *         (baut über tools/bau-vergleich.mjs, Katalog über BAU_VERGLEICH_KATALOG) oder mit fertigen Ablagen `--basis-ordner <A> --kopf-ordner <B>`.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { erklaere, fahrtProbe } from './pr-datenbilanz-erklaeren.mjs'
import { MESS_DATEIEN, messeBilanz, momentaufnahme } from './pr-datenbilanz-messen.mjs'
import { berichtText, KOMMENTAR_MARKE } from './pr-datenbilanz-bericht.mjs'
import { frachtZeilen, istFahrt, leseFracht } from './pr-datenbilanz-fracht.mjs'
import { BAU_ABLAGE, basisDatei, ladeAusAblage, lokaleZeilen, pruefeAblage } from './pr-datenbilanz-lokal.mjs'
import { ablageName, hauptordnerAus, liesOptionen } from './bau-vergleich-ablage.mjs'

const GETEILT = ['node_modules', 'data/cache']
const VERTRAUT = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])

function gitText(args, cwd = process.cwd()) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout
}

/** gh mit Frist; wirft bei Fehler (Exit ≠ 0 oder Frist), Text der Ausgabe sonst. */
function ghLauf(args) {
  const r = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 60000 })
  if (r.status !== 0) throw new Error(r.stderr || `gh ${args[0]} Exit ${r.status}`)
  return r.stdout
}

/** Die Messdateien aus einem Ordner (`public/data`). */
export function ladeAusOrdner(ordner) {
  const lies = (datei) => (existsSync(join(ordner, datei)) ? JSON.parse(readFileSync(join(ordner, datei), 'utf8')) : [])
  return momentaufnahme(Object.fromEntries(Object.entries(MESS_DATEIEN).map(([schluessel, datei]) => [schluessel, lies(datei)])))
}

/** Die Messdateien, wie sie in `ref` committet sind. */
export function ladeAusGit(ref, ordner = 'public/data') {
  const lies = (datei) => JSON.parse(gitText(['show', `${ref}:${ordner}/${datei}`]))
  return momentaufnahme(Object.fromEntries(Object.entries(MESS_DATEIEN).map(([schluessel, datei]) => [schluessel, lies(datei)])))
}

/** Vom PR hinzugefügte Zeilen der Handdateien unter data/ (ohne Cache). */
export function hinzugefuegteHandzeilen(diffText) {
  return diffText.split('\n').filter((z) => z.startsWith('+') && !z.startsWith('+++')).map((z) => z.slice(1))
}

/** PR-Text: Beschreibung plus Kommentare des Autors oder Berechtigter (Nachträge); der eigene Bilanz-Kommentar zählt nie mit. */
export function sammleText(beschreibung, kommentare, autor) {
  const zaehlt = (k) => !(k.body ?? '').includes(KOMMENTAR_MARKE) && (k.user?.login === autor || VERTRAUT.has(k.author_association))
  return [beschreibung ?? '', ...kommentare.filter(zaehlt).map((k) => k.body ?? '')].join('\n\n')
}

/**
 * Die Basis einmal bauen (eigener Worktree, Cache und node_modules geteilt) und deren Messdateien laden. Der Bau läuft im Vergleichsmodus
 * (`pipeline/lib/bau-widerspruch.ts`): Ein Widerspruch der Basis warnt nur, sonst sperrte er genau den PR, der ihn behebt (PR 7990, 24.12.2026).
 * Der Bau des PR selbst lief vorher ohne diesen Modus und bricht an Widersprüchen weiter ab.
 */
function ladeAusBasisbau(ref) {
  const ort = mkdtempSync(join(tmpdir(), 'datenbilanz-basis-'))
  gitText(['worktree', 'add', '--detach', ort, ref])
  const links = []
  try {
    for (const p of GETEILT.filter((g) => existsSync(g))) {
      mkdirSync(dirname(join(ort, p)), { recursive: true })
      symlinkSync(resolve(p), join(ort, p), 'junction')
      links.push(join(ort, p))
    }
    const bau = spawnSync('npm', ['run', 'data:build'], { cwd: ort, encoding: 'utf8', stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, BAU_VERGLEICH: '1' }, shell: process.platform === 'win32' })
    if (bau.status !== 0) throw new Error(`data:build auf der Basis ${ref} ist gescheitert`)
    return ladeAusOrdner(join(ort, 'public/data'))
  } finally {
    for (const l of links) unlinkSync(l)
    gitText(['worktree', 'remove', '--force', ort])
  }
}

function holeKommentare(repo, nummer) {
  const r = spawnSync('gh', ['api', '--paginate', '--slurp', `repos/${repo}/issues/${nummer}/comments`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 60000 })
  if (r.status !== 0) {
    console.log(`::warning::PR-Kommentare nicht lesbar, es gilt nur die Beschreibung (${r.stderr.split('\n')[0]})`)
    return []
  }
  return JSON.parse(r.stdout).flat()
}

/** Ein Kommentar mit Marke je PR: vorhandenen ersetzen, sonst anlegen; ein Fehler ist Warnung (kein Schreibrecht bei Fork-PRs). */
function postKommentar(repo, nummer, text, vorhandene) {
  const alt = vorhandene.find((k) => (k.body ?? '').includes(KOMMENTAR_MARKE))
  const args = alt
    ? ['api', '-X', 'PATCH', `repos/${repo}/issues/comments/${alt.id}`, '-f', `body=${text}`]
    : ['api', '-X', 'POST', `repos/${repo}/issues/${nummer}/comments`, '-f', `body=${text}`]
  const r = spawnSync('gh', args, { encoding: 'utf8', timeout: 60000 })
  if (r.status !== 0) console.log(`::warning::Bilanz-Kommentar nicht geschrieben (${r.stderr.split('\n')[0]})`)
}

function optionen(argv) {
  const o = { flags: new Set() }
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue
    const name = argv[i].slice(2)
    if (['summary', 'kommentar', 'basis-bau', 'lokal'].includes(name)) o.flags.add(name)
    else o[name] = argv[++i]
  }
  return o
}

/** Urteil für eine Basis (Momentaufnahme) gegen den PR-Stand. */
export function urteil(basis, pr, text, handzeilen, fracht = []) {
  return erklaere(messeBilanz(basis, pr), { text, handzeilen, fracht })
}

/**
 * Fahrt-Probe für einen PR: wie `fahrtProbe` (pr-datenbilanz-erklaeren.mjs), dazu die Fälle, in denen sie nicht läuft; jeder trägt eine Zeile im Bericht (nie still).
 * Ergebnis: { zeilen, befund: Zahl der Titel, die die Fahrt nicht erklären würde }.
 */
export function probeFuerPr({ ereignis, kommentare, u, handzeilen, ohnePrText }) {
  if (!ereignis.number) return { zeilen: ['Fahrt-Probe: nicht gelaufen (kein PR-Ereignis).'], befund: 0 }
  if (ohnePrText) return { zeilen: ['Fahrt-Probe: nicht gelaufen (PR-Text von Hand übergeben, die Fahrt läse Beschreibung und Kommentare).'], befund: 0 }
  if (istFahrt(ereignis.head?.ref)) return { zeilen: ['Fahrt-Probe: entfällt (Fahrt-PR, die Sammelzeilen der Unter-PRs zählen dort).'], befund: 0 }
  const text = sammleText(ereignis.body, kommentare, ereignis.user?.login)
  const p = fahrtProbe(u.zeilen, { nr: ereignis.number, text, beschreibung: ereignis.body ?? '', handzeilen })
  return { zeilen: p.zeilen, befund: p.titel }
}

/** Fahrt-PR: Texte der Fracht-PRs lesen (gh, git im Arbeitsordner); sonst null. Pfade, die nicht lesbar sind, stehen im Ergebnis und als Warnung. */
function ladeFracht(ereignis, repo) {
  if (!istFahrt(ereignis.head?.ref) || !ereignis.head?.sha || !repo) return null
  const holeKommentare = (nr) => {
    const aus = ghLauf(['api', '--paginate', '--slurp', `repos/${repo}/issues/${nr}/comments`])
    return JSON.parse(aus).flat()
  }
  const fracht = leseFracht({ git: (a) => gitText(a), gh: ghLauf, sammleText, holeKommentare }, ereignis.head.sha)
  for (const u of fracht.unlesbar) console.log(`::warning::Fracht der Fahrt nicht vollständig gelesen: ${u}`)
  return fracht
}

/** Ablagen von Basis und Kopf: die übergebenen Ordner, sonst ein Lauf von `bau-vergleich.mjs` (Exit 0 gleich, 1 verschieden; alles andere bricht ab) und dessen Ablagenamen. */
export function lokaleAblagen(o, bauVergleich = join(import.meta.dirname, 'bau-vergleich.mjs')) {
  if (o['basis-ordner'] || o['kopf-ordner']) {
    if (!o['basis-ordner'] || !o['kopf-ordner']) throw new Error('--basis-ordner und --kopf-ordner gehören zusammen')
    return { basis: o['basis-ordner'], kopf: o['kopf-ordner'], mitKatalog: Boolean(process.env.BAU_VERGLEICH_KATALOG) }
  }
  const lauf = spawnSync(process.execPath, [bauVergleich, o['basis-ref'], o['kopf-ref'] ?? 'HEAD'], { stdio: ['ignore', 2, 2], timeout: 50 * 60 * 1000 })
  if (lauf.status !== 0 && lauf.status !== 1) throw new Error(`bau-vergleich Exit ${lauf.status ?? lauf.signal}: kein Bau, keine Bilanz`)
  const basisSha = gitText(['rev-parse', o['basis-ref']]).trim()
  const kopfSha = gitText(['rev-parse', o['kopf-ref'] ?? 'HEAD']).trim()
  const katalog = liesOptionen([], process.env, hauptordnerAus(gitText(['rev-parse', '--git-common-dir']).trim(), process.cwd())).katalog
  const ort = (sha) => join(BAU_ABLAGE(), ablageName(sha, basisSha, katalog, process.env))
  return { basis: ort(basisSha), kopf: ort(kopfSha), mitKatalog: Boolean(katalog) }
}

/** Lokale Messung ohne `data/cache`: beide Seiten aus Bau-Ablagen (`pr-datenbilanz-lokal.mjs`); liefert Stände und die Zeilen für „nicht gemessen“. */
function ladeLokal(o) {
  if (!o.text) throw new Error('--lokal braucht --text <pr-text-datei> (PR-Kommentare liest die lokale Bilanz nicht)')
  const a = lokaleAblagen(o)
  pruefeAblage(a.basis)
  pruefeAblage(a.kopf)
  const liesBasis = (pfad) => basisDatei(o['basis-ref'], pfad)
  const basis = ladeAusAblage(a.basis, liesBasis)
  const kopf = ladeAusAblage(a.kopf, liesBasis)
  return { basis: basis.stand, pr: kopf.stand, zeilen: lokaleZeilen({ herkunftBasis: basis.herkunft, herkunftKopf: kopf.herkunft, mitKatalog: a.mitKatalog }) }
}

async function main() {
  const o = optionen(process.argv.slice(2))
  if (!o['basis-ref']) throw new Error('--basis-ref fehlt')
  const ereignis = o.ereignis ? JSON.parse(readFileSync(o.ereignis, 'utf8')).pull_request ?? {} : {}
  const repo = process.env.GITHUB_REPOSITORY
  const kommentare = ereignis.number && repo ? holeKommentare(repo, ereignis.number) : []
  const text = o.text ? readFileSync(o.text, 'utf8') : sammleText(ereignis.body, kommentare, ereignis.user?.login)
  const lokal = o.flags.has('lokal') || o['basis-ordner'] ? ladeLokal(o) : null
  // Lokal gegen die Merge-Basis (Drei-Punkt), damit Änderungen, die zug seit dem Abzweigen bekam, nicht als Handzeilen des PR zählen.
  const handRef = lokal ? [`${o['basis-ref']}...${o['hand-bis'] ?? o['kopf-ref'] ?? 'HEAD'}`] : [o['basis-ref'], o['hand-bis'] ?? 'HEAD']
  const handzeilen = hinzugefuegteHandzeilen(gitText(['diff', '-U0', ...handRef, '--', 'data', ':(exclude)data/cache']))
  // Nachspielen eines früheren PR: --pr-ref (Bau-Commit nach dem Merge) und --hand-bis (Merge-Commit) statt Arbeitsbaum und HEAD.
  const pr = lokal ? lokal.pr : o['pr-ref'] ? ladeAusGit(o['pr-ref']) : ladeAusOrdner(o['pr-dir'] ?? 'public/data')
  const fracht = lokal ? null : ladeFracht(ereignis, repo)
  const frachtTexte = fracht?.prs ?? []
  let basisArt = lokal ? 'lokal: Bau der Basis auf Ersatz-Cache' : 'committeter Stand der Basis'
  let u = urteil(lokal ? lokal.basis : ladeAusGit(o['basis-ref']), pr, text, handzeilen, frachtTexte)
  if (!lokal && u.rest > 0 && o.flags.has('basis-bau')) {
    console.log(`Rest ${u.rest} gegen den committeten Stand; Gegenprobe gegen einen Bau der Basis …`)
    basisArt = 'frischer Bau der Basis'
    u = urteil(ladeAusBasisbau(o['basis-ref']), pr, text, handzeilen, frachtTexte)
  }
  const probe = lokal
    ? { zeilen: ['Fahrt-Probe: nicht gelaufen (kein PR-Ereignis).'], befund: 0 }
    : probeFuerPr({ ereignis, kommentare, u, handzeilen, ohnePrText: Boolean(o.text) })
  const bericht = berichtText(u, { basisArt, frachtZeilen: [...(lokal ? lokal.zeilen : frachtZeilen(fracht)), ...probe.zeilen] })
  console.log(bericht)
  if (o.bericht) writeFileSync(o.bericht, bericht)
  if (o.flags.has('summary') && process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${bericht}\n`)
  if (o.flags.has('kommentar') && ereignis.number && repo) postKommentar(repo, ereignis.number, bericht, kommentare)
  if (u.rest > 0) console.log(`::error::Datenbilanz: ${u.rest} Titel mit unerklärter Änderung — jede Bilanzzeile gehört mit Begründung in den PR-Text (Kennung, Slug, Titel oder „Bilanz: N Titel …“)`)
  if (probe.befund > 0) console.log(`::error::Fahrt-Probe: ${probe.befund} Titel würde die Fahrt nicht erklären — sie zählt die Sammelzeilen aller PRs zusammen. Gültige Zeile „Bilanz: N Titel <verlieren|gewinnen|ändern> <Art>“ (N wie gemessen) in die PR-Beschreibung; veraltete Kommentarzeilen ersetzt sie dann`)
  process.exit(u.rest > 0 || probe.befund > 0 ? 1 : 0)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
