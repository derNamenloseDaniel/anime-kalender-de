/**
 * Prime-Seite einer anderen Staffel (25.12.2026): Die vier Anlassfälle mit festen Werten, dazu die Seiten, die zu Recht an zwei
 * Titeln stehen oder mehr Folgen haben. Ohne Netz und ohne Bestand.
 *
 *   npx tsx pipeline/check-prime-seite-andere-staffel.ts
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findeFalscheStaffel, folgenJeSeite, geteilteMitWiderspruch, gezeigteSeiten, seiteDesBelegs, type SeitenBeleg, type SeitenTitel } from './lib/prime-seite-andere-staffel.ts'

const P = 'https://www.amazon.de/gp/video/detail/'
const titel = (id: number, franchiseId: number, episodes: number, ...seiten: string[]): SeitenTitel => ({
  id,
  franchiseId,
  episodes,
  streams: seiten.map((s) => ({ platform: 'primevideo', url: P + s })),
})
const beleg = (anilistId: number, seite: string, folgen: number, checkedAt = '2026-10-13', url = seite): SeitenBeleg => ({
  anilistId,
  url: P + url,
  checkedAt,
  note: `Amazon-Seite ${seite}: alle ${folgen} Folgen geprüft`,
})
const funde = (t: SeitenTitel[], b: SeitenBeleg[]): string[] => findeFalscheStaffel(t, b).map((f) => `${f.id} ${f.seite} ${f.folgen}/${f.titelFolgen} eher ${f.gehoertEher}`)

/* Monster Rancher: die 22er-Seite steht an beiden Titeln, die 26er nur als Beleg am ersten. */
const rancher = [titel(900001, 900001, 48, 'B0RANCH022'), titel(900002, 900001, 25, 'B0RANCH022', 'B0RANCH025')]
const rancherBelege = [beleg(900001, 'B0RANCH022', 22), beleg(900001, 'B0RANCH026', 26, '2026-10-13', 'B0RANCH022'), beleg(900002, 'B0RANCH025', 25)]
assert.deepEqual(funde(rancher, rancherBelege), ['900002 B0RANCH022 22/25 eher 900001'], 'nur der Titel, zu dem die Seite nicht passt')
assert.deepEqual(geteilteMitWiderspruch(rancher, rancherBelege), [{ seite: 'B0RANCH022', folgen: 22, widerspricht: [900002], halter: [900001, 900002] }])

/* Tougen: Staffel 1 (24) auch an der Fortsetzung (12). */
const tougen = [titel(900010, 900010, 24, 'B0TOUGEN01'), titel(900011, 900010, 12, 'B0TOUGEN01')]
assert.deepEqual(funde(tougen, [beleg(900010, 'B0TOUGEN01', 24)]), ['900011 B0TOUGEN01 24/12 eher 900010'])

/* Specials mit den Seiten zweier Staffeln, die selbst keinen Weg haben; die Staffel in der Mitte der Reihe ist die richtige. */
const berg = [titel(900020, 900020, 12), titel(900021, 900020, 24), titel(900022, 900020, 2, 'B0BERG0024', 'B0BERG0013'), titel(900023, 900020, 13)]
assert.deepEqual(funde(berg, [beleg(900022, 'B0BERG0024', 24), beleg(900022, 'B0BERG0013', 13)]), [
  '900022 B0BERG0024 24/2 eher 900021',
  '900022 B0BERG0013 13/2 eher 900023',
])

/* Die gezeigte Seite steht im Feld `seite` (blanke Kennung oder Adresse), nicht in der Adresse des Wegs. */
for (const seite of ['B0TOUGEN01', `${P}B0TOUGEN01`]) {
  const t = [tougen[0]!, { ...titel(900011, 900010, 12), streams: [{ platform: 'primevideo', url: `${P}B0ANDERE00`, seite }] }]
  assert.deepEqual(funde(t, [beleg(900010, 'B0TOUGEN01', 24)]), ['900011 B0TOUGEN01 24/12 eher 900010'], `seite: ${seite}`)
}

/* Kein Fund: Sammelseite, Seite als Teil des Titels, Specials in der Staffel, fremde Reihe, anderer Anbieter, weniger Folgen ohne geteilte Seite. */
assert.deepEqual(funde([titel(900030, 900030, 12, 'B0SAMMEL22'), titel(900031, 900030, 10, 'B0SAMMEL22')], [beleg(900030, 'B0SAMMEL22', 22)]), [], 'Sammelseite')
assert.deepEqual(funde([titel(900040, 900040, 24, 'B0TEIL0012')], [beleg(900040, 'B0TEIL0012', 12)]), [], 'allein, kein Geschwistertitel')
const halb = [titel(900041, 900041, 24, 'B0HALB0011', 'B0HALB0013'), titel(900042, 900041, 13)]
assert.deepEqual(funde(halb, [beleg(900041, 'B0HALB0011', 11), beleg(900041, 'B0HALB0013', 13)]), [], 'zwei Hälften')
assert.deepEqual(funde([titel(900050, 900050, 12, 'B0OVA00014'), titel(900051, 900050, 14)], [beleg(900050, 'B0OVA00014', 14)]), [], 'zwei Folgen mehr')
assert.deepEqual(funde([titel(900050, 900050, 12, 'B0OVA00015'), titel(900051, 900050, 15)], [beleg(900050, 'B0OVA00015', 15)]), ['900050 B0OVA00015 15/12 eher 900051'], 'drei mehr')
assert.deepEqual(funde([titel(900060, 900060, 2, 'B0FREMD013'), titel(900061, 900061, 13)], [beleg(900060, 'B0FREMD013', 13)]), [], 'fremde Reihe')
const netflix = { ...titel(900070, 900070, 2), streams: [{ platform: 'netflix', url: `${P}B0NETZ0013` }] }
assert.deepEqual(funde([netflix, titel(900071, 900070, 13)], [beleg(900070, 'B0NETZ0013', 13)]), [], 'anderer Anbieter')
assert.deepEqual(funde([titel(900080, 900080, 24, 'B0WENIG012'), titel(900081, 900080, 12)], [beleg(900080, 'B0WENIG012', 12)]), [], 'weniger Folgen')
assert.deepEqual(geteilteMitWiderspruch([titel(900090, 900090, 2, 'B0ZWEIREIH'), titel(900091, 900091, 13, 'B0ZWEIREIH')], [beleg(900090, 'B0ZWEIREIH', 13)]), [], 'zwei Reihen zählen nicht als Staffeln')
assert.deepEqual(geteilteMitWiderspruch([titel(900092, 900092, 2, 'B0ZWEIREI2'), titel(900093, 900093, 24, 'B0ZWEIREI2')], [beleg(900092, 'B0ZWEIREI2', 13)]), [], 'fremde Reihen auch ohne passende Summe')
assert.deepEqual(geteilteMitWiderspruch([titel(900030, 900030, 12, 'B0SAMMEL22'), titel(900031, 900030, 10, 'B0SAMMEL22')], [beleg(900030, 'B0SAMMEL22', 22)]), [], 'Sammelseite auch nicht in der Zählung')
/* Eine geteilte Seite macht keinen Titel „voll“: 11 + 13 sind nur dann seine 24, wenn die 13er-Seite ihm allein gehört. */
const fremdHalb = [titel(900095, 900095, 24, 'B0ELF00011', 'B0DREIZEHN'), titel(900096, 900095, 13, 'B0DREIZEHN'), titel(900097, 900095, 11, 'B0ELF00011')]
assert.deepEqual(funde(fremdHalb, [beleg(900095, 'B0ELF00011', 11), beleg(900096, 'B0DREIZEHN', 13)]), ['900095 B0ELF00011 11/24 eher 900097', '900095 B0DREIZEHN 13/24 eher 900096'])

/* Die jüngste Messung zählt, gleich in welcher Reihenfolge. */
const zwei = [beleg(1, 'B0MESSUNG1', 13, '2026-10-13'), beleg(1, 'B0MESSUNG1', 5, '2026-09-28')]
/* Die gemessene Seite aus der Notiz geht vor der Adresse; gezeigt wird je Seite einmal und nur Prime. */
assert.equal(seiteDesBelegs(beleg(1, 'B0MESSUNG1', 13, '2026-10-13', 'B0EINSTIEG')), 'B0MESSUNG1')
assert.deepEqual(gezeigteSeiten({ id: 1, streams: [...titel(1, 1, 1, 'B0MESSUNG1', 'B0MESSUNG1', 'B0MESSUNG2').streams!, ...netflix.streams] }), ['B0MESSUNG1', 'B0MESSUNG2'])
/* Nennt die Notiz keine Seite, gilt die Adresse des Belegs. */
assert.equal(folgenJeSeite([{ anilistId: 1, url: P + 'B0MESSUNG2', note: 'Tonspuren: alle 7 Folgen geprüft' }]).get('B0MESSUNG2'), 7)
assert.equal(folgenJeSeite(zwei).get('B0MESSUNG1'), 13)
assert.equal(folgenJeSeite([...zwei].reverse()).get('B0MESSUNG1'), 13)
/* Der echte Aufrufer als Prozess: die geschärfte Bestandswache gibt den Hinweis aus. Ihr übriges Urteil liest den Bestand des Repos und zählt hier nicht. */
const waechter = fileURLToPath(new URL('./check-zuordnung-fremd-bestand.ts', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'ak-prime-seite-'))
const lauf = (t: SeitenTitel[], b: SeitenBeleg[]): string => {
  writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(t))
  writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), JSON.stringify(b))
  const env = { ...process.env, BAU_QUARANTAENE: join(wurzel, 'marken.jsonl') }
  return spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), waechter], { cwd: wurzel, env, encoding: 'utf8' }).stdout
}
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'))
  writeFileSync(join(wurzel, 'data', 'zuordnung-fremd-bekannt.json'), '[]')
  const fund = lauf(tougen, [beleg(900010, 'B0TOUGEN01', 24)])
  assert.match(fund, /⚠ WARNUNG Prime-Seiten: 1 Titel .*900011 B0TOUGEN01 \(24 Folgen, Titel 12, eher 900010\).*: 900011/)
  const still = lauf(tougen.slice(0, 1), [beleg(900010, 'B0TOUGEN01', 24)])
  assert.ok(!still.includes('WARNUNG Prime-Seiten'), still)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('check-prime-seite-andere-staffel ✓')
