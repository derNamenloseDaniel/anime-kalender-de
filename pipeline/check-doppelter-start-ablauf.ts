/**
 * Doppelter Start durch den echten Ablauf (Issue 8049 E, Gunslinger Girl 3231): Phase 08 baut aus Meldung (Prime, Kanal Aniverse, geschätzt) und
 * Claude-Lesung (Anbieter Aniverse, belegt), `schliesseWegeAb` macht Aniverse danach zum Prime-Kanal. Es bleibt ein Start, und der Terminverlauf
 * meldet den zusammengelegten nicht als zurückgezogen. Dazu Trinity Blood (31.12.2026): Streaming-Guide „Stream: aniverse“ und Claude-Lesung nennen
 * denselben Tag, keine Prime-Seite bekannt: ein Termin bei Aniverse. Wegwerf-Wurzel, Kennungen ab 900000 erfunden, ohne Netz.
 *
 *   npx tsx pipeline/check-doppelter-start-ablauf.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { DatiertNews, TerminGedaechtnis, TerminVerlauf } from './lib/news-verlauf.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'doppelstart-ablauf-'))
process.env.AK_ROOT = wurzel
festeUhr('2026-12-22T10:00:00Z')
const vorschlaege = join(wurzel, 'data', 'proposals')
mkdirSync(vorschlaege, { recursive: true })
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml']) writeFileSync(join(wurzel, 'data', leer), '[]\n')
writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')

/* Erst nach dem Setzen von AK_ROOT laden, sonst schriebe der Bau ins Repo. */
const { suchadressenInTemp } = await import('./lib/suchadressen-temp.ts')
const { setzeMarkenFuerPruefung } = await import('./lib/anisearch-marke.ts')
suchadressenInTemp()
const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
const { schliesseWegeAb } = await import('./bau/11-wege-abschluss.ts')
const { pflegeTerminverlauf } = await import('./lib/news-verlauf.ts')

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return void console.log(`ok   ${name}`)
  fehler++
  console.log(`FEHL ${name}${ist === undefined ? '' : ` — ${JSON.stringify(ist)}`}`)
}

/** Kennung, Name, Tag der Claude-Lesung; der Meldetag ist für alle der 21.12. */
const FAELLE = [
  { id: 900001, name: 'Titel Alpha', belegt: '2026-12-17', kanal: 'Aniverse' },
  { id: 900002, name: 'Titel Beta', belegt: '2026-12-07', kanal: 'Aniverse' },
  { id: 900003, name: 'Titel Gamma', belegt: '2026-12-06', kanal: 'Aniverse' },
  { id: 900004, name: 'Titel Delta', belegt: '2026-12-17', kanal: 'ADN' },
]
const MELDETAG = '2026-12-21'
const prime = (id: number) => `https://www.amazon.de/gp/video/detail/B0FIX${id}`
const meldungsUrl = (id: number) => `https://www.anime2you.de/news/${id}/neu/`
const lesungsUrl = (id: number) => `https://www.anime2you.de/news/${id + 1000}/guide/`

const titles = new Map<number, Title>(
  FAELLE.map((f) => [f.id, { id: f.id, titleDe: f.name, titleRomaji: f.name, franchiseId: f.id, format: 'TV', jpYear: 2008, keywords: [], genres: [], watchLinks: [], streams: [{ platform: 'primevideo', url: prime(f.id), dub: true, zugang: 'abo' }] } as unknown as Title]),
)
const GUIDE = { id: 900005, name: 'Titel Epsilon', belegt: '2026-12-31' }
titles.set(GUIDE.id, { id: GUIDE.id, titleDe: GUIDE.name, titleRomaji: GUIDE.name, franchiseId: GUIDE.id, format: 'TV', jpYear: 2005, episodes: 24, keywords: [], genres: [], watchLinks: [], streams: [] } as unknown as Title)
const guideMeldung = { articleTitle: 'Streaming-Guide: 16 Neuzugänge bei Netflix und Co.', articleUrl: meldungsUrl(GUIDE.id), publishedAt: '2026-12-20', category: 'streaming', platforms: ['crunchyroll', 'netflix'], dates: [], dub: 'unklar', sammel: [{ titel: GUIDE.name, datum: GUIDE.belegt, deutsch: true, woechentlich: false, stream: ['aniverse'], folgen: 24 }] }
writeFileSync(
  join(vorschlaege, 'anime2you.json'),
  JSON.stringify({
    proposals: [guideMeldung, ...FAELLE.map((f) => ({ articleTitle: `»${f.name}« ab sofort bei Prime`, articleUrl: meldungsUrl(f.id), publishedAt: MELDETAG, category: 'streaming', titleId: f.id, platforms: ['primevideo'], kanal: f.kanal, dub: 'zugesagt', dates: [{ iso: MELDETAG, context: `Ab sofort: »${f.name}« auf Deutsch`, geschaetzt: true }] }))],
  }),
)
writeFileSync(
  join(vorschlaege, 'anime2you-extraktion.json'),
  JSON.stringify({
    gelesen: {},
    vorschlaege: [...FAELLE, GUIDE].map((f) => ({ artikelId: String(f.id), artikel: 'Streaming-Guide', quelle: lesungsUrl(f.id), veroeffentlicht: '2026-12-13', gelesenAm: '2026-12-13', titel: f.name, art: 'start', datum: f.belegt, plattform: 'aniverse', sprache: 'deutsch', warnungen: [], zitat: `${f.belegt}: »${f.name}« Sprache: Deutsch Stream: aniverse` })),
  }),
)

const releases: Release[] = []
const alt = console.log
console.log = () => {}
try {
  ergaenzeTermineAusNewsUndTv({ titles, releases } as never)
  setzeMarkenFuerPruefung({})
  schliesseWegeAb({
    titles,
    anisearch: {},
    releases,
    zugangJeAdresse: new Map(),
    tmdbMehrdeutig: new Set(),
    toteAdressen: new Set(),
    linkBefunde: {},
    verweiseEntfernt: [],
    crAdresseZu: () => undefined,
    beantworteteSuchen: new Set(),
    suchOffen: [],
    alleChecks: FAELLE.map((f) => ({ anilistId: f.id, platform: 'primevideo', url: prime(f.id), dub: true, available: true, checkedAt: '2026-12-01', note: 'Kulisse' })) as never,
    lautPruefungTot: () => false,
    checksJePlattform: new Map(),
    belegFuer: () => undefined,
  })
} finally {
  console.log = alt
}

const von = (id: number) => releases.filter((r) => r.titleId === id)
const kurz = (id: number) => von(id).map((r) => `${r.schedule.firstEpisodeDate} ${r.platform}/${r.kanal}`).sort()
for (const [i, tag] of [[0, '2026-12-17'], [1, '2026-12-07']] as const) {
  const f = FAELLE[i]!
  pruefe(`${f.name}: ein Start am belegten Tag, als Prime-Kanal`, kurz(f.id).join() === `${tag} primevideo/Aniverse`, kurz(f.id))
  pruefe(`${f.name}: beide Artikel als Quelle`, [...(von(f.id)[0]?.sources ?? [])].sort().join() === [meldungsUrl(f.id), lesungsUrl(f.id)].sort().join(), von(f.id)[0]?.sources)
}
pruefe('15 Tage Abstand: beide bleiben', kurz(900003).join() === '2026-12-06 primevideo/Aniverse,2026-12-21 primevideo/Aniverse', kurz(900003))
pruefe('Guide und Lesung am selben Tag, keine Prime-Seite: ein Termin bei Aniverse', kurz(GUIDE.id).join() === '2026-12-31 aniverse/undefined', kurz(GUIDE.id))
pruefe('… mit beiden Artikeln', [...(von(GUIDE.id)[0]?.sources ?? [])].sort().join() === [meldungsUrl(GUIDE.id), lesungsUrl(GUIDE.id)].sort().join(), von(GUIDE.id)[0]?.sources)
pruefe('anderer Kanal: beide bleiben', kurz(900004).join() === '2026-12-17 primevideo/Aniverse,2026-12-21 primevideo/ADN', kurz(900004))

/* Der Terminverlauf kennt aus früheren Läufen den geschätzten Termin samt abgelöster Fassung; beides darf nichts mehr melden. */
const slugAlt = (id: number) => `auto-${id}-primevideo`
const eintrag = (id: number, datum: string, am: string): TerminVerlauf => ({ datum, art: 'angekuendigt', titelId: id, name: 'x', wurzel: id, platform: 'primevideo', am }) as TerminVerlauf
const historie: TerminGedaechtnis = {
  termine: Object.fromEntries([900001, 900002].map((id) => [slugAlt(id), [eintrag(id, MELDETAG, '2026-12-21')]])),
  vergangen: Object.fromEntries([900001, 900002].map((id) => [slugAlt(id), [eintrag(id, '2026-12-19', '2026-12-10')]])),
}
/* Ein wirklich gestrichener Termin desselben Titels bleibt ein Rückzug. */
historie.vergangen!['weg-900003'] = [eintrag(900003, '2026-12-19', '2026-12-10')]
const datiert = releases.map((r) => ({ art: 'angekuendigt', datum: r.schedule.firstEpisodeDate, release: r.slug, platform: r.platform, am: '2026-12-13', titel: titles.get(r.titleId)! })) as unknown as DatiertNews[]
const raus = pflegeTerminverlauf({ datiert, nachId: titles, historie, vorherige: [], name: (t) => t.titleDe!, wurzel: (t) => t.id, grenze: '2026-09-01', heute: '2026-12-22', nurOriginalton: new Set(), releases })
const meldungen = raus.map((m) => `${m.release} ${m.zurueckgezogen ? 'zurückgezogen' : 'ersetzt'}`)
pruefe('Kein Rückzug und keine Verschiebung für die zusammengelegten, der echte Rückzug bleibt', meldungen.join() === 'weg-900003 zurückgezogen', meldungen)
pruefe('Das Gedächtnis führt die gestrichenen Kennungen nicht mehr', [900001, 900002].every((id) => !historie.termine![slugAlt(id)] && !historie.vergangen![slugAlt(id)]), historie)

rmSync(wurzel, { recursive: true, force: true })
console.log(fehler ? `${fehler} Fälle rot` : 'Doppelter Start im Ablauf: alle Fälle grün')
process.exit(fehler ? 1 : 0)
