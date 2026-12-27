// Kulisse und fetch-Attrappe für `pipeline/check-netflix-ohne-staffel-lauf.ts`: „Doppelreihe“ (Staffel 1 = 7001, Staffel 2 = 7002) unter
// Netflix 100, Netflix zählt durch (1–12, 13–24); „Einteiler“ (7003) unter Netflix 200. Alle Zeilen ohne Staffel und mit der Kennung 7002.
import { baueFetchAttrappe, istMeldungsabruf, meldungsAntwort } from './fetch-attrappe.mjs'

const URL1 = 'https://www.netflix.com/title/100'
const URL2 = 'https://www.netflix.com/title/200'
const stream = (url) => [{ platform: 'netflix', url }]
const titel = (id, titleDe, url, jpYear, franchiseId) => ({ id, titleDe, format: 'TV', episodes: 12, jpYear, jpStart: `${jpYear}-01-01`, franchiseId, streams: stream(url) })
const URL3 = 'https://www.netflix.com/title/300'
/* „Kennreihe“: die frühere Meldung der Kennung 5530 nannte Staffel 2, die geerbte Liste kennt nur Staffel 1. */
const URL4 = 'https://www.netflix.com/title/400'
/* „Restreihe“: Staffel 1 (7008) hat ihren Netflix-Verweis verloren, nur Staffel 2 (7009) trägt ihn noch. */
/*
  „Phasenreihe“ (Steel Ball Run, 27.12.2026): Staffel 1 mit einer, Staffel 2 mit elf Folgen. Die geerbte Liste nennt für Staffel 2 noch eine
  Folge; die Folgenkennungen nennen die Staffel. „Lückenreihe“: dasselbe, aber Folge 4 fehlt; die Liste wächst nur bis Folge 3.
*/
const URL5 = 'https://www.netflix.com/title/500'
const URL6 = 'https://www.netflix.com/title/600'
const phasen = (id, name, url, nr, episodes) => ({ ...titel(id, `${name} - Phase ${nr === 1 ? '1' : '2-3'}`, url, 2009 + nr, id - nr), episodes })
const PHASEN = [phasen(7011, 'Phasenreihe', URL5, 1, 1), phasen(7012, 'Phasenreihe', URL5, 2, 11), phasen(7021, 'Lückenreihe', URL6, 1, 1), phasen(7022, 'Lückenreihe', URL6, 2, 11)]
const titles = [...PHASEN, { ...titel(7008, 'Restreihe', URL4, 2015, 7008), streams: [] }, titel(7009, 'Restreihe 2', URL4, 2016, 7008), titel(7004, 'Kennreihe', URL3, 2018, 7004), titel(7005, 'Kennreihe 2', URL3, 2019, 7004), titel(7001, 'Doppelreihe', URL1, 2020, 7001), titel(7002, 'Doppelreihe 2', URL1, 2021, 7001), { ...titel(7003, 'Einteiler', URL2, 2019, 7003), episodes: 24 }]
const reihe = (ids) => ids.map((id) => ({ id, name: titles.find((t) => t.id === id).titleDe, format: 'TV', jpStart: titles.find((t) => t.id === id).jpStart }))
const ALTE_LISTE = { staffeln: [{ seq: 1, name: 'St. 1', folgen: 1, erste: 1 }, { seq: 2, name: 'St. 2', folgen: 1, erste: 2 }] }
const listen = {
  500: ALTE_LISTE,
  600: ALTE_LISTE,
  400: { staffeln: [{ seq: 1, name: 'St. 1', folgen: 12, erste: 1 }, { seq: 2, name: 'St. 2', folgen: 12, erste: 13 }] },
  300: { staffeln: [{ seq: 1, name: 'St. 1', folgen: 12, erste: 1 }, { seq: 2, name: 'St. 2', folgen: 12, erste: 13 }] },
  100: { staffeln: [{ seq: 1, name: 'St. 1', folgen: 12, erste: 1 }, { seq: 2, name: 'St. 2', folgen: 12, erste: 13 }] },
  200: { staffeln: [{ seq: 1, name: 'St. 1', folgen: 12, erste: 1 }, { seq: 2, name: 'St. 2', folgen: 12, erste: 13 }] },
}
/* Die geerbte Liste der Doppelreihe nennt nur Staffel 1: An der Basis wird Staffel 2 damit `available: false`. */
const STAFFELTEXT = (kennung) => JSON.stringify(![200, 500, 600].includes(kennung) ? listen[kennung].staffeln.slice(0, 1) : listen[kennung].staffeln)

export const KULISSE_DATEIEN = {
  'public/data/titles.json': titles,
  'public/data/franchises.json': { 7001: reihe([7001, 7002]), 7004: reihe([7004, 7005]), 7008: reihe([7008, 7009]), 7010: reihe([7011, 7012]), 7020: reihe([7021, 7022]) },
  'public/data/cartoons.json': [],
  'public/data/ohne-synchro.json': [],
  'data/anbieter-staffeln.json': listen,
  'data/anisearch.json': { 7001: { anisearchId: 1 }, 7002: { anisearchId: 2 }, 7009: { anisearchId: 3 } },
  'data/anisearch-folgen.json': { 1: { folgen: [{ nr: 2, de: 'Der Aufbruch' }, { nr: 3, de: 'Der Abschied' }] }, 2: { folgen: [{ nr: 1, de: 'Die Heimkehr' }] }, 3: { folgen: [{ nr: 1, de: 'Der Leuchtturm' }, { nr: 2, de: 'Die Sturmnacht' }] } },
  /* Ein Altbeleg, damit die Datei eine Liste ist; die Prüfung rechnet ihn heraus. */
  'data/dub-confirmed.yaml': '- anilistId: 8888\n  platform: netflix\n  url: https://www.netflix.com/title/999\n  dub: true\n  checkedAt: "2026-12-01"\n',
  'daniel-zum-abarbeiten/listen/leer.md': '',
  'data/cartoon-folgen.json': {},
  'data/curated/leer.yaml': '[]',
  'data/verweise-entfernt.json': { verweise: [{ url: 'https://www.netflix.com/title/100', titleId: 7002, grund: 'belegtes Nein' }, { url: 'https://www.netflix.com/title/400', titleId: 7008, grund: 'belegtes Nein' }] },
  'data/netflix-folgen-staffel.json': { 5530: 2, 5531: 1, ...Object.fromEntries([5, 6].flatMap((r) => Array.from({ length: 12 }, (_, i) => [`5${r}${String(i + 1).padStart(2, '0')}0`, i ? 2 : 1]))) },
}

/* Netflix-Nummern: 2 trägt einen bekannten Folgentitel der Staffel 1, 20 und 21 sind unbekannt, 5500 kommt mit Staffel. */
const FOLGEN = [
  { url: URL1, nr: 2, titel: 'Der Aufbruch', gti: '5502', staffel: null },
  { url: URL1, nr: 3, titel: 'Der Abschied', gti: '5503', staffel: null },
  { url: URL1, nr: 20, titel: 'Unbekannt A', gti: '5520', staffel: null },
  { url: URL1, nr: 21, titel: 'Unbekannt B', gti: '5521', staffel: null },
  { url: URL2, nr: 14, titel: 'Unbekannt C', gti: '6614', staffel: null },
]
const titelId = (url) => (url === URL1 ? 7002 : 7003)
const meldung = (f, i) => ({
  id: 940000 + i,
  plattform: 'netflix',
  url: f.url,
  sprachen: '["de|Deutsch"]',
  befund: 'dub',
  titel: null,
  folgen: null,
  folge_nr: f.nr,
  staffel: f.staffel,
  staffeln: f.ohneListe ? null : STAFFELTEXT(Number(f.url.split('/').pop())),
  serientitel: null,
  notiz: `Gemessen — Folge ${f.nr}: ${f.titel}`,
  teil_von: null,
  teil_bis: null,
  gemeldet_am: '2026-12-25T11:00:00Z',
  seiten_kennung: null,
  /* Wie bei Sword Art Online ohne Titelkennung: die Zuordnung nimmt dann alle Titel der Adresse. */
  titel_id: f.url === URL2 ? titelId(f.url) : null,
  folge: f.gti,
  abos: null,
  vorhanden: 'ja',
  ton_de: 'ja',
  art: 'gemessen',
})
const rohfolge = (f, i) => ({
  id: 950000 + i,
  url: f.url,
  asin: null,
  gti: f.gti,
  nummer: f.nr,
  titel: f.titel,
  erschienen: null,
  dauer_sek: null,
  sprachen: '["de|Deutsch"]',
  untertitel: null,
  staffel_text: null,
  staffel_nr: f.staffel,
  gemeldet_am: '2026-12-25T11:00:00Z',
  titel_id: titelId(f.url),
  plattform: 'netflix',
  seiten_kennung: null,
  vorhanden: 'ja',
  ton_de: 'ja',
})
const mitStaffel = { url: URL2, nr: 1, titel: 'Unbekannt D', gti: '5500', staffel: 1 }
const mitKennung = { url: URL3, nr: 13, titel: 'Unbekannt E', gti: '5530', staffel: null }
const mitKennung1 = { url: URL3, nr: 1, titel: 'Unbekannt F', gti: '5531', staffel: null }
/* Zwei Folgentitel der Staffel 2 (Netflix zählt 14, 15): sie gehören als Folge 1 und 2 allein an 7009, nicht an den entfernten Vorgänger. */
const ankerZwei = [
  { url: URL4, nr: 14, titel: 'Der Leuchtturm', gti: '5540', staffel: null },
  { url: URL4, nr: 15, titel: 'Die Sturmnacht', gti: '5541', staffel: null },
]
/* An einer Riegel-Adresse, aber mit Staffel: geht unberührt durch und gehört in den Rohbestand. */
const durchgelassen = { url: URL1, nr: 7, titel: 'Unbekannt G', gti: '5507', staffel: 1, ohneListe: true }
const phasenMeldungen = (r, url) => Array.from({ length: 12 }, (_, i) => ({ url, nr: i + 1, titel: `Phase ${r} ${i + 1}`, gti: `5${r}${String(i + 1).padStart(2, '0')}0`, staffel: null }))
const PHASENFOLGEN = [...phasenMeldungen(5, URL5), ...phasenMeldungen(6, URL6).filter((f) => f.nr !== 4)]
const meldungen = [...FOLGEN, durchgelassen, mitStaffel, mitKennung, mitKennung1, ...ankerZwei, ...PHASENFOLGEN].map(meldung)
const rohfolgen = FOLGEN.map(rohfolge)
const json = (body) => new Response(JSON.stringify(body), { status: 200 })

globalThis.fetch = baueFetchAttrappe((adresse, opt) => {
  const u = new URL(String(adresse))
  if (u.searchParams.get('rohfolgen') === '1') return u.searchParams.get('namen') === '1' ? json({ namen: [] }) : json({ folgen: rohfolgen, weiter: null })
  if (u.searchParams.get('alle') === '1') return json({ pruefungen: meldungen, weiter: null })
  return istMeldungsabruf(adresse, opt) ? meldungsAntwort(meldungen) : undefined
})
