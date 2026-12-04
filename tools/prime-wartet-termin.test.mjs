/**
 * Torregel „wartet bis Termin“ (04.12.2026, Chrono Crusade: „nicht bei Prime“ vor dem Aniverse-Termin machte den Handbeleg ohne Direktlink zum 19. Fall der Ratsche).
 * Die reine Regel (`wartetBisTermin`) mit festem Tag, der Bestandswächter-Kern (`suchlinksOhneAusweg`) und der echte Erzeuger der Suchliste
 * (`extension-offene-amazon.mjs`) in einem Wegwerf-Ordner (`AK_ROOT`). Termine 2099 bzw. 2020, damit der echte Tag nichts entscheidet.
 * Aufruf: node tools/prime-wartet-termin.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { suchlinksOhneAusweg } from '../pipeline/bau/13-3-termin-suchen.ts'
import { wartetBisTermin } from '../pipeline/lib/prime-wartet-termin.ts'

const SUCHE = (name) => `https://www.amazon.de/s?k=${encodeURIComponent(name)}&i=instant-video`
const SEITE = 'https://www.amazon.de/gp/video/detail/B0TESTAAAA'
const termin = (id, start, extra = {}) => ({
  slug: `auto-${id}-primevideo`,
  titleId: id,
  name: `Testtitel ${id}`,
  platform: 'primevideo',
  kanal: 'Aniverse',
  releaseType: 'batch',
  dateMeaning: 'available-from',
  schedule: { firstEpisodeDate: start, episodeCount: 12 },
  sources: ['https://example.org/'],
  ...extra,
})
const weg = (checkedAt, url = SUCHE('x')) => ({ available: false, url, checkedAt })

/* Die reine Regel, fester Tag 2026-12-04. */
const HEUTE = '2026-12-04'
assert.equal(wartetBisTermin([weg('2026-12-04')], [termin(1, '2026-12-10')], HEUTE), true, 'Wartet-Fall: nur „weg“, geprüft vor dem künftigen Termin')
assert.equal(wartetBisTermin([weg('2026-12-04', undefined)], [termin(1, '2026-12-10')], HEUTE), true, 'auch ohne Adresse am Beleg')
assert.equal(wartetBisTermin([weg('2026-12-04')], [termin(1, '2026-12-10')], '2026-12-10'), false, 'Ablauf: am Termin-Tag selbst wartet er nicht mehr')
assert.equal(wartetBisTermin([weg('2026-12-04')], [termin(1, '2026-12-10')], '2026-12-09'), true, 'Grenze: der Tag davor wartet noch')
assert.equal(wartetBisTermin([weg('2026-12-12')], [termin(1, '2026-12-10')], HEUTE), false, 'ein „weg“ nach dem Termin-Datum wartet nicht')
assert.equal(wartetBisTermin([weg('2026-12-10')], [termin(1, '2026-12-10')], HEUTE), false, 'Grenze: „weg“ am Termin-Tag wartet nicht')
assert.equal(wartetBisTermin([{ available: false, url: SEITE, checkedAt: '2026-12-04' }], [termin(1, '2026-12-10')], HEUTE), false, 'Gegenfall: „weg“ mit echter Seite wartet nicht')
assert.equal(wartetBisTermin([weg('2026-12-04'), { dub: true, url: SEITE, checkedAt: '2026-12-01' }], [termin(1, '2026-12-10')], HEUTE), false, 'Gegenfall: ein Urteil mit Seite daneben')
assert.equal(wartetBisTermin([weg('2026-12-04')], [termin(1, '2026-12-10', { platformUrl: SEITE })], HEUTE), false, 'Termin mit Titelseite: es gibt einen Direktlink, nichts zu warten')
assert.equal(wartetBisTermin([weg('2026-12-04')], [termin(1, '2026-12-10', { dateMeaning: 'airs-on' })], HEUTE), false, 'nur „available-from“')
assert.equal(wartetBisTermin([weg('2026-12-04')], [termin(1, '2026-12-10', { platform: 'netflix' })], HEUTE), false, 'nur ein Prime-Termin')
assert.equal(wartetBisTermin([], [termin(1, '2026-12-10')], HEUTE), false, 'ohne Beleg wartet nichts')
assert.equal(wartetBisTermin([{ dub: true, checkedAt: '2026-12-04' }], [termin(1, '2026-12-10')], HEUTE), false, 'Gegenfall: ein Urteil ohne Adresse ist kein „weg“')

/* Der Wächter-Kern: wartet zählt gesondert, weder ungeklärt noch Verstoß; ohne `wartend` bleibt es beim alten Urteil. */
const titel = [{ id: 1, slug: 't-1', titleEn: 'Testtitel 1', streams: [] }]
const r = [termin(1, '2026-12-10')]
const mit = suchlinksOhneAusweg(r, titel, new Set(), new Set([1]), new Set([1]))
assert.deepEqual([mit.probleme.length, mit.ungeklaert, mit.wartet], [0, [], [1]], 'wartend: gesondert gezählt')
const ohne = suchlinksOhneAusweg(r, titel, new Set(), new Set([1]))
assert.deepEqual([ohne.probleme.length, ohne.ungeklaert, ohne.wartet], [0, [1], []], 'nicht wartend: wie bisher ungeklärt')
const liste = suchlinksOhneAusweg(r, titel, new Set([1]), new Set([1]), new Set([1]))
assert.deepEqual([liste.ungeklaert, liste.wartet], [[], []], 'steht er auf der Liste, ist er weder ungeklärt noch wartend')

/* Der Erzeuger der Suchliste in einer Kulisse. */
const tools = import.meta.dirname
const schreibe = (wurzel, pfad, inhalt) => {
  const ziel = join(wurzel, pfad)
  mkdirSync(join(ziel, '..'), { recursive: true })
  writeFileSync(ziel, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const FAELLE = [
  [900001, 'Wartet', '2099-01-01', "  available: false\n  checkedAt: '2026-12-04'"],
  [900002, 'Ablauf', '2020-01-01', "  available: false\n  checkedAt: '2019-12-01'"],
  [900003, 'Seitenbeleg', '2099-01-01', "  dub: true\n  checkedAt: '2026-12-04'"],
  [900004, 'Wegmitseite', '2099-01-01', "  available: false\n  checkedAt: '2026-12-04'"],
  [900005, 'Ohnebeleg', '2099-01-01', null],
  [900006, 'Wegnachtermin', '2099-01-01', "  available: false\n  checkedAt: '2099-06-01'"],
  /* Keine Termin-Pille: die Suche steht als Verweis am Titel. Die Regel gilt nur für Termin-Pillen, hier bleibt „geprüft ist geprüft“. */
  [900007, 'Ohnetermin', null, "  available: false\n  checkedAt: '2026-12-04'"],
]
const OHNE_TERMIN = 900007
const wurzel = mkdtempSync(join(tmpdir(), 'wartet-kulisse-'))
try {
  const streamsVon = (id, name) => (id === OHNE_TERMIN ? [{ platform: 'primevideo', url: SUCHE(name) }] : [])
  schreibe(wurzel, 'public/data/titles.json', FAELLE.map(([id, name]) => ({ id, titleDe: name, format: 'TV', episodes: 12, jpYear: 2015, streams: streamsVon(id, name) })))
  schreibe(wurzel, 'public/data/cartoons.json', [])
  schreibe(wurzel, 'public/data/releases.json', FAELLE.filter(([id]) => id !== OHNE_TERMIN).map(([id, , start]) => termin(id, start)))
  schreibe(wurzel, 'data/suchadressen-offen.json', FAELLE.filter(([id]) => id !== OHNE_TERMIN).map(([id, name]) => ({ id, titel: name, plattform: 'primevideo', url: SUCHE(name), termin: true })))
  for (const datei of ['anbieter-staffeln', 'kanal-widerspruch', 'link-check', 'anisearch', 'justwatch-audio']) schreibe(wurzel, `data/${datei}.json`, {})
  schreibe(wurzel, 'data/anbieter-vorschlaege.json', [])
  schreibe(wurzel, 'data/pruefliste-regeln.json', { erweitert: true })
  mkdirSync(join(wurzel, 'extension'), { recursive: true })
  const block = ([id, name, , urteil], url) => (urteil ? `- anilistId: ${id}\n  title: "${name}"\n  platform: primevideo\n  url: ${url}\n${urteil}\n` : '')
  schreibe(wurzel, 'data/dub-confirmed.yaml', FAELLE.map((f) => block(f, f[0] === 900003 || f[0] === 900004 ? SEITE : SUCHE(f[1]))).join('\n'))
  for (const skript of ['extension-offene-liste.mjs', 'extension-offene-amazon.mjs']) {
    const lauf = spawnSync(process.execPath, [resolve(tools, skript)], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
    assert.equal(lauf.status, 0, `${skript}: ${lauf.stderr}`)
  }
  const auftraege = Object.values(JSON.parse(readFileSync(join(wurzel, 'public/data/prime-suche.json'), 'utf8'))).map((e) => e.id).sort()
  assert.deepEqual(auftraege, [900002, 900005, 900006], 'auf der Liste: Ablauf, ohne Beleg, „weg“ nach dem Termin; nicht: Wartet, Seitenbeleg, „weg“ mit Seite, Verweis ohne Termin-Pille')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('prime-wartet-termin.test: grün')
