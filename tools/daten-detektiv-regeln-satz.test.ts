/**
 * Seiten-Detektiv DD-66 (`regeln-seite-sprache.ts`): eine Kastenüberschrift, die vor ihrer Angabe abbricht. Die Überschriften sind Kulisse.
 */
import assert from 'node:assert/strict'
import type { Release, Title } from '../shared/types.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import { satzOhneAngabe } from './daten-detektiv/regeln-seite-sprache.ts'
import type { SeitenBestand } from './daten-detektiv/seite-hilfen.ts'

const titel = [900001, 900002, 900003, 900004].map((id) => ({ id, slug: `t${id}`, titleRomaji: `Titel ${id}`, streams: [] })) as unknown as Title[]
const release = (titleId: number) => ({ slug: `r${titleId}`, titleId, platform: 'crunchyroll', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-12-01' }, sources: ['https://example.org/'] }) as unknown as Release
const b = { titles: titel, releases: titel.slice(0, 3).map((t) => release(t.id)), events: [], heute: '2026-12-28' } as unknown as SeitenBestand
const SAETZE: Record<number, string> = {
  900001: 'Folge 10 seit 27.12.2026',
  900002: '<span class="x">Folge 10 seit </span>',
  900003: 'Auf Deutsch seit heute',
  900004: 'Folge 2 seit',
}
const r = satzOhneAngabe(b, (t) => `<p class="text-t2 font-bold">${SAETZE[t.id]}</p>`)
assert.deepEqual([r.id, r.geprueft, r.treffer.map((x) => x.schluessel)], ['DD-66', 3, ['900002']], 'ohne Termin wird nicht gerendert')
assert.equal(r.treffer[0]!.ort, '/t/t900002/')
assert.match(r.treffer[0]!.text, /„Folge 10 seit“/)
assert.equal(EINSTUFUNG['DD-66']?.empfehlung, 'nein')
console.log('ok daten-detektiv-regeln-satz')
