/**
 * Zusicherung: **Keine neue Seite eines Prime-Handbeleg-Blocks gehört einem anderen Titel** (02.11.2026, PR 2701/2704).
 * Altfälle stehen als Ratsche in `ALTFAELLE` (darf nur sinken, Ziel 0). Liest `public/data` und `data/` → `check:bestand`;
 * die Fälle ohne Bestand stehen in `check-handbeleg-notizseite.ts`.
 */
import { existsSync, readFileSync } from 'node:fs'
import yaml from 'js-yaml'
import { baueBesitz, findeFremdeNotizseiten, neueTreffer, offeneTreffer, trefferTitel, type BesitzTitel, type BlockSeite } from './lib/handbeleg-notizseite.ts'
import type { GtiBelegt } from './lib/prime-gleiche-gti.ts'
import { herabgestufteWarnzeile } from './lib/bestand-warnzeile.ts'
import { melde, zurueckgestellt } from './lib/quarantaene.ts'
import type { DataMeta } from '../shared/types.ts'
import { leseAltfaelle } from './lib/handbeleg-notizseite-altfaelle.ts'

const titel = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as BesitzTitel[]
const zugeordnet = JSON.parse(readFileSync('data/prime-zugeordnet.json', 'utf8')) as Record<string, { titleId: number }>
const belege = (yaml.load(readFileSync('data/dub-confirmed.yaml', 'utf8')) as BlockSeite[] | null) ?? []
// Welche Seiten dieselbe Ausgabe sind; ohne die Datei (Wegwerf-Ordner des Prozesstests) zählt jede Seite für sich.
const belegt = existsSync('data/amazon-gti-belegt.json') ? (JSON.parse(readFileSync('data/amazon-gti-belegt.json', 'utf8')) as GtiBelegt) : {}
const treffer = findeFremdeNotizseiten(belege, baueBesitz(titel, zugeordnet, belege, belegt))
const meta = existsSync('public/data/meta.json') ? (JSON.parse(readFileSync('public/data/meta.json', 'utf8')) as Partial<DataMeta>) : {} // relativ zum Arbeitsordner wie titles.json (der Prozesstest läuft in einem Wegwerf-Ordner)
const ALTFAELLE_LISTE = leseAltfaelle()
const neu = neueTreffer(treffer, ALTFAELLE_LISTE)
// Nicht offen: der zurückgestellte Titel fehlt dem Bestand; den ausgesetzten Beleg hat der Bau nicht gelesen. Der Block bleibt in beiden Fällen.
const ausgesetzt = new Set((meta.belegeZurueckgestellt ?? []).map((e) => `${e.titleId}@${e.beleg}`))
const gemeldet = neu.filter((t) => ausgesetzt.has(t))
const offen = offeneTreffer(neu, zurueckgestellt(meta).ids).filter((t) => !ausgesetzt.has(t))
for (const t of offen) melde(trefferTitel(t), 'handbeleg-notizseite', 'Handbeleg-Block an der Seite eines anderen Titels', t.split('@')[1])
const erledigt = ALTFAELLE_LISTE.filter((a) => !treffer.includes(a))

if (process.argv.includes('--liste')) console.log(JSON.stringify(treffer))
console.log('\nHandbeleg-Block an der Seite eines anderen Titels:')
if (offen.length) console.error(`  ✖ Neue Treffer (Beleg entfernen oder Besitz klären): ${offen.join(', ')}`)
else console.log(neu.length ? `  ✓ Kein offener Treffer (zurückgestellt: ${neu.join(', ')})` : '  ✓ Kein neuer Treffer')
// Marke `[vorher rot]`: So kommt die Zeile in den Posteingang (`data/meldungen-an-claude.jsonl`), je Wortlaut einmal.
if (gemeldet.length) console.log(herabgestufteWarnzeile(`Handbeleg nicht verwendet, Seite gehört einem anderen Titel (Beleg entfernen oder Besitz klären): ${gemeldet.join(', ')} —`, 'Titel', [...new Set(gemeldet.map(trefferTitel))]))
if (erledigt.length) console.log(`⚠ WARNUNG Altfälle behoben, aus ALTFAELLE streichen: ${erledigt.join(', ')}`)
console.log(`check-handbeleg-notizseite-bestand: ${treffer.length} Treffer, davon ${treffer.length - neu.length} Altfälle (Ratsche ${ALTFAELLE_LISTE.length}, Ziel 0), ${neu.length} neu, ${offen.length} offen.`)
console.log(`VERSTÖSSE: ${offen.length}`)
process.exit(offen.length ? 1 : 0)
