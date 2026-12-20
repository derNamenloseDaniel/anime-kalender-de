/**
 * Prüfung zu `bau/11-2-2-wege-ohne-weg.ts` (N-813, 20.12.2026): Bei einem Titel ohne Weg kommt der Crunchyroll-Weg aus JustWatch nicht, wenn der
 * deutsche Katalog Deutsch verneint (Aldnoah.Zero 2: `deutschImAngebot: false`, `audio` nur `en-US`). Fehlt die Katalogauskunft, bleibt er; der
 * JustWatch-Ton (`en`, `ja`) allein streicht nichts, er ist weder Beleg noch Gegenbeleg. Teil 1 ruft `ergaenzeWegeOhneWeg` mit `crKatalogNein`
 * auf, Teil 2 die beiden Aufrufer (erste Runde `ergaenzeWegeAusJustwatch`, zweite `ergaenzeWegeNachBegrenzung`) auf einer Kulisse im Temp-Ordner
 * (`AK_ROOT`), damit die Verdrahtung mit den Katalogdateien belegt ist. Läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'cr-weg-ohne-de-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
writeFileSync(join(wurzel, 'data', 'shop-wege-falsches-ziel.yaml'), '[]\n')
writeFileSync(join(wurzel, 'data', 'verweise-entfernt.json'), JSON.stringify({ verweise: [] }))

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  faelle++
  if (ok) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`FEHLER: ${name} ${JSON.stringify(info)}`)
}

const katalog = [
  { id: 'GNEIN1', titel: 'Kulisse Nein', slug: 'kulisse-nein', audio: ['en-US'], folgen: 26 },
  { id: 'GJA1', titel: 'Kulisse Ja', slug: 'kulisse-ja', audio: ['ja-JP', 'de-DE'], folgen: 12 },
]
const dub = [{ seriesId: 'GNEIN1', katalog: 'de', deutschImAngebot: false }]

const disc = { name: 'aniSearch', url: 'https://www.anisearch.de/article/1,x', kind: 'buy', zugang: 'kauf' }
const titel = (id: number, titleEn: string, extra: Partial<Title> = {}) =>
  ({ id, titleEn, streams: [], watchLinks: [disc], keywords: [], genres: [], ...extra }) as unknown as Title
const cr = (audio: string[], n: number) => ({ anbieter: 'Crunchyroll', art: 'FLATRATE', audio, url: `https://www.crunchyroll.com/watch/G${n}` })
const kanal = (audio: string[], n: number) => ({ anbieter: 'Crunchyroll Amazon Channel', art: 'FLATRATE', audio, url: `https://watch.amazon.de/detail?gti=amzn1.dv.gti.${n}` })
const thalia = (n: number) => ({ anbieter: 'Thalia', art: 'BUY', audio: [], url: `https://www.thalia.de/shop/home/artikeldetails/A${n}` })
const disney = (n: number) => ({ anbieter: 'Disney Plus', art: 'FLATRATE', audio: [], url: `https://www.disneyplus.com/de-de/browse/entity-${n}` })
const befund = (angebote: unknown[]) => ({ geprueftAm: '2999-12-31', jwId: 'ts1', altersangabe: '12', angebote })

const kanalBefund = (jwId: string, n: number, geprueftAm: string) => {
  const angebote = [kanal(['de', 'ja'], n)]
  return { geprueftAm, jwId, tmdbId: n, altersangabe: '12', angebote, staffeln: [{ nr: 1, folgen: 12, angebote }] }
}

const jw = {
  901: befund([cr(['en', 'ja'], 1), kanal(['en', 'ja'], 1), thalia(1)]),
  902: befund([cr(['en', 'ja'], 2), kanal(['en', 'ja'], 2), thalia(2)]),
  903: befund([cr(['de', 'ja'], 3), kanal(['de', 'ja'], 3)]),
  904: befund([cr(['en', 'ja'], 4), disney(4)]),
  905: befund([cr(['en', 'ja'], 5)]),
  906: befund([cr([], 6)]),
  909: befund([kanal(['de', 'ja'], 9)]),
  /* N-824: der Amazon-Kanal mit Ton `de`, eigene JustWatch-Kennung, jede Staffel deutsch: 910 frisch (Beleg), 911 Befund älter als 28 Tage (kein Beleg). */
  910: kanalBefund('ts910', 910, '2999-12-31'),
  911: kanalBefund('ts911', 911, '2020-01-01'),
}
writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), JSON.stringify(jw))
writeFileSync(join(wurzel, 'data', 'cr-katalog-de.json'), JSON.stringify({ eintraege: katalog }))
writeFileSync(join(wurzel, 'data', 'crunchyroll-dub.json'), JSON.stringify({ serien: dub }))

const neueTitel = () =>
  new Map<number, Title>(
    [
      titel(901, 'Kulisse Nein Season 2'),
      titel(902, 'Kulisse Unbekannt'),
      titel(903, 'Kulisse Ja'),
      titel(904, 'Kulisse Nein'),
      titel(905, 'Kulisse Nein', { streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1' } as never] }),
      titel(906, 'Kulisse Nein', { streams: [], watchLinks: [] }),
      titel(909, 'Kulisse Nein', { streams: [], watchLinks: [] }),
      titel(910, 'Kulisse Nein', { streams: [], watchLinks: [] }),
      titel(911, 'Kulisse Nein', { streams: [], watchLinks: [] }),
    ].map((t) => [t.id, t]),
  )
const namenAus = (titles: Map<number, Title>) => (id: number) => (titles.get(id)?.watchLinks ?? []).map((w) => w.name)
const istCr = (n: string) => /crunchyroll/i.test(n)

try {
  const { ergaenzeWegeOhneWeg } = await import('./bau/11-2-2-wege-ohne-weg.ts')
  const { ergaenzeWegeAusJustwatch } = await import('./bau/11-2-justwatch.ts')
  const { ergaenzeWegeNachBegrenzung } = await import('./bau/11-2-5-wege-nach-begrenzung.ts')
  const { crKatalogNein, crKatalogNeinAusDateien } = await import('./lib/cr-katalog-nein.ts')

  const ausDatei = crKatalogNeinAusDateien()
  pruefe('aus den gespeicherten Dateien: Nein bei verneinter Serie, nicht bei Ja', ausDatei(titel(1, 'Kulisse Nein Season 2')) && !ausDatei(titel(2, 'Kulisse Ja')))

  const titles = neueTitel()
  const crNein = crKatalogNein({ katalog, dub, justwatch: { befunde: jw as never, heute: '2026-12-20' } })
  ergaenzeWegeOhneWeg({ titles, jw: jw as never, handNein: new Set(), tmdbMehrdeutig: new Set(), istTot: () => false, crNein })
  const namen = namenAus(titles)
  pruefe('Katalog Nein: kein Crunchyroll-Weg (901)', !namen(901).includes('Crunchyroll'), namen(901))
  pruefe('Katalog Nein: auch der Amazon-Kanal nicht (901)', !namen(901).some(istCr), namen(901))
  pruefe('Katalog Nein: ein anderer Anbieter (Thalia) kommt weiter (901)', namen(901).includes('Thalia'), namen(901))
  pruefe('Katalog fehlt: Crunchyroll bleibt trotz JustWatch-Ton en/ja (902)', namen(902).includes('Crunchyroll'), namen(902))
  pruefe('Katalog fehlt: der Amazon-Kanal bleibt (902)', namen(902).some((n) => istCr(n) && n !== 'Crunchyroll'), namen(902))
  pruefe('JustWatch mit Deutsch und Katalog Ja bleibt (903)', namen(903).includes('Crunchyroll'), namen(903))
  pruefe('Katalog Nein wirkt nur auf Crunchyroll: Disney Plus bleibt (904)', namen(904).includes('Disney Plus') && !namen(904).includes('Crunchyroll'), namen(904))
  pruefe('Titel mit Weg: Regel unverändert, Crunchyroll kommt nicht dazu (905)', !namen(905).includes('Crunchyroll'), namen(905))
  pruefe('leere Tonliste bei Katalog Nein: kein Weg (906)', !namen(906).includes('Crunchyroll'), namen(906))
  /* N-824: Beleg gegen Beleg. Der Kanal ist Prime Video; weist JustWatch dort `de` sicher aus, bleibt der Weg trotz Katalog-Nein. */
  pruefe('Katalog Nein, Kanal mit frischem JustWatch-de an jeder Staffel: der Kanalweg bleibt (910)', namen(910).includes('Crunchyroll Amazon Channel'), namen(910))
  pruefe('Katalog Nein, Kanal mit de, aber Befund veraltet: kein Weg (911)', namen(911).length === 0, namen(911))
  pruefe('Katalog Nein, Kanal mit de, aber geteilte JustWatch-Kennung: kein Weg (909)', namen(909).length === 0, namen(909))
  pruefe('Katalog Nein, Kanal mit frischem de: die Crunchyroll-Seite kommt trotzdem nicht (910)', !namen(910).includes('Crunchyroll'), namen(910))

  const ohne = new Map<number, Title>([[901, titel(901, 'Kulisse Nein Season 2')]])
  ergaenzeWegeOhneWeg({ titles: ohne, jw: jw as never, handNein: new Set(), tmdbMehrdeutig: new Set(), istTot: () => false })
  pruefe('ohne `crNein` (Aufrufer ohne Katalog) bleibt es beim bisherigen Verhalten', (ohne.get(901)?.watchLinks ?? []).some((w) => w.name === 'Crunchyroll'))

  /* Abo-Runde `11-2-3`: der Crunchyroll-Kanal mit JustWatch-Ton `de` kommt bei Katalog-Nein nicht, ohne Auskunft schon. */
  const { ergaenzeAboWege } = await import('./bau/11-2-3-abo-wege.ts')
  const kanalDe = befund([kanal(['de', 'ja'], 7)])
  const abo = new Map<number, Title>([[907, titel(907, 'Kulisse Nein', { watchLinks: [] })], [908, titel(908, 'Kulisse Unbekannt', { watchLinks: [] })]])
  ergaenzeAboWege({ titles: abo, jw: { 907: kanalDe, 908: kanalDe } as never, handNein: new Set(), tmdbMehrdeutig: new Set(), istTot: () => false, crNein })
  pruefe('Abo-Runde: Katalog Nein, kein Crunchyroll-Kanal als Prime-Stream (907)', (abo.get(907)?.streams ?? []).length === 0, abo.get(907)?.streams)
  pruefe('Abo-Runde: Katalog fehlt, der Kanal kommt wie bisher (908)', (abo.get(908)?.streams ?? []).some((s) => s.platform === 'primevideo' && s.kanal === 'Crunchyroll'), abo.get(908)?.streams)
  const abo2 = new Map<number, Title>([[907, titel(907, 'Kulisse Nein', { watchLinks: [] })]])
  ergaenzeAboWege({ titles: abo2, jw: { 907: kanalDe } as never, handNein: new Set(), tmdbMehrdeutig: new Set(), istTot: () => false })
  pruefe('Abo-Runde ohne `crNein`: Verhalten wie bisher (907)', (abo2.get(907)?.streams ?? []).length === 1, abo2.get(907)?.streams)

  /* N-824 in der Abo-Runde: derselbe Fall (910 Beleg, 911 veraltet). */
  const abo3 = new Map<number, Title>([[910, titel(910, 'Kulisse Nein', { watchLinks: [] })], [911, titel(911, 'Kulisse Nein', { watchLinks: [] })]])
  ergaenzeAboWege({ titles: abo3, jw: { 910: jw[910], 911: jw[911] } as never, handNein: new Set(), tmdbMehrdeutig: new Set(), istTot: () => false, crNein })
  pruefe('Abo-Runde: Katalog Nein, Kanal mit frischem JustWatch-de: Prime-Stream bleibt (910)', (abo3.get(910)?.streams ?? []).some((s) => s.platform === 'primevideo' && s.kanal === 'Crunchyroll'), abo3.get(910)?.streams)
  pruefe('Abo-Runde: Katalog Nein, Befund veraltet: kein Prime-Stream (911)', (abo3.get(911)?.streams ?? []).length === 0, abo3.get(911)?.streams)

  const erste = neueTitel()
  ergaenzeWegeAusJustwatch({ titles: erste, tmdbMehrdeutig: new Set(), istTot: () => false })
  const ersteNamen = namenAus(erste)
  pruefe('erste Runde liest den Katalog: kein Crunchyroll bei Nein (901)', !ersteNamen(901).some(istCr), ersteNamen(901))
  pruefe('erste Runde: Kanal mit JustWatch-Ton de bei Katalog Nein wird weder Weg noch Prime-Stream (909)', ersteNamen(909).length === 0 && (erste.get(909)?.streams ?? []).length === 0, erste.get(909))
  pruefe('erste Runde liest den JustWatch-Beleg: Kanal bleibt bei frischem de (910), fällt bei veraltetem (911)', ersteNamen(910).some(istCr) && ersteNamen(911).length === 0, [ersteNamen(910), ersteNamen(911)])
  pruefe('erste Runde: Katalog fehlt, Crunchyroll bleibt (902)', ersteNamen(902).includes('Crunchyroll'), ersteNamen(902))

  const zweite = new Map<number, Title>([[901, titel(901, 'Kulisse Nein Season 2')], [902, titel(902, 'Kulisse Unbekannt')]])
  ergaenzeWegeNachBegrenzung({ titles: zweite, hatteStream: new Set([901, 902]), tmdbMehrdeutig: new Set(), istTot: () => false })
  const zweiteNamen = namenAus(zweite)
  pruefe('zweite Runde nach der Begrenzung liest den Katalog: kein Crunchyroll bei Nein (901)', !zweiteNamen(901).some(istCr), zweiteNamen(901))
  pruefe('zweite Runde: Katalog fehlt, Crunchyroll bleibt (902)', zweiteNamen(902).includes('Crunchyroll'), zweiteNamen(902))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log(`CR-Weg ohne Deutsch: ok (${faelle} Fälle)`)
