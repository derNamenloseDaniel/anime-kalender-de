// Reihenliste: außer der Hauptserie stehen Teile mit deutscher Synchro vor denen ohne (Gundam, Gruppe „Specials & OVAs“).
// Datenwächter: Der Test hängt an public/data/franchises.json (echte Gundam-Reihe, Franchise 105595). Ändert sich die Reihe so,
// dass sie keine Teile mit oder ohne Synchro mehr hat, schlägt die erste Zusicherung an: dann eine andere echte Reihe wählen.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nachJahrUndId } from '../shared/titles.ts'
import type { FranchiseMember } from '../shared/types.ts'
import { reihenGruppen } from '../web/src/components/detail/reihen-gruppen.ts'

const alle: Record<string, FranchiseMember[]> = JSON.parse(readFileSync(new URL('../public/data/franchises.json', import.meta.url), 'utf8'))
const gundam = alle['105595']!
assert.ok(gundam.some((m) => m.ohneSynchro) && gundam.some((m) => !m.ohneSynchro), 'Gundam-Reihe hat Teile mit und ohne Synchro')

const nachStandUndJahr = nachJahrUndId
const hauptIds = new Set(gundam.filter((m) => !m.beiwerk && !m.eigenesWerk && m.format === 'TV').map((m) => m.id))
const gruppen = reihenGruppen(gundam, (m) => hauptIds.has(m.id), nachStandUndJahr, (k) => k)

for (const g of gruppen) {
  const flags = g.teile.map((m) => Boolean(m.ohneSynchro))
  if (g.titel === 'detail.gruppeStaffeln') {
    const erwartet = g.teile.slice().sort(nachStandUndJahr).map((m) => m.id)
    assert.deepEqual(g.teile.map((m) => m.id), erwartet, 'Hauptserie bleibt chronologisch')
    continue
  }
  const ersteOhne = flags.indexOf(true)
  assert.ok(ersteOhne === -1 || !flags.slice(ersteOhne).includes(false), `${g.titel}: erst mit, dann ohne Synchro`)
  for (const block of [false, true]) {
    const ids = g.teile.filter((m) => Boolean(m.ohneSynchro) === block).map((m) => m.id)
    const erwartet = g.teile.filter((m) => Boolean(m.ohneSynchro) === block).slice().sort(nachStandUndJahr).map((m) => m.id)
    assert.deepEqual(ids, erwartet, `${g.titel}: Ordnung im Block bleibt`)
  }
}
const specials = gruppen.find((g) => g.titel === 'detail.gruppeSpecials')!
assert.equal(specials.teile[0]!.ohneSynchro, undefined, 'erster Special hat Synchro')
console.log('ok', gruppen.map((g) => `${g.titel}:${g.teile.length}`).join(' '))
