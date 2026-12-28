/**
 * Wegwerf-Repo für `zug-tests.mjs`: rechnet „zug + PR“ und stellt den Stand mit Paketen auf die Platte. Es liest die Objekte des Klons mit (`alternates`), der
 * Klon selbst wird nicht verändert. Nur Node-Bordmittel: der Nacht-Merger läuft ohne `npm ci`.
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { istQuelle } from './abhaengigkeits-graph.mjs'
import { ohneBauVariablen, ohneGeheimnisse } from './bau-umgebung.mjs'
import { mergeBaum } from './nacht-merger-union.mjs'

const GIT_FRIST_MS = 60_000
const NPM_FRIST_MS = 120_000
const AUTOR = { GIT_AUTHOR_NAME: 'zug-tests', GIT_AUTHOR_EMAIL: 'zug-tests@localhost', GIT_COMMITTER_NAME: 'zug-tests', GIT_COMMITTER_EMAIL: 'zug-tests@localhost' }
/** Dateien außer den Quelltexten, die die Auswahl liest (`zug-tests-wahl.mjs`). */
const LISTEN = new Set(['.gitattributes', 'package.json', 'tools/check-logic-liste.txt', 'tools/pruefung-ort.json', 'tools/pruef-dauern.json'])
const GEHEIM = /TOKEN|SECRET|PASSW|API_KEY|^(?:ACTIONS|EREIGNIS|GH|GITHUB|GIT_CONFIG_(?:COUNT|KEY|VALUE)|INPUT|MERGER|RUNNER)(?:_|$)|^CI$/i

/**
 * Umgebung ohne Token und ohne alles, was eine Prüfung glauben ließe, sie liefe in einem Workflow. Das allein trennt nicht: derselbe Benutzer liest die Umgebung des
 * Elternprozesses in /proc. Wo ein Token im Spiel ist, läuft PR-Code darum in der Kapsel (`zug-tests-kapsel.mjs`).
 */
export const testUmgebung = (env = process.env) => Object.fromEntries(Object.entries(ohneGeheimnisse(ohneBauVariablen(env))).filter(([name]) => !GEHEIM.test(name)))

function gitRoh(ordner, args, { env = {}, input } = {}) {
  const r = spawnSync('git', ['-C', ordner, ...args], { input, maxBuffer: 1 << 30, timeout: GIT_FRIST_MS, windowsHide: true, env: { ...testUmgebung(), GIT_TERMINAL_PROMPT: '0', ...env } })
  if (r.error) throw new Error(`git ${args[0]}: ${r.error.message}`)
  return { status: r.status, roh: r.stdout, stdout: r.stdout.toString('utf8'), stderr: r.stderr.toString('utf8') }
}

function gitOk(ordner, args, optionen) {
  const r = gitRoh(ordner, args, optionen)
  if (r.status !== 0) throw new Error(`git ${args[0]} Exit ${r.status}: ${r.stderr.split('\n')[0]}`)
  return r
}

/** Inhalte zu `eintraege` ([Name, Objekt]) als Map Name -> Text; null, wo keine Datei liegt (nichts oder ein Ordner). Ein `cat-file --batch` für alle. */
function leseObjekte(ordner, eintraege) {
  const { roh } = gitOk(ordner, ['cat-file', '--batch'], { input: eintraege.map(([, objekt]) => `${objekt}\n`).join('') })
  const texte = new Map()
  let von = 0
  for (const [name] of eintraege) {
    const zeile = roh.indexOf(10, von)
    const [, art, laenge] = /^[0-9a-f]{40} (\w+) (\d+)$/.exec(roh.subarray(von, zeile).toString('utf8')) ?? []
    const ende = zeile + 1 + Number(laenge ?? 0)
    texte.set(name, art === 'blob' ? roh.subarray(zeile + 1, ende).toString('utf8') : null)
    // Hinter einem Inhalt steht ein Zeilenende, hinter „missing“ nichts
    von = art === undefined ? ende : ende + 1
  }
  return texte
}

/** Texte der Quellen und Listen am Stand `sha`, dazu alle Pfade: { alle: Set, texte: Map }. Ein `cat-file --batch`, ohne Checkout. */
export function leseStand(ordner, sha) {
  const eintraege = gitOk(ordner, ['ls-tree', '-r', '-z', sha]).stdout.split('\0').map((z) => /^\d+ blob ([0-9a-f]{40})\t([\s\S]+)$/.exec(z)).filter((m) => m !== null)
  const lesen = eintraege.filter((m) => istQuelle(m[2]) || LISTEN.has(m[2]))
  const texte = leseObjekte(ordner, lesen.map((m) => [m[2], m[1]]))
  for (const [pfad, text] of texte) if (text === null) throw new Error(`Inhalt von ${pfad} fehlt`)
  return { alle: new Set(eintraege.map((m) => m[2])), texte }
}

/** Ein Verweis wird nur gelöst, ein echter Ordner geleert. */
function entferne(pfad) {
  const s = lstatSync(pfad, { throwIfNoEntry: false })
  if (s?.isSymbolicLink()) unlinkSync(pfad)
  else if (s !== undefined) rmSync(pfad, { recursive: true, force: true })
}

/** Aufruf von git, nach dem `checkout` die Ordner `ohne` weglässt (Pfade ab der Wurzel). */
export const ohneOrdner = (ohne) => ['sparse-checkout', 'set', '--no-cone', '/*', ...ohne.map((o) => `!/${o}/`)]

/** `node_modules` in `woher`, wenn die Paketliste dort dieselbe Fassung ist, sonst null. */
const eigenePakete = (fassung, woher) => {
  const [liste, ordnerDort] = [join(woher, 'package-lock.json'), join(woher, 'node_modules')]
  return existsSync(ordnerDort) && existsSync(liste) && readFileSync(liste, 'utf8') === fassung ? ordnerDort : null
}

const npmCi = (ordner) => spawnSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline'], { cwd: ordner, encoding: 'utf8', timeout: NPM_FRIST_MS, windowsHide: true, shell: process.platform === 'win32', env: testUmgebung() })

/**
 * Bühne in `ordner` (leer) über dem Klon, in dem `git(args)` läuft (Rückgabe stdout, wirft bei Fehler). `wurzel` = Ordner mit eigenem `node_modules`: gleicht sein
 * `package-lock.json` dem des Stands, wird verlinkt, sonst installiert (einmal je Fassung). `installieren(ordner)` -> { status, stderr }.
 */
export function neueBuehne({ git, ordner, wurzel, installieren = npmCi }) {
  let pakete = null
  const ausKlon = (name) => resolve(git(['rev-parse', '--git-path', name]).trim())
  const anlegen = () => {
    if (!existsSync(join(ordner, '.git'))) {
      // Ohne Vorlagen: sonst liefen Hooks des Nutzers mit
      gitOk(ordner, ['-c', 'init.templateDir=', 'init', '-q'])
      mkdirSync(join(ordner, '.git', 'info'))
      writeFileSync(join(ordner, '.git', 'info', 'exclude'), 'node_modules\n')
      writeFileSync(join(ordner, '.git', 'objects', 'info', 'alternates'), `${ausKlon('objects').replace(/\\/g, '/')}\n`)
    }
    // Der flache Klon bekommt je PR neue Grenzen
    const flach = ausKlon('shallow')
    if (existsSync(flach)) copyFileSync(flach, join(ordner, '.git', 'shallow'))
  }
  const checkeAus = (sha, { ohne } = {}) => {
    anlegen()
    if (ohne) gitOk(ordner, ohneOrdner(ohne))
    gitOk(ordner, ['checkout', '-q', '--force', '--detach', sha])
    gitOk(ordner, ['clean', '-fdq'])
    // Ein leerer Status belegt den vollständigen Stand, der Exit von `git checkout` allein nicht
    if (gitOk(ordner, ['status', '--porcelain']).stdout !== '') throw new Error('Stand unvollständig ausgecheckt')
  }
  return {
    ordner,
    eigenePakete,
    klonObjekte: () => ausKlon('objects'),
    /** Wo die Prüfungen laufen: hier direkt, unter demselben Benutzer (Handweg). Im Nacht-Merger gilt stattdessen `zug-tests-kapsel.mjs`. */
    ort: () => ({ art: 'direkt', baum: ordner }),
    gibtEs: (sha, pfad) => gitRoh(ordner, ['cat-file', '-e', `${sha}:${pfad}`]).status === 0,
    /** Inhalt einer Datei am Stand oder null, wenn es sie dort nicht gibt. */
    datei(sha, pfad) {
      return this.gibtEs(sha, pfad) ? gitOk(ordner, ['cat-file', 'blob', `${sha}:${pfad}`]).stdout : null
    },
    /** Merge-Commit „zug + Kopf“ (erster Elter zug, wie in der Kette): { sha } oder { konflikt: [Dateien] }. */
    zusammen(basis, zug, kopf) {
      anlegen()
      const mitBasis = (args, optionen) => gitRoh(ordner, [args[0], `--merge-base=${basis}`, ...args.slice(1)], optionen)
      const m = mergeBaum(mitBasis, zug, kopf, zug)
      if (!m.sauber) return { konflikt: m.dateien }
      return { sha: gitOk(ordner, ['commit-tree', m.baum, '-p', zug, '-p', kopf, '-m', 'zug + PR'], { env: AUTOR }).stdout.trim() }
    },
    lese: (sha) => leseStand(ordner, sha),
    /** Dateien, die sich zwischen zwei Ständen unterscheiden (Umbenennung: beide Namen). */
    verschieden: (a, b) => gitOk(ordner, ['diff', '--name-only', '-z', '--no-renames', a, b]).stdout.split('\0').filter((p) => p !== ''),
    /** Alle Dateien unter `unter` am Stand. */
    pfadeUnter: (sha, unter) => gitOk(ordner, ['ls-tree', '-r', '-z', '--name-only', sha, '--', unter]).stdout.split('\0').filter((p) => p !== ''),
    /** Inhalte der Dateien `pfade` am Stand als Map Pfad -> Text, null = dort nicht vorhanden. */
    inhalte: (sha, pfade) => leseObjekte(ordner, pfade.map((p) => [p, `${sha}:${p}`])),
    /** Rohdaten eines Commits: { eltern, zeitMs }; `cat-file` nennt die Eltern auch an der Grenze eines flachen Klons. */
    commit(sha) {
      const kopfzeilen = gitOk(ordner, ['cat-file', 'commit', sha]).stdout.split('\n\n')[0].split('\n')
      const committer = kopfzeilen.find((z) => z.startsWith('committer ')) ?? ''
      return { eltern: kopfzeilen.filter((z) => z.startsWith('parent ')).map((z) => z.slice(7)), zeitMs: Number(/ (\d+) [+-]\d{4}$/.exec(committer)?.[1]) * 1000 }
    },
    /** Stellt nur die Dateien von `sha` auf die Platte, ohne Pakete und ohne die Ordner `ohne`; Reste sind danach weg. */
    checkeAus,
    /** Trägt `sha` als `origin/<name>` ein: Eine Prüfung, die gegen main vergleicht, sucht es unter diesem Namen. */
    merkeZweig: (name, sha) => void gitOk(ordner, ['update-ref', `refs/remotes/origin/${name}`, sha]),
    /** Stellt `sha` samt Paketen auf die Platte; Reste der letzten Prüfungen sind danach weg. */
    stelle(sha) {
      checkeAus(sha)
      const lock = join(ordner, 'package-lock.json')
      const fassung = existsSync(lock) ? readFileSync(lock, 'utf8') : ''
      if (fassung === pakete || fassung === '') return
      const ziel = join(ordner, 'node_modules')
      entferne(ziel)
      pakete = null
      const vorhanden = eigenePakete(fassung, wurzel)
      if (vorhanden !== null) symlinkSync(vorhanden, ziel, 'junction')
      else {
        const r = installieren(ordner)
        if (r.status !== 0) throw new Error(`npm ci Exit ${r.status}: ${String(r.stderr || r.error || '').split('\n')[0]}`)
      }
      pakete = fassung
    },
  }
}
