/**
 * Zusicherung zu `bau/nummernsprung-markieren.ts`, `shared/nummernluecke.ts` und dem Hinweis der Pille (Daniel, 20.12.2026): Netflix' Nummernsprung
 * (Black Clover 97940: Staffelliste 1, 52, 104, 156, Nummer 103 fehlt) steht am Weg, ein Titel ohne Sprung bekommt nichts, ein Titel je Staffel ebenfalls nicht.
 * Der Hinweis nennt zuerst „Keine Folge fehlt.“ und rechnet die Nummern (Netflix 104 = Folge 103); Hervorhebung ist fett, nicht nur farbig.
 */
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { translate as translateEcht } from '../web/src/lib/i18n.tsx'
import { markiereNummernspruenge } from './bau/nummernsprung-markieren.ts'
import { lueckenSatz } from '../shared/nummernluecke.ts'
import { hinweisMitKopf, nummernlueckeHinweis } from '../web/src/components/detail/nummernluecke-hinweis.tsx'
import { TEXTE_SPAET } from '../web/src/lib/i18n-spaet.ts'
import type { Title } from '../shared/types.ts'
import type { NummernListen } from './lib/handbeleg-nummernsprung.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} ${JSON.stringify(info)}`)
}

const st = (folgen: number[], erste: number[]) => folgen.map((f, i) => ({ seq: i + 1, name: '', folgen: f, erste: erste[i]! }))
const listen: NummernListen = {
  97000001: { staffeln: st([51, 51, 52, 16], [1, 52, 104, 156]) }, // Black Clover: Nummer 103
  97000002: { staffeln: st([13, 13, 13], [1, 14, 27]) }, // ohne Sprung
  97000003: { staffeln: st([42, 42, 40], [1, 43, 86]) }, // Nummer 85
  97000004: { staffeln: st([10, 10, 10, 10], [1, 12, 23, 35]) }, // drei Sprünge: 11, 22, 33–34
}
const netflix = (k: number) => ({ platform: 'netflix', url: `https://www.netflix.com/title/${k}` })
const titel = (id: number, episodes: number | undefined, ...kennungen: number[]) => ({ id, episodes, streams: kennungen.map(netflix) }) as unknown as Title

const bc = titel(1, 170, 97000001)
const ohne = titel(2, 39, 97000002)
const je = titel(3, 42, 97000003) // 42 von 124 Folgen: ein Titel je Staffel, zählt für sich
const unbekannt = titel(4, undefined, 97000003)
const boruto = titel(7, 53, 97000004) // 53 > Summe 40: Netflix führt 13 Folgen wirklich nicht, kein „Keine Folge fehlt“
const zwei = titel(5, 40, 97000004)
const andere = { id: 6, episodes: 170, streams: [{ platform: 'disneyplus', url: 'https://www.netflix.com/title/97000001' }] } as unknown as Title
const zahl = markiereNummernspruenge([bc, ohne, je, unbekannt, boruto, zwei, andere], listen)

console.log('\nErkennung im Bau')
pruefe('Black Clover: Lücke {103}', JSON.stringify(bc.streams[0]!.nummernLuecke) === '[[103,103]]', bc.streams[0])
pruefe('Titel ohne Sprung: keine', ohne.streams[0]!.nummernLuecke === undefined)
pruefe('Titel je Staffel (weniger Folgen als die Liste): keine', je.streams[0]!.nummernLuecke === undefined)
pruefe('unbekannte Folgenzahl: nichts behaupten', unbekannt.streams[0]!.nummernLuecke === undefined)
pruefe('mehr Folgen als die Liste (Boruto-Form): fehlen wirklich, kein Hinweis', boruto.streams[0]!.nummernLuecke === undefined)
pruefe('mehrere Sprünge', JSON.stringify(zwei.streams[0]!.nummernLuecke) === '[[11,11],[22,22],[33,34]]', zwei.streams[0])
pruefe('anderer Anbieter bleibt unberührt', andere.streams[0]!.nummernLuecke === undefined)
pruefe('Zählung: 2 Titel, 2 Pillen', zahl.titel === 2 && zahl.wege === 2, zahl)

console.log('\nZahlen für den Hinweis')
pruefe('Black Clover: Netflix 104 ist Folge 103', JSON.stringify(lueckenSatz([[103, 103]])) === JSON.stringify({ nummern: '103', anbieterFolge: 104, unsereFolge: 103, art: 'eine' }))
pruefe('Bereich 103–105: Netflix 106 ist Folge 103', lueckenSatz([[103, 105]])?.anbieterFolge === 106 && lueckenSatz([[103, 105]])?.art === 'bereich')
pruefe('mehrere Sprünge', lueckenSatz([[11, 11], [33, 34]])?.art === 'mehrere' && lueckenSatz([[11, 11], [33, 34]])?.nummern === '11, 33–34')
pruefe('ohne Lücke nichts', lueckenSatz(undefined) === undefined && lueckenSatz([]) === undefined)

console.log('\nHinweis in der Pille')
const t = ((k: keyof typeof TEXTE_SPAET, p: Record<string, string | number> = {}) => TEXTE_SPAET[k].replace(/\{(\w+)\}/g, (_, n: string) => String(p[n]))) as never
const html = renderToStaticMarkup(nummernlueckeHinweis([[103, 103]], 'Netflix', t) as never)
pruefe('Ergebnis zuerst, fett und grün', html.indexOf('Keine Folge fehlt.') < html.indexOf('Netflix lässt') && /<b class="font-bold text-ak-gut-text">Keine Folge fehlt\.<\/b>/.test(html), html)
pruefe('Nummer 103 in Akzentfarbe und fett', html.includes('<b class="font-bold text-ak-akzent-text">103</b>'), html)
pruefe('Netflix-Folge 104 ist Folge 103', html.includes('>104</b> ist Folge <b class="font-bold text-ak-akzent-text">103</b>.'), html)
pruefe('höchstens drei Hervorhebungen', (html.match(/<b /g) ?? []).length === 4, html) // „Keine Folge fehlt“ + drei Nummern
pruefe('ohne Sprung kein Hinweis', nummernlueckeHinweis(undefined, 'Netflix', t) === undefined)

console.log('\nVerdrahtung in der Oberfläche (streamZeilen → Pille)')
{
  const ak = { platform: 'netflix', url: 'https://www.netflix.com/title/80238012', kind: 'stream', zugang: 'abo', nummernLuecke: [[103, 103]] }
  const prime = { platform: 'disneyplus', url: 'https://www.disneyplus.com/de-de/series/probe/1', kind: 'stream', zugang: 'abo' }
  const pillen = (streams: object[], dubZeile = '') => {
    const title = { id: 900601, slug: 'probe', format: 'TV', streams, watchLinks: [] } as unknown as Title
    const el = streamZeilen({ sortiertNachZugang: sortiereNachZugang({ title }), title, t: translateEcht as never, today: '2026-12-20', folgenAngabeFuer: () => '', dubZeilen: () => (dubZeile ? [dubZeile] : []), releaseJePlattform: new Map(), streamReleases: [], releases: [], tvVorbei: [] })
    return (Array.isArray(el) ? el : [el]).map((p) => (p as { props: { name: unknown; titelKopf?: unknown; titel?: string } }).props)
  }
  const [netflixPille, primePille] = pillen([ak, prime], 'Anbieter führt auch die Episoden 156–170, allerdings ohne deutsche Synchro.')
  const kopf = renderToStaticMarkup(netflixPille!.titelKopf as never)
  pruefe('Pille des Weges mit Sprung trägt den Kopf', renderToStaticMarkup(netflixPille!.name as never) === 'Netflix' && kopf.includes('Keine Folge fehlt.') && kopf.includes('>104</b> ist Folge'), netflixPille)
  pruefe('Pille ohne Sprung (anderer Anbieter) bleibt ohne Kopf', primePille!.titelKopf === undefined, primePille)
  pruefe('der bisherige Satz bleibt als titel', netflixPille!.titel?.startsWith('Anbieter führt auch die Episoden 156–170') === true, netflixPille)
  const hinweis = renderToStaticMarkup(hinweisMitKopf(netflixPille!.titelKopf as never, netflixPille!.titel) as never)
  pruefe('Hinweis: Kopf steht vor dem bisherigen Satz', hinweis.indexOf('Keine Folge fehlt.') >= 0 && hinweis.indexOf('Keine Folge fehlt.') < hinweis.indexOf('Anbieter führt auch'), hinweis)
  pruefe('Hinweis ohne Kopf: unverändert der Text', hinweisMitKopf(undefined, 'Nur Text') === 'Nur Text')
  pruefe('Hinweis ohne Kopf und ohne Text: nichts', hinweisMitKopf(undefined, undefined) === undefined)
  /* Die Pille braucht einen Sprachkontext und zeigt die Blase erst beim Zeigen: ihre Verdrahtung hält der Quelltext fest (wie unten im Bau). */
  const pilleQuelle = readFileSync(new URL('../web/src/components/detail/pille.tsx', import.meta.url), 'utf8')
  pruefe('Pille: Kopf und Text gehen durch hinweisMitKopf in die Blase', pilleQuelle.includes('const hinweis = hinweisMitKopf(titelKopf, [titel,') && /<Tooltip text=\{hinweis\}/.test(pilleQuelle))
  const sammelQuelle = readFileSync(new URL('../web/src/components/detail/sammel-pille.tsx', import.meta.url), 'utf8')
  pruefe('Sammel-Pille: der Knopf der Seite nennt die Nummernsprünge aller seiner Wege', sammelQuelle.includes('const koepfe = wege.flatMap((p) => angaben(p).titelKopf ?? [])') && sammelQuelle.includes('hinweisMitKopf(koepfe.length ? Children.toArray(koepfe) : undefined,') && /<Tooltip text=\{hinweis\}/.test(sammelQuelle))
  pruefe('Sammel-Pille: ein Weg mit Nummernsprung geht nicht im gleichen Weg ohne ihn unter', sammelQuelle.includes('|| a.titelKopf ||'))
}

console.log('\nVerdrahtung im Bau (schreibeDatensatz)')
{
  const quelle = readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8')
  const aufruf = quelle.indexOf('markiereNummernspruengeImBau(allTitles)')
  pruefe('der Bau ruft die Markierung auf', aufruf > 0 && /import \{ markiereNummernspruengeImBau \} from '\.\/nummernsprung-markieren\.ts'/.test(quelle))
  pruefe('mit der Liste der Titel, vor der Auslieferung (sonst fehlt das Feld in den Titeldaten)', aufruf > 0 && aufruf < quelle.indexOf('baueAuslieferung({') && quelle.slice(aufruf - 80, aufruf).includes('entferneUeberholteHinweise(allTitles)'))
  const bau = readFileSync(new URL('./bau/nummernsprung-markieren.ts', import.meta.url), 'utf8')
  pruefe('der Bau-Schritt liest data/anbieter-staffeln.json und gibt die Listen weiter', /markiereNummernspruenge\(titles, readJson<NummernListen>\('data\/anbieter-staffeln\.json', \{\}\)\)/.test(bau))
}

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nNummernsprung am Weg: OK')
