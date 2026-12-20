/**
 * Lückenliste je Anbieter-Seite aus `data/anbieter-roh.json` und unseren Folgenlisten (`public/data/folgen/<id>.json`), geschrieben nach
 * `data/anbieter-luecken.json` (Regeln: `lib/anbieter-luecken.ts`). Die Zählzeile steht im Baulog. Nur lesend gegenüber dem Rohbestand.
 * Seiten, zu denen wir keine Folgenliste zusammenstellen können (`lib/anbieter-unsere-folgen.ts`), bekommen Art a und c, aber kein b —
 * die Zahl je Grund steht in der Zählzeile und als Warnung.
 *
 * Aufruf: npm run data:anbieter-luecken   (`--zeigen`: auch jede Lücke als Zeile; `ANBIETER_WURZEL` verlegt alle Pfade, nur für den Test)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { findeLuecken, type Luecke } from './lib/anbieter-luecken.ts'
import { ladeRoh } from './lib/anbieter-roh-datei.ts'
import { unsereFolgenAnSeite, type TitelAnSeite } from './lib/anbieter-unsere-folgen.ts'
import { log, ROOT, warn } from './lib/util.ts'

const WURZEL = process.env.ANBIETER_WURZEL ?? ROOT
const lade = <T>(pfad: string, standard: T): T => (existsSync(resolve(WURZEL, pfad)) ? (JSON.parse(readFileSync(resolve(WURZEL, pfad), 'utf8')) as T) : standard)
const roh = ladeRoh(WURZEL)
const titel = Object.values(lade<TitelAnSeite[] | Record<string, TitelAnSeite>>('public/data/titles.json', []))
const ladeFolgen = (id: number) => lade<{ f?: [number, string][] } | null>(`public/data/folgen/${id}.json`, null)

const ergebnis: Record<string, Record<string, Luecke[]>> = {}
const zaehler = { a: 0, b: 0, c: 0, 'c-angenommen': 0 }
const ohneListe: Record<string, number> = {}
let seiten = 0
for (const [plattform, jeKennung] of Object.entries(roh)) {
  for (const [kennung, seite] of Object.entries(jeKennung)) {
    const unsere = plattform === 'netflix' ? unsereFolgenAnSeite(kennung, titel, ladeFolgen) : { folgen: null, grund: 'kein-titel' as const }
    if (plattform === 'netflix' && unsere.folgen === null) ohneListe[unsere.grund] = (ohneListe[unsere.grund] ?? 0) + 1
    const luecken = findeLuecken(seite, unsere.folgen)
    seiten++
    if (!luecken.length) continue
    ergebnis[plattform] ??= {}
    ergebnis[plattform][kennung] = luecken
    for (const l of luecken) zaehler[l.art] += l.nummern.length
    if (process.argv.includes('--zeigen')) for (const l of luecken) console.log(`${plattform} ${kennung}: ${l.text}`)
  }
}
writeFileSync(resolve(WURZEL, 'data/anbieter-luecken.json'), JSON.stringify(ergebnis, null, 1) + '\n')
const grundTexte = Object.entries(ohneListe).map(([g, n]) => `${n}× ${g}`)
log(
  `Anbieter-Lücken: ${seiten} Seiten, Art a ${zaehler.a} Nummern, Art b ${zaehler.b}, Art c ${zaehler.c} nicht gemeldet, ${zaehler['c-angenommen']} nur angenommen` +
    (grundTexte.length ? `; ohne Liste von uns (kein Art b): ${grundTexte.join(', ')}` : ''),
)
if (grundTexte.length) warn(`Netflix-Seiten ohne eigene Folgenliste, Art b dort nicht geprüft: ${grundTexte.join(', ')}`)
