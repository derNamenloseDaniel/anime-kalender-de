/**
 * Zusicherung (25.12.2026, Sekiro: No Defeat, 197620): Bindet `data/anisearch-ids-hand.yaml` einen Titel an eine andere aniSearch-Seite als die abgerufene, gilt überall die
 * gebundene. Name, Laufzeit und Marke der alten Seite sind weg, die Zeile der gebundenen Seite geht im Titel auf, die alte Seite bekommt ihre eigene Zeile, und die Adresse der
 * aufgegangenen Zeile leitet auf den Titel, sobald die Ausgabe sie nicht mehr führt.
 * Echter Weg: `baueTitel`, `verschiebeHinterToggle`, `schreibeOhneSynchro`, `schreibeHandZuAk` gegen eine Wegwerf-Wurzel (`AK_ROOT`), Kennungen ab 900000, feste Uhr.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-anisearch-handbindung.ts`
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { KennungsZeile } from './lib/ausgabe-kennung.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'

const BASIS = 10_000_000
const wurzel = mkdtempSync(join(tmpdir(), 'ak-handbindung-'))
/* Ohne „data/“-Literal: `check-workflows` hielte sie für Schreibziele der Pipeline. */
const schreibe = (name: string, inhalt: unknown) => {
  const ziel = join(wurzel, 'data', name)
  mkdirSync(join(ziel, '..'), { recursive: true })
  writeFileSync(ziel, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}

/* 900001: die Serie, die Brücke gab ihr die Filmseite 910001, gebunden ist 910002 (geplante Synchro). 900002: gebunden ohne Deutsch, der Auszug kennt ihn nicht.
   900003: verworfen, ohne Ersatz. 900004: unberührt, richtige Seite. 900005: gebunden, Seite nirgends geführt. 900006: gebunden, der Eintrag hinkt der Liste nach. */
schreibe('anisearch-ids-hand.yaml', '# Kulisse, früher 900004: 910024\n900002: 910022\n900001: 910002  # Serie\n900005: 910055\n900006: 910066\n')
const abruf = (anisearchId: number, runtimeMinutes: number) => ({ anisearchId, info: { runtimeMinutes, synonyms: [`Zweitname ${anisearchId}`] } })
schreibe('anisearch.json', { 900001: abruf(910001, 107), 900003: abruf(910003, 5), 900004: abruf(910004, 24), 900005: abruf(910050, 50) })
const name = (anisearchId: number) => ({ titel: `Deutscher Name ${anisearchId}`, quelle: 'sprachblock', anisearchId })
schreibe('anisearch-ids-katalog.json', { 900001: 910009, 900006: 910060 })
schreibe('anisearch-titel.json', { 900001: name(910001), 900003: name(910003), 900004: name(910004) })
schreibe('anisearch-mal-verworfen.json', { 800003: { anisearch: 910003, anilist: 900003, grund: 'Probe' } })
const eintrag = (t: string, felder: object) => ({ t, ty: 'TV-Serie', dub: '-', ...felder })
schreibe('anisearch-eintraege.json', {
  910001: eintrag('Probe', { ty: 'Film', y: 2026, f: 1, von: '2026-09-04', min: 107 }),
  910002: eintrag('Probe (2027)', { y: 2027, f: 8, von: '2027-01-00', dub: 'p' }),
  910022: eintrag('Zwei', { y: 2024, f: 26, von: '2024-01-17' }),
  910066: eintrag('Sechs', { y: 2020 }),
  910003: eintrag('Drei', { ty: 'OVA', y: 2012, f: 17, von: '2012-07-27' }),
})
schreibe('anisearch-dub-ids.json', { 910002: 'p', 910004: 'd', 910066: 'c' })
schreibe('anisearch-dubs.json', { 900001: '-', 900004: 'd', 900005: 'c' })
const katalog = (id: number, t: string, felder: object) => ({ id, mal: id - 100_000, t: [t, null, null], format: 'TV', jahr: 2024, folgen: 8, start: '2024-01-17', status: 'FINISHED', genres: [], score: null, cover: null, rel: [], ...felder })
schreibe('cache/anilist-katalog.json', {
  eintraege: [
    katalog(900001, 'PROBE', { jahr: 2027, start: '2027-01-06', status: 'NOT_YET_RELEASED' }),
    katalog(900002, 'Zwei', { format: 'ONA', folgen: 26 }),
    katalog(900003, 'Drei (TV)', { format: 'TV_SHORT', jahr: 2012, folgen: 10, start: '2012-10-20' }),
    katalog(900004, 'Vier', {}),
  ],
})
schreibe('ankuendigungen.yaml', 'eintraege: []\n')
for (const leer of ['kino-ankuendigungen.yaml', 'synchro-von-hand.yaml', 'ohne-synchro-von-hand.yaml']) schreibe(leer, '[]\n')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(was: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${was}`)
  verletzt++
  console.error(`  ✖ ${was}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

try {
  const { ladeHandSeiten, ohneAbrufAndererSeite } = await import('./lib/anisearch-hand.ts')
  const { geltendeSeiten, ladeAnisearchAbruf } = await import('./lib/anisearch-verworfen.ts')
  const { dubsNachTitel } = await import('./lib/anisearch-marke.ts')
  const { ladeMarkenstand, pruefeMarkenstand, veralteterAuszug, zuVielDeutsch } = await import('./lib/anisearch-marke-stand.ts')
  const { ladeAnisearchTitel } = await import('./bau/katalog-namen.ts')
  const { baueTitel } = await import('./bau/02-titel.ts')
  const { verschiebeHinterToggle } = await import('./bau/hinter-toggle.ts')
  const { schreibeOhneSynchro } = await import('./bau/nebendateien.ts')
  const { setzeHandZuAk, schreibeHandZuAk } = await import('./bau/hand-umleitung.ts')

  console.log('\nHanddatei und Abruf:')
  pruefe('die Handdatei liest Bindungen, keine Kommentare; fehlt sie, bindet nichts', gleich([...ladeHandSeiten()], [['900002', 910022], ['900001', 910002], ['900005', 910055], ['900006', 910066]]) && ladeHandSeiten(join(wurzel, 'gibt-es-nicht')).size === 0, [...ladeHandSeiten()])
  const hand = new Map([['1', 11], ['2', 22]])
  pruefe('Einträge anderer Seiten fallen weg; gebundene Seite, ungebundener Titel und Eintrag ohne Seite bleiben', gleich(Object.keys(ohneAbrufAndererSeite<{ anisearchId?: number }>({ 1: { anisearchId: 10 }, 2: { anisearchId: 22 }, 3: { anisearchId: 10 }, 4: {} }, hand)), ['2', '3', '4']) && 1 in ohneAbrufAndererSeite<{ anisearchId?: number }>({ 1: {} }, hand))
  pruefe('der Bau liest den Abruf ohne fremde Seiten', gleich(Object.keys(ladeAnisearchAbruf()), ['900004']), Object.keys(ladeAnisearchAbruf()))
  pruefe('ebenso die Namen der Katalogtitel', gleich(Object.keys(ladeAnisearchTitel()), ['900004']), Object.keys(ladeAnisearchTitel()))
  const verworfen = { 7: { anisearch: 33, anilist: 3, grund: 'Probe' } }
  pruefe('die Brücke der Sammler: Handbindung vor Brücke, Verworfenes weg, nichts Neues dazu', gleich(geltendeSeiten({ 1: 10, 3: 33, 4: 33 }, verworfen, hand), { 1: 11, 4: 33 }), geltendeSeiten({ 1: 10, 3: 33, 4: 33 }, verworfen, hand))
  pruefe('ohne Angaben nimmt sie die Dateien', gleich(geltendeSeiten({ 900001: 910001, 900003: 910003 }), { 900001: 910002 }), geltendeSeiten({ 900001: 910001, 900003: 910003 }))

  console.log('\nMarke „Deutsch“ (d/p/c/-):')
  const marken = dubsNachTitel()
  pruefe('gebundener Titel: die Marke der Seite, nicht die des alten Auszugs', marken[900001] === 'p', marken)
  pruefe('gebundener Titel, den der Auszug nicht kennt: „nicht genannt“ aus dem Eintrag', marken[900002] === '-', marken)
  pruefe('die Liste geht vor dem Eintrag (der hält den Stand seines Abrufs)', marken[900006] === 'c', marken)
  pruefe('kennt keine Datei die gebundene Seite, bleibt der Auszug; ungebundene Titel ebenso', marken[900005] === 'c' && marken[900004] === 'd', marken)

  console.log('\nAuszug gegen Liste (die Regeln in check-bild-und-synchro):')
  /* 1 frisch gebunden (Abruf nennt Seite 10). 2 gebunden und abgerufen. 3 gebunden, nie abgerufen. 4 ungebunden. 5 ohne Seite. 6 frisch gebunden, der Auszug passt auch zur alten
     Seite 60 nicht. 7 stimmt. 8 gebunden an eine Seite ohne Deutsch, trägt aber eine Marke. 9 und 10 ebenso, tragen keine. */
  const seiten = { 1: 11, 2: 22, 3: 33, 4: 44, 6: 66, 7: 77, 8: 88, 9: 99, 10: 100 }
  const probe: ReturnType<typeof ladeMarkenstand> = {
    auszug: { 1: '-', 2: '-', 3: '-', 4: '-', 5: 'd', 6: 'c', 7: 'd' },
    liste: { 11: 'p', 22: 'p', 33: 'p', 44: 'p', 60: 'd', 66: 'p', 77: 'd' },
    bruecke: new Map(Object.entries(seiten).map(([t, s]) => [t, String(s)])),
    hand: new Map(Object.entries(seiten).filter(([t]) => t !== '4')),
    ohneHand: (t) => ({ 1: 10, 2: 22, 4: 40, 6: 60 })[t],
    marke: (t) => ({ 1: 'p', 8: 'c', 9: '-' })[t],
  }
  const veraltet = veralteterAuszug(probe)
  pruefe('frisch gebunden, der Auszug trägt noch die Marke der alten Seite: ausgenommen', !veraltet.includes('1'), veraltet)
  pruefe('gebunden und abgerufen, Auszug veraltet: rot', veraltet.includes('2'), veraltet)
  pruefe('gebunden, aber keine andere Seite belegt: rot', veraltet.includes('3'), veraltet)
  pruefe('ungebunden, veraltet: rot, auch wenn der Abruf eine andere Seite nennt', veraltet.includes('4'), veraltet)
  pruefe('frisch gebunden, der Auszug passt zu keiner der beiden Seiten: rot', veraltet.includes('6'), veraltet)
  pruefe('sonst nichts: Titel ohne Seite und stimmende Marke bleiben still', veraltet.length === 4, veraltet)
  pruefe('Seite ohne Deutsch, Titel mit Marke: rot; Seite mit Deutsch, „nicht genannt“ und ganz unbekannte Marke nicht', gleich(zuVielDeutsch(probe), ['8']), zuVielDeutsch(probe))
  /* Am Stand der Kulisse über den echten Lader: 900001 ist frisch gebunden, 900005 trägt `c`, das weder die alte (910050) noch die gebundene Seite hat. */
  const urteile: [boolean, unknown][] = []
  pruefeMarkenstand((_, ok, gefunden) => void urteile.push([ok, gefunden]))
  pruefe('mit echten Dateien werden beide Regeln rot und nennen den Titel', gleich(urteile, [[false, ['900005']], [false, ['900005']]]), urteile)
  pruefe('die Seite ohne Handdatei: die abgerufene vor der des Katalogabgleichs', ladeMarkenstand().ohneHand('900001') === 910001 && ladeMarkenstand().ohneHand('900006') === 910060, ladeMarkenstand().ohneHand('900006'))
  const sauber: boolean[] = []
  pruefeMarkenstand((_, ok) => void sauber.push(ok), { ...probe, auszug: { 1: '-', 7: 'd' }, marke: () => '-' })
  pruefe('ohne Fund sind beide grün', gleich(sauber, [true, true]), sauber)

  console.log('\nBau: Titel und Zeilen:')
  const uhrZurueck = festeUhr('2026-12-25T09:00:00Z')
  const { titles, jpStart } = baueTitel({ byMal: {}, confidenceRaw: {}, byAniId: {} })
  const verschoben = verschiebeHinterToggle({ titles, releases: [], jpStart, mitStimmen: new Set(), heuteIso: '2026-12-25' })
  /* Ein Titel, dessen Reihe der Hauptbestand-Schritt nach der Zeile benannt hat, die gleich in 900002 aufgeht. */
  const geschwister = { ...titles.get(900004)!, id: 900007, titleRomaji: 'Zwei: Nachspiel', franchiseId: BASIS + 910022 }
  schreibeOhneSynchro(new Map([...titles.keys()].map((id) => [id, id])), [...verschoben, geschwister])
  /* Nach dem nächsten Abruf (`ausAnisearchHand` holt gebundene Titel zu AniList) steht 900002 mit seinem AniList-Eintrag im Bau. */
  const medium = { id: 900002, idMal: 800002, episodes: 26, format: 'ONA', title: { romaji: 'Zwei' }, isAdult: false, startDate: { year: 2024, month: 1, day: 17 } } as never
  const spaeter = baueTitel({ byMal: {}, confidenceRaw: {}, byAniId: { 900002: medium } })
  const spaeterDa = spaeter.titles.has(900002)
  verschiebeHinterToggle({ titles: spaeter.titles, releases: [], jpStart: spaeter.jpStart, mitStimmen: new Set(), heuteIso: '2026-12-25' })
  uhrZurueck()
  const ausgabe = join(wurzel, 'public', 'data', 'ohne-synchro.json')
  const hinten = new Map((JSON.parse(readFileSync(ausgabe, 'utf8')) as Title[]).map((t) => [t.id, t]))
  pruefe('die Serie steht einmal da, mit der gebundenen Seite', hinten.get(900001)?.anisearchId === 910002 && !hinten.has(BASIS + 910002) && !titles.has(900001) && !titles.has(BASIS + 910002), [...hinten.values()].map((t) => [t.id, t.anisearchId]))
  pruefe('ohne Laufzeit und Namen der Filmseite', hinten.get(900001)?.runtimeMin === undefined && hinten.get(900001)?.titleDe === undefined, hinten.get(900001))
  pruefe('der Film hat seine eigene Zeile', hinten.get(BASIS + 910001)?.runtimeMin === 107, hinten.get(BASIS + 910001))
  pruefe('gebundener Titel ohne Deutsch bleibt hinter dem Schalter, ohne zweite Zeile', hinten.get(900002)?.anisearchId === 910022 && !hinten.has(BASIS + 910022) && !titles.has(900002))
  pruefe('das gilt auch nach dem nächsten AniList-Abruf: ohne Deutsch kommt er nicht in den Hauptbestand', spaeterDa && !spaeter.titles.has(900002), spaeterDa)
  pruefe('war die aufgegangene Zeile Kopf einer Reihe, führt sie jetzt der Titel', hinten.get(900007)?.franchiseId === 900002, hinten.get(900007))
  pruefe('verworfen ohne Ersatz: Titel ohne Seite und Namen, die Seite als eigene Zeile', hinten.has(900003) && hinten.get(900003)?.anisearchId === undefined && hinten.get(900003)?.titleDe === undefined && hinten.has(BASIS + 910003), hinten.get(900003))
  const kennungenPfad = join(wurzel, 'data', 'kennungen.json')

  console.log('\nAlte Adressen:')
  const zeilen = (): KennungsZeile[] => [
    [1, 900001, 910001], [2, BASIS + 910002, 910002], [3, 900002, 0], [4, BASIS + 910022, 910022], [5, 900004, 910004], [6, BASIS + 910004, 910004],
    [7, 900006, 0, 5], [8, BASIS + 910066, 0], [9, BASIS + 910077, 0, 1], [10, 900007, 0], [11, BASIS + 910088, 0], [12, 900008, 0], [13, 900009, 0], [14, BASIS + 910099, 0],
  ]
  const bindungen = new Map([['900001', 910002], ['900002', 910022], ['900006', 910066], ['900007', 910077], ['900008', 910088], ['900009', 910088], ['900010', 910099]])
  const alleTitel = [900001, 900002, 900004, 900006, 900007, 900008, 900009, 900010]
  let gelesen = 0
  const da = (ids: number[]) => () => (gelesen++, new Set(ids))
  const z = zeilen()
  const geaendert = setzeHandZuAk(z, bindungen, da([...alleTitel, BASIS + 910022]))
  pruefe('die aufgegangene Zeile leitet auf ihren Titel; ist der selbst weitergeleitet, auf dessen Ziel', z[1]![3] === 1 && z[7]![3] === 5 && gleich(geaendert.map((x) => x[0]), [2, 8]), z)
  pruefe('führt die Ausgabe die Zeile noch, bleibt sie ohne Weiterleitung (sonst dieselbe Adresse zweimal)', z[3]!.length === 3, z[3])
  pruefe('ungebundene Seite, geteilte Seite, gesetzte Weiterleitung und Titel ohne eigene Zeile bleiben', z[5]!.length === 3 && z[10]!.length === 3 && z[8]![3] === 1 && z[13]!.length === 3, z)
  const ohneTitel = zeilen()
  pruefe('fehlt der Titel in der Ausgabe, wird nicht umgeleitet', setzeHandZuAk(ohneTitel, bindungen, da([900002])).map((x) => x[0]).join() === '4' && ohneTitel[1]!.length === 3, ohneTitel)
  gelesen = 0
  pruefe('ohne Anwärter wird die Ausgabe nicht gelesen', setzeHandZuAk([[1, 900001, 0], [2, BASIS + 910002, 0, 1]], bindungen, da(alleTitel)).length === 0 && gelesen === 0, gelesen)
  pruefe('ohne kennungen.json: nichts zu tun', schreibeHandZuAk(wurzel) === 0)
  writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify([{ id: 900004 }, { id: 900002 }]))
  writeFileSync(kennungenPfad, '{"naechste":7,"titel":[\n[1,900001,910001],\n[2,10910002,910002],\n[3,900002,0],\n[4,10910022,910022],\n[5,900004,910004],\n[6,10910004,910004]\n]}\n')
  pruefe('am echten Bauergebnis: beide aufgegangenen Zeilen leiten um, `naechste` und Format bleiben', schreibeHandZuAk(wurzel) === 2 && readFileSync(kennungenPfad, 'utf8') === '{"naechste":7,"titel":[\n[1,900001,910001],\n[2,10910002,910002,1],\n[3,900002,0],\n[4,10910022,910022,3],\n[5,900004,910004],\n[6,10910004,910004]\n]}\n', readFileSync(kennungenPfad, 'utf8'))
  writeFileSync(kennungenPfad, '{"naechste":3,"titel":[\n[1,900002,910022],\n[2,10910022,910022]\n]}\n')
  rmSync(ausgabe)
  pruefe('steht der Titel nur im Hauptbestand und fehlt die andere Liste, gilt er auch', schreibeHandZuAk(wurzel) === 1)

  console.log('\nVerdrahtung:')
  const schritt = unbedingteAufrufe(readFileSync(new URL('./bau/13-6-kennungen.ts', import.meta.url), 'utf8'), 'ergaenzeKennungen')
  pruefe('der Bau setzt die Weiterleitungen, nachdem neue Kennungen vergeben sind', schritt.map((a) => a.name).join() === 'execFileSync,schreibeEigeneZuAk,schreibeHandZuAk' && schritt[2]!.args.length === 0, schritt)
  const bestand = unbedingteAufrufe(readFileSync(new URL('./check-bild-und-synchro.ts', import.meta.url), 'utf8'), null).filter((a) => a.name === 'pruefeMarkenstand')
  pruefe('check-bild-und-synchro prüft die Sammlerdateien mit beiden Regeln und zählt mit', gleich(bestand.map((a) => a.args), [['pruefe']]), bestand)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nVERSTÖSSE: ${verletzt}` : '\nVERSTÖSSE: 0')
process.exit(verletzt ? 1 : 0)
