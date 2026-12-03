// Datenwächter: Die echte Gundam-Reihe (public/data/franchises.json, Franchise 105595) zeigt in jeder Gruppe außer der Hauptserie
// erst Teile mit, dann ohne deutsche Synchro, je Block chronologisch. Liest den Bestand, gehört daher in check:bestand.
// Hat die Reihe keine Teile mit und ohne Synchro mehr, meldet die erste Zeile einen Verstoß: dann eine andere echte Reihe wählen.
import { readFileSync } from 'node:fs'
import { nachJahrUndId } from '../shared/titles.ts'
import type { FranchiseMember } from '../shared/types.ts'
import { reihenGruppen } from '../web/src/components/detail/reihen-gruppen.ts'
import { melde } from '../pipeline/lib/quarantaene.ts'

const alle: Record<string, FranchiseMember[]> = JSON.parse(readFileSync(new URL('../public/data/franchises.json', import.meta.url), 'utf8'))
const gundam = alle['105595'] ?? []
const verstoesse: string[] = []
const ids = (teile: FranchiseMember[]) => teile.map((m) => m.id).join(',')
const chronologisch = (teile: FranchiseMember[]) => ids(teile) === ids(teile.slice().sort(nachJahrUndId))

if (!(gundam.some((m) => m.ohneSynchro) && gundam.some((m) => !m.ohneSynchro))) verstoesse.push('Gundam-Reihe (105595) hat keine Teile mit und ohne Synchro')

const hauptIds = new Set(gundam.filter((m) => !m.beiwerk && !m.eigenesWerk && m.format === 'TV').map((m) => m.id))
const gruppen = reihenGruppen(gundam, (m) => hauptIds.has(m.id), nachJahrUndId, (k) => k)

for (const g of gruppen) {
  if (g.titel === 'detail.gruppeStaffeln') {
    if (!chronologisch(g.teile)) verstoesse.push(`${g.titel}: Hauptserie nicht chronologisch`)
    continue
  }
  const flags = g.teile.map((m) => Boolean(m.ohneSynchro))
  const ersteOhne = flags.indexOf(true)
  if (ersteOhne !== -1 && flags.slice(ersteOhne).includes(false)) {
    verstoesse.push(`${g.titel}: Teil mit Synchro steht hinter einem ohne`)
    for (const m of g.teile.slice(ersteOhne)) if (!m.ohneSynchro) melde(m.id, 'reihen-synchro-zuerst', 'Teil mit Synchro steht in der Reihenliste hinter einem ohne')
  }
  for (const block of [false, true]) {
    if (!chronologisch(g.teile.filter((m) => Boolean(m.ohneSynchro) === block))) verstoesse.push(`${g.titel}: Ordnung im Block (ohneSynchro=${block}) nicht chronologisch`)
  }
}
if (gruppen.find((g) => g.titel === 'detail.gruppeSpecials')?.teile[0]?.ohneSynchro) verstoesse.push('detail.gruppeSpecials: erster Special hat keine Synchro')

if (verstoesse.length > 0) {
  for (const v of verstoesse) console.error(`  ✖ ${v}`)
  console.log(`VERSTÖSSE: ${verstoesse.length}`)
  process.exit(1)
}
console.log(`Reihen-Sortierung (Bestand): ${gruppen.map((g) => `${g.titel}:${g.teile.length}`).join(' ')}`)
console.log('VERSTÖSSE: 0')
