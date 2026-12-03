/**
 * Zusicherungen zu `pipeline/bau/beleg-art.ts` (Daniel, 03.12.2026): welche Belege der Bau an einen belegten Weg schreibt.
 * Jede Quelle für sich, Vorrang, Wege ohne Beleg, abgeleitete Wege, Adress- und Anbieter-Schlüssel. Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import type { StreamLink, Title } from '../shared/types.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { motnTonSchluessel } from './lib/belegstaerke.ts'
import { belegArtenVon, handQuelle, katalogQuelle, kennzeichneBelege, meldungQuelle, type BelegQuellen } from './bau/beleg-art.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const check = (extra: Partial<DubCheck>): DubCheck => ({ anilistId: 1, platform: 'netflix', dub: true, checkedAt: '2026-11-12', ...extra }) as DubCheck
const weg = (extra: Partial<StreamLink>): StreamLink => ({ platform: 'netflix', url: 'https://www.netflix.com/title/80001305', dub: true, zugang: 'abo', ...extra }) as StreamLink
const leer: BelegQuellen = { hand: new Map(), katalog: new Map(), meldung: new Set(), motnTon: new Set() }
const mit = (q: Partial<BelegQuellen>): BelegQuellen => ({ ...leer, ...q })

console.log('\nHandbeleg:')
pruefe('Handbeleg je Anbieter: hand@Prüfdatum', belegArtenVon(1, weg({}), mit({ hand: handQuelle([check({})]) })).join() === 'hand@2026-11-12')
pruefe('Handbeleg je Adresse: nur dieser Weg', belegArtenVon(1, weg({}), mit({ hand: handQuelle([check({ url: 'https://www.netflix.com/title/80001305' })]) })).join() === 'hand@2026-11-12')
pruefe('Handbeleg einer anderen Adresse trägt nicht', belegArtenVon(1, weg({}), mit({ hand: handQuelle([check({ url: 'https://www.netflix.com/title/999' })]) })).length === 0)
pruefe('anderer Titel trägt nicht', belegArtenVon(2, weg({}), mit({ hand: handQuelle([check({})]) })).length === 0)
pruefe('anderer Anbieter trägt nicht', belegArtenVon(1, weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0AAAAAAAA' }), mit({ hand: handQuelle([check({})]) })).length === 0)
pruefe('jüngstes Datum gewinnt', belegArtenVon(1, weg({}), mit({ hand: handQuelle([check({ checkedAt: '2026-10-01' }), check({ checkedAt: '2026-11-20' })]) }))[0] === 'hand@2026-11-20')
pruefe('jüngstes Datum gewinnt auch, wenn es zuerst steht', belegArtenVon(1, weg({}), mit({ hand: handQuelle([check({ checkedAt: '2026-11-20' }), check({ checkedAt: '2026-10-01' })]) }))[0] === 'hand@2026-11-20')
const adresse = weg({}).url
pruefe('Adresse und Anbieter mit verschiedenem Alter: das jüngere Datum, in beiden Lagen', [
  handQuelle([check({ url: adresse, checkedAt: '2026-10-01' }), check({ checkedAt: '2026-11-20' })]),
  handQuelle([check({ url: adresse, checkedAt: '2026-11-20' }), check({ checkedAt: '2026-10-01' })]),
].every((h) => belegArtenVon(1, weg({}), mit({ hand: h }))[0] === 'hand@2026-11-20'))
const gti = weg({
  platform: 'primevideo',
  url: 'https://www.amazon.de/gp/video/detail/amzn1.dv.gti.0ee2ada2-6f5c-40e3-a5ab-1003356e17fc?gti=amzn1.dv.gti.0ee2ada2-6f5c-40e3-a5ab-1003356e17fc',
  seite: 'https://www.amazon.de/dp/B0CG8SW2YQ',
})
const handSeite = handQuelle([check({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0CG8SW2YQ' })])
pruefe('Beleg an der Seitenadresse (url ist die gti-Adresse): trifft nur über `seite`', belegArtenVon(1, gti, mit({ hand: handSeite })).join() === 'hand@2026-11-12' && belegArtenVon(1, { ...gti, seite: undefined }, mit({ hand: handSeite })).length === 0)
pruefe('Handbeleg mit Nein oder ohne Kanal-Beleg zählt nicht', belegArtenVon(1, weg({}), mit({ hand: handQuelle([check({ dub: false }), check({ kanalOhneBeleg: true } as Partial<DubCheck>)]) })).length === 0)

console.log('\nCrunchyroll-Katalog:')
const cr = weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/GYK541EPR/a-place' })
const katalog = katalogQuelle([{ url: 'http://www.crunchyroll.com/de/a-place', seriesId: 'GYK541EPR', geprueftAm: '2026-11-23', deutschImAngebot: true }])
pruefe('Serie mit Deutsch: katalog@Abrufdatum (über die Serienkennung)', belegArtenVon(1, cr, mit({ katalog })).join() === 'katalog@2026-11-23')
pruefe('Serie ohne Deutsch im Katalog: nichts', belegArtenVon(1, cr, mit({ katalog: katalogQuelle([{ url: 'http://www.crunchyroll.com/de/a-place', seriesId: 'GYK541EPR', geprueftAm: '2026-11-23', deutschImAngebot: false }]) })).length === 0)
const alt = { url: 'http://www.crunchyroll.com/de/a-place', seriesId: 'GYK541EPR', geprueftAm: '2026-10-01', deutschImAngebot: true }
const neuNein = { url: 'http://www.crunchyroll.com/series/GYK541EPR/a-place', seriesId: 'GYK541EPR', geprueftAm: '2026-11-23', deutschImAngebot: false }
const neuJa = { ...neuNein, deutschImAngebot: true }
pruefe('zwei Adressen einer Serie: das jüngere Nein schlägt das ältere Ja (beide Reihenfolgen)', belegArtenVon(1, cr, mit({ katalog: katalogQuelle([alt, neuNein]) })).length === 0 && belegArtenVon(1, cr, mit({ katalog: katalogQuelle([neuNein, alt]) })).length === 0)
pruefe('zwei Adressen einer Serie: das jüngere Ja gibt sein Datum (beide Reihenfolgen)', [katalogQuelle([alt, neuJa]), katalogQuelle([neuJa, alt])].every((k) => belegArtenVon(1, cr, mit({ katalog: k })).join() === 'katalog@2026-11-23'))
pruefe('Katalog-Eintrag ohne Abrufdatum belegt nichts (kein „katalog@“ ohne Datum)', belegArtenVon(1, cr, mit({ katalog: katalogQuelle([{ url: 'http://www.crunchyroll.com/de/a-place', seriesId: 'GYK541EPR', deutschImAngebot: true }]) })).length === 0)
pruefe('Katalog-Nachschlagetabelle: Eintrag ohne Abrufdatum fehlt ganz', katalogQuelle([{ url: 'http://www.crunchyroll.com/de/a-place', seriesId: 'GYK541EPR', deutschImAngebot: true }]).size === 0)
const erste = { url: 'http://www.crunchyroll.com/de/erste', seriesId: 'SER1', geprueftAm: '2026-11-23', deutschImAngebot: true }
const zweite = { ...erste, url: 'http://www.crunchyroll.com/de/zweite' }
const nurZweite = weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/zweite' })
pruefe('zwei Adressen einer Serie: auch die zweite trägt den Beleg (beide Reihenfolgen)', [[erste, zweite], [zweite, erste]].every((l) => belegArtenVon(1, nurZweite, mit({ katalog: katalogQuelle(l) })).join() === 'katalog@2026-11-23'))
const alteAdresse = 'crunchyroll.com/series/gyk541epr/a-place'
pruefe('mehrere Katalog-Kandidaten: das jüngste Datum', belegArtenVon(1, cr, mit({ katalog: new Map([[alteAdresse, '2026-10-01'], ['serie:gyk541epr', '2026-11-23']]) }))[0] === 'katalog@2026-11-23' && belegArtenVon(1, cr, mit({ katalog: new Map([[alteAdresse, '2026-11-23'], ['serie:gyk541epr', '2026-10-01']]) }))[0] === 'katalog@2026-11-23')
pruefe('Katalog gilt nur für Crunchyroll', belegArtenVon(1, weg({ url: 'https://www.crunchyroll.com/series/GYK541EPR/x' }), mit({ katalog })).length === 0)
pruefe('Handbeleg geht vor Katalog (Reihenfolge = Stärke)', belegArtenVon(1, { ...cr }, mit({ katalog, hand: handQuelle([check({ platform: 'crunchyroll' })]) })).join() === 'hand@2026-11-12,katalog@2026-11-23')

console.log('\nPrime-Meldung und Tonspur:')
const prime = weg({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0C93YWD34' })
const meldung = meldungQuelle({ 'https://www.amazon.de/dp/B0C93YWD34': { titleId: 1, asin: 'B0C9FVVL4N', folgen: [{ sprachen: ['Deutsch', '日本語'] }] } })
pruefe('Prime-Seite mit Deutsch in der Meldung: meldung', belegArtenVon(1, prime, mit({ meldung })).join() === 'meldung')
const nurAsin = meldungQuelle({ 'https://www.amazon.de/dp/B0AAAAAAAA': { titleId: 1, asin: 'B0BBBBBBBB', folgen: [{ sprachen: ['Deutsch'] }] } })
pruefe('Meldung trifft auch über die ASIN, wenn die Adresse eine andere ist', belegArtenVon(1, weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0BBBBBBBB' }), mit({ meldung: nurAsin })).join() === 'meldung')
pruefe('Meldung ohne Deutsch: nichts', belegArtenVon(1, prime, mit({ meldung: meldungQuelle({ 'https://www.amazon.de/dp/B0C93YWD34': { titleId: 1, folgen: [{ sprachen: ['日本語'] }] } }) })).length === 0)
pruefe('Meldung gilt nur für Prime', belegArtenVon(1, weg({ url: 'https://www.amazon.de/dp/B0C93YWD34' }), mit({ meldung })).length === 0)
pruefe('Tonspur nur der API: tonspur', belegArtenVon(1, weg({}), mit({ motnTon: new Set([motnTonSchluessel(1, weg({}).url)]) })).join() === 'tonspur')

console.log('\nWer nichts bekommt:')
const alle = mit({ hand: handQuelle([check({})]), motnTon: new Set([motnTonSchluessel(1, weg({}).url)]) })
pruefe('abgeleitetes Ja (dubAbgeleitet) bekommt keinen Beleg', belegArtenVon(1, weg({ dubAbgeleitet: 'joyn-pauschal' }), alle).length === 0)
pruefe('Weg ohne dub: true bekommt keinen Beleg', belegArtenVon(1, weg({ dub: undefined }), alle).length === 0 && belegArtenVon(1, weg({ dub: false }), alle).length === 0)
pruefe('ohne jede Quelle: leer', belegArtenVon(1, weg({}), leer).length === 0)

console.log('\nkennzeichneBelege:')
const titel = [{ id: 1, streams: [weg({}), weg({ url: 'https://www.netflix.com/title/2', dubAbgeleitet: 'joyn-pauschal' }), weg({ platform: 'adn', url: 'https://animationdigitalnetwork.com/x' })] }] as unknown as Title[]
const n = kennzeichneBelege(titel, mit({ hand: handQuelle([check({})]) }))
pruefe('schreibt dubBeleg nur an Wege mit Beleg und zählt sie', n === 1 && titel[0]!.streams[0]!.dubBeleg === 'hand@2026-11-12' && titel[0]!.streams[1]!.dubBeleg === undefined && titel[0]!.streams[2]!.dubBeleg === undefined, titel[0]!.streams.map((s) => s.dubBeleg))
const veraltet = [{ id: 1, streams: [weg({ dubBeleg: 'hand@2020-01-01' })] }] as unknown as Title[]
kennzeichneBelege(veraltet, leer)
pruefe('ein früherer Beleg ohne Quelle wird entfernt (kein Überbleibsel)', veraltet[0]!.streams[0]!.dubBeleg === undefined)

console.log('\nVerdrahtung im Bau:')
const schreiben = readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8')
const aufruf = schreiben.indexOf('kennzeichneBelegeAusDateien(allTitles, motnTon)')
pruefe('13-schreiben ruft die Kennzeichnung auf (mit motnTon) und vor der Auslieferung', aufruf > 0 && aufruf < schreiben.indexOf('baueAuslieferung({'))

if (verletzt) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Belegart am Weg: Zusicherungen ok')
