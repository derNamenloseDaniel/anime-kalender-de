/**
 * Echte Suchen gegen den gebauten Bestand (28.12.2026): Kurznamen, deutsche und englische Titel, Tippfehler und Zusatzwörter („naruto deutsch“, „staffel 2“,
 * „film“) mit dem Titel, der oben stehen muss. Gesucht wird wie in der Datenbank, mit Synonymen und Cartoons, einzeln und mit zusammengefassten Staffeln.
 * Eine Suche darf nie wegfallen, weil sie rot ist: Der Rang gehört berichtigt (`web/src/lib/search.ts`, `web/src/lib/such-varianten.ts`).
 * Aufruf: npx tsx pipeline/check-suche-rang-bestand.ts (Teil von check:search). Keine Titel-Quarantäne: Ein falscher Rang nimmt keinen Titel von der Seite.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { anzeigeName } from '../shared/titles.ts'
import type { Title } from '../shared/types.ts'
import { loadAllTitles, loadCartoons, loadDataset, loadSynonyme } from '../web/src/lib/data.ts'
import { groupByFranchise } from '../web/src/lib/db-gruppen.ts'
import { EMPTY_FILTERS, titelFuerAnsichtGen } from '../web/src/lib/filters.ts'
import { ladeSuchVarianten, treibe } from '../web/src/lib/search.ts'
import { titelQuelle } from '../web/src/lib/titel-quelle.ts'
import { ROOT } from './lib/util.ts'

/** Eingabe und Kennung des Titels, der oben stehen muss; mehrere, wo gleichwertige Titel oben stehen dürfen. */
const SUCHEN: [string, ...number[]][] = [
  /* Kurznamen */
  ['aot', 16498], ['snk', 16498], ['jjk', 113415], ['kny', 101922], ['ds', 101922], ['mha', 21459], ['bnha', 21459], ['hxh', 11061], ['fma', 121], ['fmab', 5114],
  ['op', 21], ['opm', 21087], ['sao', 11757], ['csm', 127230], ['tpn', 101759], ['tybw', 116674], ['bleach tybw', 116674], ['sxf', 140960], ['dn', 1535], ['cote', 98659],
  ['dbz', 813], ['dbs', 21175], ['nge', 30], ['eva', 30], ['gits', 43], ['ygo', 481], ['yyh', 392], ['dgm', 1482], ['tg', 20605], ['bc', 97940],
  ['jjba', 14719], ['tensura', 101280], ['rezero', 21355], ['danmachi', 20920],
  /* Deutsche und englische Titel */
  ['naruto', 20], ['one piece', 21], ['attack on titan', 16498], ['my hero academia', 21459], ['demon slayer', 101922], ['death note', 1535], ['detektiv conan', 235],
  ['sailor moon', 530], ['pokemon', 527], ['dragon ball', 223], ['digimon', 552], ['prinzessin mononoke', 164], ['chihiros reise', 199], ['mein nachbar totoro', 523],
  ['your name', 21519], ['die braut des magiers', 98436], ['hunter x hunter', 11061], ['blue lock', 137822], ['oshi no ko', 150672], ['kaiju no 8', 153288],
  ['mob psycho 100', 21507], ['86', 116589], ['die simpsons', -456], ['avatar der herr der elemente', -246], ['sandland', 175642], ['yugioh', 481],
  /* Tippfehler */
  ['narutto', 20], ['one pice', 21], ['atack on titan', 16498], ['demon slaier', 101922], ['jujutsu kaizen', 113415], ['deth note', 1535], ['full metal alchemist', 121], ['haikyuu', 20464],
  /* Zusatzwörter */
  ['naruto deutsch', 20], ['naruto german', 20], ['naruto synchro', 20], ['naruto ger dub', 20], ['naruto anime', 20], ['naruto stream', 20], ['one piece stream deutsch', 21],
  ['demon slayer deutsch', 101922], ['dragon ball super deutsch', 21175], ['die simpsons deutsch', -456], ['bocchi the rock deutsch', 130003], ['one pice deutsch', 21],
  /* Film */
  ['chainsaw man film', 171627], ['one piece film', 459], ['your name film', 21519], ['akira film', 47], ['demon slayer film', 178788, 10014215, 112151], ['naruto film', 21220],
  /* Staffeln */
  ['naruto staffel 2', 20], ['attack on titan staffel 2', 20958], ['attack on titan 2', 20958], ['attack on titan season 3', 99147], ['my hero academia staffel 3', 100166],
  ['my hero academia 3', 100166], ['mha staffel 2', 21856], ['jujutsu kaisen 2', 145064], ['jujutsu kaisen staffel 2', 145064], ['frieren staffel 2', 182255], ['oshi no ko staffel 2', 166531],
  ['re zero staffel 2', 108632], ['overlord staffel 4', 133844], ['overlord 4', 133844], ['one punch man staffel 2', 97668], ['one punch man 2', 97668], ['mob psycho 100 2', 101338],
  ['blue lock staffel 2', 163146], ['vinland saga staffel 2 deutsch', 136430], ['atack on titan 2', 20958], ['pokemon 2', 1117], ['digimon 2', 1313],
  /* Das Wort gehört zum Namen */
  ['the walking dead anime', -345805], ['film noir', -100014233],
]
/** Der erste Treffer trägt diese Angabe an einer seiner Ausgaben. */
const AUSGABEN: [string, RegExp][] = [['steelbook', /steelbook/i], ['ksm', /ksm/i]]

globalThis.fetch = (async (adresse: string) => {
  const datei = String(adresse).split('?')[0]!.split('data/').at(-1)!
  return new Response(readFileSync(resolve(ROOT, 'public/data', datei)), { status: 200 })
}) as unknown as typeof fetch

const daten = await loadDataset()
const [anime, cartoons] = [await loadAllTitles(daten), await loadCartoons(daten)]
await loadSynonyme()
await ladeSuchVarianten()
const quelle = titelQuelle(daten.titles, anime, undefined, false, cartoons)
const vorhanden = new Map(quelle.map((t) => [t.id, t]))
const suche = (wort: string, gruppiert: boolean): Title[] =>
  treibe(titelFuerAnsichtGen(quelle, daten, { ...EMPTY_FILTERS, search: wort }, '2026-12-28', new Set(), gruppiert)).liste

const fehler: string[] = []
let geprueft = 0
let ohneTitel = 0
for (const [wort, ...erwartet] of SUCHEN) {
  const da = erwartet.filter((id) => vorhanden.has(id))
  if (!da.length) {
    ohneTitel++
    console.log(`⚠ WARNUNG: „${wort}“ nicht geprüft, Titel ${erwartet.join(', ')} fehlt im Bestand`)
    continue
  }
  geprueft++
  const erster = suche(wort, false)[0]
  /* Zusammengefasst zeigt die Karte den Kopf der Reihe: Oben steht die Karte, zu der der Titel gehört. */
  const karte = groupByFranchise(suche(wort, true))[0]
  const gut = !!erster && da.includes(erster.id) && !!karte?.members.some((t) => da.includes(t.id))
  console.log(`${gut ? '✓' : '✖'} ${wort} → ${erster ? anzeigeName(erster) : '(nichts)'}`)
  if (!gut) fehler.push(`„${wort}“: oben steht ${erster ? `${anzeigeName(erster)} (${erster.id})` : 'nichts'}, zusammengefasst ${karte ? anzeigeName(karte.main) : 'nichts'}; erwartet ${anzeigeName(vorhanden.get(da[0]!)!)} (${da.join(', ')})`)
}
for (const [wort, muster] of AUSGABEN) {
  geprueft++
  const erster = suche(wort, false)[0]
  const gut = !!erster && (daten.releasesByTitle.get(erster.id) ?? []).some((r) => muster.test(`${r.publisher ?? ''} ${r.edition ?? ''}`))
  console.log(`${gut ? '✓' : '✖'} ${wort} → ${erster ? anzeigeName(erster) : '(nichts)'}`)
  if (!gut) fehler.push(`„${wort}“: oben steht ${erster ? anzeigeName(erster) : 'nichts'} ohne passende Ausgabe`)
}
/* Fehlen viele Titel, prüft die Liste nichts mehr. */
if (geprueft < 60) fehler.push(`nur ${geprueft} Suchen geprüft, mindestens 60 nötig`)

for (const f of fehler) console.error(`FEHLER: ${f}`)
console.log(`Suche im Bestand: ${geprueft} Suchen über ${quelle.length} Titel geprüft, ${ohneTitel} ohne Titel`)
console.log(`VERSTÖSSE: ${fehler.length}`)
process.exit(fehler.length ? 1 : 0)
