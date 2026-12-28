/**
 * Mutantenlisten als einziger Grund für einen Nachzug, durch den ganzen Merger-Lauf (`lauf` über `echteWelt`) mit echtem git und nachgestelltem `gh`. Anlass:
 * Lauf 52235319140 (28.12.2026, 05:55 UTC) mergte nichts, obwohl drei PRs grün und freigegeben waren: 8480 nachgezogen, 8482 und 8485 warteten.
 * Die Dateien sind verkleinert, die Überschneidung ist die der echten PRs. Was der Beleg im Einzelnen prüft: `zug-listen-stand.test.mjs`.
 */
import { execFileSync } from 'node:child_process'
import { lauf } from './nacht-merger.mjs'
import { echteWelt } from './nacht-merger-welt.mjs'
import { zaehlerWelt } from './nacht-merger-zaehler.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'
import { ANZEIGE, FILME, LISTE, STAND, filmListe, liste, mutant, neueKulisse, quelltext, sh } from './zug-listen-kulisse.mjs'

schalterFest(true)

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (ok) return
  fehler++
  console.error(`✗ ${name}: ${JSON.stringify(info)}`)
}

const k = neueKulisse()
const basis = k.commit(null, STAND)
const VERZEICHNIS = 'docs/wissen/betrieb/verzeichnis-9.md'
/** zug im Anlass-Lauf: 73bb4eac schob Quellen der Startseite samt Ankern, auch in der Liste der Filme, dazu `vite.config.ts` und das Verzeichnis. */
const zug = k.commit(basis, {
  [ANZEIGE]: quelltext('anzeige', ['neu']),
  [LISTE]: filmListe({ anzeige: 1 }),
  'tools/mutationen/andere.json': '[]\n',
  'vite.config.ts': `${STAND['vite.config.ts']}zug\n`,
  [VERZEICHNIS]: STAND[VERZEICHNIS].replace('- [Erster]', '- [Oben](oben.md)\n- [Erster]'),
})
const film9 = mutant(FILME, 'film-9', 10)
const PRS = {
  8480: { [FILME]: quelltext('film', ['neu']), [LISTE]: filmListe({ filme: 1 }) },
  8482: { 'vite.config.ts': `terser\n${STAND['vite.config.ts']}`, [VERZEICHNIS]: `${STAND[VERZEICHNIS]}\n- [Terser](terser.md)\n` },
  8485: { [FILME]: quelltext('film', ['neu']), [LISTE]: filmListe({ filme: 1, oben: [film9] }), 'tools/mutationen/animationsfilme-roh.json': '[]\n' },
}

const jq = (daten, filter) => execFileSync('jq', ['-r', filter], { input: JSON.stringify(daten), encoding: 'utf8', timeout: 60_000 })
const zeilen = (text) => text.split('\n').filter((z) => z !== '')
const gibtEs = (ref, pfad) => zeilen(sh(k.quelle, ['ls-tree', ref, '--', pfad])).map((z) => /^\d+ \w+ (\w+)\t/.exec(z)[1])[0]

function compare(von, nach) {
  const vorfahr = sh(k.quelle, ['merge-base', von, nach]).trim()
  const files = zeilen(sh(k.quelle, ['diff', '--name-only', '--no-renames', vorfahr, nach])).map((p) => ({ filename: p, status: gibtEs(nach, p) ? 'modified' : 'removed', sha: gibtEs(nach, p) }))
  return { behind_by: Number(sh(k.quelle, ['rev-list', '--count', `${nach}..${von}`])), merge_base_commit: { sha: vorfahr }, files }
}

/**
 * `gh` der Zähl-Attrappe mit echten Köpfen; `compare`, Basis-Ref und Dateiinhalte kommen aus dem Repo. Der Test-Merge von GitHub ist veraltet wie nach
 * jedem Schritt von zug: Die Ankerprüfung leitet den Stand selbst ab.
 */
function ghMit(z, koepfe) {
  const paare = [...koepfe].map(([nummer, kopf]) => [String(nummer).padStart(40, 'a'), kopf])
  const tausche = (text, [a, b]) => text.replaceAll(a, b)
  return (args) => {
    const j = args.join(' ')
    const filter = args.includes('--jq') ? args[args.indexOf('--jq') + 1] : null
    const vergleich = /^api repos\/[^/]+\/[^/]+\/compare\/(\w+)\.\.\.(\w+)/.exec(j)
    if (vergleich) return filter === null ? JSON.stringify(compare(vergleich[1], vergleich[2])) : jq(compare(vergleich[1], vergleich[2]), filter)
    if (j.includes('/git/ref/heads/zug')) return sh(k.quelle, ['rev-parse', 'zug'])
    const inhalt = /\/contents\/([^?]+)\?ref=(\w+)/.exec(j)
    if (inhalt?.[1] === 'tools/mutationen') return JSON.stringify(zeilen(sh(k.quelle, ['ls-tree', '--name-only', inhalt[2], '--', 'tools/mutationen/'])).map((path) => ({ type: 'file', name: path.split('/').at(-1), path, sha: gibtEs(inhalt[2], path) })))
    if (inhalt) {
      if (gibtEs(inhalt[2], inhalt[1]) === undefined) throw new Error('HTTP 404')
      return sh(k.quelle, ['show', `${inhalt[2]}:${inhalt[1]}`])
    }
    const blob = /\/git\/blobs\/(\w+)/.exec(j)
    if (blob) return sh(k.quelle, ['cat-file', 'blob', blob[1]])
    if (args[0] === 'pr' && args[1] === 'merge') {
      sh(k.quelle, ['checkout', '-q', 'zug'])
      sh(k.quelle, ['merge', '-q', '--squash', args.at(-1)])
      sh(k.quelle, ['commit', '-q', '-m', 'squash'])
      sh(k.quelle, ['checkout', '-q', '--detach'])
    }
    const antwort = paare.reduce(tausche, z.gh(args.map((a) => paare.map(([x, y]) => [y, x]).reduce(tausche, a))))
    // Das Urteil nennt den Kopf kurz, dort sind alle Köpfe der Attrappe gleich
    const kopf = koepfe.get(Number(/\b90\d\b/.exec(j)?.[0]))
    return kopf === undefined ? antwort : antwort.replaceAll(`für ${'a'.repeat(9)} `, `für ${kopf.slice(0, 9)} `)
  }
}

/** Ein Lauf über `nummern` (in dieser Reihenfolge erstellt); `git` darf Aufrufe abfangen. */
function fahre(nummern, { zugStand = zug, git: fange = null, ohneUrteil = [] } = {}) {
  const koepfe = new Map(nummern.map((n, i) => [901 + i, k.commit(basis, PRS[n])]))
  const dateien = Object.fromEntries(nummern.map((n, i) => [901 + i, Object.keys(PRS[n])]))
  const z = zaehlerWelt({ anzahl: nummern.length, zug: { vorab: ['x'], dateien, ohneUrteil: ohneUrteil.map((n) => 901 + nummern.indexOf(n)) } })
  const klon = k.klone(zugStand)
  const git = (args) => fange?.(args) ?? klon(args)
  const alle = []
  const getestet = []
  const echteNummern = (text) => nummern.reduce((s, n, i) => s.replaceAll(`#${901 + i}`, `#${n}`), text)
  const welt = echteWelt({
    gh: ghMit(z, koepfe),
    git,
    stufeAus: z.stufeAus,
    repo: 'o/r',
    zeileAus: (t) => alle.push(echteNummern(t)),
    zugAktiv: () => true,
    zugTests: (kopf) => {
      getestet.push(kopf)
      return { art: 'frei', zeilen: [] }
    },
  })
  welt.warte = () => {}
  const nachgezogen = []
  welt.nachziehen = (n) => {
    nachgezogen.push(nummern[n - 901])
    return 'f'.repeat(40)
  }
  const { gemergt } = lauf(welt)
  return { gemergt: gemergt.map((n) => nummern[n - 901]), nachgezogen, alle, getestet, mit: (text) => alle.filter((t) => t.includes(text)) }
}
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b)

for (const [n, geprueft] of [[8480, 1], [8485, 2]]) {
  const r = fahre([n])
  pruefe(`${n}: nur die Liste der Filme überschneidet sich -> gemergt, kein Nachzug`, gleich([r.gemergt, r.nachgezogen], [[n], []]), r.alle)
  pruefe(`${n}: eine Zeile nennt den Beleg`, gleich(r.mit('MUTANTENLISTEN'), [`MUTANTENLISTEN #${n}: ${geprueft} Listen am gemergten Stand in Ordnung`]), r.alle)
  pruefe(`${n}: die Dauer steht in der Zeitzeile`, r.mit('ZEIT')[0]?.includes(', listen '), r.alle)
  pruefe(`${n}: die Prüfungen auf zug + PR laufen trotzdem`, r.getestet.length === 1, r.getestet)
}
{
  const r = fahre([8482])
  pruefe('8482: vite.config.ts überschneidet sich -> Nachzug wie bisher', gleich([r.gemergt, r.nachgezogen], [[], [8482]]), r.alle)
  pruefe('8482: dafür wird nichts gerechnet', r.mit('MUTANTENLISTEN').length === 0, r.alle)
}
{
  const r = fahre([8480, 8482, 8485])
  pruefe('alle drei wie im Anlass-Lauf: 8480 gemergt, der Nachzug-Platz geht an 8482', gleich([r.gemergt, r.nachgezogen], [[8480], [8482]]), r.alle)
  pruefe('… 8485 ändert dieselben Listenzeilen wie 8480: neu gerechnet, wartet jetzt darum', r.mit('MUTANTENLISTEN #8485').at(-1)?.endsWith(`Konflikt in ${LISTE}`) && r.mit('ÜBERSPRUNGEN #8485').length === 1, r.alle)
}
{
  const kaputt = k.commit(basis, { [ANZEIGE]: quelltext('anzeige', ['neu']), [LISTE]: filmListe({ anzeige: 1 }), 'tools/mutationen/neu.json': liste([2, 3, 4, 5].map((i) => mutant(FILME, 'film-', i))) })
  const r = fahre([8480], { zugStand: kaputt })
  pruefe('8480 schiebt eine Quelle, auf die eine neue Liste von zug mehrdeutig zeigt -> Nachzug, mit Grund', gleich([r.gemergt, r.nachgezogen], [[], [8480]]) && r.mit('MUTANTENLISTEN')[0]?.endsWith('neu.json: 4 verrutschte Anker, erlaubt 0'), r.alle)
  pruefe('… und kommt gar nicht erst an die Tore vor dem Merge', r.mit('ZEIT')[0]?.includes('listen ') && !r.mit('ZEIT')[0].includes('nachrechnen'), r.alle)
}
{
  const r = fahre([8480], { ohneUrteil: [8480] })
  pruefe('8480 ohne Prüfer-Urteil: nicht frei, und gerechnet wird dafür nichts', gleich([r.gemergt, r.nachgezogen, r.mit('MUTANTENLISTEN')], [[], [], []]), r.alle)
}
{
  // Alles bis zum Beleg ist lesbar; das Holen des Kopfs scheitert
  const r = fahre([8480], { git: (args) => {
    if (args[0] === 'fetch' && !args.some((a) => a.includes('refs/heads/zug'))) throw new Error('fetch hängt')
    return null
  } })
  pruefe('Stand nicht feststellbar -> Nachzug wie bisher', gleich([r.gemergt, r.nachgezogen], [[], [8480]]) && r.mit('MUTANTENLISTEN')[0]?.includes('nicht feststellbar'), r.alle)
}
{
  // Nach dem zweiten Lesen (Einzelprüfung, nachrechnen) rückt zug vor: Der Beleg gilt nur für die Spitze, an der er gerechnet ist
  let ls = 0
  const weiter = k.commit(zug, { 'docs/y.md': 'y\n' })
  const r = fahre([8480], { git: (args) => {
    if (args[0] === 'ls-tree' && args.includes(LISTE) && ++ls === 2) k.zugAuf(weiter)
    return null
  } })
  pruefe('zug rückt nach dem Beleg vor -> kein Merge in diesem Lauf', gleich(r.gemergt, []) && r.mit('ÜBERSPRUNGEN #8480')[0]?.includes('der Merge-Stand ist hier nicht abgeleitet'), r.alle)
}

k.ende()
console.log(`nacht-merger-listen.test: ${anzahl - fehler} von ${anzahl} Fällen grün`)
process.exit(fehler > 0 ? 1 : 0)
