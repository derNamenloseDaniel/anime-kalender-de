/**
 * Zusicherung zu `lib/cartoon-luecke.ts`: Die Stichprobe meldet eine Animationsserie, die bei uns in keiner Bestandsdatei steht und
 * keinen benannten Ausschlussgrund hat (Anlass 25.12.2026: „Miraculous Stellar Force“, TMDB 293357).
 */
import { LUECKEN_PROBEN, findeLuecken, type Bekannt, type LueckenTreffer } from './lib/cartoon-luecke.ts'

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
pruefe('Mit Eintrag in data/cartoons.json nicht mehr', !fehlt(miraculous, true, { tmdbIds: new Set([293357]), namen: new Set() }))
pruefe('Ein gleichnamiger Anime-Titel deckt den Treffer', !fehlt(miraculous, true, { tmdbIds: new Set(), namen: new Set(['miraculous stellar force']) }))
pruefe('Ein kyrillischer Name wird nicht durch einen leeren Schlüssel gedeckt', fehlt({ id: 1, original_language: 'ru', name: 'Смешарики', first_air_date: '2004-01-01' }, false, { tmdbIds: new Set(), namen: new Set(['']) }))
pruefe('Japanisch ist benannt ausgeschlossen', !fehlt({ id: 2, original_language: 'ja' }, false))
pruefe('In Deutschland verfügbar, alt und russisch: gemeldet', fehlt({ id: 3, original_language: 'ru', first_air_date: '1970-01-01' }, false))
pruefe('In Produktion mit altem Startdatum: benannt ausgeschlossen', !fehlt({ id: 4, original_language: 'en', first_air_date: '2010-01-01' }, true))
pruefe('In Produktion auf Hindi: benannt ausgeschlossen', !fehlt({ id: 5, original_language: 'hi' }, true))
pruefe('Die Stichprobe fragt ohne Sprach- und Jahresfilter', LUECKEN_PROBEN.every((p) => !/with_original_language|first_air_date/.test(p.basis)))
pruefe('Die Stichprobe fragt Verfügbares und in Produktion', LUECKEN_PROBEN.some((p) => p.basis.includes('watch_region=DE')) && LUECKEN_PROBEN.some((p) => p.basis.includes('with_status=2')))

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
if (verletzt) process.exit(1)
