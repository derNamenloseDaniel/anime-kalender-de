import type { Title } from '../../shared/types.ts'
import { loadDubChecks } from '../lib/dub-confirmed.ts'
import { log, readJson } from '../lib/util.ts'
import { leseZugeordnet } from '../lib/prime-meldung-riegel.ts'
import { handQuelle, katalogQuelle, kennzeichneBelege, meldungQuelle } from './beleg-art.ts'

/** Liest die Quelldateien und schreibt `dubBeleg` an die Wege (`beleg-art.ts`); läuft im Bau vor der Auslieferung, wenn `dub` feststeht. */
export function kennzeichneBelegeAusDateien(titel: Title[], motnTon: ReadonlySet<string>): number {
  const n = kennzeichneBelege(titel, {
    hand: handQuelle(loadDubChecks()),
    katalog: katalogQuelle(readJson<{ serien?: never[] }>('data/crunchyroll-dub.json', {}).serien ?? []),
    meldung: meldungQuelle(leseZugeordnet()),
    motnTon,
  })
  const belegt = titel.reduce((z, t) => z + (t.streams ?? []).filter((s) => s.dub === true && !s.dubAbgeleitet).length, 0)
  log(`Belegart am Weg: ${n} von ${belegt} belegten Wegen tragen mindestens einen Beleg (dubBeleg), der Rest bleibt beim Kernsatz`)
  return n
}
