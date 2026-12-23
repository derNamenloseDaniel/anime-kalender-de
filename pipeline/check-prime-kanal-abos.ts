/**
 * Zusicherung (05.12.2026, 19 Prime-Termin-Pillen führten in die Amazon-Suche): Ein Prime-Termin mit Kanal nimmt die Titelseite des einzigen Prime-Weges,
 * dessen Seite laut Handbeleg („Abos: …“) genau diesen Kanal anbietet, auch wenn der Weg selbst keinen `kanal` trägt (mehrere Abos auf einer Seite).
 * Erfundene Titel, kein Netz. Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { kanaeleJeSeite, setzePrimeZugaenge } from './bau/13-1-prime-kanal-abos.ts'
import { richteTerminAdressen } from './bau/13-1-termin-adressen.ts'
import { offeneTerminSuchen } from './bau/13-3-termin-suchen.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const SEITE = 'https://www.amazon.de/gp/video/detail/B0TESTAAAA'
const ANDERE = 'https://www.amazon.de/gp/video/detail/B0TESTBBBB'
const GTI = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.test-0001'
const weg = (url: string, extra: Record<string, unknown> = {}) => ({ platform: 'primevideo', url, dub: true, zugang: 'abo', ...extra })
const titel = (id: number, streams: unknown[]): Title => ({ id, slug: `t-${id}`, titleEn: `Testtitel ${id}`, streams, watchLinks: [] }) as unknown as Title
const termin = (id: number, kanal: string | undefined): Release =>
  ({ slug: `auto-${id}-primevideo`, titleId: id, name: `Testtitel ${id}`, platform: 'primevideo', kanal, releaseType: 'batch', schedule: { firstEpisodeDate: '2026-11-26', episodeCount: 12 }, sources: ['https://example.org/a'] }) as unknown as Release
const beleg = (id: number, url: string, abos: string, checkedAt = '2026-11-01', extra = ''): DubCheck =>
  ({ anilistId: id, title: `Testtitel ${id}`, platform: 'primevideo', url, checkedAt, note: `Tonspuren: Deutsch — Amazon-Seite ${url.split('/').pop()}: alle 12 Folgen geprüft, Abos: ${abos}${extra}, zugang=abo` }) as unknown as DubCheck

const belege = [
  beleg(1, SEITE, 'animedigitalde, aniversede'),
  beleg(2, SEITE, 'Prime, animedigitalde'),
  beleg(3, SEITE, 'keine Angabe'),
  beleg(4, SEITE, 'aniversede'),
  beleg(4, ANDERE, 'aniversede'),
  beleg(5, SEITE, 'aniversede', '2026-10-01'),
  beleg(5, SEITE, 'crunchyrollde', '2026-11-15'),
  beleg(6, 'https://www.amazon.de/gp/video/detail/B0TESTGGGG', 'rtlde, aniversede'),
  beleg(7, SEITE, 'animedigitalde'),
]
const karte = kanaeleJeSeite(belege)

const t = [
  titel(1, [weg(SEITE)]), // Fall der 19: zwei Kanäle auf einer Seite, Weg ohne Kanal
  titel(2, [weg(SEITE)]), // Beleg nennt keinen Aniverse
  titel(3, [weg(SEITE)]), // „keine Angabe“
  titel(4, [weg(SEITE), weg(ANDERE)]), // zwei Seiten mit Aniverse: mehrdeutig
  titel(5, [weg(SEITE)]), // der jüngere Beleg nennt nur Crunchyroll
  titel(6, [weg(GTI, { seite: 'https://www.amazon.de/gp/video/detail/B0TESTGGGG' })]), // gti-Adresse, Beleg liegt auf der Seite des Weges
  titel(7, [weg(SEITE)]), // Termin ohne Kanal
  titel(8, [weg(SEITE, { kanal: 'Crunchyroll' })]), // Weg trägt anderen Kanal
  titel(9, [weg('')]), // Weg ohne Adresse
]
const r = [termin(1, 'Aniverse'), termin(2, 'Aniverse'), termin(3, 'Aniverse'), termin(4, 'Aniverse'), termin(5, 'Aniverse'), termin(6, 'Aniverse'), termin(7, undefined), termin(8, 'Aniverse'), termin(9, 'Aniverse')]
const ohne = structuredClone(r)
richteTerminAdressen(ohne, structuredClone(t))
pruefe('ohne Belegkarte: nur der Termin ohne Kanal nimmt seinen einzigen Weg (bisheriges Verhalten)', ohne.every((x, i) => x.platformUrl === (i === 6 ? SEITE : undefined)), ohne.map((x) => x.platformUrl))
richteTerminAdressen(r, t, karte)
pruefe('Seite mit Aniverse-Abo wird die Adresse der Pille', r[0]!.platformUrl === SEITE, r[0]!.platformUrl)
pruefe('Beleg ohne Aniverse: keine Übernahme', r[1]!.platformUrl === undefined, r[1]!.platformUrl)
pruefe('„keine Angabe“: keine Übernahme', r[2]!.platformUrl === undefined, r[2]!.platformUrl)
pruefe('zwei Seiten mit dem Kanal: keine Übernahme', r[3]!.platformUrl === undefined, r[3]!.platformUrl)
pruefe('der jüngste Beleg der Seite gilt', r[4]!.platformUrl === undefined, r[4]!.platformUrl)
pruefe('Beleg der Seite (`seite` am Weg) findet den Weg mit gti-Adresse', r[5]!.platformUrl === GTI, r[5]!.platformUrl)
pruefe('Termin ohne Kanal: bleibt beim bisherigen Weg (einziger Weg), nicht beim Beleg', r[6]!.platformUrl === SEITE, r[6]!.platformUrl)
pruefe('Weg mit anderem Kanal: keine Übernahme', r[7]!.platformUrl === undefined, r[7]!.platformUrl)
pruefe('Weg ohne Adresse: keine Übernahme', r[8]!.platformUrl === undefined, r[8]!.platformUrl)
pruefe('Termin „ADN“ passt auf „animedigitalde“', (() => {
  const x = [termin(7, 'ADN')]
  richteTerminAdressen(x, [titel(7, [weg(SEITE)])], karte)
  return x[0]!.platformUrl === SEITE
})())
const aufträge = offeneTerminSuchen(r, t).map((s) => s.id).join()
pruefe('übernommene Pillen sind keine Suchaufträge mehr', aufträge === '2,3,4,5,8,9', aufträge)

/* Gegenproben je Teilbedingung (Mutantenliste `tools/mutationen/prime-kanal-abos.json`). */
const SUCHE = 'https://www.amazon.de/s?k=Testtitel%2011&i=instant-video'
const beleg11 = beleg(11, SUCHE, 'aniversede')
const beleg12 = { ...beleg(12, SEITE, 'aniversede'), note: beleg(12, ANDERE, 'aniversede').note } as DubCheck // Beleg liegt auf SEITE, die Notiz nennt die gelesene Seite ANDERE
const beleg13 = [beleg(13, SEITE, 'aniversede', '2026-10-01'), { ...beleg(13, SEITE, 'x', '2026-11-20'), note: 'Tonspuren: Deutsch' } as DubCheck] // jüngerer Beleg ohne Abos
const beleg14 = [beleg(14, SEITE, 'aniversede', '2026-10-01'), { ...beleg(14, SEITE, 'crunchyrollde', '2026-11-20'), platform: 'netflix' } as DubCheck] // jüngerer Beleg eines anderen Anbieters
const beleg8 = beleg(8, SEITE, 'aniversede, crunchyrollde')
const karte2 = kanaeleJeSeite([beleg11, beleg12, ...beleg13, ...beleg14, beleg8, beleg(15, SEITE, 'aniversede')])
const t2 = [titel(8, [weg(SEITE, { kanal: 'Crunchyroll' })]), titel(10, []), titel(11, [weg(SUCHE)]), titel(12, [weg(ANDERE)]), titel(13, [weg(SEITE)]), titel(14, [weg(SEITE)]), titel(15, [weg(SEITE)])]
const netflix = { ...termin(15, 'Aniverse'), platform: 'netflix' } as unknown as Release
const r2 = [termin(8, 'Aniverse'), termin(10, undefined), termin(11, 'Aniverse'), termin(12, 'Aniverse'), termin(13, 'Aniverse'), termin(14, 'Aniverse'), netflix]
richteTerminAdressen(r2, t2, karte2)
pruefe('Weg mit anderem Kanal, Beleg nennt Aniverse: keine Übernahme', r2[0]!.platformUrl === undefined, r2[0]!.platformUrl)
pruefe('Termin ohne Kanal und ohne Prime-Weg: kein Absturz, keine Adresse', r2[1]!.platformUrl === undefined, r2[1]!.platformUrl)
pruefe('Suchadresse als Weg: keine Übernahme', r2[2]!.platformUrl === undefined, r2[2]!.platformUrl)
pruefe('Seite aus der Notiz des Belegs findet den Weg', r2[3]!.platformUrl === ANDERE, r2[3]!.platformUrl)
pruefe('jüngerer Beleg ohne Abos verdrängt den älteren nicht', r2[4]!.platformUrl === SEITE, r2[4]!.platformUrl)
pruefe('jüngerer Beleg eines anderen Anbieters verdrängt den Prime-Beleg nicht', r2[5]!.platformUrl === SEITE, r2[5]!.platformUrl)
pruefe('Termin eines anderen Anbieters nimmt keine Prime-Seite', r2[6]!.platformUrl === undefined, r2[6]!.platformUrl)

/* Erzeugerformat: die Notizen der Erweiterung wörtlich aus `data/dub-confirmed.yaml` (13161 Aesthetica of a Rogue Hero, 20981 Der Junge und das Biest), mit gti- und Warnungsschwanz. */
const ECHT = [
  { anilistId: 13161, platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0GVKRLHXX', checkedAt: '2026-11-09', note: 'Tonspuren: Deutsch, 日本語 — Amazon-Seite B0GVKRLHXX: alle 12 Folgen geprüft, Abos: animedigitalde, aniversede, zugang=abo, gti=amzn1.dv.gti.b65abc7b-c33d-4fcf-a652-78dea8dce6a7 — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg' },
  { anilistId: 20981, platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0FX1PG426', checkedAt: '2026-11-01', note: 'Tonspuren: Deutsch — Amazon-Seite B0FX1PG426: Film geprüft, Abos: rtlde, Seitenadresse: B0FX1P3S7B, zugang=abo_und_kauf — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg' },
  { anilistId: 20981, platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0FSXMD884', checkedAt: '2026-11-02', note: 'Tonspuren: Deutsch, 日本語 — Amazon-Seite B0FSXMD884: alle 1 Folge geprüft, Abos: aniversede, rtlde, zugang=abo_und_kauf, gti=amzn1.dv.gti.ce40960b-efa3-4020-a529-a3d7e2cfa9f7 — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg' },
] as unknown as DubCheck[]
const echt = kanaeleJeSeite(ECHT)
pruefe('Erzeugerformat: zwei Abos auf einer Seite', [...(echt.get('13161|amazon:b0gvkrlhxx') ?? [])].sort().join() === 'animedigital,aniverse', [...echt.entries()])
pruefe('Erzeugerformat: „Abos: rtlde, Seitenadresse: …“ endet vor der Seitenadresse', [...(echt.get('20981|amazon:b0fx1pg426') ?? [])].join() === 'rtl', [...echt.entries()])
const wegEcht = { platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0GVKRLHXX', dub: true, zugang: 'abo' }
const rEcht = [termin(13161, 'Aniverse')]
richteTerminAdressen(rEcht, [titel(13161, [wegEcht])], echt)
pruefe('Erzeugerformat: Termin „Aniverse“ nimmt die Seite', rEcht[0]!.platformUrl === wegEcht.url, rEcht[0]!.platformUrl)

/* „In Prime enthalten“ nur, wo die jüngste Prüfung der Seite „Prime“ nennt; Kanäle derselben Seite kommen dazu. */
const zWeg = (id: number, extra: Record<string, unknown> = {}, url = SEITE): Title => titel(id, [weg(url, extra)])
const zTitel = [
  zWeg(21), zWeg(22), zWeg(23), zWeg(24), zWeg(25), zWeg(26, { kanal: 'Aniverse' }), zWeg(27, { zugang: 'kauf' }), zWeg(28, { kanaele: ['Aniverse'] }),
  zWeg(29, { seite: 'https://www.amazon.de/gp/video/detail/B0TESTGGGG' }, GTI), zWeg(30, { platform: 'netflix' }), zWeg(31), titel(32, []),
]
const zBelege = [
  beleg(21, SEITE, 'Prime'), beleg(22, SEITE, 'Prime, aniversede, crunchyrollde'), beleg(23, SEITE, 'rtlde, crunchyrollde'), beleg(24, SEITE, 'keine Angabe'),
  beleg(25, SEITE, 'Prime', '2026-10-01'), beleg(25, SEITE, 'aniversede', '2026-11-15'), beleg(26, SEITE, 'Prime'), beleg(27, SEITE, 'Prime'),
  beleg(28, SEITE, 'Prime, aniversede, animedigitalde'), beleg(29, 'https://www.amazon.de/gp/video/detail/B0TESTGGGG', 'Prime'), beleg(30, SEITE, 'Prime'), beleg(31, SEITE, 'FVOD, wowfictionde'),
]
const bilanz = setzePrimeZugaenge(zTitel, zBelege)
const zStand = (id: number): string => {
  const s = zTitel.find((x) => x.id === id)!.streams![0]!
  return `${s.imPrimeAbo ?? '-'} ${(s.kanaele ?? []).join('+') || '-'}`
}
const soll: Record<number, [string, string]> = {
  21: ['true -', 'Prime allein'],
  22: ['true aniverse+Crunchyroll', 'Prime und zwei Kanäle'],
  23: ['- RTL++Crunchyroll', 'nur Kanäle: nie „In Prime“'],
  24: ['- -', 'keine Angabe: keine Aussage'],
  25: ['- aniverse', 'der jüngste Beleg gilt'],
  26: ['- -', 'Weg mit Kanal bleibt, wie er ist'],
  27: ['- -', 'Kaufweg bleibt, wie er ist'],
  28: ['true Aniverse+ADN', 'vorhandener Kanal nicht doppelt'],
  29: ['true -', 'Beleg liegt auf der Seite des Wegs'],
  30: ['- -', 'anderer Anbieter bleibt'],
  31: ['- -', 'unbekannte Kennung wird nicht erfunden'],
}
for (const [id, [erwartet, was]] of Object.entries(soll)) pruefe(`Zugang: ${was}`, zStand(Number(id)) === erwartet, zStand(Number(id)))
pruefe('Zugang: Bilanz zählt jeden Weg einmal und nennt unbekannte Kennungen', JSON.stringify(bilanz) === JSON.stringify({ imPrime: 4, nurKanaele: 3, ohneAngabe: 1, unbekannt: ['fvod', 'wowfictionde'] }), bilanz)

/* Verdrahtung: `schreibeSynopsenUndReichereAn` reicht die Belegkarte unbedingt an `richteTerminAdressen` (Mutant: Aufruf ohne Karte, `new Map()`). */
const anreichern = unbedingteAufrufe(readFileSync(new URL('./bau/13-1-anreichern.ts', import.meta.url), 'utf8'), 'schreibeSynopsenUndReichereAn')
const terminAufruf = anreichern.find((a) => a.name === 'richteTerminAdressen')
pruefe('13-1-anreichern: setzePrimeZugaenge(allTitles, belege)', anreichern.find((a) => a.name === 'setzePrimeZugaenge')?.args.join('|') === 'allTitles|belege')
pruefe('13-1-anreichern: richteTerminAdressen(releases, allTitles, kanaeleJeSeite(belege), ladeRtlKatalog())', terminAufruf?.args.join('|') === 'releases|allTitles|kanaeleJeSeite(belege)|ladeRtlKatalog()', terminAufruf?.args)

if (fehler) process.exit(1)
console.log('check-prime-kanal-abos: ok')
