/**
 * Zusicherungen zum Synchro-Widerspruch (Devils' Crest, 07.11.2026): `lib/synchro-widerspruch.ts` und die Bestandswache
 * `check-synchro-widerspruch-bestand.ts` als Prozess gegen einen Wegwerf-Ordner (`AK_ROOT`), je Beleg ein roter Fall.
 * Aufruf: npx tsx pipeline/check-synchro-widerspruch.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import { ohneUnbekanntes, spaetesterTag } from './lib/start-tag.ts'
import { startAussteht, widerspruechlich, widerspruchText, type WiderspruchBelege } from './lib/synchro-widerspruch.ts'

let fehler = 0
const pruefe = (ok: boolean, text: string) => {
  if (ok) return void console.log(`  ✓ ${text}`)
  fehler++
  console.error(`  ✖ ${text}`)
}
const titel = (id: number, anisearchId?: number, extra: Partial<Title> = {}) => ({ id, anisearchId, titleRomaji: `Probe ${id}`, ...extra }) as unknown as Title
const belege = (b: Partial<WiderspruchBelege>): WiderspruchBelege => ({ nachAnisearch: {}, nachTitel: {}, handJa: new Set(), heute: '2026-12-05', ...b })
const ids = (t: Title[], b: WiderspruchBelege) => widerspruechlich(t, b).map((x) => x.titel.id).join()

console.log('\nSynchro-Widerspruch: reine Regel')
pruefe(ids([titel(900001, 800001)], belege({ nachAnisearch: { '800001': 'd' } })) === '900001', 'aniSearch-Marke d (Schlüssel aniSearch-Kennung) → Widerspruch')
pruefe(ids([titel(900002, 800002)], belege({ nachAnisearch: { '800002': 'c' } })) === '900002', 'aniSearch-Marke c → Widerspruch')
pruefe(ids([titel(900003, 800003)], belege({ nachAnisearch: { '800003': 'p' } })) === '', 'Marke p (geplant) → kein Widerspruch')
pruefe(ids([titel(900004, 800004)], belege({ nachAnisearch: { '900004': 'd' } })) === '', 'Schlüssel ist die aniSearch-Kennung, nicht die Titel-Kennung')
pruefe(ids([titel(900005)], belege({ nachTitel: { '900005': 'd' } })) === '900005', 'Marke über die Titel-Kennung (Auszug) → Widerspruch')
pruefe(ids([titel(900006)], belege({ nachTitel: { '900007': 'd' } })) === '', 'Marke eines anderen Titels → kein Widerspruch')
pruefe(ids([titel(900008)], belege({ handJa: new Set([900008]) })) === '900008', 'Handbeleg dub: true → Widerspruch')
pruefe(ids([titel(900009), titel(900010, 800010), titel(900011, 800011)], belege({ nachAnisearch: { '800011': 'd' } })) === '900011', 'nur der betroffene Titel unter mehreren')
// The One Piece (WIT, Netflix 02.2027): aniSearch führt `d`, der Start steht aus -> bleibt hinter dem Toggle (wie DD-06 in der Auslieferung).
const d = belege({ nachAnisearch: { '800020': 'd' }, nachTitel: { '900022': 'd' } })
pruefe(ids([titel(900020, 800020, { jpStart: '2027-02-04' })], d) === '', 'Start steht aus (jpStart) + Marke d -> kein Widerspruch')
pruefe(ids([titel(900021, 800020, { jpStartTag: '2027-02-04' })], d) === '', 'Start steht aus (jpStartTag, aus dem Hauptbestand nachgetragen) + Marke d -> kein Widerspruch')
pruefe(ids([titel(900022, undefined, { jpStart: '2027-02-04' })], d) === '', 'Start steht aus + Marke über die Titel-Kennung -> kein Widerspruch')
pruefe(ids([titel(900008, undefined, { jpStart: '2027-02-04' })], belege({ handJa: new Set([900008]) })) === '', 'Start steht aus + Handbeleg dub: true -> kein Widerspruch (wie DD-06)')
pruefe(ids([titel(900023, 800020, { jpStart: '2026-12-04' })], d) === '900023', 'Start gestern + Marke d -> Widerspruch')
pruefe(ids([titel(900024, 800020, { jpStart: '2026-12-05' })], d) === '900024', 'Start heute + Marke d -> Widerspruch (der Start ist erreicht)')
pruefe(ids([titel(900025, 800020, { jpStart: '2026-12-06' })], d) === '', 'Start morgen + Marke d -> kein Widerspruch')
pruefe(ids([titel(900026, 800020)], d) === '900026', 'ohne bekannten Start gilt kein Aufschub -> Widerspruch')
pruefe(startAussteht({ jpStart: '2026-12-01', jpStartTag: '2027-01-01' }, '2026-12-05') === false, 'jpStart geht vor jpStartTag')
// Nur Monat oder Jahr bekannt (213131, „2027-04“ bei AniList, „2027-00-00“ bei aniSearch): Der Start steht bis zum letzten Tag aus, außer AniList führt den Titel als laufend oder fertig.
const TAGE: [string, string, string][] = [
  ['2027', '2027-12-31', '2027'],
  ['2027-04', '2027-04-31', '2027-04'],
  ['2027-04-12', '2027-04-12', '2027-04-12'],
  ['2027-00-00', '2027-12-31', '2027'],
  ['2027-02-00', '2027-02-31', '2027-02'],
  ['2027-10-10', '2027-10-10', '2027-10-10'],
]
for (const [start, spaetestens, anzeige] of TAGE) pruefe(spaetesterTag(start) === spaetestens && ohneUnbekanntes(start) === anzeige, `${start}: spätestens ${spaetestens}, angezeigt ${anzeige} — ${spaetesterTag(start)}, ${ohneUnbekanntes(start)}`)
const imMonat = (jpStatus?: string) => startAussteht({ jpStart: '2026-12', jpStatus }, '2026-12-05')
pruefe(imMonat('NOT_YET_RELEASED') && imMonat(), 'nur der laufende Monat bekannt, angekündigt oder ohne Status -> Start steht aus')
pruefe(!imMonat('RELEASING') && !imMonat('FINISHED'), 'nur der laufende Monat bekannt, läuft oder fertig -> Start ist erfolgt')
pruefe(!startAussteht({ jpStart: '2026-11', jpStatus: 'NOT_YET_RELEASED' }, '2026-12-05') && !startAussteht({ jpStart: '2025' }, '2026-12-05'), 'Monat oder Jahr vorbei -> Start steht nicht aus')
const text = widerspruchText(titel(900012, 800012), 'aniSearch-Marke „d“')
pruefe(['Probe 900012', '900012', '800012', 'aniSearch-Marke „d“', 'Zu tun'].every((s) => text.includes(s)), 'Meldung nennt Titel, beide Kennungen, Beleg und Handlung')

console.log('\nSynchro-Widerspruch: Bestandswache als Prozess')
const wurzel = join(import.meta.dirname, '..')
const ordner = mkdtempSync(join(tmpdir(), 'synchro-widerspruch-'))
mkdirSync(join(ordner, 'public', 'data'), { recursive: true })
mkdirSync(join(ordner, 'data'), { recursive: true })
writeFileSync(join(ordner, 'data', 'anisearch-dub-ids.json'), JSON.stringify({ '800001': 'd', '800003': 'p' }))
writeFileSync(join(ordner, 'data', 'anisearch-ids-hand.yaml'), '')
const lauf = (ohne: Title[]) => {
  writeFileSync(join(ordner, 'public', 'data', 'ohne-synchro.json'), JSON.stringify(ohne))
  return spawnSync(process.execPath, ['--import', 'tsx', join(wurzel, 'pipeline', 'check-synchro-widerspruch-bestand.ts')], { cwd: wurzel, encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: ordner } })
}
const rot = lauf([titel(900001, 800001, { jpStart: '2000-01-01' }), titel(900003, 800003)])
pruefe(rot.status === 1 && rot.stdout.includes('VERSTÖSSE: 1') && rot.stderr.includes('Titel 900001') && !rot.stderr.includes('Titel 900003'), `Prozess: Titel mit Marke d → Exit 1, nur dieser genannt — ${rot.stderr.trim().slice(0, 100)}`)
pruefe(rot.stdout.includes('"titleId":900001') && rot.stdout.includes('QUARANTAENE'), 'Prozess: Titel wird zur Quarantäne gemeldet')
const aussteht = lauf([titel(900001, 800001, { jpStart: '2999-01-01' })])
pruefe(aussteht.status === 0 && aussteht.stdout.includes('VERSTÖSSE: 0'), `Prozess: Marke d, Start steht aus (2999) -> Exit 0 — ${aussteht.stderr.trim().slice(0, 100)}`)
const gruen = lauf([titel(900003, 800003), titel(900099)])
pruefe(gruen.status === 0 && gruen.stdout.includes('VERSTÖSSE: 0') && gruen.stdout.includes('keiner der 2 Titel'), `Prozess: nur p und ohne Marke → Exit 0 — ${gruen.stderr.trim().slice(0, 100)}`)
pruefe(lauf([]).status === 0, 'Prozess: leere Datei → Exit 0')
writeFileSync(join(ordner, 'data', 'dub-confirmed.yaml'), ['- anilistId: 900099', '  platform: crunchyroll', '  dub: true', '  checkedAt: "2026-11-07"', ''].join('\n'))
const hand = lauf([titel(900099)])
pruefe(hand.status === 1 && hand.stderr.includes('Handbeleg dub: true'), `Prozess: Handbeleg dub: true → Exit 1 — ${hand.stderr.trim().slice(0, 100)}`)
rmSync(ordner, { recursive: true, force: true })

console.log(`Synchro-Widerspruch: ${fehler ? fehler + ' Fall/Fälle rot' : 'alle Fälle grün'}`)
if (fehler) process.exit(1)
