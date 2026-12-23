/**
 * Team Oger stand doppelt (23.12.2026): der Handeintrag am 06.11.2026, die Lesung am 29.01.2027, die Verschiebungszeilen unter anderen Namen.
 * Es ist eine Blu-ray; ihr Tag wanderte 06.11. → 18.12. → 29.01. → 26.03.2027 (Anime2You 1056385, 1072337, 1087082).
 * Gelesen werden der echte Handeintrag und die echte Handdatei: benennt jemand den Eintrag um oder streicht eine Zeile, ist er wieder doppelt.
 */
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import type { Quelle, Release, Title } from '../shared/types.ts'
import { verschiebungenAnwenden } from './lib/disc-verschiebungen.ts'
import { verschiebungsArtikelVonHand } from './lib/disc-verschiebungen-hand.ts'
import { claudeDiscDoppelteEntfernen } from './bau/claude-termine.ts'
import { quellenName } from './lib/meldungen.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-23'
const DESIGN = 'https://www.anime2you.de/news/1074177/inazuma-eleven-staffel-1-blu-ray-design/'
const titel = new Map<number, Title>([[9032, { id: 9032, titleDe: 'Inazuma Eleven: The Movie - Team Oger greift an', jpYear: 2010, format: 'MOVIE' } as unknown as Title]])

const hand = (parse(readFileSync(new URL('../data/curated/disc-august-2026.yaml', import.meta.url), 'utf8')) as (Omit<Release, 'titleId' | 'name'> & { titleDe: string })[]).find(
  (e) => e.slug === 'inazuma-eleven-movie-team-oger',
)!
const eintrag = (): Release => ({ ...hand, titleId: 9032, name: hand.titleDe, year: 2026 }) as unknown as Release
const lesung = (): Release =>
  ({ slug: 'auto-a2y-9032-disc-2027-01-29', titleId: 9032, name: 'Inazuma Eleven: The Movie - Team Oger greift an', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2027-01-29' }, year: 2027, automatisch: true, sources: [DESIGN] }) as unknown as Release

console.log('Team Oger: eine Ausgabe, ein Eintrag, jüngster Tag (echte Handdateien)')
const releases = [eintrag(), lesung()]
verschiebungenAnwenden(releases, verschiebungsArtikelVonHand(), HEUTE, titel)
const entfernt = claudeDiscDoppelteEntfernen(releases)
pruefe('es bleibt genau ein Eintrag, der Handeintrag', releases.length === 1 && releases[0]!.slug === 'inazuma-eleven-movie-team-oger' && entfernt.length === 1, releases.map((r) => `${r.slug} ${r.schedule.firstEpisodeDate}`))
const r = releases[0]!
/* `>=`: eine spätere Verschiebung in der Handdatei darf den Tag weiterrücken. */
pruefe('er steht mindestens auf dem 26.03.2027', r.schedule.firstEpisodeDate! >= '2027-03-26', r.schedule.firstEpisodeDate)
const quelle = (nr: string): Quelle | undefined => r.quellen?.find((q) => q.url.includes(`/${nr}/`))
for (const [nr, sagt] of [['1033082', '2026-11-06'], ['1035909', '2026-11-06'], ['1056385', '2026-12-18'], ['1072337', '2027-01-29'], ['1074177', '2027-01-29']] as const)
  pruefe(`${nr} bleibt als überholt mit ${sagt}`, quelle(nr)?.stand === 'ueberholt' && quelle(nr)?.sagt === sagt, quelle(nr))
pruefe('1087082 gilt und nennt den 26.03.2027', quelle('1087082')?.sagt === '2027-03-26', quelle('1087082'))
pruefe('jede Quelle steht auch in sources, keine doppelt', r.quellen!.every((q) => r.sources.includes(q.url)) && new Set(r.sources).size === r.sources.length, r.sources)

console.log('\nBelege der entfallenden Lesung (claudeDiscDoppelteEntfernen)')
const q = (url: string, stand: Quelle['stand']): Quelle => ({ url, name: 'x', gesehenAm: HEUTE, sagt: '2026-12-01', ...(stand ? { stand } : {}) })
const disc = (slug: string, extra: Partial<Release> = {}): Release =>
  ({ slug, titleId: 7, name: 'T', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2026-12-18' }, year: 2026, sources: ['https://x/hand'], ...extra }) as unknown as Release
const lauf = (bleibt: Partial<Release>, quellen?: Quelle[]) => {
  const rs = [disc('fremd', { titleId: 8 }), disc('hand', bleibt), disc('auto-a2y-7-disc-2026-12-18', { quellen, sources: (quellen ?? []).map((x) => x.url) })]
  claudeDiscDoppelteEntfernen(rs)
  return rs
}
const ohne = lauf({}, [q('https://x/neu', 'aktuell'), q('https://x/ohne-stand', undefined)])
pruefe('nichts Überholtes: der Eintrag bleibt, wie er war', ohne.length === 2 && ohne[1]!.quellen === undefined && ohne[1]!.sources.join() === 'https://x/hand', ohne[1])
const ohneQuellen = lauf({})
pruefe('Lesung ohne Quellen: kein Wurf, Eintrag unverändert', ohneQuellen.length === 2 && ohneQuellen[1]!.quellen === undefined, ohneQuellen[1])
const mit = lauf({}, [q('https://x/alt-1', 'ueberholt'), q('https://x/alt-2', 'ueberholt'), q('https://x/neu', 'aktuell'), q('https://x/hand', 'ueberholt')])
pruefe('nur die überholten mit neuer Adresse kommen dazu', mit[1]!.sources.join() === 'https://x/hand,https://x/alt-1,https://x/alt-2', mit[1]!.sources)
pruefe('die bisherige Quelle des Eintrags steht als aktuell davor', mit[1]!.quellen!.map((x) => `${x.url} ${x.stand}`).join() === 'https://x/hand aktuell,https://x/alt-1 ueberholt,https://x/alt-2 ueberholt', mit[1]!.quellen)
const erste = mit[1]!.quellen![0]!
pruefe('sie trägt den Seitennamen und den Lesetag', erste.name === quellenName('https://x/hand') && /^20..-..-..$/.test(erste.gesehenAm ?? ''), erste)
pruefe('der fremde Titel bleibt unberührt', mit[0]!.quellen === undefined && mit[0]!.sources.length === 1, mit[0])
const schon = lauf({ quellen: [q('https://x/hand', 'aktuell'), q('https://x/alt-1', 'ueberholt')] }, [q('https://x/alt-1', 'ueberholt'), q('https://x/alt-2', 'ueberholt')])
pruefe('führt der Eintrag die Adresse schon als Quelle, kommt sie nicht doppelt', schon[1]!.quellen!.map((x) => x.url).join() === 'https://x/hand,https://x/alt-1,https://x/alt-2', schon[1]!.quellen)

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
