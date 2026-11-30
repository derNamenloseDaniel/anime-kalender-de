/**
 * Ratsche gegen die Basis statt gegen die feste Zahl (30.11.2026, Issue 5487): Drei Zerlegungen in `extension/` waren je gegen ihr eigenes
 * main grün (Grenze 13234, Stand z. B. 13224 + 10), zusammen ergaben sie 13325+; main war rot und sperrte jeden Commit, auch senkende.
 * Auf einem Zweig gilt darum der Stand der Merge-Basis als Grenze: wer nicht wächst, darf durch (auch bei rotem main), wer wächst, nicht.
 * Ein Wachstum von Null je PR summiert sich zu Null; die feste Zahl lässt jedem PR dieselbe Luft, und alle nutzen sie.
 */
import { execFileSync } from 'node:child_process'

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

/** Basis-Commit des Zweigs gegen origin/main; null auf main selbst (dann gilt die feste Zahl) oder ohne origin/main (Flachklon: nie still grün). */
export function basisCommit(wurzel, ref = 'origin/main') {
  try {
    const basis = git(wurzel, 'merge-base', 'HEAD', ref).trim()
    // Basis == HEAD: auf main (oder losgelöst, Bestandsbau) gilt die feste Zahl; auf einem frischen Zweig ohne Commit die Basis.
    const auf = basis === git(wurzel, 'rev-parse', 'HEAD').trim() ? git(wurzel, 'rev-parse', '--abbrev-ref', 'HEAD').trim() : ''
    return auf === 'main' || auf === 'HEAD' ? null : basis
  } catch {
    return null
  }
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
  git(wurzel, 'ls-tree', '-r', '--name-only', basis, '--', ...bereiche).split('\n').filter((p) => p && istVermessen(p))
