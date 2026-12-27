/** Lader des Seiten-Detektivs (`tools/daten-detektiv/seite-hilfen.ts`): liest Disc-Ausgaben, Synonyme, Abo-Feed und Folgenlisten aus einer Wegwerf-Wurzel; Fehlendes stört nicht. */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'seiten-detektiv-'))
process.env.AK_ROOT = wurzel
const HEUTE = '2026-12-22'
try {
  const { ladeSeitenBestand } = await import('./daten-detektiv/seite-hilfen.ts')

  const leer = ladeSeitenBestand(HEUTE)
  assert.deepEqual(leer.discAusgaben, {}, 'ohne Ordner keine Ausgaben')
  assert.equal(leer.synonyme, undefined)
  assert.equal(leer.geschichten, undefined)
  assert.equal(leer.aboFeed, undefined)
  assert.equal(leer.aussagen, undefined)
  assert.deepEqual(leer.primeMeldungen, {})
  assert.deepEqual(leer.belegZeilen, [])
  assert.equal(leer.folgenListe?.(1), undefined)

  const daten = join(wurzel, 'public', 'data')
  for (const ordner of ['disc', 'feeds', 'folgen']) mkdirSync(join(daten, ordner), { recursive: true })
  const schreibe = (pfad: string, inhalt: string): void => writeFileSync(join(daten, pfad), inhalt)
  schreibe('disc/1.json', JSON.stringify({ 1: [['Vol. 1', 'b', 't', '2027-01-08', 7]] }))
  schreibe('disc/2.json', JSON.stringify({ 34: [['Box', 'd', 'g', '2020-01-01', 8]] }))
  schreibe('disc/liesmich.txt', 'kein JSON')
  schreibe('synonyme.json', JSON.stringify({ 1: ['Anderer Name'] }))
  schreibe('feeds/all.ics', 'BEGIN:VCALENDAR')
  schreibe('geschichte.json', JSON.stringify({ 9: [{ art: 'lief', am: '2023-02-09' }] }))
  schreibe('folgen/5.json', JSON.stringify({ f: [[1, 'Anfang']], de: [[1, 1]] }))

  mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'proposals', 'aussagen.json'), JSON.stringify({ aussagen: [{ titleId: 1 }] }))

  writeFileSync(join(wurzel, 'data', 'prime-zugeordnet.json'), JSON.stringify({ u: { titleId: 1, plattform: 'primevideo' } }))

  const zeile = '- anilistId: 1\n  platform: adn\n  dub: true\n  note: '
  writeFileSync(join(wurzel, 'data', 'dub-confirmed.yaml'), `${zeile}Folge 1 mit deutschem Ton\n${zeile}Folgen 1–2 mit deutschem Ton\n`)

  const b = ladeSeitenBestand(HEUTE)
  assert.equal(b.belegZeilen?.length, 2, 'Zeile für Zeile, nicht verschmolzen')
  assert.equal(b.aussagen?.length, 1)
  assert.equal(b.primeMeldungen?.u?.titleId, 1)
  assert.deepEqual(Object.keys(b.discAusgaben ?? {}), ['1', '34'], 'alle Gruppen zusammen, nur JSON-Dateien')
  assert.equal(b.discAusgaben?.[34]?.[0]?.[3], '2020-01-01')
  assert.deepEqual(b.synonyme, { 1: ['Anderer Name'] })
  assert.equal(b.aboFeed, 'BEGIN:VCALENDAR')
  assert.equal(b.geschichten?.[9]?.[0]?.am, '2023-02-09')
  assert.deepEqual(b.folgenListe?.(5)?.de, [[1, 1]])
  assert.equal(b.folgenListe?.(6), undefined, 'Titel ohne Folgenliste')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('ok daten-detektiv-seite-laden')
