// Reihenliste: außer der Hauptserie stehen Teile mit deutscher Synchro vor denen ohne. Feste Eingaben, kein Zugriff auf public/data
// (die Probe an der echten Gundam-Reihe steht in tools/reihen-synchro-zuerst-bestand.ts, check:bestand).
import assert from 'node:assert/strict'
import { nachJahrUndId } from '../shared/titles.ts'
import type { FranchiseMember } from '../shared/types.ts'
import { reihenGruppen } from '../web/src/components/detail/reihen-gruppen.ts'

const teil = (id: number, format: string, jpYear: number, ohneSynchro?: true): FranchiseMember => ({ id, name: `T${id}`, format, jpYear, ...(ohneSynchro && { ohneSynchro }) })

const teile = [
  teil(1, 'TV', 2000, true),
  teil(2, 'TV', 2001),
  teil(3, 'OVA', 1999, true),
  teil(4, 'OVA', 2005),
  teil(5, 'OVA', 2003, true),
  teil(6, 'OVA', 2002),
  teil(7, 'MOVIE', 2001, true),
  teil(8, 'MOVIE', 2004),
]
const hauptIds = new Set([1, 2])
const gruppen = reihenGruppen(teile, (m) => hauptIds.has(m.id), nachJahrUndId, (k) => k)
const ids = (titel: string) => gruppen.find((g) => g.titel === titel)!.teile.map((m) => m.id)

assert.deepEqual(ids('detail.gruppeStaffeln'), [1, 2], 'Hauptserie bleibt chronologisch, auch wenn Staffel 1 ohne Synchro ist')
assert.deepEqual(ids('detail.gruppeSpecials'), [6, 4, 3, 5], 'Specials: erst mit Synchro, dann ohne, je Block nach Jahr')
assert.deepEqual(ids('detail.gruppeFilme'), [8, 7], 'Filme: Synchro zuerst')
console.log('ok', gruppen.map((g) => `${g.titel}:${g.teile.length}`).join(' '))
