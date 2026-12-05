/**
 * **Fall-Protokoll des Messers** (`worker/src/ausbleiben-protokoll.ts`, `shared/ausbleiben-protokoll.ts`): geprüft über
 * `ausbleibenMessen` mit R2-Attrappe und Crunchyroll-Attrappe (als Parameter, ohne globales `fetch`).
 * Belegt: genau eine Zeile je Fall, kein Schreiben ohne abgeschlossenen Fall, Fälle jenseits des Lesefensters und des Standes,
 * Grenze der Zeilenzahl, Fehler beim Schreiben bricht den Messer nicht ab und wird gezählt und geloggt.
 *
 * Aufruf: `npx tsx tools/worker-ausbleiben-protokoll.test.ts`
 */
import { ausbleibenMessen, SCHALTER_SCHLUESSEL, STAND_SCHLUESSEL } from '../worker/src/ausbleiben-messer.ts'
import { PROTOKOLL_SCHLUESSEL } from '../worker/src/ausbleiben-protokoll.ts'
import { PROTOKOLL_ZEILEN_MAX, abgeschlossenerFall, anhaengen, type Fall } from '../shared/ausbleiben-protokoll.ts'

let fehler = 0
const pruefe = (bedingung: boolean, text: string) => {
  console.log(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}`)
  if (!bedingung) fehler++
}
const logs: string[] = []
console.error = (...a: unknown[]) => void logs.push(a.join(' '))

const MIN = 6e4
const TAG = 24 * 36e5
const SLOT = Date.UTC(2026, 11, 5, 14, 0) // 15:00 Berlin
const ev = (serie: string, folge: number, time = '15:00') => ({ id: serie, titleId: 1, releaseType: 'weekly', platform: 'crunchyroll', name: 'X', estimated: true, date: '2026-12-05', ohneSichtung: true, releaseSlug: `cr-${serie}`, time, episode: folge })
const termine = async () => [ev('GT1', 7)] as never

const welt = { de: true, r2: new Map<string, string>(), puts: [] as string[], wirft: '', protokollGets: 0 }
const r2 = {
  get: async (k: string) => (k === PROTOKOLL_SCHLUESSEL && ++welt.protokollGets, welt.r2.has(k) ? { text: async () => welt.r2.get(k) as string } : null),
  put: async (k: string, v: string) => {
    if (welt.wirft === k) throw new Error('R2 kaputt')
    welt.puts.push(k)
    welt.r2.set(k, v)
  },
}
const antwort = (x: unknown) => new Response(JSON.stringify(x))
const folgenListe = (nr: number) => ({ data: [{ episode_number: nr, versions: [{ audio_locale: 'ja-JP' }, ...(welt.de ? [{ audio_locale: 'de-DE' }] : [])] }] })
const holen = (async (eingabe: RequestInfo | URL) => {
  const url = String(eingabe)
  if (url.includes('/auth/v1/token')) return antwort({ access_token: 'T' })
  if (url.includes('/series/')) return antwort({ data: [{ season_sequence_number: 1, versions: [{ audio_locale: 'de-DE', guid: 'GS1DEDE' }] }] })
  return antwort(folgenListe(7))
}) as typeof fetch
const takt = (jetzt: number, lade: () => Promise<never> = termine) => ausbleibenMessen({ BELEGE: r2 } as never, new Date(jetzt), lade, holen)
const zeilen = (): Fall[] => (welt.r2.get(PROTOKOLL_SCHLUESSEL) ?? '').split('\n').filter(Boolean).map((z) => JSON.parse(z))
const protokollPuts = () => welt.puts.filter((k) => k === PROTOKOLL_SCHLUESSEL).length
const zuruecksetzen = () => {
  welt.r2.clear()
  welt.puts = []
  welt.wirft = ''
  welt.protokollGets = 0
  welt.de = true
  welt.r2.set(SCHALTER_SCHLUESSEL, 'an')
}

// 1. Erschienen: genau eine Zeile mit allen Feldern, Verzug aus der ersten Sichtung
zuruecksetzen()
let z = await takt(SLOT + 10 * MIN)
pruefe(z.includes('protokoll=+1'), `erschienen: ein neuer Fall gemeldet (${z})`)
pruefe(zeilen().length === 1, 'erschienen: eine Zeile')
const f = zeilen()[0]
pruefe(f?.k === 'GT1:7:2026-12-05' && f.slug === 'cr-GT1' && f.folge === 7 && f.slot === '2026-12-05T14:00:00.000Z', `Kennung, Slug, Folge, Slot (${JSON.stringify(f)})`)
pruefe(f?.zustand === 'erschienen' && f.verzugS === 600 && f.ersteLesungS === 600 && f.lesungen === 1 && f.am === '2026-12-05T14:10:00.000Z', 'Zustand, Verzug 600 s, erste Lesung 600 s, 1 Lesung, Zeit des Anhängens')
pruefe(JSON.parse(welt.r2.get(STAND_SCHLUESSEL) as string)['GT1:7:2026-12-05'].protokolliert === true, 'Stand trägt das Kennzeichen „protokolliert“')

// 2. Erneuter Takt desselben Falls: keine zweite Zeile, kein Schreiben ins Protokoll
welt.puts = []
await takt(SLOT + 15 * MIN)
await takt(SLOT + 20 * MIN, async () => [ev('GT1', 7), ev('GT2', 8, '16:00')] as never)
pruefe(zeilen().length === 1 && protokollPuts() === 0, `erneuter Takt: weiter eine Zeile, kein Protokoll-Schreiben (${protokollPuts()})`)

// 3. Ohne abgeschlossenen Fall: nicht erschienen, noch im Lesefenster → kein Zugriff auf das Protokoll
zuruecksetzen()
welt.de = false
z = await takt(SLOT + 30 * MIN)
pruefe(z.includes('"ausgeblieben":1') && !z.includes('protokoll='), `ausgeblieben, aber im Lesefenster: kein Protokollhinweis (${z})`)
pruefe(welt.protokollGets === 0 && protokollPuts() === 0 && !welt.r2.has(PROTOKOLL_SCHLUESSEL), 'ohne abgeschlossenen Fall: Protokoll weder gelesen noch geschrieben')

// 4. Jenseits des Lesefensters: ausgeblieben, offen, unbekannt, nie gelesen, schon protokolliert; alter Stand (über 3 Tage) auch
zuruecksetzen()
welt.de = false
const alt = (slot: number, mehr: object) => ({ slotMs: slot, staffel: 'GS1DEDE', ...mehr })
const lang = SLOT - 2 * TAG // über 24 h her, im Stand
const sehrLang = SLOT - 4 * TAG // über 3 Tage: fällt aus dem Stand
welt.r2.set(STAND_SCHLUESSEL, JSON.stringify({
  'AUS:1:a': alt(lang, { ersteLesung: lang + 9 * MIN, letzteLesung: lang + 60 * MIN, lesungen: 6, ohneDeutschAm: lang + 45 * MIN }),
  'OFF:2:b': alt(lang, { ersteLesung: lang + 9 * MIN, lesungen: 1, ohneDeutschAm: lang + 10 * MIN }),
  'UNB:3:c': alt(lang, { ersteLesung: lang + 9 * MIN, lesungen: 2 }),
  'NIE:4:d': alt(lang, { letzteLesung: lang }),
  'SCHON:5:e': alt(lang, { ersteLesung: lang, lesungen: 3, ohneDeutschAm: lang + 40 * MIN, protokolliert: true }),
  'NUR1:8:h': alt(lang, { lesungen: 2 }), // Lesungen ohne erste Lesung: unvollständig, nicht protokolliert
  'NUR2:9:i': alt(lang, { ersteLesung: lang + MIN }), // erste Lesung ohne Zähler
  'GENAU:10:j': alt(SLOT + 10 * MIN - TAG, { ersteLesung: SLOT + 10 * MIN - TAG, lesungen: 1 }), // genau 24 h: noch im Lesefenster
  'GENAU1:11:k': alt(SLOT + 10 * MIN - TAG - 1, { ersteLesung: SLOT + 10 * MIN - TAG, lesungen: 1 }), // eine Millisekunde mehr: abgeschlossen
  'FRISCH:6:f': alt(SLOT - 5 * MIN, { ersteLesung: SLOT - 4 * MIN, lesungen: 1 }), // noch kein Slot erreicht, nicht abgeschlossen
  'ALT:7:g': alt(sehrLang, { ersteLesung: sehrLang + 12 * MIN, lesungen: 4, gesehenAm: sehrLang + 20 * MIN }),
}))
z = await takt(SLOT + 10 * MIN)
const nach = Object.fromEntries(zeilen().map((x) => [x.k.split(':')[0], x]))
pruefe(z.includes('protokoll=+5') && Object.keys(nach).sort().join() === 'ALT,AUS,GENAU1,OFF,UNB', `fünf Fälle protokolliert: ausgeblieben, offen, unbekannt, erschienen aus abgelaufenem Stand (${z}; ${Object.keys(nach)})`)
pruefe(nach.AUS?.zustand === 'ausgeblieben' && nach.AUS.verzugS === null && nach.AUS.lesungen === 6 && nach.AUS.ersteLesungS === 540, 'ausgeblieben: Verzug null, 6 Lesungen, erste Lesung 540 s')
pruefe(nach.OFF?.zustand === 'offen' && nach.UNB?.zustand === 'unbekannt', 'offen und unbekannt als solche vermerkt')
pruefe(nach.ALT?.zustand === 'erschienen' && nach.ALT.verzugS === 1200, 'aus dem Stand gefallener erschienener Fall: Verzug 1200 s')
const standNach = JSON.parse(welt.r2.get(STAND_SCHLUESSEL) as string)
pruefe(standNach['AUS:1:a']?.protokolliert === true && standNach['NIE:4:d']?.protokolliert === undefined && !('ALT:7:g' in standNach), 'Stand: Kennzeichen gesetzt, nie gelesener Fall ohne, über 3 Tage alter entfernt')
pruefe(protokollPuts() === 1, `ein einziges Schreiben für alle fünf (${protokollPuts()})`)
const roh = (schluessel: string, mehr: object) => abgeschlossenerFall(schluessel, { slotMs: SLOT, ersteLesung: SLOT, lesungen: 1, ...mehr }, SLOT + 2 * TAG)
pruefe(roh('GT:1:d', {})?.verzugS === null, 'ohne Sichtung ist der Verzug null (nicht NaN)')
pruefe(roh('GT:1:d', { gesehenAm: SLOT + 90 * 1000 })?.verzugS === 90, 'Verzug in Sekunden')

// 4b. Zwei Lesungen: erst ohne Deutsch (offen), dann erschienen — erste Lesung bleibt die erste, Lesungen zählen beide
zuruecksetzen()
welt.de = false
await takt(SLOT + 5 * MIN)
welt.de = true
await takt(SLOT + 20 * MIN)
const zwei = zeilen()[0]
pruefe(zeilen().length === 1 && zwei?.lesungen === 2 && zwei.ersteLesungS === 300 && zwei.verzugS === 1200, `zwei Lesungen: erste nach 300 s, Verzug 1200 s (${JSON.stringify(zwei)})`)

// 5. Fehler beim Schreiben des Protokolls: Messer läuft weiter, Stand gespeichert ohne Kennzeichen, Fehler geloggt und gezählt
zuruecksetzen()
welt.wirft = PROTOKOLL_SCHLUESSEL
logs.length = 0
z = await takt(SLOT + 10 * MIN)
pruefe(z.includes('protokoll=FEHLER') && z.includes('"erschienen":1'), `Fehler gezählt, Messer meldet weiter (${z})`)
pruefe(logs.some((l) => l.includes('Protokoll nicht geschrieben')), 'Fehler geloggt')
pruefe(JSON.parse(welt.r2.get(STAND_SCHLUESSEL) as string)['GT1:7:2026-12-05'].gesehenAm === SLOT + 10 * MIN && JSON.parse(welt.r2.get(STAND_SCHLUESSEL) as string)['GT1:7:2026-12-05'].protokolliert === undefined, 'Stand trotzdem gespeichert, ohne Kennzeichen')
welt.wirft = ''
await takt(SLOT + 20 * MIN, async () => [ev('GT1', 7), ev('GT2', 8, '15:15')] as never) // GT2 ist dran: der Takt liest den Stand wieder
pruefe(zeilen().filter((x) => x.k === 'GT1:7:2026-12-05').length === 1, 'später nachgeholt: GT1 steht danach genau einmal im Protokoll')

// 6. Stand-Schreiben scheitert nach dem Protokoll: der nächste Takt hängt denselben Fall nicht noch einmal an
zuruecksetzen()
welt.wirft = STAND_SCHLUESSEL
await takt(SLOT + 10 * MIN).catch(() => 'geworfen')
welt.wirft = ''
pruefe(zeilen().length === 1 && welt.r2.get(STAND_SCHLUESSEL) === undefined, 'Protokoll steht, Stand fehlt')
await takt(SLOT + 15 * MIN)
pruefe(zeilen().length === 1, `erneute Lesung desselben Falls: weiter genau eine Zeile (${zeilen().length})`)
pruefe(protokollPuts() === 1, `schon vorhandener Fall: das Protokoll wird nicht noch einmal geschrieben (${protokollPuts()} Schreiben)`)

// 7. Grenze: nur die jüngsten PROTOKOLL_ZEILEN_MAX Zeilen bleiben, Doppelte zählen nicht
const fall = (n: number): Fall => ({ k: `S:${n}:d`, slug: 'cr-S', folge: n, slot: `s${n}`, zustand: 'erschienen', verzugS: 1, ersteLesungS: 1, lesungen: 1, am: 'a' })
const viele = Array.from({ length: PROTOKOLL_ZEILEN_MAX + 5 }, (_, i) => fall(i))
const r = anhaengen('', viele)
const zl = r.text.split('\n').filter(Boolean).map((x) => JSON.parse(x) as Fall)
pruefe(zl.length === PROTOKOLL_ZEILEN_MAX && zl[0].folge === 5 && zl.at(-1)?.folge === PROTOKOLL_ZEILEN_MAX + 4, `Grenze ${PROTOKOLL_ZEILEN_MAX}: älteste fallen heraus (${zl.length}, erste ${zl[0]?.folge})`)
pruefe(PROTOKOLL_ZEILEN_MAX === 2000, 'Grenze ist 2000 Zeilen (so steht sie in der Doku)')
pruefe(r.text.endsWith('\n') && !r.text.includes('}{') && !r.text.includes('\n\n'), 'jede Zeile endet mit Zeilenumbruch, keine leeren Zeilen')
const doppelt = anhaengen(r.text, [fall(PROTOKOLL_ZEILEN_MAX + 4), fall(99999)])
pruefe(doppelt.neu === 1 && doppelt.text.split('\n').filter(Boolean).length === PROTOKOLL_ZEILEN_MAX, 'ein schon vorhandener Fall zählt nicht neu; die Grenze hält')
pruefe(anhaengen(JSON.stringify(fall(1)) + '\n', [{ ...fall(1), slot: 'verschoben' }]).neu === 1, 'gleicher Schlüssel, anderer Slot (verschobener Termin) ist ein neuer Fall')
pruefe(anhaengen('kaputt\n' + JSON.stringify(fall(1)) + '\n', [fall(2)]).neu === 1 && anhaengen('kaputt\n' + JSON.stringify(fall(1)) + '\n', [fall(2)]).text.split('\n').filter(Boolean).length === 2, 'eine beschädigte Zeile wird verworfen, der Rest bleibt')

console.log(fehler ? `\n${fehler} Prüfung(en) rot` : '\nAlle Prüfungen grün.')
process.exit(fehler ? 1 : 0)
