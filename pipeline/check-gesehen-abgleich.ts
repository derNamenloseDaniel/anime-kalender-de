/**
 * Zusicherung (Daniel, 22.12.2026: „handy vs desktop, beides mit selben newsletter verbunden, sollte identisch sein“): „Gesehen bis“ gleicht sich wie die
 * Favoriten zwischen Geräten mit demselben Abo ab. Teil 1: Vereinigung je Titel. Teil 2: zwei Geräte mit den echten Modulen und eigenem Speicher an
 * einem Dienst-Stub. Aufruf: `npm run check:logic`.
 */
import assert from 'node:assert/strict'
import { gesehenAusText, gesehenText, vereinigeGesehen, type GesehenStand } from '../web/src/lib/gesehen-vereinigen.ts'

const v = (basis: GesehenStand | null, lokal: GesehenStand, server: GesehenStand) => gesehenText(vereinigeGesehen(basis, lokal, server))
assert.equal(v(null, { 1: 7 }, { 2: 3 }), '1:7,2:3', 'erster Abgleich: beide Stände zusammen')
assert.equal(v(null, { 1: 2 }, { 1: 7 }), '1:7', 'erster Abgleich, beide kennen den Titel: der weitere Stand')
assert.equal(v(null, { 1: 7 }, { 1: 2 }), '1:7', 'dasselbe andersherum')
assert.equal(v({ 1: 5 }, { 1: 5 }, { 1: 7 }), '1:7', 'anderes Gerät ist weiter')
assert.equal(v({ 1: 5 }, { 1: 7 }, { 1: 5 }), '1:7', 'dieses Gerät ist weiter')
assert.equal(v({ 1: 7 }, { 1: 7 }, { 1: 3 }), '1:3', 'anderes Gerät hat zurückgestellt: gilt')
assert.equal(v({ 1: 7 }, { 1: 3 }, { 1: 7 }), '1:3', 'hier zurückgestellt: gilt')
assert.equal(v({ 1: 7 }, {}, { 1: 7 }), '', 'hier gelöscht: bleibt gelöscht')
assert.equal(v({ 1: 7 }, { 1: 7 }, {}), '', 'anderswo gelöscht: wirkt hier')
assert.equal(v({ 1: 5 }, { 1: 6 }, { 1: 8 }), '1:8', 'beide geändert: der weitere Stand')
assert.equal(v({ 1: 5 }, {}, { 1: 8 }), '1:8', 'hier gelöscht, anderswo weitergesehen: das Gesehene bleibt')
assert.equal(v({ 1: 5 }, { 1: 5 }, { 1: 0 }), '1:0', '0 ist ein Stand, kein fehlender')
assert.equal(v(null, { '-4': 2 }, {}), '-4:2', 'negative Kennung')
assert.deepEqual(gesehenAusText(gesehenText({ 15: 3, 2: 0, '-4': 1 })), { '-4': 1, 2: 0, 15: 3 }, 'Text und zurück')
assert.deepEqual(gesehenAusText(''), {}, 'leerer Text')
assert.equal(gesehenText({ 15: 3, 2: 1 }), gesehenText({ 2: 1, 15: 3 }), 'Reihenfolge zählt nicht')

/* Zwei Geräte: je ein eigener localStorage, ein gemeinsamer Dienst. */
type Geraet = Map<string, string>
let aktiv: Geraet = new Map()
let dienst: { favorites: number[]; gesehen?: GesehenStand } = { favorites: [] }
let postet: { favorites: number[]; gesehen?: GesehenStand; ersetzen?: boolean }[] = []
let beimPost: (() => void) | undefined
let postScheitert = false
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => aktiv.get(k) ?? null, setItem: (k: string, w: string) => void aktiv.set(k, String(w)), removeItem: (k: string) => void aktiv.delete(k) },
  window: { dispatchEvent: () => true, addEventListener: () => undefined, removeEventListener: () => undefined },
  fetch: async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return new Response(JSON.stringify({ ok: true, ...dienst }))
    if (postScheitert) throw new Error('offline')
    const rumpf = JSON.parse(String(init.body)) as (typeof postet)[number]
    postet.push(rumpf)
    dienst.favorites = rumpf.favorites
    if (rumpf.gesehen && 'gesehen' in dienst) dienst.gesehen = rumpf.gesehen
    beimPost?.()
    return new Response(JSON.stringify({ ok: true, count: rumpf.favorites.length }))
  },
})
const { abgleichen, gesehenGeaendert } = await import('../web/src/lib/favoriten-abgleich.ts')
const { beiFremdemGesehen, beiGesehenEingabe, gesehenLesen, gesehenSchreiben } = await import('../web/src/lib/gesehen.ts')
const { clearSyncToken } = await import('../web/src/lib/newsletterSync.ts')
const geraet = (gesehen: GesehenStand): Geraet => new Map([['newsletterSyncToken', 't'], ['favorites', '[1,2]'], ['gesehenBis', JSON.stringify(gesehen)]])
const oeffne = async (g: Geraet) => {
  aktiv = g
  await abgleichen('t')
}
const standVon = (g: Geraet) => gesehenText(JSON.parse(g.get('gesehenBis') ?? '{}') as GesehenStand)

{
  /* Der gemeldete Fall: PC hat Black Clover bis 6 gesehen, das Handy weiß nichts davon. */
  dienst = { favorites: [1, 2], gesehen: {} }
  const pc = geraet({ 1: 6, 2: 12 })
  const handy = geraet({})
  await oeffne(pc)
  assert.equal(postet.length, 1, 'ein Hochladen für Favoriten und Gesehenes zusammen')
  assert.equal(postet[0]!.ersetzen, true, 'nach Abholen und Vereinigen')
  let gemeldet = 0
  const ab = beiFremdemGesehen(() => gemeldet++)
  await oeffne(handy)
  assert.equal(standVon(handy), '1:6,2:12', 'Handy zeigt den Stand vom PC')
  assert.equal(gemeldet, 1, 'offene Ansicht am Handy erfährt davon')
  assert.equal(postet.length, 1, 'nichts Neues: kein zweites Hochladen')
  /* Handy sieht weiter, PC übernimmt; danach stellt der PC zurück. */
  gesehenSchreiben(1, 7)
  await oeffne(handy)
  await oeffne(pc)
  assert.equal(standVon(pc), '1:7,2:12', 'PC übernimmt vom Handy')
  gesehenSchreiben(1, undefined)
  await oeffne(pc)
  await oeffne(handy)
  assert.equal(standVon(handy), '2:12', 'am PC gelöscht: am Handy auch weg')
  assert.equal(gesehenText(dienst.gesehen!), '2:12')
  ab()
}
{
  /* Dienst ohne „gesehen“ (Worker noch alt): nichts anfassen, keine Basis merken, nichts senden. */
  postet = []
  dienst = { favorites: [1, 2] }
  const pc = geraet({ 1: 6 })
  await oeffne(pc)
  assert.equal(standVon(pc), '1:6', 'alter Dienst: Stand bleibt')
  assert.equal(postet.length, 0, 'alter Dienst: kein Hochladen')
  assert.ok(!pc.has('gesehenAbgleichBasis'), 'alter Dienst: keine Basis')
}
{
  /* Nur die Favoriten weichen ab: `gesehen` fehlt in der Anfrage. */
  postet = []
  dienst = { favorites: [1], gesehen: { 1: 6 } }
  await oeffne(geraet({ 1: 6 }))
  assert.equal(postet.length, 1)
  assert.ok(!('gesehen' in postet[0]!), 'unverändertes „gesehen“ reist nicht mit')
}
{
  /* Eingabe während des Sendens und gescheitertes Senden: nichts geht verloren, keine Basis. */
  dienst = { favorites: [1, 2], gesehen: { 2: 4 } }
  const pc = geraet({ 1: 6 })
  aktiv = pc
  beimPost = () => gesehenSchreiben(1, 7)
  await abgleichen('t')
  beimPost = undefined
  assert.equal(standVon(pc), '1:7', 'Eingabe während des Sendens bleibt')
  assert.ok(!pc.has('gesehenAbgleichBasis'), 'dann keine Basis')
  await oeffne(pc)
  assert.equal(standVon(pc), '1:7,2:4', 'der nächste Abgleich vereinigt')
  postScheitert = true
  gesehenSchreiben(1, 8)
  await abgleichen('t')
  postScheitert = false
  assert.equal(pc.get('gesehenAbgleichBasis'), '1:7,2:4', 'Senden gescheitert: Basis unverändert')
  await oeffne(pc)
  assert.equal(gesehenText(dienst.gesehen!), '1:8,2:4', 'und wird nachgeholt')
}
{
  /* Eingabe löst entprellt einen Abgleich aus; ohne Abo oder ohne Unterschied nicht. */
  const echt = globalThis.setTimeout
  const geplant: number[] = []
  const zaehle = (f: () => void) => {
    geplant.length = 0
    globalThis.setTimeout = ((_: () => void, ms: number) => geplant.push(ms)) as unknown as typeof setTimeout
    f()
    globalThis.setTimeout = echt
    return geplant.length
  }
  aktiv = geraet({ 1: 6 })
  const ab = beiGesehenEingabe(gesehenGeaendert)
  assert.equal(zaehle(() => gesehenSchreiben(1, 7)), 1, 'Eingabe: ein Abgleich geplant')
  assert.ok(geplant[0]! >= 1000, 'entprellt')
  aktiv.set('gesehenAbgleichBasis', '1:7')
  assert.equal(zaehle(gesehenGeaendert), 0, 'gleich dem letzten Abgleich: keiner')
  ab()
  assert.equal(zaehle(() => gesehenSchreiben(1, 9)), 0, 'abgemeldet: keiner')
  clearSyncToken()
  assert.ok(!aktiv.has('gesehenAbgleichBasis'), 'Trennen vergisst die Basis')
  assert.equal(zaehle(gesehenGeaendert), 0, 'ohne Abo keiner')
  assert.deepEqual(gesehenLesen(), { 1: 9 }, 'der Stand selbst bleibt beim Trennen')
}
console.log('check-gesehen-abgleich: ok')
