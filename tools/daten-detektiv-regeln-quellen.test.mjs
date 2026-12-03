/** Test für tools/daten-detektiv/regeln-quellen.ts, Regel DD-19 (`terminOhneWeg`): Fixture-Bestand, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { terminOhneWeg } from './daten-detektiv/regeln-quellen.ts'

const titel = (id, extra = {}) => ({ id, streams: [], ...extra })
const synchro = { deErstausgabe: { synchro: true } }
const release = (slug, titleId, extra = {}) => ({
  slug,
  name: `Name ${slug}`,
  titleId,
  platform: 'primevideo',
  releaseType: 'batch',
  schedule: { firstEpisodeDate: '2026-09-24' },
  ...extra,
})

const bestand = {
  heute: '2026-12-03',
  titles: [
    // Trinity Seven (Film) und Yandere Dark Elf: Aniverse, Deutsch belegt
    titel(103631, synchro),
    titel(180829, synchro),
    titel(2),
    titel(3, synchro),
    titel(4, { deErstausgabe: { synchro: false } }),
    titel(5, synchro),
  ],
  releases: [
    release('auto-103631-primevideo', 103631, { kanal: 'Aniverse', releaseType: 'movie' }),
    release('auto-180829-primevideo', 180829, { kanal: 'Aniverse' }),
    release('aniverse-ohne-beleg', 2, { kanal: 'Aniverse' }),
    release('aniverse-nur-omu-erstausgabe', 4, { kanal: 'Aniverse' }),
    release('prime-ohne-kanal', 3),
    release('crunchyroll-kanal', 5, { kanal: 'Crunchyroll' }),
  ],
}
const r = terminOhneWeg(bestand)
assert.equal(r.id, 'DD-19')
assert.deepEqual(
  r.treffer.map((t) => t.schluessel),
  ['aniverse-ohne-beleg', 'aniverse-nur-omu-erstausgabe', 'prime-ohne-kanal', 'crunchyroll-kanal'],
  'Aniverse-Kanal mit belegter deutscher Fassung ist ausgenommen (Trinity Seven, Yandere Dark Elf); jede Teilbedingung allein hält den Treffer',
)
assert.equal(r.geprueft, 4, 'Nenner zählt nur, was nicht ausgenommen ist')
console.log('daten-detektiv-regeln-quellen.test: ok')
