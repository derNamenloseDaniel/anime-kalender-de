/**
 * `lib/jw-deutsch-seit.ts` ohne Netz: seit wann nennt JustWatch deutschen Ton? Eine Wiederholung behält den Tag, eine neue Aussage und eine
 * neue deutsche Staffel bekommen heute, eine weggefallene verschwindet (24.12.2026). Den ganzen Weg bis zur Prüfliste geht
 * `tools/wiedervorlage-schliesst.test.mjs` (e).
 */
import { readFileSync } from 'node:fs'
import yaml from 'js-yaml'
import { type DeutschSeitNachtrag, JW_ABO_PLATTFORMEN, jwDeutschSeit, mitDeutschSeit, trageDeutschSeitNach } from './lib/jw-deutsch-seit.ts'
import type { JwDateiEintrag } from './lib/jw-eintrag.ts'

let fehler = 0
let geprueft = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  geprueft++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`FEHLER: ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const angebot = (anbieter: string, audio: string[], art = 'FLATRATE') => ({ anbieter, art, audio, untertitel: [], url: 'https://x' })
const eintrag = (tag: string, angebote: unknown[], staffeln?: Record<number, unknown[]>, mehr: object = {}) =>
  ({ geprueftAm: tag, angebote, ...(staffeln ? { staffeln: Object.entries(staffeln).map(([nr, a]) => ({ nr: Number(nr), angebote: a })) } : {}), ...mehr }) as unknown as JwDateiEintrag
const de = angebot('Disney Plus', ['de', 'en'])
const en = angebot('Disney Plus', ['en'])

const erst = mitDeutschSeit(undefined, eintrag('2026-09-16', [de]), '2026-09-16')
gleich('erste Aussage bekommt heute', erst.deutschSeit, { disneyplus: '2026-09-16' })
const wieder = mitDeutschSeit(erst, eintrag('2026-10-14', [de]), '2026-10-14')
gleich('Wiederholung behält den Tag', wieder.deutschSeit, { disneyplus: '2026-09-16' })
gleich('auch beim dritten Abruf', mitDeutschSeit(wieder, eintrag('2026-11-14', [de]), '2026-11-14').deutschSeit, { disneyplus: '2026-09-16' })
gleich('Altbestand ohne Feld: der letzte Abruf', mitDeutschSeit(eintrag('2026-10-01', [de]), eintrag('2026-11-14', [de]), '2026-11-14').deutschSeit, { disneyplus: '2026-10-01' })

const weg = mitDeutschSeit(wieder, eintrag('2026-11-14', [en], undefined, { deutschSeit: { disneyplus: '2026-09-16' } }), '2026-11-14')
gleich('weggefallenes Deutsch: kein Feld', 'deutschSeit' in weg, false)
gleich('und nach der Lücke beginnt es neu', mitDeutschSeit(weg, eintrag('2026-12-14', [de]), '2026-12-14').deutschSeit, { disneyplus: '2026-12-14' })

const s1 = eintrag('2026-10-01', [de], { 1: [de], 2: [en] }, { deutschSeit: { disneyplus: '2026-09-16' } })
gleich('neue deutsche Staffel: heute', mitDeutschSeit(s1, eintrag('2026-12-14', [de], { 1: [de], 2: [de] }), '2026-12-14').deutschSeit, { disneyplus: '2026-12-14' })
gleich('gleiche Staffeln: der alte Tag', mitDeutschSeit(s1, eintrag('2026-12-14', [de], { 1: [de], 2: [en] }), '2026-12-14').deutschSeit, { disneyplus: '2026-09-16' })
gleich('eine deutsche Staffel weniger ist nichts Neues', mitDeutschSeit(s1, eintrag('2026-12-14', [de], { 1: [en], 2: [en] }), '2026-12-14').deutschSeit, { disneyplus: '2026-09-16' })
gleich('Staffeln erst jetzt gelesen: kein Beleg für neu', mitDeutschSeit(erst, eintrag('2026-12-14', [de], { 1: [de] }), '2026-12-14').deutschSeit, { disneyplus: '2026-09-16' })
const fremd = eintrag('2026-12-14', [de], { 1: [de], 2: [angebot('Netflix', ['de'])] })
gleich('neue Staffel bei einem anderen Anbieter zählt dort nicht', mitDeutschSeit(s1, fremd, '2026-12-14').deutschSeit, { disneyplus: '2026-09-16' })

const zwei = mitDeutschSeit(erst, eintrag('2026-10-14', [de, angebot('Netflix', ['de'])]), '2026-10-14')
gleich('je Anbieter ein eigener Tag', zwei.deutschSeit, { disneyplus: '2026-09-16', netflix: '2026-10-14' })
gleich('Kauf und Leihe zählen nicht', mitDeutschSeit(undefined, eintrag('2026-10-14', [angebot('Amazon Prime Video', ['de'], 'BUY')]), '2026-10-14').deutschSeit, undefined)
gleich('unbekannter Anbieter zählt nicht', mitDeutschSeit(undefined, eintrag('2026-10-14', [angebot('Joyn', ['de'])]), '2026-10-14').deutschSeit, undefined)

gleich('Auskunft: das Feld geht vor', jwDeutschSeit(wieder, 'disneyplus'), '2026-09-16')
gleich('Auskunft: ohne Feld der Abruf', jwDeutschSeit(eintrag('2026-10-14', [de]), 'disneyplus'), '2026-10-14')
gleich('Auskunft: ohne deutsches Angebot nichts', jwDeutschSeit(eintrag('2026-10-14', [en], undefined, { deutschSeit: { disneyplus: '2026-09-16' } }), 'disneyplus'), undefined)
gleich('Auskunft: ohne Eintrag nichts', jwDeutschSeit(undefined, 'disneyplus'), undefined)
gleich('drei Anbieter mit Prüfliste', JW_ABO_PLATTFORMEN, ['disneyplus', 'netflix', 'primevideo'])

const bestand = { 1: eintrag('2026-12-14', [de]), 2: eintrag('2026-12-14', [en]), 3: eintrag('2026-12-14', [de], undefined, { deutschSeit: { disneyplus: '2026-12-01' } }) }
trageDeutschSeitNach(bestand, [1, 2, 3, 4].map((id) => ({ id, platform: 'disneyplus', seit: '2026-09-16' })))
gleich('Nachtrag füllt nur die Lücke', [bestand[1].deutschSeit, bestand[2].deutschSeit, bestand[3].deutschSeit], [{ disneyplus: '2026-09-16' }, undefined, { disneyplus: '2026-12-01' }])
trageDeutschSeitNach(bestand, null)

const nachtrag = yaml.load(readFileSync(new URL('../data/jw-deutsch-seit.yaml', import.meta.url), 'utf8')) as DeutschSeitNachtrag[]
gleich('Nachtragsdatei: jede Zeile mit Kennung, bekanntem Anbieter und Tag', nachtrag.filter((n) => !Number.isInteger(n.id) || !JW_ABO_PLATTFORMEN.includes(n.platform) || !/^2026-\d\d-\d\d$/.test(n.seit)), [])
gleich('Nachtragsdatei: kein Titel doppelt je Anbieter', new Set(nachtrag.map((n) => `${n.id}|${n.platform}`)).size, nachtrag.length)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log(`check-jw-deutsch-seit: ok (${geprueft} Prüfungen)`)
