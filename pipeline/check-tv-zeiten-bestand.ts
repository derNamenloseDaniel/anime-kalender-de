/**
 * Tägliche Prüfung (`check:bestand`): Hält jede kommende Sendung aus dem Fernsehprogramm (`data/tv-programm.json`, TV-Guides und Programmseiten) gegen
 * den Kalender und nennt Termine, die fehlen, keine Uhrzeit oder eine andere tragen (`lib/tv-zeit-abgleich.ts`). Nur Warnung (Exit 0): Der Bestand
 * bleibt brauchbar, und eine Verschiebung im Programm soll den Bau nicht anhalten. Auch ein leeres Programm oder ein leerer Kalender ist eine Warnung.
 *
 * Aufruf: npx tsx pipeline/check-tv-zeiten-bestand.ts [--heute JJJJ-MM-TT]
 */
import { todayIso } from '../shared/time.ts'
import type { ReleaseEvent, Title } from '../shared/types.ts'
import { namenIndex, titelZuordnen, type TvSendung } from './fetch-tv-programm.ts'
import type { Guides } from './lib/tv-guide-abruf.ts'
import { guideSendungen } from './lib/tv-guide-sendungen.ts'
import { tvZeitFunde } from './lib/tv-zeit-abgleich.ts'
import { readJson } from './lib/util.ts'

/** Mehr Funde nennt eine Zeile nicht; die Zahl davor zählt alle. */
const HOECHSTENS = 20
const nachHeute = process.argv.indexOf('--heute')
const heute = nachHeute > 0 ? process.argv[nachHeute + 1]! : todayIso()

const datei = readJson<{ guides?: Guides; sendungen?: Record<string, TvSendung> }>('data/tv-programm.json', {})
const events = readJson<ReleaseEvent[]>('public/data/events.json', [])
const titles = new Map(readJson<Title[]>('public/data/titles.json', []).map((t) => [t.id, t]))
const programm = Object.values(datei.sendungen ?? {})
const namen = namenIndex()
/* Ohne Programmseiten zugeordnet: Sonst fielen die Sendungen weg, die beide Quellen nennen. */
const guide = guideSendungen(datei.guides ?? {}, [], { titles, wiki: {}, zuordnen: (titel) => titelZuordnen(titel, namen) }).sendungen
const tvTermine = events.filter((e) => e.platform === 'tv').length

if (!guide.length || !programm.length || !tvTermine) {
  console.log(`  ⚠ WARNUNG TV-Zeiten: ${guide.length} Sendungen aus TV-Guides, ${programm.length} aus Programmseiten, ${tvTermine} TV-Termine gelesen, nichts verglichen`)
} else {
  const funde = tvZeitFunde(guide, programm, events, heute)
  const kommend = [...guide, ...programm].filter((s) => s.start.slice(0, 10) >= heute).length
  console.log(`TV-Zeiten: ${kommend} kommende Sendungen gegen den Kalender gehalten, ${funde.length} Abweichungen`)
  for (const art of ['fehlt', 'ohne Uhrzeit', 'andere Uhrzeit'] as const) {
    const texte = funde.filter((f) => f.art === art).map((f) => f.text)
    if (!texte.length) continue
    const mehr = texte.length > HOECHSTENS ? `, … +${texte.length - HOECHSTENS}` : ''
    console.log(`  ⚠ WARNUNG TV-Termin ${art} (Programm gegen Kalender): ${texte.length}: ${texte.slice(0, HOECHSTENS).join(', ')}${mehr}`)
  }
}
console.log('VERSTÖSSE: 0')
