/**
 * Fälle zu `findeFremdeNotizseiten` (02.11.2026) ohne `public/data`: die echten Anlassfälle Haganai (Block der ersten Staffel
 * mit der Seite von Haganai NEXT) und Yashahime (Seite gehört InuYasha) als Rot, dazu Ausnahmen (`sharedWith`, mehrere Besitzer,
 * eigene Seite) und die Notizseite allein. Läuft in `check:logic`; der Bestand wird in `check-handbeleg-notizseite-bestand.ts` geprüft.
 */
import { baueBesitz, findeFremdeNotizseiten, offeneTreffer, type BlockSeite } from './lib/handbeleg-notizseite.ts'
import { ALTFAELLE, ratscheVerletzt } from './lib/handbeleg-notizseite-altfaelle.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  faelle++
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const weg = (url: string, extra: object = {}) => ({ platform: 'primevideo', url, ...extra })
const titel = [
  { id: 14967, streams: [weg('https://www.amazon.de/gp/video/detail/B09JV7CC61')] },
  { id: 10719, streams: [weg('https://www.amazon.de/gp/video/detail/B0EIGEN001')] },
  { id: 249, streams: [weg('https://www.amazon.de/gp/video/detail/B0INUYASHA')] },
  { id: 131264, streams: [weg('https://www.amazon.de/gp/video/detail/B0D58K5WH5')] },
  { id: 900001, streams: [weg('https://www.amazon.de/gp/video/detail/B0SHARED01', { sharedWith: 2 })] },
  { id: 900002, streams: [weg('https://www.amazon.de/gp/video/detail/B0SHARED01', { sharedWith: 2 })] },
  { id: 900003, streams: [weg('https://www.amazon.de/gp/video/detail/B0PENDEL01')] },
  { id: 900004, streams: [weg('https://www.amazon.de/gp/video/detail/B0PENDEL01')] },
  { id: 900007, streams: [weg('https://www.amazon.de/gp/video/detail/B0SOLOSHA1', { sharedWith: 2 })] },
  { id: 900008, streams: [weg('https://www.amazon.de/s?k=x', { seite: 'https://www.amazon.de/gp/video/detail/B0NURSEITE' })] },
  { id: 900005, streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/B0NETFLIX1' }] },
]
const besitz = baueBesitz(titel, { 'https://www.amazon.de/dp/B0ZUGEORD1': { titleId: 900006 } })
const finde = (b: BlockSeite[]) => findeFremdeNotizseiten(b, besitz)
const block = (anilistId: number, url: string, note = '', platform = 'primevideo'): BlockSeite => ({ anilistId, platform, url, note })

pruefe('Haganai (10719) mit der Adresse von Haganai NEXT (14967) ist rot', finde([block(10719, 'https://www.amazon.de/dp/B09JV7CC61')]).join() === '10719@B09JV7CC61')
pruefe('Yashahime (131264) mit InuYasha-Seite nur in der Notiz ist rot, wenn InuYasha sie besitzt', finde([block(131264, 'https://www.amazon.de/dp/B0D58K5WH5', 'Tonspuren — Amazon-Seite B0INUYASHA: alle 27 Folgen')]).join() === '131264@B0INUYASHA')
pruefe('Eigene Adresse und eigene Notizseite: kein Treffer', finde([block(10719, 'https://www.amazon.de/dp/B0EIGEN001', 'Amazon-Seite B0EIGEN001: x')]).length === 0)
pruefe('Seite mit sharedWith: kein Treffer', finde([block(900001, 'https://www.amazon.de/dp/B0SHARED01'), block(900002, 'https://www.amazon.de/dp/B0SHARED01'), block(10719, 'https://www.amazon.de/dp/B0SHARED01')]).length === 0)
pruefe('sharedWith bei einem einzigen Besitzer: kein Treffer', finde([block(10719, 'https://www.amazon.de/dp/B0SOLOSHA1')]).length === 0)
pruefe('Besitz über das Feld seite zählt', finde([block(10719, 'https://www.amazon.de/dp/B0NURSEITE')]).join() === '10719@B0NURSEITE')
pruefe('Block mit dub: false zählt ebenfalls', finde([{ ...block(10719, 'https://www.amazon.de/dp/B09JV7CC61'), dub: false }]).join() === '10719@B09JV7CC61')
const unveraendert = block(10719, 'https://www.amazon.de/dp/B0WANDERT1')
const mitBesitzer = (ids: number[]) => baueBesitz(ids.map((id) => ({ id, streams: [weg('https://www.amazon.de/gp/video/detail/B0WANDERT1')] })), {})
pruefe('Besitzerlose Seite: kein Treffer', findeFremdeNotizseiten([unveraendert], mitBesitzer([])).length === 0)
pruefe('Seite bekommt einen fremden Besitzer: derselbe Block wird rot', findeFremdeNotizseiten([unveraendert], mitBesitzer([14967])).join() === '10719@B0WANDERT1')
pruefe('Seite hat zwei Besitzer: kein Treffer', findeFremdeNotizseiten([unveraendert], mitBesitzer([14967, 249])).length === 0)
pruefe('Seite fällt von zwei auf einen Besitzer: derselbe Block wird rot', findeFremdeNotizseiten([unveraendert], mitBesitzer([249])).join() === '10719@B0WANDERT1')
pruefe('Seite mit zwei Besitzern (pendelnd): kein Treffer', finde([block(10719, 'https://www.amazon.de/dp/B0PENDEL01')]).length === 0)
pruefe('Besitz aus prime-zugeordnet.json zählt', finde([block(10719, 'https://www.amazon.de/dp/B0ZUGEORD1')]).join() === '10719@B0ZUGEORD1')
pruefe('Netflix-Weg gilt nicht als Prime-Besitz', finde([block(10719, 'https://www.amazon.de/dp/B0NETFLIX1')]).length === 0)
pruefe('Block einer anderen Plattform zählt nicht', finde([block(10719, 'https://www.amazon.de/dp/B09JV7CC61', '', 'netflix')]).length === 0)
pruefe('Unbekannte Seite: kein Treffer', finde([block(10719, 'https://www.amazon.de/dp/B0UNBEKANN')]).length === 0)
pruefe('Adresse und Notizseite gleich: ein Treffer, nicht zwei', finde([block(10719, 'https://www.amazon.de/dp/B09JV7CC61', 'Amazon-Seite B09JV7CC61: x')]).length === 1)
pruefe('Zwei fremde Seiten desselben Blocks: zwei Treffer', finde([block(10719, 'https://www.amazon.de/dp/B09JV7CC61', 'Amazon-Seite B0INUYASHA: x')]).length === 2)
pruefe('Block ohne Kennung zählt nicht', finde([{ platform: 'primevideo', url: 'https://www.amazon.de/dp/B09JV7CC61' }]).length === 0)
pruefe('Nur die erste Adresskennung der URL zählt (Suchparameter fremder Seiten stört nicht)', finde([block(10719, 'https://www.amazon.de/dp/B0EIGEN001?ref=B09JV7CC61')]).length === 0)

// Staffelseite (14.12.2026, Issue 4420): zwei Titel messen dieselbe Seite, nur einer steht in titles.json (der andere ist in Quarantäne).
const SEITE = 'https://www.amazon.de/gp/video/detail/B0STAFFEL1'
const gemessen = (id: number, extra: object = {}): BlockSeite => ({ anilistId: id, platform: 'primevideo', url: SEITE, kanalMessung: 'ja', ...extra })
const staffelTitel = [{ id: 104578, streams: [weg(SEITE)] }]
const staffelFinde = (b: BlockSeite[], alle: BlockSeite[] = b) => findeFremdeNotizseiten(b, baueBesitz(staffelTitel, {}, alle))
pruefe('Staffelseite: zwei gemessene Blöcke, einer nicht in titles.json: kein Treffer', staffelFinde([gemessen(99147), gemessen(104578)]).length === 0)
pruefe('Staffelseite: der Fremdfall ohne zweite Messung bleibt Treffer (Gegenprobe)', staffelFinde([gemessen(99147)]).join() === '99147@B0STAFFEL1')
pruefe('Staffelseite: ohne Belege (Standard) bleibt der Fall Treffer', findeFremdeNotizseiten([gemessen(99147)], baueBesitz(staffelTitel, {})).join() === '99147@B0STAFFEL1')
pruefe('Staffelseite: ein Block ohne kanalMessung teilt die Seite nicht', staffelFinde([gemessen(99147), gemessen(104578, { kanalMessung: undefined })]).join() === '99147@B0STAFFEL1')
pruefe('Staffelseite: kanalMessung nein teilt die Seite nicht', staffelFinde([gemessen(99147), gemessen(104578, { kanalMessung: 'nein' })]).join() === '99147@B0STAFFEL1')
pruefe('Staffelseite: ein gemessener Fremdblock neben zwei fremden Messern, selbst ohne Messung, bleibt Treffer', staffelFinde([gemessen(1), gemessen(2), gemessen(99147, { kanalMessung: undefined })]).join() === '99147@B0STAFFEL1')
pruefe('Staffelseite: ein gemessener Block ohne Kennung teilt die Seite nicht', staffelFinde([gemessen(99147), { platform: 'primevideo', url: SEITE, kanalMessung: 'ja' }]).join() === '99147@B0STAFFEL1')
pruefe('Staffelseite: dieselbe Kennung zweimal ist keine zweite Messung', staffelFinde([gemessen(99147), gemessen(99147)]).join() === '99147@B0STAFFEL1')
pruefe('Staffelseite: Messung einer anderen Plattform teilt nicht', staffelFinde([gemessen(99147), gemessen(104578, { platform: 'netflix' })]).join() === '99147@B0STAFFEL1')
pruefe('Staffelseite: Messung über die Notizseite zählt', staffelFinde([gemessen(99147, { url: 'https://www.amazon.de/dp/B0ANDERE01', note: 'Amazon-Seite B0STAFFEL1: alle 22 Folgen' }), gemessen(104578)]).length === 0)

// Staffelreiter (28.12.2026): `…#n` mit anderer gemessener `seite` gibt dem Titel nicht die Einstiegsadresse, sonst nimmt er Staffel 2 die Seite.
const reiter = (seite?: string) => baueBesitz([], { 'https://www.amazon.de/gp/video/detail/B0REITER01#1': { titleId: 900001, ...(seite && { seite }) } })
pruefe('Staffelreiter: die Seite gehört dem Titel', [...(reiter('B0REITER02').besitzer.get('B0REITER02') ?? [])].join() === '900001')
pruefe('Staffelreiter: die Einstiegsadresse gehört ihm nicht', !reiter('B0REITER02').besitzer.has('B0REITER01'))
pruefe('Staffelreiter ohne seite: die Adresse zählt wie bisher', reiter().besitzer.has('B0REITER01'))
pruefe('ohne Reiter bleibt die Adresse, auch mit anderer seite', baueBesitz([], { 'https://www.amazon.de/dp/B0REITER03': { titleId: 900002, seite: 'B0REITER04' } }).besitzer.has('B0REITER03'))

// Gleiche gti (28.12.2026, Tokyo Ghoul): Der Titel führt eine Seite, gelesen wurde eine zweite derselben Ausgabe, und eine Meldung gab sie einem anderen.
const AUSGABE = { 'amazon:b0ausgabe1': 'amzn1.dv.gti.a', 'amazon:b0ausgabe2': 'amzn1.dv.gti.a', 'amazon:b0andere01': 'amzn1.dv.gti.b', 'amazon:b0ausgabe3': 'amzn1.dv.gti.a' }
const zweiteSeite = (note: string, belegt: Record<string, string> = AUSGABE, [id, eigen] = [20605, 'B0AUSGABE1'] as [number, string]) =>
  findeFremdeNotizseiten(
    [block(id, `https://www.amazon.de/dp/${eigen}`, `Amazon-Seite ${note}: alle 12 Folgen`)],
    baueBesitz([{ id: 20605, streams: [weg('https://www.amazon.de/dp/B0AUSGABE1')] }, { id: 100240, streams: [weg('https://www.amazon.de/dp/B0AUSGABE3')] }], { 'https://www.amazon.de/dp/B0AUSGABE2': { titleId: 100240 }, 'https://www.amazon.de/dp/B0ANDERE01': { titleId: 100240 } }, [], belegt),
  ).join()
pruefe('gleiche gti wie die eigene Seite: kein Treffer', zweiteSeite('B0AUSGABE2') === '', zweiteSeite('B0AUSGABE2'))
pruefe('… auch für den zweiten Titel, der eine Seite der Ausgabe besitzt', zweiteSeite('B0AUSGABE1', AUSGABE, [100240, 'B0AUSGABE3']) === '')
pruefe('ohne belegte gti bleibt der Fall Treffer', zweiteSeite('B0AUSGABE2', {}) === '20605@B0AUSGABE2')
pruefe('andere gti: Treffer', zweiteSeite('B0ANDERE01') === '20605@B0ANDERE01')
pruefe('gleiche gti, aber keine Seite davon gehört dem Titel: Treffer', findeFremdeNotizseiten([block(249, 'https://www.amazon.de/dp/B0AUSGABE1')], baueBesitz([{ id: 20605, streams: [weg('https://www.amazon.de/dp/B0AUSGABE1')] }], {}, [], AUSGABE)).join() === '249@B0AUSGABE1')

const liste = (n: number) => Array.from({ length: n }, (_, i) => `${i}@B0X`)
pruefe('Ratsche: die echte Altfall-Liste hat höchstens 5 Einträge', !ratscheVerletzt(ALTFAELLE, 5), ALTFAELLE.length)
pruefe('Ratsche: genau an der Grenze ist grün', !ratscheVerletzt(liste(7), 7))
pruefe('Ratsche: ein Fall mehr als die Grenze ist rot', ratscheVerletzt(liste(8), 7))
pruefe('Ratsche: kürzere Liste ist grün', !ratscheVerletzt(liste(6), 7))

// Quarantäne (13.12.2026, Lauf 49137830634): Nach der Rückstellung bleibt der Handbeleg-Block im Beleg-Bestand; der Treffer des
// zurückgestellten Titels darf den Bestandsbau nicht ein zweites Mal rot machen. Ein Treffer eines anderen Titels bleibt offen.
const neuT = ['99147@B0HLSJNZNQ', '10719@B09JV7CC61']
pruefe('Quarantäne: ohne Rückstellung sind alle neuen Treffer offen', offeneTreffer(neuT, new Set()).length === 2)
pruefe('Quarantäne: der Treffer des zurückgestellten Titels ist nicht offen', offeneTreffer(neuT, new Set([99147])).join() === '10719@B09JV7CC61')
pruefe('Quarantäne: sind alle Treffer zurückgestellt, bleibt nichts offen', offeneTreffer(neuT, new Set([99147, 10719])).length === 0)

if (fehler) process.exit(1)
console.log(`check-handbeleg-notizseite: ${faelle} Fälle grün, Seite eines anderen Titels im Handbeleg-Block wird gemeldet.`)
