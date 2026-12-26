/**
 * Zusicherungen zu `pipeline/bau/beleg-art.ts` (Daniel, 03.12.2026): welche Belege der Bau an einen belegten Weg schreibt.
 * Jede Quelle für sich, Vorrang, Wege ohne Beleg, abgeleitete Wege, Adress- und Anbieter-Schlüssel. Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import type { StreamLink, Title } from '../shared/types.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { motnTonSchluessel } from './lib/belegstaerke.ts'
import { ohneKanalSprache } from './lib/kanal-titel.ts'
import { verschmelze } from './lib/dub-confirmed.ts'
import { anderswoQuelle, artikelQuelle, belegArtenVon, handQuelle, katalogQuelle, kennzeichneBelege, meldungQuelle, netflixMessungQuelle, rohStaffelDeutschAm, videoQuelle, type MeldungsRegeln, type SeitenMeldung, type BelegQuellen } from './bau/beleg-art.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const check = (extra: Partial<DubCheck>): DubCheck => ({ anilistId: 1, platform: 'netflix', dub: true, checkedAt: '2026-11-12', ...extra }) as DubCheck
const weg = (extra: Partial<StreamLink>): StreamLink => ({ platform: 'netflix', url: 'https://www.netflix.com/title/80001305', dub: true, zugang: 'abo', ...extra }) as StreamLink
const leer: BelegQuellen = { hand: new Map(), artikel: new Map(), katalog: new Map(), video: new Map(), youtube: new Set(), adn: () => false, meldung: new Set(), motnTon: new Set(), netflixGemessen: () => false, netflixEigen: new Set(), anderswo: { beiAnbieter: new Set(), anAdresse: new Set() } }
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

/* Ein zitierter Artikel ist keine Handprüfung (Heidi 2225, RTL+, 24.12.2026). */
const mitArtikel = (belege: DubCheck[], extra: Partial<BelegQuellen> = {}): BelegQuellen => mit({ hand: handQuelle(belege), artikel: artikelQuelle(belege), ...extra })
const artikel = check({ nurArtikel: true, checkedAt: '2026-12-15' })
pruefe('Handbeleg nur aus einem Artikel: artikel@Datum, nie hand@', belegArtenVon(1, weg({}), mitArtikel([artikel])).join() === 'artikel@2026-12-15')
pruefe('eine Messung allein ist kein Artikel', belegArtenVon(1, weg({}), mitArtikel([check({})])).join() === 'hand@2026-11-12')
pruefe('ältere Messung geht vor dem jüngeren Artikel', belegArtenVon(1, weg({}), mitArtikel([artikel, check({ url: weg({}).url })])).join() === 'hand@2026-11-12,artikel@2026-12-15')
pruefe('der Artikel steht hinter jeder gelesenen Angabe', belegArtenVon(1, weg({}), mitArtikel([artikel], { motnTon: new Set([motnTonSchluessel(1, weg({}).url)]) })).join() === 'tonspur,artikel@2026-12-15')
pruefe('der Artikel geht vor dem Kennzeichen „Eigenproduktion“', belegArtenVon(1, weg({}), mitArtikel([artikel], { netflixEigen: new Set([1]) })).join() === 'artikel@2026-12-15')
pruefe('Artikel zu einer anderen Adresse trägt nicht', belegArtenVon(1, weg({}), mitArtikel([{ ...artikel, url: 'https://www.netflix.com/title/999' }])).length === 0)

/* Die ältere Zeile nennt eine zweite Quelle, die jüngere Kanal-Zeile keine (Touken Ranbu Hanamaru): verschmolzen bleibt der Beleg. */
const KANAL_URL = 'https://www.amazon.de/gp/video/detail/B0AAAAAAAA'
const kanalZeile = (extra: Partial<DubCheck>) => ohneKanalSprache(check({ platform: 'primevideo', url: KANAL_URL, note: 'ACHTUNG: Kanal-Titel', ...extra }))
const kanalWeg = weg({ platform: 'primevideo', url: KANAL_URL })
const belegt = kanalZeile({ checkedAt: '2026-09-15', zweiteQuelle: 'JustWatch: Ton de, ja' })
const nurKanal = kanalZeile({ checkedAt: '2026-11-26', kanalMessung: 'ja' })
pruefe('Kanal-Zeile nach einer Zeile mit zweiter Quelle: der Beleg bleibt', belegArtenVon(1, kanalWeg, mit({ hand: handQuelle([verschmelze(belegt, nurKanal)]) })).join() === 'hand@2026-11-26')
pruefe('nur Kanal-Zeilen ohne zweite Quelle: kein Beleg', belegArtenVon(1, kanalWeg, mit({ hand: handQuelle([verschmelze(nurKanal, nurKanal)]) })).length === 0)
pruefe('jüngere Kanal-Messung ohne Deutsch: kein Beleg trotz zweiter Quelle', handQuelle([check({ kanalOhneBeleg: true, zweiteQuelle: 'JustWatch', kanalMessung: 'nein' })]).size === 0)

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
const FILM = 'crunchyroll.com/detektiv-conan-movies/detektiv-conan-film-3'
const mitUndOhneDe = [[`https://www.${FILM}`, `https://www.${FILM.replace('.com/', '.com/de/')}`], [`https://www.${FILM.replace('.com/', '.com/de/')}`, `https://www.${FILM}`]] as const
for (const [imKatalog, amWeg] of mitUndOhneDe) {
  for (const seriesId of ['SER9', undefined]) {
    pruefe(`Katalog ${imKatalog.includes('/de/') ? 'mit' : 'ohne'} „/de/“, Weg umgekehrt, ${seriesId ? 'mit' : 'ohne'} Serienkennung: derselbe Beleg`, belegArtenVon(1, weg({ platform: 'crunchyroll', url: amWeg }), mit({ katalog: katalogQuelle([{ url: imKatalog, seriesId, geprueftAm: '2026-09-06', deutschImAngebot: true }]) })).join() === 'katalog@2026-09-06')
  }
}
pruefe('Katalog-Beleg auch über `seite`, wenn die Adresse eine andere ist', belegArtenVon(1, weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/watch/X', seite: `https://www.${FILM}` }), mit({ katalog: katalogQuelle([{ url: `https://www.${FILM}`, geprueftAm: '2026-09-06', deutschImAngebot: true }]) })).join() === 'katalog@2026-09-06')
pruefe('ein Weg ohne `seite` trifft keinen Katalog-Eintrag ohne Adresse', belegArtenVon(1, weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/watch/X' }), mit({ katalog: katalogQuelle([{ url: '', geprueftAm: '2026-09-06', deutschImAngebot: true }]) })).length === 0)
pruefe('ohne Serienkennung: Nein und Ja ohne Abrufdatum belegen nichts', katalogQuelle([{ url: `https://www.${FILM}`, geprueftAm: '2026-09-06', deutschImAngebot: false }, { url: `https://www.${FILM}`, deutschImAngebot: true }]).size === 0)
pruefe('älteres Ja einer Serie mit jüngerem Nein bleibt auch unter seiner Adresse ohne Eintrag', katalogQuelle([alt, neuNein]).size === 0)
/* Eine Fassung, die nur auf Deutsch vorliegt, hat keine `versions`: das Urteil sagt „nein“, die Rohstaffel nennt de-DE (Saber Rider, GQWH0M1EX). */
const roh = (audio: string[]) => ({ holtAm: '2026-09-17T13:13:33.025Z', seasons: { items: [{ audio_locale: 'ja-JP', audio_locales: ['ja-JP'] }, { audio_locale: audio[0], audio_locales: audio }] } })
pruefe('Rohstaffel mit de-DE: Abruftag, ohne de-DE oder ohne Staffeln keiner', rohStaffelDeutschAm(roh(['de-DE'])) === '2026-09-17' && rohStaffelDeutschAm(roh(['en-US'])) === undefined && rohStaffelDeutschAm({ holtAm: '2026-12-21', seasons: {} }) === undefined && rohStaffelDeutschAm(undefined) === undefined)
pruefe('Rohstaffel: de-DE nur in audio_locales oder nur in audio_locale zählt', rohStaffelDeutschAm(roh(['ja-JP', 'de-DE'])) === '2026-09-17' && rohStaffelDeutschAm({ holtAm: '2026-09-17', seasons: { items: [{ audio_locale: 'de-DE' }] } }) === '2026-09-17')
const gefragt: string[] = []
const fragt = (tag: string | undefined) => (id: string) => (gefragt.push(id), tag)
pruefe('Urteil „nein“, Rohstaffel deutsch: katalog@Abruftag der Rohantwort', belegArtenVon(1, cr, mit({ katalog: katalogQuelle([alt, neuNein], fragt('2026-11-24')) })).join() === 'katalog@2026-11-24' && gefragt.join() === 'GYK541EPR')
pruefe('Urteil „nein“, Rohstaffel ohne Deutsch: nichts', katalogQuelle([neuNein], fragt(undefined)).size === 0)
gefragt.length = 0
pruefe('Urteil „ja“ oder ohne Urteil (Fehler): die Rohantwort wird nicht gefragt', katalogQuelle([neuJa], fragt('2026-01-01')).get('serie:gyk541epr') === '2026-11-23' && katalogQuelle([{ ...neuJa, deutschImAngebot: undefined }], fragt('2026-01-01')).size === 0 && !gefragt.length)

console.log('\nCrunchyroll-Video:')
const VIDEO = 'https://www.crunchyroll.com/watch/G9DUEPQM4'
const film = (extra: Partial<Title> = {}) => [{ id: 1, episodes: 1, streams: [weg({ platform: 'crunchyroll', url: VIDEO })], ...extra }] as unknown as Title[]
const befund = { [VIDEO]: { herkunft: 'video', dub: true, geprueftAm: '2026-12-14' } }
const alsBeleg = (t: Title[], o: Parameters<typeof videoQuelle>[1]) => belegArtenVon(1, t[0]!.streams[0]!, mit({ video: videoQuelle(t, o) })).join()
pruefe('Film, dessen Video Deutsch führt: katalog@Prüfdatum', alsBeleg(film(), befund) === 'katalog@2026-12-14')
pruefe('Serie an einer Folgenadresse: kein Beleg (die Folge kann aus Staffel 1 sein)', alsBeleg(film({ episodes: 12 }), befund) === '')
pruefe('Video ohne Deutsch, andere Herkunft oder ohne Prüfdatum: kein Beleg', [{ dub: false }, { herkunft: 'katalog' }, { geprueftAm: undefined }].every((x) => alsBeleg(film(), { [VIDEO]: { ...befund[VIDEO], ...x } }) === ''))
pruefe('Video unter anderer Schreibweise (/de/, ohne www.): Beleg', alsBeleg(film({ streams: [weg({ platform: 'crunchyroll', url: 'http://crunchyroll.com/de/watch/G9DUEPQM4' })] }), befund) === 'katalog@2026-12-14')
pruefe('andere Schreibweise: der genaue Befund geht vor', alsBeleg(film(), { [VIDEO]: { ...befund[VIDEO]!, dub: false }, 'https://www.crunchyroll.com/de/watch/G9DUEPQM4': befund[VIDEO]! }) === '')
pruefe('andere Schreibweise mit Nein am selben Tag: das genaue Ja bleibt Beleg', alsBeleg(film(), { [VIDEO]: befund[VIDEO]!, 'https://www.crunchyroll.com/de/watch/G9DUEPQM4': { ...befund[VIDEO]!, dub: false } }) === alsBeleg(film(), befund))
pruefe('andere Schreibweise ohne Deutsch: kein Beleg', alsBeleg(film(), { 'https://www.crunchyroll.com/de/watch/G9DUEPQM4': { ...befund[VIDEO]!, dub: false } }) === '')

console.log('\nADN:')
const adnWeg = weg({ platform: 'adn', url: 'https://animationdigitalnetwork.com/de/video/655?s=1' })
pruefe('ADN führt die Folgen deutsch: adn (ohne Datum)', belegArtenVon(1, adnWeg, mit({ adn: (u) => u === adnWeg.url })).join() === 'adn')
pruefe('ADN-Archiv ohne Ja: nichts', belegArtenVon(1, adnWeg, mit({})).length === 0)
pruefe('das ADN-Archiv gilt nur für ADN-Wege', belegArtenVon(1, weg({}), mit({ adn: () => true })).length === 0)
pruefe('Handbeleg geht vor ADN-Archiv', belegArtenVon(1, adnWeg, mit({ adn: () => true, hand: handQuelle([check({ platform: 'adn' })]) }))[0] === 'hand@2026-11-12')

pruefe('Katalog gilt nur für Crunchyroll', belegArtenVon(1, weg({ url: 'https://www.crunchyroll.com/series/GYK541EPR/x' }), mit({ katalog })).length === 0)
pruefe('Handbeleg geht vor Katalog (Reihenfolge = Stärke)', belegArtenVon(1, { ...cr }, mit({ katalog, hand: handQuelle([check({ platform: 'crunchyroll' })]) })).join() === 'hand@2026-11-12,katalog@2026-11-23')

console.log('\nPrime-Meldung und Tonspur:')
const prime = weg({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0C93YWD34' })
/** `sprachen` je Folge; ohne weitere Regel belegt jedes „Deutsch“ und jede aufgerufene Adresse gilt. */
const eintrag = (sprachen: string[], extra: Partial<SeitenMeldung> = {}): SeitenMeldung => ({ titleId: 1, plattform: 'primevideo', folgen: [{ unsere: 1, sprachen }], ...extra })
const OFFEN: MeldungsRegeln = { deutsch: (_url, m) => m.folgen.some((f) => f.sprachen.includes('Deutsch') || f.sprachen.includes('de')), gilt: () => true }
const gemeldet = (meldungen: Record<string, SeitenMeldung>, regeln: Partial<MeldungsRegeln> = {}) => meldungQuelle(meldungen, { ...OFFEN, ...regeln })
const meldung = gemeldet({ 'https://www.amazon.de/dp/B0C93YWD34': eintrag(['Deutsch', '日本語'], { asin: 'B0C9FVVL4N' }) })
pruefe('Prime-Seite mit Deutsch in der Meldung: meldung', belegArtenVon(1, prime, mit({ meldung })).join() === 'meldung')
const nurAsin = gemeldet({ 'https://www.amazon.de/dp/B0AAAAAAAA': eintrag(['Deutsch'], { asin: 'B0BBBBBBBB' }) })
pruefe('Meldung trifft auch über die ASIN, wenn die Adresse eine andere ist', belegArtenVon(1, weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0BBBBBBBB' }), mit({ meldung: nurAsin })).join() === 'meldung')
pruefe('Meldung ohne Deutsch: nichts', belegArtenVon(1, prime, mit({ meldung: gemeldet({ 'https://www.amazon.de/dp/B0C93YWD34': eintrag(['日本語']) }) })).length === 0)
pruefe('Meldung gilt nur für den gemeldeten Anbieter', belegArtenVon(1, weg({ url: 'https://www.amazon.de/dp/B0C93YWD34' }), mit({ meldung })).length === 0)
const DISNEY = 'https://www.disneyplus.com/de-de/browse/entity-ac689bea'
const disney = (sprachen: string[]) => belegArtenVon(1, weg({ platform: 'disneyplus', url: DISNEY }), mit({ meldung: gemeldet({ [DISNEY]: eintrag(sprachen, { plattform: 'disneyplus' }) }) })).join()
pruefe('Disney+-Seite mit „de“ in der Meldung: meldung; ohne „de“ nichts', disney(['de', 'ja']) === 'meldung' && disney(['en', 'ja']) === '')
const AUFGERUFEN = 'https://www.amazon.de/dp/B0AAAAAAAA#1'
const gelesen = { [AUFGERUFEN]: eintrag(['Deutsch'], { seite: 'B0CCCCCCCC', asin: 'B0BBBBBBBB' }) }
const staffelSeite = weg({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0CCCCCCCC' })
pruefe('Meldung einer Sammelseite trifft die gelesene Staffelseite', belegArtenVon(1, staffelSeite, mit({ meldung: gemeldet(gelesen) })).join() === 'meldung')
const kerne = (regeln: Partial<MeldungsRegeln>) => [...gemeldet(gelesen, regeln)].join()
pruefe('gelesen wurde eine andere Seite: die aufgerufene Adresse zählt nicht, Seite und erste Folge schon', kerne({ gilt: (m, url) => m.seite !== 'B0CCCCCCCC' || url !== AUFGERUFEN }) === '1|primevideo|amazon:b0bbbbbbbb,1|primevideo|amazon:b0cccccccc', kerne({ gilt: () => false }))
pruefe('Prime-Kanal ohne zweite Quelle: keine der drei Adressen zählt', kerne({ deutsch: (url, m) => !(url === AUFGERUFEN && m.titleId === 1) }) === '', kerne({ deutsch: () => false }))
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

console.log('\nNetflix: gemessene Staffelliste (DD-30, 23.12.2026):')
const URTEILE = {
  '1|netflix|1': { urteil: 'deutsch', art: 'gemessen' },
  '2|netflix|6': { urteil: 'deutsch', art: 'gemessen' },
  '3|netflix|1': { urteil: 'deutsch', art: 'angenommen' },
  '4|netflix|1': { urteil: 'kein deutsch', art: 'gemessen' },
  '5|primevideo|1': { urteil: 'deutsch', art: 'gemessen' },
}
const SEITEN = {
  '11': { folgen: { '1': { ton: 'angenommen', b: 'dub' }, '2': { ton: 'gemessen', b: 'dub' } } },
  '12': { folgen: { '1': { ton: 'angenommen', b: 'dub' }, '2': { ton: 'gemessen', b: 'omu' } } },
}
const messung = netflixMessungQuelle(URTEILE, SEITEN)
const netflix = (nr: number) => `https://www.netflix.com/title/${nr}`
pruefe('gemessenes Urteil und gemessene Folge mit Deutsch an der Seite: meldung', [1, 2].every((id) => belegArtenVon(id, weg({ url: netflix(11) }), mit({ netflixGemessen: messung })).join() === 'meldung'))
pruefe('Adresse mit Sprachkürzel trifft ebenso', messung(1, 'https://www.netflix.com/de/title/11'))
pruefe('nur angenommenes oder verneinendes Urteil, oder keines für Netflix: nichts', [3, 4, 5, 9].every((id) => !messung(id, netflix(11))))
pruefe('Seite ohne gemessenes Deutsch oder unbekannte Seite: nichts', !messung(1, netflix(12)) && !messung(1, netflix(13)) && !messung(1, 'https://www.netflix.com/browse'))
pruefe('die Netflix-Messung gilt nur für Netflix-Wege', belegArtenVon(1, weg({ platform: 'primevideo', url: netflix(11) }), mit({ netflixGemessen: messung })).length === 0)

console.log('\nKein Beleg an dieser Seite:')
const amazon = (asin: string) => `https://www.amazon.de/dp/${asin}`
const primeWeg = weg({ platform: 'primevideo', url: amazon('B0HIER0000') })
const woanders = anderswoQuelle([check({ platform: 'primevideo', url: amazon('B0ANDERS00') }), check({ anilistId: 6, platform: 'primevideo', dub: false, url: amazon('B0ANDERS06') })], new Set(['7|primevideo']))
const nurAnderswo = mit({ anderswo: woanders })
pruefe('Handbeleg an anderer Seite desselben Anbieters: anderswo', belegArtenVon(1, primeWeg, nurAnderswo).join() === 'anderswo')
pruefe('nur ein Urteil für Titel und Anbieter: anderswo', belegArtenVon(7, primeWeg, nurAnderswo).join() === 'anderswo')
pruefe('nur ein Nein an anderer Seite, fremder Titel oder Anbieter: nichts', [belegArtenVon(6, primeWeg, nurAnderswo), belegArtenVon(8, primeWeg, nurAnderswo), belegArtenVon(1, weg({}), nurAnderswo)].every((a) => a.length === 0))
pruefe('steht zu dieser Adresse schon ein Handbeleg (auch ein nicht zählender), heißt es nicht „anderswo“', belegArtenVon(1, weg({ platform: 'primevideo', url: amazon('B0ANDERS00') }), nurAnderswo).length === 0)
pruefe('auch die Seitenadresse zählt als diese Seite', belegArtenVon(1, { ...primeWeg, seite: amazon('B0ANDERS00') }, nurAnderswo).length === 0)
const eigen = mit({ netflixEigen: new Set([1, 2]), anderswo: anderswoQuelle([check({ url: netflix(99) })], new Set()) })
pruefe('Netflix-Eigenproduktion mit Synchro, an der Seite nichts: netflix-eigen (vor anderswo)', [1, 2].every((id) => belegArtenVon(id, weg({}), eigen).join() === 'netflix-eigen'))
pruefe('netflix-eigen gilt nur für Netflix-Wege und eigene Titel', belegArtenVon(1, primeWeg, eigen).length === 0 && belegArtenVon(3, weg({}), eigen).length === 0)
pruefe('ein Beleg schlägt jedes Kennzeichen', belegArtenVon(1, weg({}), { ...eigen, hand: handQuelle([check({})]) }).join() === 'hand@2026-11-12')
pruefe('abgeleitet oder ohne Ja: auch kein Kennzeichen', belegArtenVon(1, weg({ dubAbgeleitet: 'joyn-pauschal' }), eigen).length === 0 && belegArtenVon(1, weg({ dub: undefined }), eigen).length === 0)
const gemischt = [{ id: 1, streams: [weg({}), { ...primeWeg }] }] as unknown as Title[]
const belege = kennzeichneBelege(gemischt, mit({ netflixEigen: new Set([1]), anderswo: woanders }))
pruefe('Kennzeichen steht am Weg, zählt aber nicht als Beleg', belege === 0 && gemischt[0]!.streams[0]!.dubBeleg === 'netflix-eigen' && gemischt[0]!.streams[1]!.dubBeleg === 'anderswo', [belege, gemischt[0]!.streams.map((s) => s.dubBeleg)])

console.log('\nVerdrahtung im Bau:')
const schreiben = readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8')
const aufruf = schreiben.indexOf('kennzeichneBelegeAusDateien(allTitles, motnTon, releases)')
pruefe('13-schreiben ruft die Kennzeichnung auf (mit motnTon) und vor der Auslieferung', aufruf > 0 && aufruf < schreiben.indexOf('baueAuslieferung({'))

if (verletzt) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Belegart am Weg: Zusicherungen ok')
