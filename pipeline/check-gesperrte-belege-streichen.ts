/**
 * Zusicherungen zu `streicheGesperrteBelege` (`bau/gesperrte-belege-streichen.ts`, 18.12.2026): Ein Eintrag in `belege-entfernt.yaml`
 * nimmt jedem Weg desselben Paars (Titel, Seite) die Sprachangabe, gleich welche Quelle sie gesetzt hat und in welcher Adressform
 * der Weg steht. Fall aus dem Bestand: Chaika Staffel 2 (20719, B07MXMCF4V) trug `dub: true` aus dem Urteil der Stufe 3.
 * Erfundene Titel (ab 900000), kein Netz; dazu die Verdrahtung in `13-schreiben.ts` per Syntaxbaum. Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import type { StreamLink, Title } from '../shared/types.ts'
import type { BelegEntfernt } from './lib/sperr-kern.ts'
import { streicheGesperrteBelege } from './bau/gesperrte-belege-streichen.ts'
import { wegIstGesperrt } from './lib/belege-entfernt.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const gesperrt = 'https://www.amazon.de/gp/video/detail/B0TESTSP01'
const entfernt: BelegEntfernt[] = [{ anilistId: 900001, url: gesperrt, grund: 'Probe', entferntAm: '2026-12-18' }]
const weg = (s: Partial<StreamLink>): StreamLink => ({ platform: 'primevideo', url: gesperrt, zugang: 'abo', dub: true, ...s }) as StreamLink
const titel = (id: number, streams: StreamLink[]): Title => ({ id, streams }) as unknown as Title

/* Drei Kandidaten, der richtige in der Mitte: gleiche Seite an anderem Titel, andere Seite am selben Titel. */
const gleicheAdresse = titel(900001, [weg({ dubBeleg: 'urteil@2026-11-18', dubRanges: [{ from: 1, to: 10, dub: true }] })])
const andererTitel = titel(900002, [weg({})])
const andereSeite = titel(900003, [weg({ url: 'https://www.amazon.de/gp/video/detail/B0TESTAND1' })])
const dpForm = titel(900001, [weg({ url: 'https://www.amazon.de/dp/B0TESTSP01?tag=x' })])
const ueberSeite = titel(900001, [weg({ url: 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.x', seite: 'B0TESTSP01' })])
const ohneUrteil = titel(900001, [weg({ dub: undefined })])
const zweiWege = titel(900001, [weg({ platform: 'netflix', url: 'https://www.netflix.com/title/1' }), weg({})])

const gestrichen = streicheGesperrteBelege([gleicheAdresse, andererTitel, andereSeite, dpForm, ueberSeite, ohneUrteil, zweiWege], entfernt)

const s = (t: Title) => t.streams[0]!
pruefe('gleiche Adresse: dub, dubBeleg und dubRanges weg', s(gleicheAdresse).dub === undefined && s(gleicheAdresse).dubBeleg === undefined && s(gleicheAdresse).dubRanges === undefined, s(gleicheAdresse))
pruefe('der Verweis selbst bleibt', gleicheAdresse.streams.length === 1 && s(gleicheAdresse).url === gesperrt && s(gleicheAdresse).zugang === 'abo', s(gleicheAdresse))
pruefe('dieselbe Seite an anderem Titel bleibt belegt', s(andererTitel).dub === true, s(andererTitel))
pruefe('andere Seite bleibt belegt', s(andereSeite).dub === true, s(andereSeite))
pruefe('Adressform /dp/ mit Parameter wird gesperrt wie /gp/video/detail/', s(dpForm).dub === undefined, s(dpForm))
pruefe('die Seitenkennung am Weg sperrt, auch wenn die Adresse eine gti ist', s(ueberSeite).dub === undefined, s(ueberSeite))
pruefe('ein Weg ohne Sprachangabe wird nicht gezählt', s(ohneUrteil).dub === undefined && gestrichen.length === 4, gestrichen)
pruefe('anderer Anbieter am selben Titel bleibt belegt', zweiWege.streams[0]!.dub === true && zweiWege.streams[1]!.dub === undefined, zweiWege.streams)
pruefe('leere Sperrliste ändert nichts', streicheGesperrteBelege([titel(900009, [weg({})])], []).length === 0)

/* Der Helfer selbst: Titel, Adresse (jede Form) und Seitenkennung entscheiden, jede Bedingung allein. */
pruefe('wegIstGesperrt: Adresse und Titel gleich', wegIstGesperrt(entfernt, 900001, { url: gesperrt }))
pruefe('wegIstGesperrt: anderer Titel nicht', !wegIstGesperrt(entfernt, 900002, { url: gesperrt }))
pruefe('wegIstGesperrt: /dp/-Form derselben Seite', wegIstGesperrt(entfernt, 900001, { url: 'https://www.amazon.de/dp/B0TESTSP01' }))
pruefe('wegIstGesperrt: nur die Seitenkennung trifft', wegIstGesperrt(entfernt, 900001, { url: 'https://x.example/y', seite: 'B0TESTSP01' }))
pruefe('wegIstGesperrt: andere Seitenkennung nicht', !wegIstGesperrt(entfernt, 900001, { url: 'https://x.example/y', seite: 'B0TESTAND1' }))
pruefe('wegIstGesperrt: ohne Adresse und Seite nicht', !wegIstGesperrt(entfernt, 900001, {}))

/* Verdrahtung: unbedingt, mit allen Titeln, nachdem alle späten Setzstellen gelaufen sind, vor der Auslieferung. */
const schreiben = readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8')
const aufrufe = unbedingteAufrufe(schreiben, 'schreibeDatensatz')
const stelle = (name: string): number => aufrufe.find((x) => x.name === name)?.stelle ?? -1
const aufruf = aufrufe.find((x) => x.name === 'streicheGesperrteBelegeImBau')
pruefe('13-schreiben ruft streicheGesperrteBelegeImBau(allTitles) unbedingt auf', aufruf?.args.join('|') === 'allTitles', aufruf)
pruefe(
  '13-schreiben: nach allen späten Setzstellen, vor der Auslieferung',
  stelle('streicheGesperrteBelegeImBau') > stelle('schliesseSpaeteLuecken') &&
    stelle('streicheGesperrteBelegeImBau') > stelle('uebernehmeSpaeteBefunde') &&
    stelle('streicheGesperrteBelegeImBau') > stelle('tonDerKanalWege') &&
    stelle('streicheGesperrteBelegeImBau') > stelle('kennzeichneBelegeAusDateien') &&
    stelle('streicheGesperrteBelegeImBau') < stelle('baueAuslieferung'),
  aufrufe.map((x) => `${x.stelle}:${x.name}`),
)

if (fehler) {
  console.error(`${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('check-gesperrte-belege-streichen: ok')
