/**
 * Lückenliste je Anbieter-Seite aus `data/anbieter-roh.json` und unseren Folgenlisten (`public/data/folgen/<id>.json`), geschrieben nach
 * `data/anbieter-luecken.json` (Regeln: `lib/anbieter-luecken.ts`). Die Zählzeile steht im Baulog. Nur lesend gegenüber dem Rohbestand.
 *
 * Aufruf: npm run data:anbieter-luecken   (`--zeigen`: auch jede Lücke als Zeile)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { findeLuecken, type Luecke } from './lib/anbieter-luecken.ts'
import { ladeRoh } from './lib/anbieter-roh-datei.ts'
import type { UnsereFolge } from './lib/anbieter-umwandeln.ts'
import { log, ROOT } from './lib/util.ts'
import type { Title } from '../shared/types.ts'

const lade = <T>(pfad: string, standard: T): T => (existsSync(resolve(ROOT, pfad)) ? (JSON.parse(readFileSync(resolve(ROOT, pfad), 'utf8')) as T) : standard)
const roh = ladeRoh()
const titel = [...Object.values(lade<Title[] | Record<string, Title>>('public/data/titles.json', []))]

/** Unsere Folgen an einer Seite: die Folgenlisten aller Serien-Titel mit dieser Netflix-Kennung, nach Erstjahr aneinandergereiht; `null`, wo eine fehlt. */
function unsereFolgen(plattform: string, kennung: string): UnsereFolge[] | null {
  if (plattform !== 'netflix') return null
  const an = titel
    .filter((t) => (t.streams ?? []).some((s) => s.platform === 'netflix' && new RegExp(`/title/${kennung}(?:\\D|$)`).test(s.url ?? '')))
    .sort((a, b) => (a.jpYear ?? 0) - (b.jpYear ?? 0))
  if (!an.length) return null
  const aus: UnsereFolge[] = []
  for (const t of an) {
    const datei = lade<{ f?: [number, string][] } | null>(`public/data/folgen/${t.id}.json`, null)
    if (!datei?.f?.length) return null
    const versatz = aus.length
    for (const [n, name] of datei.f) aus.push([versatz + n, name])
  }
  return aus
}

const ergebnis: Record<string, Record<string, Luecke[]>> = {}
const zaehler = { a: 0, b: 0, c: 0, 'c-angenommen': 0 }
let seiten = 0
for (const [plattform, jeKennung] of Object.entries(roh)) {
  for (const [kennung, seite] of Object.entries(jeKennung)) {
    const luecken = findeLuecken(seite, unsereFolgen(plattform, kennung))
    seiten++
    if (!luecken.length) continue
    ergebnis[plattform] ??= {}
    ergebnis[plattform][kennung] = luecken
    for (const l of luecken) zaehler[l.art] += l.nummern.length
    if (process.argv.includes('--zeigen')) for (const l of luecken) console.log(`${plattform} ${kennung}: ${l.text}`)
  }
}
writeFileSync(resolve(ROOT, 'data/anbieter-luecken.json'), JSON.stringify(ergebnis, null, 1) + '\n')
log(`Anbieter-Lücken: ${seiten} Seiten, Art a ${zaehler.a} Nummern, Art b ${zaehler.b}, Art c ${zaehler.c} nicht gemeldet, ${zaehler['c-angenommen']} nur angenommen`)
