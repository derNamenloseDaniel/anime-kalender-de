/**
 * Ratsche gegen die Basis statt gegen die feste Zahl (30.11.2026, Issue 5487): Drei Zerlegungen in `extension/` waren je gegen ihr eigenes
 * main grün (Grenze 13234, Stand z. B. 13224 + 10), zusammen ergaben sie 13325+; main war rot und sperrte jeden Commit, auch senkende.
 * Auf einem Zweig gilt darum der Stand der Merge-Basis als Grenze: wer nicht wächst, darf durch (auch bei rotem main), wer wächst, nicht.
 * Ein Wachstum von Null je PR summiert sich zu Null; die feste Zahl lässt jedem PR dieselbe Luft, und alle nutzen sie.
 */
import { execFileSync, spawnSync } from 'node:child_process'

/** Grenzen, in denen der Stand der Basis die feste Zahl ersetzt (je Bereich und Art; fehlt ein Eintrag im Basisstand, gilt 0). */
export function grenzenAusBasis(erlaubt, basisStand) {
  const neu = structuredClone(erlaubt)
  for (const bereich of new Set([...Object.keys(erlaubt.ueberlaenge), ...Object.keys(basisStand)])) {
    neu.ueberlaenge[bereich] = {}
    for (const art of ['funktionen', 'dateien', 'ketten']) neu.ueberlaenge[bereich][art] = basisStand[bereich]?.[art] ?? 0
  }
  return neu
}

const git = (wurzel, ...args) => execFileSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })

/** Ausgabe eines git-Aufrufs, der mit Exit 1 „gibt es nicht“ meint (`rev-parse --verify --quiet`, `merge-base`); null dann, jeder andere Fehler wirft. */
function frage(wurzel, ...args) {
  const r = spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8' })
  if (r.error) throw r.error
  if (r.status === 0) return r.stdout.trim()
  if (r.status === 1) return null
  throw new Error(`git ${args.join(' ')}: Exit ${r.status}: ${r.stderr.trim()}`)
}

const hatMergeEltern = (wurzel) => frage(wurzel, 'rev-parse', '--verify', '--quiet', 'HEAD^2^{commit}') !== null

/**
 * Ist HEAD ein Merge-Commit (PR-Kette: `refs/pull/N/merge`)? Im Tiefe-1-Checkout der Kette (gemessen Lauf 46432279404) fehlen die Eltern;
 * ein Nachladen um eine Stufe (`--deepen=1`, Frist 60 s) holt sie samt Bäumen. Schlägt es fehl, gilt: keine Basis, Warnzeile beim Aufrufer.
 */
function holeMergeEltern(wurzel) {
  if (hatMergeEltern(wurzel)) return true
  if (frage(wurzel, 'rev-parse', '--is-shallow-repository') !== 'true') return false
  spawnSync('git', ['-C', wurzel, 'fetch', '--no-tags', '--deepen=1', 'origin', git(wurzel, 'rev-parse', 'HEAD').trim()], { encoding: 'utf8', timeout: 60_000 })
  return hatMergeEltern(wurzel)
}

/**
 * Basis-Commit des Zweigs: gegen `ref` (origin/main), in der Kette (Checkout des Merge-Commits ohne origin/main) der erste Elternteil.
 * null mit Warnzeile: keine Basis auffindbar (Flachklon) — dann gilt die feste Zahl, sichtbar statt still. null ohne Zeile: auf main
 * selbst (oder losgelöst auf main, Bestandsbau), dort gilt die feste Zahl absichtlich.
 */
export function basisCommit(wurzel, ref = 'origin/main', warne = (t) => console.warn(t)) {
  const ohneBasis = (grund) => {
    warne(`umfang-pruefen: keine Basis gegen ${ref} auffindbar (${grund}), es gilt die feste Zahl aus umfang-grenzen.json`)
    return null
  }
  if (frage(wurzel, 'rev-parse', '--verify', '--quiet', 'HEAD^{commit}') === null) return ohneBasis('HEAD ohne Commit')
  const main = frage(wurzel, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`)
  let basis = null
  if (main !== null) basis = frage(wurzel, 'merge-base', 'HEAD', main)
  else if (holeMergeEltern(wurzel)) basis = git(wurzel, 'rev-parse', 'HEAD^1').trim()
  if (basis === null) return ohneBasis(main === null ? 'Flachklon ohne Merge-Commit' : 'keine gemeinsame Geschichte')
  // Basis == HEAD: auf main (oder losgelöst, Bestandsbau) gilt die feste Zahl; auf einem frischen Zweig ohne Commit die Basis.
  if (basis !== git(wurzel, 'rev-parse', 'HEAD').trim()) return basis
  const zweig = git(wurzel, 'rev-parse', '--abbrev-ref', 'HEAD').trim()
  return zweig === 'main' || zweig === 'HEAD' ? null : basis
}

/** Inhalte aller `pfade` im Commit `basis` über einen einzigen `git cat-file --batch` (ein Prozess statt eines je Datei). */
export function liesAusCommit(wurzel, basis, pfade) {
  const roh = execFileSync('git', ['-C', wurzel, 'cat-file', '--batch'], {
    input: pfade.map((p) => `${basis}:${p}`).join('\n') + '\n',
    maxBuffer: 1024 * 1024 * 1024,
  })
  const inhalt = new Map()
  let pos = 0
  for (const pfad of pfade) {
    const ende = roh.indexOf(10, pos)
    const [, art, groesse] = roh.subarray(pos, ende).toString().split(' ')
    if (art !== 'blob') throw new Error(`Basis ${basis.slice(0, 9)}: ${pfad} nicht lesbar`)
    inhalt.set(pfad, roh.subarray(ende + 1, ende + 1 + Number(groesse)).toString('utf8'))
    pos = ende + 1 + Number(groesse) + 1
  }
  return (pfad) => inhalt.get(pfad)
}

/** Dateien der vermessenen Bereiche im Commit `basis`. */
export const dateienAusCommit = (wurzel, basis, bereiche, istVermessen) =>
  git(wurzel, 'ls-tree', '-r', '-z', '--name-only', basis, '--', ...bereiche).split('\0').filter((p) => p && istVermessen(p))
