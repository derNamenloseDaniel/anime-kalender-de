/**
 * Ein Eintrag aus `erneut-melden.yaml` mit `url` kommt auf die Prime-Prüfliste, auch wenn der Titel dort keinen Weg hat (20763, Issue 8043).
 * Der echte Erzeuger läuft in einer Wegwerf-Wurzel (`AK_ROOT`).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { addDays, todayIso } from '../shared/time.ts'
import { wiedervorlagePruefung } from './wiedervorlage-luecken.mjs'

const seite = (n) => `https://www.amazon.de/dp/B0PROBE00${n}`
const titel = (id, streams = []) => ({ id, titleDe: `Titel ${id}`, format: 'MOVIE', episodes: 1, jpYear: 2015, jpSeason: 'SPRING', streams })
/* Titel 6: nur angenommenes Deutsch, nie gelesen. Er kommt hinten auf die Liste; Titel 7 hat dieselbe Lage mit Handbeleg und bleibt weg. */
const geerbt = (n) => ({ platform: 'primevideo', url: seite(n), kanal: 'Crunchyroll', dub: true, dubAbgeleitet: 'kanal-erbt' })
const TITEL = [{ ...titel(6, [geerbt(6)]), titleEn: 'Six' }, titel(7, [geerbt(7)]), titel(8, [geerbt(8)]), titel(9, [geerbt(9)]), titel(10, [geerbt(10)]), titel(20763), titel(2, [{ platform: 'primevideo', url: seite(2) }]), titel(3), titel(4), titel(5, [{ platform: 'netflix', url: 'https://www.netflix.com/title/81000005' }])]
/* Titel 4 ist aus anderem Grund verdächtig (ungemessene Folgen, mit Adresse): Seine Zeile bleibt die der fälligen Termine. */
const RELEASES = [{ slug: 'r4', titleId: 4, platform: 'primevideo', platformUrl: seite(4), releaseType: 'weekly', schedule: { firstEpisodeDate: addDays(todayIso(), -35), episodeCount: 11 } }] // uhr-echt: der Erzeuger liest selbst den heutigen Tag
const eintrag = (id, extra) => `- { anilistId: ${id}, platform: primevideo, seit: '2026-12-24', grund: Probe${extra} }\n`

const wurzel = mkdtempSync(join(tmpdir(), 'url-ohne-weg-'))
const schreibe = (pfad, inhalt) => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
try {
  schreibe('public/data/titles.json', TITEL)
  schreibe('public/data/cartoons.json', [])
  schreibe('public/data/releases.json', RELEASES)
  schreibe('data/pillen-luecken.json', [])
  schreibe('data/anbieter-vorschlaege.json', [])
  schreibe('data/kanal-widerspruch.json', { faelle: [] })
  for (const d of ['link-check', 'anisearch', 'justwatch-audio']) schreibe(`data/${d}.json`, {})
  schreibe('data/pruefliste-regeln.json', { erweitert: true })
  schreibe('data/dub-confirmed.yaml', `- anilistId: 7\n  platform: primevideo\n  url: ${seite(7)}\n  kanalMessung: nein\n  checkedAt: '2026-12-24'\n- anilistId: 99\n  platform: primevideo\n  url: ${seite(8)}\n  dub: true\n  checkedAt: '2026-12-24'\n`)
  /* Titel 10: ein Beleg ohne Adresse, die Seite gilt nirgends als gemeldet. */
  writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), readFileSync(join(wurzel, 'data/dub-confirmed.yaml'), 'utf8') + "- anilistId: 10\n  platform: primevideo\n  dub: true\n  checkedAt: '2026-12-24'\n")
  /* Titel 9 hat eine Meldung zur Seite; die Seite von Titel 8 ist schon für einen anderen Titel gemeldet. */
  schreibe('data/prime-zugeordnet.json', { [seite(9)]: { titleId: 9, plattform: 'primevideo', folgen: [] } })
  schreibe('data/erneut-melden.yaml', eintrag(20763, `, url: '${seite(1)}'`) + eintrag(2, `, url: '${seite(9)}'`) + eintrag(3, '') + eintrag(5, `, url: '${seite(5)}'`))
  schreibe('extension/leer', '')

  const lauf = spawnSync(process.execPath, [resolve(import.meta.dirname, 'extension-offene-amazon.mjs')], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
  assert.equal(lauf.status, 0, lauf.stderr)
  const text = readFileSync(join(wurzel, 'extension/offene-amazon.js'), 'utf8')
  const liste = JSON.parse(text.replace(/^[^{]*=\s*/, ''))
  assert.deepEqual(Object.keys(liste).sort(), ['B0PROBE001', 'B0PROBE002', 'B0PROBE004', 'B0PROBE005', 'B0PROBE006'], text.slice(0, 600))
  assert.equal(Object.keys(liste).at(-1), 'B0PROBE006')
  assert.match(liste.B0PROBE006.erneut, /nur angenommen/)
  assert.equal(liste.B0PROBE006.titel, 'Titel 6 (Six)')
  assert.match(lauf.stdout, /1 Seite\(n\) mit nur angenommenem Deutsch hinten angestellt/)
  assert.equal(liste.B0PROBE004.titel, undefined, 'ungemessene Folgen: die Zeile kommt wie bisher nur von den fälligen Terminen')
  assert.equal(liste.B0PROBE001.url, seite(1))
  assert.deepEqual(liste.B0PROBE001.eintraege.map((e) => [e.id, e.offen]), [[20763, true]])
  assert.match(liste.B0PROBE001.erneut, /Wiedervorlage: Probe/)
  /* Mit Prime-Weg gilt der Weg, nicht die Adresse am Eintrag; ein Netflix-Weg zählt nicht als Prime-Weg. */
  assert.equal(liste.B0PROBE002.url, seite(2))
  assert.equal(liste.B0PROBE005.url, seite(5))

  schreibe('public/data/pruefstand.json', { anbieter: [{ plattform: 'primevideo', ziele: [{ url: seite(1) }] }] })
  const { luecken } = wiedervorlagePruefung(wurzel, new Map(TITEL.map((t) => [t.id, t])))
  assert.deepEqual(luecken(20763, 'primevideo'), [], 'die Adresse am Eintrag zählt im Prüfstand')
  assert.deepEqual(luecken(3, 'primevideo'), ['public/data/pruefstand.json'])
  /* Ausgeblendete Wege kommen auch hinten nicht auf die Liste. */
  schreibe('data/pruefliste-regeln.json', { erweitert: true, vertrauen: { datensatz: 'sicher' }, ausblenden: ['sicher'] })
  const zweiter = spawnSync(process.execPath, [resolve(import.meta.dirname, 'extension-offene-amazon.mjs')], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
  assert.equal(zweiter.status, 0, zweiter.stderr)
  assert.doesNotMatch(readFileSync(join(wurzel, 'extension/offene-amazon.js'), 'utf8'), /B0PROBE006/)
  assert.doesNotMatch(zweiter.stdout, /hinten angestellt/)
  console.log('pruefliste-url-ohne-weg: ok')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
