// Datenwächter: Die echte Gundam-Reihe (public/data/franchises.json, Franchise 105595) zeigt in jeder Gruppe außer der Hauptserie
// erst Teile mit, dann ohne deutsche Synchro, je Block chronologisch. Liest den Bestand, gehört daher in check:bestand.
// Hat die Reihe keine Teile mit und ohne Synchro mehr, schlägt die erste Zusicherung an: dann eine andere echte Reihe wählen.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nachJahrUndId } from '../shared/titles.ts'
import type { FranchiseMember } from '../shared/types.ts'
import { reihenGruppen } from '../web/src/components/detail/reihen-gruppen.ts'

const alle: Record<string, FranchiseMember[]> = JSON.parse(readFileSync(new URL('../public/data/franchises.json', import.meta.url), 'utf8'))
const gundam = alle['105595']!
assert.ok(gundam.some((m) => m.ohneSynchro) && gundam.some((m) => !m.ohneSynchro), 'Gundam-Reihe hat Teile mit und ohne Synchro')

const hauptIds = new Set(gundam.filter((m) => !m.beiwerk && !m.eigenesWerk && m.format === 'TV').map((m) => m.id))
const gruppen = reihenGruppen(gundam, (m) => hauptIds.has(m.id), nachJahrUndId, (k) => k)

for (const g of gruppen) {
  if (g.titel === 'detail.gruppeStaffeln') {
    assert.deepEqual(g.teile.map((m) => m.id), g.teile.slice().sort(nachJahrUndId).map((m) => m.id), 'Hauptserie bleibt chronologisch')
    continue
  }
  const flags = g.teile.map((m) => Boolean(m.ohneSynchro))
  const ersteOhne = flags.indexOf(true)
  assert.ok(ersteOhne === -1 || !flags.slice(ersteOhne).includes(false), `${g.titel}: erst mit, dann ohne Synchro`)
  for (const block of [false, true]) {
    const teile = g.teile.filter((m) => Boolean(m.ohneSynchro) === block)
    assert.deepEqual(teile.map((m) => m.id), teile.slice().sort(nachJahrUndId).map((m) => m.id), `${g.titel}: Ordnung im Block bleibt`)
  }
}
const specials = gruppen.find((g) => g.titel === 'detail.gruppeSpecials')!
assert.equal(specials.teile[0]!.ohneSynchro, undefined, 'erster Special hat Synchro')
console.log('ok', gruppen.map((g) => `${g.titel}:${g.teile.length}`).join(' '))
