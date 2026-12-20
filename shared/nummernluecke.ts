/**
 * Netflix' Nummernsprung für die Pille: `[fehlt, bis]` sind die Nummern, die der Anbieter nicht vergibt (Black Clover: `[103, 103]`, Netflix zählt 102, dann 104).
 * Es fehlt keine Folge: die Folge nach der Lücke trägt die Anbieter-Nummer `bis + 1`, bei uns die Nummer `fehlt` (abzüglich früherer Lücken).
 */
export type Nummernluecke = ReadonlyArray<readonly [number, number]>

/** `eine` = eine ausgelassene Nummer, `bereich` = ein Sprung über mehrere Nummern, `mehrere` = mehrere Sprünge (dann ohne Folgenpaar). */
export type LueckenSatz = { nummern: string; anbieterFolge: number; unsereFolge: number; art: 'eine' | 'bereich' | 'mehrere' }

/** Die Zahlen für den Hinweis; bei mehreren Sprüngen das Paar des ersten Sprungs, die Nummern aller. */
export function lueckenSatz(luecke: Nummernluecke | undefined): LueckenSatz | undefined {
  if (!luecke?.length) return undefined
  const [von, bis] = luecke[0]!
  const alle = luecke.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`))
  return {
    nummern: alle.join(', '),
    anbieterFolge: bis + 1,
    unsereFolge: von,
    art: luecke.length > 1 ? 'mehrere' : von === bis ? 'eine' : 'bereich',
  }
}
