/**
 * **Rohbestand nachholen: jede Meldung im Briefkasten, auch die längst übernommenen** (20.12.2026).
 *
 * `fetch-pruefungen.ts` sieht nur offene Meldungen und trägt sie laufend in `data/anbieter-roh.json` ein. Dieser Lauf holt
 * über `?alle=1` (seitenweise, wie `fetch-urteile.ts`) auch alles Frühere — Black Clover vom 31.08.2026 liegt dort seit
 * Monaten. Er braucht keine Meldungskopie, nur `LAUF_TOKEN`; in CI steht das Token zur Verfügung. Der Worker gibt `ext_version`
 * und `folge` hier nicht heraus; der Titel kommt aus der Notiz (`ausNotiz`). Wiederholbar: gleiche Meldungen ändern nichts.
 *
 * Aufruf: LAUF_TOKEN=… npx tsx pipeline/fetch-anbieter-roh.ts   (`--trocken`: nur zählen)
 */
import { ladeRoh, schreibeRoh } from './lib/anbieter-roh-datei.ts'
import { seitenKennung, uebernimmRoh, type RohMeldung } from './lib/anbieter-roh.ts'
import { log, warn } from './lib/util.ts'

const WORKER = process.env.LAUF_WORKER ?? 'https://newsletter.animekalender.workers.dev'
const TOKEN = process.env.LAUF_TOKEN ?? ''

if (!TOKEN) {
  warn('LAUF_TOKEN fehlt — nichts geholt.')
  process.exit(0)
}

const bestand = ladeRoh()
let nach = 0
let gelesen = 0
let neu = 0
let andereAnbieter = 0
let ohneKennung = 0
for (let seite = 0; seite < 200; seite++) {
  const r = await fetch(`${WORKER}/pruefung?alle=1&nach=${nach}`, { headers: { Authorization: `Bearer ${TOKEN}` } })
  if (!r.ok) {
    warn(`Worker antwortet ${r.status} — Rohbestand bleibt, wie er ist.`)
    process.exit(1)
  }
  const { pruefungen, weiter } = (await r.json()) as { pruefungen: (RohMeldung & { id: number })[]; weiter?: number | null }
  for (const m of pruefungen) {
    gelesen++
    /* `?alle=1` führt weder `seiten_kennung` noch `sprachen`, `folge` oder `ext_version`: Nur Netflix hat seine Kennung in der Adresse; die übrigen bleiben dem Anschluss in `fetch-pruefungen.ts`. */
    if (m.plattform !== 'netflix') {
      andereAnbieter++
      continue
    }
    if (seitenKennung(m) === null) {
      ohneKennung++
      continue
    }
    if (uebernimmRoh(bestand, m)) neu++
  }
  if (!weiter || !pruefungen.length) break
  nach = weiter
}
log(`Rohbestand nachgeholt: ${gelesen} Meldungen gelesen, ${neu} Änderungen, ${andereAnbieter} anderer Anbieter übergangen (kein Weg über ?alle=1), ${ohneKennung} Netflix-Meldungen ohne Titelkennung verworfen`)
if (ohneKennung) warn(`${ohneKennung} Netflix-Meldungen ohne Titelkennung in der Adresse — nicht im Rohbestand`)
if (!process.argv.includes('--trocken')) schreibeRoh(bestand)
