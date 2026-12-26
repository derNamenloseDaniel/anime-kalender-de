/**
 * Zusicherung: **`belegeZurAdresse` findet dieselben Belege wie der Vergleich mit jedem einzelnen** (`adressGleich`): in Listenreihenfolge,
 * nur dieser Anbieter, `dp` und `gp/video/detail` gleich, Belege ohne Adresse nie. Dazu die beiden Riegel der Prime-Phase, die darüber
 * laufen. Läuft in `check:logic`.
 */
import type { DubCheck } from './lib/dub-confirmed.ts'
import { belegeZurAdresse } from './lib/belege-je-adresse.ts'
import { adresseFremdBelegt } from './lib/prime-meldung-riegel.ts'

const dp = (asin: string) => `https://www.amazon.de/dp/${asin}`
const gp = (asin: string) => `https://www.amazon.de/gp/video/detail/${asin}`
const beleg = (anilistId: number, platform: string, url?: string): DubCheck => ({ anilistId, platform, ...(url === undefined ? {} : { url }), dub: true, checkedAt: '2026-12-01' }) as DubCheck

const fehler: string[] = []
let faelle = 0
function erwarte(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const liste = [
  beleg(900501, 'primevideo', dp('B0SEITEAAA')),
  beleg(900502, 'primevideo'),
  beleg(900503, 'primevideo', gp('B0SEITEBBB')),
  beleg(900504, 'netflix', dp('B0SEITEAAA')),
  beleg(900505, 'primevideo', `${gp('B0SEITEAAA')}?ref=x`),
  beleg(900506, 'primevideo', ''),
]
const ids = (plattform: string, adresse: string | null | undefined, checks = liste) => belegeZurAdresse(checks, plattform, adresse).map((c) => c.anilistId)

erwarte('beide Schreibweisen der Seite, in Listenreihenfolge', ids('primevideo', dp('B0SEITEAAA')), [900501, 900505])
erwarte('zweite Frage an dieselbe Liste: gleiche Antwort', ids('primevideo', gp('B0SEITEAAA')), [900501, 900505])
erwarte('das Verzeichnis entsteht einmal je Liste', belegeZurAdresse(liste, 'primevideo', dp('B0SEITEAAA')) === belegeZurAdresse(liste, 'primevideo', gp('B0SEITEAAA')), true)
erwarte('andere Seite', ids('primevideo', dp('B0SEITEBBB')), [900503])
erwarte('anderer Anbieter unter derselben Adresse', ids('netflix', dp('B0SEITEAAA')), [900504])
erwarte('unbekannte Seite', ids('primevideo', dp('B0SEITECCC')), [])
erwarte('ohne Adresse findet nichts, auch keinen Beleg ohne Adresse', [ids('primevideo', null), ids('primevideo', undefined), ids('primevideo', '')], [[], [], []])
erwarte('eine andere Liste hat ihr eigenes Verzeichnis', ids('primevideo', dp('B0SEITEAAA'), [beleg(900507, 'primevideo', dp('B0SEITEAAA'))]), [900507])

erwarte('fremd belegt: ein anderer Titel führt die Seite', adresseFremdBelegt(liste, 900503, 'primevideo', dp('B0SEITEAAA')), true)
erwarte('fremd belegt: der eigene Titel zuerst, ein fremder danach', adresseFremdBelegt(liste, 900501, 'primevideo', dp('B0SEITEAAA')), true)
erwarte('nur der eigene Titel führt die Seite: nicht fremd', adresseFremdBelegt(liste, 900503, 'primevideo', dp('B0SEITEBBB')), false)
erwarte('ohne Adresse nie fremd', adresseFremdBelegt(liste, 900501, 'primevideo', null), false)

if (fehler.length) {
  console.error(`FEHL check-belege-je-adresse:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-belege-je-adresse: ${faelle} Fälle ok.`)
