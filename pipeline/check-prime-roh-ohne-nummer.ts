/**
 * Prime-Rohfolge **ohne Nummer** (`nummer: null`) durch die ganze Kette (Prüfer-Auflage A4, PR 7560):
 * Leser der Erweiterung (`amazon-leser.js`) → Meldung (`prime-meldung-koerper.js`, `roh-folge.js`) → Worker-Zeile
 * (`rohZeile`, Ablage in `prime_folge`) → Zuordner der Pipeline (`gruppiereNachAusgabe`, `bearbeiteGruppe`).
 *
 * Gefragt wird, **welcher Leser was daraus macht** und dass keiner die Folge still verwirft. Die Soll-Werte sind Literale.
 * Der Quelltext der Erweiterung wird wie in `extension/prime-roh-folgen.test.cjs` im Sandkasten ausgewertet.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { pathToFileURL } from 'node:url'
/* Worker-Quellen dynamisch laden: ein statischer Import zöge die Cloudflare-Typen in den Typecheck der Pipeline. */
const workerModul = async (rel: string) => (await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', rel)).href)) as Record<string, (...a: never[]) => unknown>
const { rohZeile } = (await workerModul('worker/src/pruefung-rohfolgen-speichern.ts')) as unknown as { rohZeile: (d: never, u: string, s: string | null, f: Record<string, unknown>) => Promise<{ werte: unknown[]; hash: string }> }
const { rohfolgenAbgleich } = (await workerModul('worker/src/rohfolgen-abgleich.ts')) as unknown as { rohfolgenAbgleich: (v: never[], h: string[]) => { loeschen: number[]; einfuegen: number[] } }
import { gruppiereNachAusgabe } from '../shared/folgen-zuordnung.ts'
import { bearbeiteGruppe, type ZuordnerKontext } from './lib/rohfolgen-ordnen.ts'
import type { Rohfolge } from './lib/rohfolgen-zeile.ts'
import type { AnkerErgebnis } from '../shared/folgen-anker.ts'
import type { Title } from '../shared/types.ts'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — gefunden: ${JSON.stringify(info)}`}`)
}
const lies = (rel: string) => readFileSync(join(wurzel, rel), 'utf8')

/* --- 1. Erweiterung: Leser und Meldung (echter Quelltext) -------------------------------------------------------- */
const { amazonQuelltext } = require('../extension/test-lader.cjs') as { amazonQuelltext: (n: string) => string }
const quelle = amazonQuelltext('amazon-leser.js')
function schneide(name: string): string {
  const start = quelle.indexOf(`function ${name}(`)
  if (start < 0) throw new Error(`Funktion ${name} nicht gefunden`)
  let tiefe = 0
  for (let i = quelle.indexOf('{', start); i < quelle.length; i++) {
    if (quelle[i] === '{') tiefe++
    else if (quelle[i] === '}' && --tiefe === 0) return quelle.slice(start, i + 1)
  }
  throw new Error(`Funktion ${name} endet nicht`)
}
const leser = vm.createContext({ JSON, Number, Array, Map, Set }) as vm.Context & { __auswerten: (z: unknown, k: string, a: unknown) => unknown }
vm.runInContext(
  `${['namenAus', 'folgeAusDetail', 'tagZahl', 'istZweiteAusgabe', 'ausgabeRang', 'uebernehmen', 'rohMerken', 'abschnittAuswerten'].map(schneide).join('\n')}\n;globalThis.__auswerten = abschnittAuswerten;`,
  leser,
)
const detail = (kennung: string, nummer: number | undefined, titel: string) => ({
  titleID: kennung,
  self: { compactGTI: `gti-${kennung}` },
  detail: { episodeNumber: nummer, title: titel, audioTracks: ['Deutsch'], subtitles: ['Deutsch'] },
})
const zustand = {
  folgen: new Map<number, { kennung: string }>(),
  rohAlle: new Map<string, { kennung: string }>(),
}
leser.__auswerten(zustand, 't1', { episodes: [detail('A', 1, 'Eins'), detail('B', 2, 'Zwei'), detail('C', undefined, 'Das Special')] })

type MeldungKontext = vm.Context & { akPrimeRohfolgen: (a: unknown) => Record<string, unknown>[] }
const meldung = vm.createContext({}) as MeldungKontext
Object.assign(meldung, { globalThis: meldung })
vm.runInContext(lies('extension/roh-folge.js') + '\n' + lies('extension/prime-meldung-koerper.js'), meldung)
const gemeldet = meldung.akPrimeRohfolgen({
  gesehen: { metaJeFolge: zustand.folgen, gesperrt: new Map(), rohFolgen: [...zustand.rohAlle.values()] },
  gemeldeterBand: 'Staffel 1',
  staffelNummer: () => 1,
})
const ohneNummer = gemeldet.find((f) => f.asin === 'C')
console.log('Kette 1: Erweiterung')
pruefe('Leser: Folgen mit Nummer 2, Rohliste 3 (die Folge ohne Nummer steht nur in der Rohliste)', zustand.folgen.size === 2 && zustand.rohAlle.size === 3, [...zustand.rohAlle.keys()])
pruefe('Meldung: alle drei Folgen gehen mit, die ohne Nummer trägt nummer null und „Nummer nicht gemessen“', gemeldet.length === 3 && ohneNummer?.nummer === null && (ohneNummer.roh as { felder: { nummer: boolean } }).felder.nummer === false, ohneNummer)

/* --- 2. Worker: Ablage in `prime_folge` -------------------------------------------------------------------------- */
const url = 'https://www.amazon.de/dp/B0AAA'
const zeilen = await Promise.all(gemeldet.map((f) => rohZeile({ plattform: 'primevideo', titelId: 7 } as never, url, 's1', f)))
// Spaltenfolge in `einfuegeAnweisung`: url, asin, gti, nummer, titel, …, sprachen (Index 7)
const zeileC = zeilen[gemeldet.indexOf(ohneNummer!)]!
console.log('Kette 2: Worker (rohZeile → prime_folge)')
pruefe('rohZeile: Folge ohne Nummer wird abgelegt (17 Werte), Spalte nummer ist NULL, nicht 0 und nicht verworfen', zeileC.werte.length === 17 && zeileC.werte[3] === null && zeileC.werte[4] === 'Das Special', zeileC.werte.slice(0, 5))
pruefe('rohZeile: Hash der Folge ohne Nummer ist da (Abgleich kann sie erkennen)', typeof zeileC.hash === 'string' && zeileC.hash.length > 0)

const abgleich = rohfolgenAbgleich(
  [{ id: 1, hash: zeileC.hash, uebernommen: 0, asin: 'C', gti: 'gti-C', nummer: null } as never],
  [zeileC.hash],
)
pruefe('Abgleich: gleiche Folge ohne Nummer wird nicht doppelt geschrieben (einfuegen leer, loeschen leer)', abgleich.einfuegen.length === 0 && abgleich.loeschen.length === 0, abgleich)
const neuAbgleich = rohfolgenAbgleich([], [zeileC.hash])
pruefe('Abgleich: neue Folge ohne Nummer wird eingefügt (Position 0)', neuAbgleich.einfuegen.length === 1 && neuAbgleich.einfuegen[0] === 0, neuAbgleich)

/* --- 3. Pipeline: Zuordner ------------------------------------------------------------------------------------------ */
const alsRohfolge = (f: Record<string, unknown>, id: number): Rohfolge => {
  const w = zeilen[gemeldet.indexOf(f)]!.werte
  return {
    id,
    url,
    asin: w[1] as string | null,
    gti: w[2] as string | null,
    nummer: w[3] as number | null,
    titel: w[4] as string | null,
    erschienen: null,
    dauer_sek: null,
    sprachen: w[7] as string | null,
    untertitel: w[8] as string | null,
    staffel_text: w[9] as string | null,
    staffel_nr: w[10] as number | null,
    gemeldet_am: '2026-12-20',
    titel_id: w[11] as number | null,
    plattform: 'primevideo',
    seiten_kennung: 's1',
  }
}
const aus = gemeldet.map((f, i) => alsRohfolge(f, i + 1))
const gruppen = gruppiereNachAusgabe(aus)
console.log('Kette 3: Pipeline')
pruefe('gruppiereNachAusgabe: die Folge ohne Nummer bleibt in der Gruppe der Adresse (3 von 3)', gruppen.size === 1 && [...gruppen.values()][0]!.length === 3, [...gruppen.values()].map((l) => l.length))

const kopf = { id: 7, titleDe: 'Titel Sieben', titleEn: 'Title Seven' } as Title
const kontext = (anker: AnkerErgebnis): ZuordnerKontext => ({ titles: [kopf], suchZuTitel: new Map(), karten: { jeTitel: new Map(), nurAniSearch: new Map() }, listenFuer: () => anker })
const leise = <T,>(f: () => T): T => {
  const echt = console.log
  console.log = () => {}
  try {
    return f()
  } finally {
    console.log = echt
  }
}
const ohneAnker = leise(() => bearbeiteGruppe(url, aus, kontext({ listen: [], grund: 'keine Folgentitel vorhanden (weder aniSearch noch TMDB)' })))
pruefe('Zuordner ohne Anker: nicht still verworfen, sondern offen mit Grund und Zahl der Folgen (3)', ohneAnker.offen?.folgen === 3 && ohneAnker.offen.grund.startsWith('keine Folgentitel') && ohneAnker.erledigt.length === 0, ohneAnker)

const mitAnker = leise(() =>
  bearbeiteGruppe(
    url,
    aus,
    kontext({
      grund: '',
      listen: [
        {
          quelle: 'aniSearch',
          folgen: [
            { s: 1, e: 1, titel: 'Eins', datum: null, minuten: null },
            { s: 1, e: 2, titel: 'Zwei', datum: null, minuten: null },
            { s: 1, e: 3, titel: 'Das Special', datum: null, minuten: null },
          ],
        },
      ],
    }),
  ),
)
const treffer = mitAnker.zugeordnet?.folgen.map((f) => f.unsere).sort()
pruefe('Zuordner mit Anker: die Folge ohne Nummer wird über den Titel zugeordnet (Folge 3), alle drei Zeilen abgehakt', JSON.stringify(treffer) === '[1,2,3]' && mitAnker.erledigt.length === 3, { treffer, erledigt: mitAnker.erledigt })

const nurOhne = leise(() => bearbeiteGruppe(url, [aus[2]!], kontext({ listen: [], grund: 'x' })))
pruefe('Zuordner, einzige Zeile ohne Nummer: Beleg für den Titel ohne Folgennummer (unsere null), Zeile abgehakt', nurOhne.zugeordnet?.folgen[0]?.unsere === null && nurOhne.erledigt.length === 1, nurOhne)

console.log(`\nA4-Befund: ${JSON.stringify({ spalteNummer: zeileC.werte[3], zuordnerOhneAnker: ohneAnker.offen?.grund, zuordnerMitAnker: treffer })}`)
if (fehler.length) {
  console.error(`FEHL check-prime-roh-ohne-nummer: ${fehler.length} Zusicherung(en) rot`)
  process.exit(1)
}
console.log('OK check-prime-roh-ohne-nummer: Folge ohne Nummer geht durch die Kette, keine stille Verwerfung')
