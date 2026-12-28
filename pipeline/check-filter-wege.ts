/**
 * Zusicherungen zum Weg-Filter (`web/src/lib/wege-filter.ts`, Filterkonzept 22.11.2026): Ausschluss und Einschluss entscheiden
 * über **Wege** (Release, Stream, Stream-Link), nicht über den Titel. Fixtures statt Bestand (`check:logic` liest kein `public/data`);
 * die Erwartungen stammen aus dem Umsetzungsplan (Yaiba bei „Disc aus", Netflix + Disc → 0, Crunchyroll + Film bleibt).
 * Mutationsprobe: Rückbau auf `releases.some` im Ausschluss muss die Yaiba-Zeilen rot machen. Aufruf: `npm run check:logic`.
 */
import type { Release, Title } from '../shared/types.ts'
import { EMPTY_FILTERS, emptyLists, filterTitles, type FilterState } from '../web/src/lib/filters.ts'
import { kartenPlattform } from '../web/src/lib/karten-plattform.ts'
import { bestehendeWege, istDiscWeg, wegeVon } from '../web/src/lib/wege-filter.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-11-22'
let nr = 0
const titel = (teil: Partial<Title> = {}): Title =>
  ({ id: ++nr, titleDe: `T${nr}`, genres: [], keywords: [], streams: [], dubConfidence: 'high', format: 'TV', ...teil }) as unknown as Title
const release = (t: Title, platform: string, releaseType: string, year = 2026): Release =>
  ({ slug: `${t.id}-${platform}-${releaseType}-${year}`, titleId: t.id, name: `T${t.id}`, platform, releaseType, year, schedule: { firstEpisodeDate: `${year}-01-01` } }) as unknown as Release
const stream = (platform: string, zugang?: string) => ({ platform, url: 'https://www.youtube.com/watch?v=x', zugang }) as never
const link = (name: string) => ({ name, url: 'https://example.org', kind: 'stream' }) as never
const kauf = (name: string) => ({ name, url: 'https://example.org', kind: 'buy' }) as never

function bleibt(t: Title, rs: Release[], f: FilterState): boolean {
  const data = { releasesByTitle: new Map([[t.id, rs]]) } as never
  return filterTitles([t], data, f, HEUTE, new Set()).length === 1
}
const aus = (k: keyof FilterState['excluded'], v: unknown[]): FilterState => ({ ...EMPTY_FILTERS, excluded: { ...emptyLists(), [k]: v } })
const ein = (teil: Partial<FilterState>): FilterState => ({ ...EMPTY_FILTERS, ...teil })

console.log('\nAusschluss entscheidet über Wege:')
const yaiba = titel({ streams: [stream('joyn')] })
const yaibaR = [release(yaiba, 'disc', 'disc', 2024), release(yaiba, 'disc', 'disc', 2025), release(yaiba, 'joyn', 'weekly'), release(yaiba, 'tv', 'weekly')]
pruefe('Yaiba (Disc ×2, Joyn, TV, Stream) bleibt bei „Disc aus"', bleibt(yaiba, yaibaR, aus('releaseTypes', ['disc'])))
pruefe('… und bei „Disc als Plattform aus"', bleibt(yaiba, yaibaR, aus('platforms', ['disc'])))
const nurDisc = titel()
pruefe('Titel nur auf Disc fällt bei „Disc aus" weg', !bleibt(nurDisc, [release(nurDisc, 'disc', 'disc')], aus('releaseTypes', ['disc'])))
const discMitLink = titel({ watchLinks: [link('Apple TV')] })
pruefe('Nur Disc, aber ein Stream-Link: bleibt (Rettungsweg)', bleibt(discMitLink, [release(discMitLink, 'disc', 'disc')], aus('releaseTypes', ['disc'])))
const discMitKauf = titel({ watchLinks: [kauf('Amazon')] })
pruefe('Nur Disc und ein Kauflink: fällt weg (Kauf ist kein Weg)', !bleibt(discMitKauf, [release(discMitKauf, 'disc', 'disc')], aus('releaseTypes', ['disc'])))
const ohneWeg = titel()
pruefe('Titel ohne jeden Weg bleibt bei Ausschlüssen', bleibt(ohneWeg, [], aus('releaseTypes', ['disc'])) && bleibt(ohneWeg, [], aus('platforms', ['netflix'])))
const discPlattformFilm = titel()
pruefe('Release mit Plattform disc, Art movie: zählt als Disc-Weg', istDiscWeg(wegeVon(discPlattformFilm, [release(discPlattformFilm, 'disc', 'movie')], HEUTE)[0]!))
const prime = titel({ streams: [stream('primevideo'), stream('crunchyroll')] })
pruefe('Prime + Crunchyroll: „Prime aus" lässt ihn über Crunchyroll stehen', bleibt(prime, [], aus('platforms', ['primevideo'])))
const nurPrime = titel({ streams: [stream('primevideo')] })
pruefe('Nur Prime: „Prime aus" nimmt ihn heraus', !bleibt(nurPrime, [], aus('platforms', ['primevideo'])))
const filmWerk = titel({ format: 'MOVIE', streams: [stream('crunchyroll')] })
pruefe('Film-Werk fällt bei „Film aus" weg, auch ohne Movie-Release', !bleibt(filmWerk, [], aus('releaseTypes', ['movie'])))
pruefe('Die bestehenden Wege der Karte: Yaiba ohne Disc', bestehendeWege(wegeVon(yaiba, yaibaR, HEUTE), aus('releaseTypes', ['disc']).excluded).map((w) => w.plattform).sort().join() === 'joyn,joyn,tv')
pruefe('Kachel: Yaiba zeigt bei „Disc aus" Joyn, sonst die erste Plattform (Disc)', kartenPlattform(yaiba, yaibaR, aus('releaseTypes', ['disc']).excluded) === 'joyn' && kartenPlattform(yaiba, yaibaR, emptyLists()) === 'disc')
const deutsch = (platform: string) => ({ platform, dub: true }) as never
const untertitel = (platform: string) => ({ platform, dub: false }) as never
const kachel = (streams: never[], arten: [string, string][], x = emptyLists()) => {
  const t = titel({ streams })
  return kartenPlattform(t, arten.map(([p, a]) => release(t, p, a)), x)
}
const discTermin: [string, string][] = [['disc', 'disc']]
pruefe('Kachel: Disc-Termin und deutscher Stream → der Stream (DD-40), nicht der mit Untertiteln davor', kachel([untertitel('crunchyroll'), deutsch('netflix'), deutsch('adn')], discTermin) === 'netflix')
pruefe('… ebenso bei TV- und Kino-Termin', kachel([deutsch('joyn')], [['tv', 'weekly']]) === 'joyn' && kachel([deutsch('netflix')], [['kino', 'movie']]) === 'netflix')
pruefe('… ebenso bei einer Disc, die ein Streaming-Anbieter herausgibt', kachel([deutsch('netflix')], [['crunchyroll', 'disc']]) === 'netflix')
pruefe('Kachel: Stream nur mit Untertiteln oder ungeprüft → die Disc bleibt', kachel([untertitel('crunchyroll'), stream('adn')], discTermin) === 'disc')
pruefe('Kachel: Streaming-Termin zuerst → er gilt, auch neben einem anderen deutschen Stream', kachel([deutsch('netflix')], [['crunchyroll', 'weekly'], ['disc', 'disc']]) === 'crunchyroll')
pruefe('Kachel: deutscher Stream ausgeschlossen → der nächste deutsche, sonst die Disc', kachel([deutsch('netflix'), deutsch('adn')], discTermin, aus('platforms', ['netflix']).excluded) === 'adn' && kachel([deutsch('netflix')], discTermin, aus('platforms', ['netflix']).excluded) === 'disc')
pruefe('Kachel ohne Termin: deutscher Stream vor dem mit Untertiteln, sonst der erste, sonst nichts', kachel([untertitel('crunchyroll'), deutsch('rtlplus')], []) === 'rtlplus' && kachel([untertitel('crunchyroll'), untertitel('adn')], []) === 'crunchyroll' && kachel([], []) === undefined)
const anbieter = titel({ streams: [stream('joyn')], watchLinks: [link('maxdome')] })
pruefe('Anbieter „maxdome" aus: Titel mit Joyn-Stream bleibt', bleibt(anbieter, [], aus('providers', ['maxdome'])))

console.log('\nEinschluss auf demselben Weg:')
const netflixDisc = titel({ streams: [stream('netflix')] })
const netflixDiscR = [release(netflixDisc, 'netflix', 'batch'), release(netflixDisc, 'disc', 'disc')]
pruefe('Netflix + Disc: zwei verschiedene Wege → kein Treffer', !bleibt(netflixDisc, netflixDiscR, ein({ platforms: ['netflix'], releaseTypes: ['disc'] })))
pruefe('… auch mit „UND" bei Art', !bleibt(netflixDisc, netflixDiscR, ein({ platforms: ['netflix'], releaseTypes: ['disc'], modus: { releaseTypes: 'und' } })))
pruefe('Netflix allein und Disc allein treffen weiter', bleibt(netflixDisc, netflixDiscR, ein({ platforms: ['netflix'] })) && bleibt(netflixDisc, netflixDiscR, ein({ releaseTypes: ['disc'] })))
const netflixBatch = titel()
pruefe('Netflix + Sammelveröffentlichung auf einem Weg trifft', bleibt(netflixBatch, [release(netflixBatch, 'netflix', 'batch')], ein({ platforms: ['netflix'], releaseTypes: ['batch'] })))
pruefe('Crunchyroll + Film: Stream auf einem Film-Werk trifft', bleibt(filmWerk, [], ein({ platforms: ['crunchyroll'], releaseTypes: ['movie'] })))
const beide = titel({ streams: [stream('netflix'), stream('primevideo')] })
pruefe('Netflix UND Prime: verschiedene Wege genügen', bleibt(beide, [], ein({ platforms: ['netflix', 'primevideo'], modus: { platforms: 'und' } })))
pruefe('Netflix UND Prime: nur Netflix genügt nicht', !bleibt(netflixDisc, [], ein({ platforms: ['netflix', 'primevideo'], modus: { platforms: 'und' } })))
pruefe('Netflix ODER Prime: einer genügt', bleibt(netflixDisc, [], ein({ platforms: ['netflix', 'primevideo'] })))
const frei = titel({ streams: [stream('youtube', 'kostenlos'), stream('netflix')] })
pruefe('kostenlos + YouTube trifft', bleibt(frei, [], ein({ kostenlosOnly: true, platforms: ['youtube'] })))
pruefe('kostenlos + Netflix: der Netflix-Weg ist nicht kostenlos', !bleibt(frei, [], ein({ kostenlosOnly: true, platforms: ['netflix'] })))
pruefe('kostenlos allein trifft', bleibt(frei, [], ein({ kostenlosOnly: true })))
const jahre = titel({ streams: [stream('netflix')] })
const jahreR = [release(jahre, 'netflix', 'batch', 2024), release(jahre, 'primevideo', 'batch', 2026)]
pruefe('Netflix + 2026: Netflix kam 2024, Prime 2026 → kein Treffer', !bleibt(jahre, jahreR, ein({ platforms: ['netflix'], years: [2026] })))
pruefe('Prime + 2026 trifft', bleibt(jahre, jahreR, ein({ platforms: ['primevideo'], years: [2026] })))
pruefe('Netflix + Disc ausgeschlossen: Ausschluss gilt für die Kandidaten', !bleibt(netflixDisc, netflixDiscR, { ...ein({ platforms: ['netflix'] }), excluded: { ...emptyLists(), platforms: ['netflix'] } }))
const ohneRelease = titel({ jpYear: 2026 })
pruefe('Jahr ohne Release: jpYear gilt (wie vorher)', bleibt(ohneRelease, [], ein({ years: [2026] })) && !bleibt(ohneRelease, [], ein({ years: [2025] })))

console.log('\nDisc-Erstausgabe ist ein Disc-Weg (F156, 23.11.2026):')
const erst = (publisher?: string) => ({ von: '2021-06-26', ...(publisher ? { publisher } : {}) })
const bandDerGeschwister = titel({ deErstausgabe: erst('peppermint anime GmbH') })
pruefe('Nur Erstausgabe (peppermint): fällt bei „Disc aus" weg', !bleibt(bandDerGeschwister, [], aus('releaseTypes', ['disc'])))
pruefe('… und bleibt bei „nur Disc" (Einschluss) sichtbar', bleibt(bandDerGeschwister, [], ein({ releaseTypes: ['disc'] })))
pruefe('… als Plattform disc aus: ebenfalls weg', !bleibt(bandDerGeschwister, [], aus('platforms', ['disc'])))
const yaibaErst = titel({ streams: [stream('joyn')], deErstausgabe: erst('Kazé Deutschland') })
pruefe('Stream und Erstausgabe: bleibt bei „Disc aus" (Yaiba-Fall)', bleibt(yaibaErst, [], aus('releaseTypes', ['disc'])))
const netflixErst = titel({ deErstausgabe: erst('Netflix, Inc.') })
pruefe('Erstausgabe bei Netflix als Verlag: kein Weg, bleibt bei „Disc aus"', bleibt(netflixErst, [], aus('releaseTypes', ['disc'])) && wegeVon(netflixErst, [], HEUTE)[0]!.quelle === 'titel')
const crErst = titel({ deErstausgabe: erst('Crunchyroll') })
pruefe('Erstausgabe bei Crunchyroll: kein Weg', wegeVon(crErst, [], HEUTE)[0]!.quelle === 'titel')
const ohneVerlag = titel({ deErstausgabe: erst() })
pruefe('Erstausgabe ohne Verlag: kein Weg', wegeVon(ohneVerlag, [], HEUTE)[0]!.quelle === 'titel')
const mitDisc = titel({ deErstausgabe: erst('KSM Anime') })
pruefe('Erstausgabe neben einem Disc-Release: nur ein Disc-Weg', wegeVon(mitDisc, [release(mitDisc, 'disc', 'disc')], HEUTE).filter(istDiscWeg).length === 1)

console.log('\nWege ohne Release hängen am Stichtag und an den Releases (Zwischenspeicher je Titel, N-626):')
const jahrTitel = titel({ jpYear: 2026 })
const statusVon = (t: Title, rs: Release[], heute: string) => wegeVon(t, rs, heute).map((w) => `${w.quelle}:${w.status}:${w.jahr}`).join()
pruefe('Ohne Release, Stichtag 2026-11-22: Platzhalter-Weg „unbekannt", Jahr 2026', statusVon(jahrTitel, [], HEUTE) === 'titel:unbekannt:2026')
pruefe('Derselbe Titel, späterer Stichtag 2029-01-01: „erschienen" (kein veralteter Stand)', statusVon(jahrTitel, [], '2029-01-01') === 'titel:erschienen:2026')
pruefe('… und zurück auf den frühen Stichtag: wieder „unbekannt"', statusVon(jahrTitel, [], HEUTE) === 'titel:unbekannt:2026')
const spaeterR = [release(jahrTitel, 'disc', 'disc', 2026)]
pruefe('Danach mit einem Release: der Release-Weg ersetzt den Platzhalter', statusVon(jahrTitel, spaeterR, HEUTE) === 'release:abgeschlossen:2026')
pruefe('… und wieder ohne Release: Platzhalter', statusVon(jahrTitel, [], HEUTE) === 'titel:unbekannt:2026')
pruefe('Zwei Titel ohne Release teilen keinen Zwischenspeicher (anderes Jahr)', statusVon(titel({ jpYear: 2027 }), [], HEUTE) === 'titel:unbekannt:2027' && statusVon(jahrTitel, [], HEUTE) === 'titel:unbekannt:2026')
pruefe('Ohne Release rechnet ein Titel nicht neu: zwei leere Felder geben dieselbe Antwort', wegeVon(jahrTitel, [], HEUTE) === wegeVon(jahrTitel, [], HEUTE))
pruefe('Mit Release bleibt der Zwischenspeicher an das Feld gebunden (anderes Feld, neue Antwort)', wegeVon(jahrTitel, [...spaeterR], HEUTE) !== wegeVon(jahrTitel, [...spaeterR], HEUTE))

if (verletzt) {
  console.error(`\ncheck-filter-wege: ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\ncheck-filter-wege: alle Zusicherungen grün')
