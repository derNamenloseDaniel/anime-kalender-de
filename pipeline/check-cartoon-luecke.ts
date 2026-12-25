/**
 * Zusicherung zu `lib/cartoon-luecke.ts`: Die Stichprobe meldet eine Animationsserie, die bei uns in keiner Bestandsdatei steht und
 * keinen benannten Ausschlussgrund hat (Anlass 25.12.2026: „Miraculous Stellar Force“, TMDB 293357).
 */
import { LUECKEN_PROBEN, ausschlussGrund, findeLuecken, meldeLuecken, type Bekannt, type LueckenTreffer } from './lib/cartoon-luecke.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}`)
}

const HEUTE = '2026-12-25'
const miraculous: LueckenTreffer = { id: 293357, original_language: 'fr', first_air_date: '', name: 'Miraculous Stellar Force', original_name: 'Miraculous Stellar Force' }
const leer: Bekannt = { tmdbIds: new Set(), namen: new Set() }
const fehlt = (t: LueckenTreffer, angekuendigt: boolean, bekannt = leer): boolean => findeLuecken([t], angekuendigt, bekannt, HEUTE).fehlt.length === 1

console.log('Cartoon-Lücke:')
pruefe('293357 ohne Bestandseintrag wird gemeldet', fehlt(miraculous, true))
pruefe('Mit Eintrag im Cartoon-Bestand nicht mehr', !fehlt(miraculous, true, { tmdbIds: new Set([293357]), namen: new Set() }))
pruefe('Ein gleichnamiger Anime-Titel deckt den Treffer', !fehlt(miraculous, true, { tmdbIds: new Set(), namen: new Set(['miraculous stellar force']) }))
pruefe('Ein kyrillischer Name wird nicht durch einen leeren Schlüssel gedeckt', fehlt({ id: 1, original_language: 'ru', name: 'Смешарики', first_air_date: '2004-01-01' }, false, { tmdbIds: new Set(), namen: new Set(['']) }))
pruefe('Japanisch ist benannt ausgeschlossen', !fehlt({ id: 2, original_language: 'ja' }, false))
pruefe('In Deutschland verfügbar, alt und russisch: gemeldet', fehlt({ id: 3, original_language: 'ru', first_air_date: '1970-01-01' }, false))
pruefe('In Produktion mit altem Startdatum: benannt ausgeschlossen', !fehlt({ id: 4, original_language: 'en', first_air_date: '2010-01-01' }, true))
pruefe('In Produktion auf Hindi: benannt ausgeschlossen', !fehlt({ id: 5, original_language: 'hi' }, true))
pruefe('Die Stichprobe fragt ohne Sprach- und Jahresfilter', LUECKEN_PROBEN.every((p) => !/with_original_language|first_air_date/.test(p.basis)))
pruefe('Die Stichprobe fragt Verfügbares und in Produktion', LUECKEN_PROBEN.some((p) => p.basis.includes('watch_region=DE')) && LUECKEN_PROBEN.some((p) => p.basis.includes('with_status=2')))

console.log('Ausschlussgrund und Meldung:')
pruefe('Koreanisch heißt „Anime-Sprache“, auch bei Angekündigtem', ausschlussGrund({ id: 6, original_language: 'ko' }, true, HEUTE) === 'Anime-Sprache')
pruefe('Start am heutigen Tag gilt noch als angekündigt', ausschlussGrund({ id: 7, original_language: 'en', first_air_date: HEUTE }, true, HEUTE) === undefined)
pruefe('Start gestern: „schon gestartet“', ausschlussGrund({ id: 8, original_language: 'en', first_air_date: '2026-12-24' }, true, HEUTE) === 'schon gestartet, nicht in Deutschland')

type Seite = { results?: LueckenTreffer[]; total_pages?: number } | null
async function melde(antwort: (basis: string, seite: number) => Seite, bekannt = leer): Promise<{ zahl: number; log: string[]; warn: string[]; abfragen: number }> {
  const log: string[] = []
  const warn: string[] = []
  let abfragen = 0
  const zahl = await meldeLuecken(async (basis, seite) => (abfragen++, antwort(basis, seite)), bekannt, HEUTE, { log: (x) => void log.push(x), warn: (x) => void warn.push(x) })
  return { zahl, log, warn, abfragen }
}
const inProduktion = (basis: string): boolean => basis.includes('with_status=2')

const luecke = await melde((basis) => ({ results: inProduktion(basis) ? [miraculous, { id: 9, original_language: 'ja' }] : [], total_pages: 1 }))
pruefe('Eine Lücke wird gezählt und mit Name und TMDB-Nummer gewarnt', luecke.zahl === 1 && luecke.warn.length === 1 && luecke.warn[0]!.includes('Miraculous Stellar Force (TMDB 293357)'))
pruefe('Ausgeschlossene stehen mit Grund im Protokoll', luecke.log.length === 1 && luecke.log[0]!.includes('Anime-Sprache: 1'))
const gedeckt = await melde(() => ({ results: [miraculous], total_pages: 1 }), { tmdbIds: new Set([293357]), namen: new Set() })
pruefe('Alles gedeckt: „keine Lücke“, keine Warnung', gedeckt.zahl === 0 && gedeckt.warn.length === 0 && gedeckt.log.some((x) => x.includes('keine Lücke')))
const stumm = await melde(() => null)
pruefe('Ohne Antwort: Warnung „nicht geprüft“, nie „keine Lücke“', stumm.zahl === 0 && stumm.warn.length === 1 && stumm.warn[0]!.includes('2 Abfrage(n) ohne Antwort') && !stumm.log.some((x) => x.includes('keine Lücke')))
const alt: LueckenTreffer = { id: 10, original_language: 'en', first_air_date: '2010-01-01', name: 'Alt' }
const beide = await melde(() => ({ results: [alt], total_pages: 1 }))
pruefe('In einer Probe ausgeschlossen, in der anderen eine Lücke: zählt nur als Lücke', beide.zahl === 1 && beide.log.length === 0)
const seiten = await melde((basis, seite) => (inProduktion(basis) ? { results: [] } : { results: [{ ...miraculous, id: seite }], total_pages: 3 }))
pruefe('Alle Seiten einer Probe werden gelesen, nicht mehr', seiten.zahl === 3 && seiten.abfragen === 4)

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
if (verletzt) process.exit(1)
