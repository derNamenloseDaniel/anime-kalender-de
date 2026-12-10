/**
 * Bestandsprüfer (10.12.2026, N-46): Kein Synchro-Bereich (`dubRanges`) eines Weges reicht über die Folgenzahl seines Titels.
 * Anlass: B-12 (Mushoku Tensei Part 2, Kengan Ashura S2) stand live, ohne dass ein Wächter anschlug; DD-18 fand es nur per Handlauf.
 * Ausnahme wie `check-logic-bestand.ts`: Folgen, die der Handbeleg als `sonderfolgen` führt (Oshi no Ko Prime, Folge 12 = Bonus-Recap).
 * Titel ohne `episodes` werden nicht gemeldet, aber gezählt und ausgegeben. Liest `public/data/titles.json` und `data/dub-confirmed.yaml`.
 */
import { readFileSync } from 'node:fs'
import yaml from 'js-yaml'
import type { Title } from '../shared/types.ts'
import { bereicheUeberFolgenzahl, type BelegSonder } from './lib/bereich-folgenzahl.ts'
import { melde } from './lib/quarantaene.ts'

/** Wurzel mit `public/data` und `data/`: Tests zeigen per `AK_ROOT` auf eine Kulisse. */
const wurzel = process.env.AK_ROOT ?? '.'
const titel = JSON.parse(readFileSync(`${wurzel}/public/data/titles.json`, 'utf8')) as Title[]
const belege = (yaml.load(readFileSync(`${wurzel}/data/dub-confirmed.yaml`, 'utf8')) as BelegSonder[] | null) ?? []
if (!titel.length || !belege.length) {
  console.error(`FEHLER: ${titel.length} Titel, ${belege.length} Handbelege gelesen`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const { treffer, geprueft, ohneFolgenzahl } = bereicheUeberFolgenzahl(titel, belege)
for (const t of treffer) {
  console.error(`${t.titleId} ${t.platform} ${t.url}: Bereich bis Folge ${t.bis} bei ${t.folgen} Folgen (keine Sonderfolge belegt)`)
  melde(t.titleId, 'bereich-ueber-folgenzahl', `${t.platform}-Bereich bis Folge ${t.bis} bei ${t.folgen} Folgen`)
}
console.log(`VERSTÖSSE: ${treffer.length}`)
if (treffer.length) process.exit(1)
console.log(`check-bereich-folgenzahl-bestand: ok (${geprueft} Wege mit Bereich geprüft, ${ohneFolgenzahl} Wege an Titeln ohne Folgenzahl nicht gemeldet, 0 über der Folgenzahl)`)
