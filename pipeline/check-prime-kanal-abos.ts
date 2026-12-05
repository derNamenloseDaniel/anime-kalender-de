/**
 * Zusicherung (05.12.2026, 19 Prime-Termin-Pillen führten in die Amazon-Suche): Ein Prime-Termin mit Kanal nimmt die Titelseite des einzigen Prime-Weges,
 * dessen Seite laut Handbeleg („Abos: …“) genau diesen Kanal anbietet, auch wenn der Weg selbst keinen `kanal` trägt (mehrere Abos auf einer Seite).
 * Erfundene Titel, kein Netz. Läuft in `check:logic`.
 */
import type { Release, Title } from '../shared/types.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { kanaeleJeSeite } from './bau/13-1-prime-kanal-abos.ts'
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

if (fehler) process.exit(1)
console.log('check-prime-kanal-abos: ok')
