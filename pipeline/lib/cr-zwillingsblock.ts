import type { CrStaffel } from './crunchyroll-dub.ts'

/** „Name (German Dub)“ → „name“; ohne Dub-Klammer `undefined`. */
function dubBasisName(name: string): string | undefined {
  const m = /^(.*\S)\s*\((?:[^()]*\s)?Dub\)\s*$/i.exec(name)
  return m ? m[1].trim().toLowerCase() : undefined
}

/**
 * Block ohne Deutsch, zu dem ein Block „<gleicher Name> (… Dub)“ mit deutschen Folgen existiert: die japanische Fassung
 * desselben Werks mit gleicher Folgenzahl (Brave Story, 29.11.2026: 1/0 neben „(German Dub)“ 1/1). Sie sagt nichts gegen die deutsche Fassung
 * und fällt aus dem Urteil; ohne Zwilling bleibt der Block ein echtes Nein.
 */
export function ohneJapanischeZwillinge(staffeln: CrStaffel[]): CrStaffel[] {
  const dubZwilling = new Set(staffeln.filter((s) => s.deutsch > 0).map((s) => `${dubBasisName(s.name ?? '')}|${s.folgen}`))
  return staffeln.filter((s) => !(s.deutsch === 0 && dubZwilling.has(`${(s.name ?? '').trim().toLowerCase()}|${s.folgen}`)))
}
