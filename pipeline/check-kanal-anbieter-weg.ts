/**
 * Zusicherungen: `anbieterWegMitJa` und `anbieterBelegtKanal` (`shared/kanal-anbieter.ts`) entscheiden, ob ein Prime-Kanal-Weg das Deutsch
 * seines Anbieters (Crunchyroll, ADN) erbt; Bau (`kanalErbtVomAnbieter`) und Anzeige (`chips-regeln.ts`) lesen dieselbe Entscheidung.
 * Soll-Werte sind eigene Literale. Läuft in `check:logic`.
 */
import type { StreamLink } from '../shared/types.ts'
import { anbieterBelegtKanal, anbieterWegMitJa } from '../shared/kanal-anbieter.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  faelle++
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const weg = (platform: StreamLink['platform'], url: string, rest: Partial<StreamLink> = {}): StreamLink => ({ platform, url, ...rest })

const CR_JA = weg('crunchyroll', 'https://www.crunchyroll.com/series/A', { dub: true })
const ADN_JA = weg('adn', 'https://animationdigitalnetwork.com/video/B', { dub: true })
const CR_NEIN = weg('crunchyroll', 'https://www.crunchyroll.com/series/C', { dub: false })
const ADN_OHNE = weg('adn', 'https://animationdigitalnetwork.com/video/D')
const NETFLIX_JA = weg('netflix', 'https://www.netflix.com/title/1', { dub: true })

const PRIME_CR = weg('primevideo', 'https://www.amazon.de/gp/video/detail/X1', { kanal: 'Crunchyroll' })
const PRIME_ADN = weg('primevideo', 'https://www.amazon.de/gp/video/detail/X2', { kanal: 'ADN' })
const PRIME_ANIVERSE = weg('primevideo', 'https://www.amazon.de/gp/video/detail/X3', { kanal: 'Aniverse' })
const PRIME_PLAIN = weg('primevideo', 'https://www.amazon.de/gp/video/detail/X4')

// --- anbieterWegMitJa: der passende Anbieter-Weg, nie ein fremder
pruefe('Crunchyroll-Kanal findet den Crunchyroll-Weg', anbieterWegMitJa(PRIME_CR, [ADN_JA, CR_JA]) === CR_JA)
pruefe('ADN-Kanal findet den ADN-Weg, nicht den Crunchyroll-Weg', anbieterWegMitJa(PRIME_ADN, [CR_JA, ADN_JA]) === ADN_JA)
pruefe('Kanalname klein/groß egal', anbieterWegMitJa(weg('primevideo', 'u', { kanal: 'CRUNCHYROLL' }), [CR_JA]) === CR_JA)
pruefe('fremder Anbieter mit Ja vererbt nicht', anbieterWegMitJa(PRIME_CR, [ADN_JA, NETFLIX_JA]) === undefined)
pruefe('Anbieter ohne Ja (dub false) vererbt nicht', anbieterWegMitJa(PRIME_CR, [CR_NEIN]) === undefined)
pruefe('Anbieter ohne Angabe vererbt nicht', anbieterWegMitJa(PRIME_ADN, [ADN_OHNE]) === undefined)
pruefe('Kanal ohne Anbieter-Eintrag (Aniverse) vererbt nicht', anbieterWegMitJa(PRIME_ANIVERSE, [CR_JA, ADN_JA]) === undefined)
pruefe('Prime-Weg ohne Kanal vererbt nicht', anbieterWegMitJa(PRIME_PLAIN, [CR_JA, ADN_JA]) === undefined)
pruefe('leere Streamliste', anbieterWegMitJa(PRIME_CR, []) === undefined)
pruefe('Nicht-Prime-Weg mit Kanalfeld erbt nicht', anbieterWegMitJa(weg('netflix', 'u', { kanal: 'Crunchyroll' }), [CR_JA]) === undefined)
const CR_ENTFERNT = weg('crunchyroll', 'https://www.crunchyroll.com/series/E', { dub: true, entferntAm: '2026-11-01' })
pruefe('entfernter Anbieter-Weg zählt nicht', anbieterWegMitJa(PRIME_CR, [CR_ENTFERNT]) === undefined)
pruefe('entfernter Weg wird übersprungen, der zweite gilt', anbieterWegMitJa(PRIME_CR, [CR_ENTFERNT, CR_JA]) === CR_JA)
const CR_ABGELEITET = weg('crunchyroll', 'https://www.crunchyroll.com/series/F', { dub: true, dubAbgeleitet: 'kanal-erbt' })
pruefe('abgeleiteter Weg mit Ja zählt für anbieterWegMitJa', anbieterWegMitJa(PRIME_CR, [CR_ABGELEITET]) === CR_ABGELEITET)
const ADN_HINT = weg('adn', 'https://animationdigitalnetwork.com/video/G', { dub: true, dubHintOnly: true })
pruefe('Nur-Hinweis-Weg mit Ja zählt für anbieterWegMitJa', anbieterWegMitJa(PRIME_ADN, [ADN_HINT]) === ADN_HINT)

// --- anbieterBelegtKanal: nur ein selbst belegtes Ja trägt
pruefe('belegt: Crunchyroll-Kanal, Crunchyroll mit Ja', anbieterBelegtKanal(PRIME_CR, [CR_JA]) === true)
pruefe('belegt: ADN-Kanal, ADN mit Ja', anbieterBelegtKanal(PRIME_ADN, [ADN_JA]) === true)
pruefe('fremder Anbieter mit Ja belegt nicht (CR-Kanal, ADN-Ja)', anbieterBelegtKanal(PRIME_CR, [ADN_JA, NETFLIX_JA]) === false)
pruefe('fremder Anbieter mit Ja belegt nicht (ADN-Kanal, CR-Ja)', anbieterBelegtKanal(PRIME_ADN, [CR_JA]) === false)
pruefe('Anbieter mit dub false belegt nicht', anbieterBelegtKanal(PRIME_CR, [CR_NEIN]) === false)
pruefe('Anbieter ohne dub-Angabe belegt nicht', anbieterBelegtKanal(PRIME_ADN, [ADN_OHNE]) === false)
pruefe('Aniverse (kein Eintrag) belegt nicht', anbieterBelegtKanal(PRIME_ANIVERSE, [CR_JA, ADN_JA]) === false)
pruefe('Prime ohne Kanal belegt nicht', anbieterBelegtKanal(PRIME_PLAIN, [CR_JA, ADN_JA]) === false)
pruefe('leere Streamliste belegt nicht', anbieterBelegtKanal(PRIME_CR, []) === false)
pruefe('Nicht-Prime mit Kanalfeld belegt nicht', anbieterBelegtKanal({ platform: 'netflix', kanal: 'Crunchyroll' }, [CR_JA]) === false)
pruefe('Teil-Weg ohne Plattform belegt nicht', anbieterBelegtKanal({ kanal: 'Crunchyroll' }, [CR_JA]) === false)
pruefe('Kanalname klein/groß egal (belegt)', anbieterBelegtKanal({ platform: 'primevideo', kanal: 'Adn' }, [ADN_JA]) === true)
pruefe('abgeleitetes Ja belegt nicht', anbieterBelegtKanal(PRIME_CR, [CR_ABGELEITET]) === false)
pruefe('Nur-Hinweis-Ja belegt nicht', anbieterBelegtKanal(PRIME_ADN, [ADN_HINT]) === false)
pruefe('entferntes Ja belegt nicht', anbieterBelegtKanal(PRIME_CR, [CR_ENTFERNT]) === false)
pruefe('abgeleiteter Weg zuerst, belegter danach: belegt', anbieterBelegtKanal(PRIME_CR, [CR_ABGELEITET, CR_ENTFERNT, CR_JA]) === true)
pruefe('Prime-Kanal-Weg selbst belegt sich nicht', anbieterBelegtKanal(PRIME_CR, [{ ...PRIME_CR, dub: true }]) === false)

if (fehler > 0) {
  console.error(`${fehler} von ${faelle} Fällen rot`)
  process.exit(1)
}
console.log(`check-kanal-anbieter-weg: ${faelle} Fälle grün`)
