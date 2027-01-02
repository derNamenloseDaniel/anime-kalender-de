/**
 * Zusicherung: **Keine Plattform-Zuordnung (`data/prime-zugeordnet.json`) liegt an einer Adresse, die einem anderen Titel
 * gehört** (29.10.2026, Anlass: fünf Fehlzuordnungen — vier Netflix-Cartoonseiten an Hero Mask, Swordgai ×2, Pokémon und eine
 * Serienseite an einem Film —, live unsichtbar, weil `adresseFremdBelegt` sie im Bau überspringt, im Bestand aber geblieben).
 * Besitzer: ein Cartoon oder Titel ohne Synchro (`streams`) oder ein Handbeleg einer anderen Kennung.
 * Die 4 Altfälle (Stand 12.11.2026; 30.10.2026 waren es 7, vorher 35 nach der Sichtung: 40 von 75 gesperrt) stehen in `data/zuordnung-fremd-bekannt.json`: neue Treffer sind rot, ein Eintrag ohne Treffer auch (streichen).
 * Dazu (29.10.2026): keine Seite an Titeln verschiedener Reihen (`franchiseId`), Fälle in `check-zuordnung-fremd.ts`.
 * Liest `public/data` und gehört deshalb in `check:bestand`; die Fälle ohne Bestand stehen in `check-zuordnung-fremd.ts`.
 */
import { existsSync, readFileSync } from 'node:fs'
import yaml from 'js-yaml'
import { melde } from './lib/quarantaene.ts'
import { besitzerMitHerkunft, fremdZugeordneteImBestand, gegenBekannt, geteilteSeitenImBestand } from './lib/zuordnung-fremd-bestand.ts'
import { beschreibeGeteilte } from './lib/zuordnung-geteilt.ts'
import { findeFalscheAusgabe, UNGEKLAERT, type Zugeordnet } from './lib/prime-ausgabe-falscher-titel.ts'
import type { GtiBelegt } from './lib/prime-gleiche-gti.ts'
import { ohneGesperrteSeiten } from './lib/prime-meldung-riegel.ts'
import { findeFremdeFolgen, warnungFremdeFolgen, type FolgenHerkunft } from './lib/prime-seite-fremde-folgen.ts'
import { findeFalscheStaffel, warnungFalscheStaffel, type SeitenBeleg, type SeitenTitel } from './lib/prime-seite-andere-staffel.ts'

/* Geschärft am 25.12.2026: auch die Seite einer anderen Staffel derselben Reihe, erkannt an der Folgenzahl (nur Hinweis, vorab, damit er immer im Log steht);
   am 01.01.2027 dazu Seiten, die nur ein Beleg oder eine Meldung am Titel führt, und der Vergleich über die Ausgabe (gti);
   am 02.01.2027 die Seite, deren erste Folge nach ihrem Folgentitel einer anderen Reihe gehört. Fehlt eine Datei (Wegwerf-Ordner), zählt sie leer. */
const lies = <T>(datei: string, leer: T): T => (existsSync(datei) ? (JSON.parse(readFileSync(datei, 'utf8')) as T) : leer)
const seitenTitel = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as SeitenTitel[]
const seitenBelege = (yaml.load(readFileSync('data/dub-confirmed.yaml', 'utf8')) as SeitenBeleg[] | null) ?? []
const zugeordnet = Object.fromEntries(ohneGesperrteSeiten(lies<Zugeordnet>('data/prime-zugeordnet.json', {})))
const funde = [...findeFalscheAusgabe(seitenTitel, seitenBelege, zugeordnet, lies<GtiBelegt>('data/amazon-gti-belegt.json', {})), ...findeFalscheStaffel(seitenTitel, seitenBelege)]
const staffelHinweis = warnungFalscheStaffel(funde.filter((f) => !UNGEKLAERT[`${f.id} ${f.seite}`]))
if (staffelHinweis) console.log(staffelHinweis)
const ungeklaert = new Set(funde.map((f) => `${f.id} ${f.seite}`).filter((p) => UNGEKLAERT[p]))
if (ungeklaert.size) console.log(`  Prime-Seiten ungeklärt, bleiben stehen: ${[...ungeklaert].join(', ')}`)
const folgenHinweis = warnungFremdeFolgen(findeFremdeFolgen([...seitenTitel, ...lies<SeitenTitel[]>('public/data/cartoons.json', [])], zugeordnet, lies<FolgenHerkunft>('data/folgen-zuordnung.json', {})))
if (folgenHinweis) console.log(folgenHinweis)

const treffer = fremdZugeordneteImBestand('.')
const bekannt = JSON.parse(readFileSync('data/zuordnung-fremd-bekannt.json', 'utf8')) as string[]
const { neu, veraltet } = gegenBekannt(treffer, bekannt)
const geteilt = geteilteSeitenImBestand('.')
const belege = (yaml.load(readFileSync('data/dub-confirmed.yaml', 'utf8')) as Parameters<typeof besitzerMitHerkunft>[1] | null) ?? []
for (const id of new Set(neu.map((t) => t.titleId))) melde(id, 'zuordnung-fremd', 'Zuordnung an der Adresse eines anderen Titels')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('\nZuordnung an fremder Adresse:')
pruefe(
  'Keine neue Zuordnung liegt an der Adresse eines anderen Titels (sonst Eintrag in data/belege-entfernt.yaml oder Beleg richtigstellen)',
  neu.length === 0,
  neu.map((t) => `Titel ${t.titleId}, Adresse ${t.adresse}, Besitzer ${besitzerMitHerkunft(t, belege).join(', ')}`),
)
pruefe(
  'Keine Seite liegt an Titeln verschiedener Reihen (Staffeln derselben Reihe teilen Seiten legitim; sonst Zuordnung sperren in data/belege-entfernt.yaml)',
  geteilt.length === 0,
  geteilt.map(beschreibeGeteilte),
)
pruefe('Jede Zeile der Bekannt-Liste hat noch einen Treffer (sonst aus data/zuordnung-fremd-bekannt.json streichen)', veraltet.length === 0, veraltet)
pruefe('Die Bekannt-Liste ist nicht doppelt und sortiert', bekannt.length === new Set(bekannt).size && bekannt.join('\n') === [...bekannt].sort().join('\n'))

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : `\ncheck-zuordnung-fremd-bestand: ${treffer.length} Altfälle bekannt, keine neue fremde Adresse.`)
console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
