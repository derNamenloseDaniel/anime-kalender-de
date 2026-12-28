/**
 * Handweg und Wächter der JustWatch-Zuordnung (30.11.2026): `lib/jw-handzuordnung.ts` (Liste prüfen, Fälligkeit), die Warteschlange (`hand`), der Abruf als Prozess auf einer
 * Kulisse (`AK_ROOT`, feste Uhr, `fetch` als Attrappe) und der Wächter `widerlegteAndereWerke` (Eintrag „anderes Werk“ trotz TMDB-Treffer mit deutschem Ton).
 * Aufruf: `npx tsx pipeline/check-jw-handzuordnung.ts`
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Title } from '../shared/types.ts'
import { handFaellig, handNachTitel, pruefeHandliste, type HandZuordnung } from './lib/jw-handzuordnung.ts'
import { warteschlange } from './lib/jw-schlange.ts'
import { ohneVerworfenen, widerlegteAndereWerke, type AndereWerke } from './lib/ohne-weg-andere-werke.ts'

const REPO = join(import.meta.dirname, '..')

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${JSON.stringify(info)}`)
}

const eintrag = (anilistId: number, jwId: string, rest: Partial<HandZuordnung> = {}): HandZuordnung => ({
  anilistId,
  jwId,
  jwPfad: `/de/Serie/x-${jwId}`,
  grund: 'dasselbe Werk (Jahr, Typ, Folgenzahl gleich)',
  geprueftAm: '2026-11-30',
  ...rest,
})
const andere = (anilistId: number, jwId: string): AndereWerke => ({ anilistId, jwId, jwPfad: '/de/Film/x', grund: 'Film statt Serie', geprueftAm: '2026-11-19' })

/* Liste prüfen: der gültige Eintrag steht in der Mitte zwischen zwei kaputten. */
const ids = new Set([1, 2, 3, 4])
pruefe('Gültige Liste: keine Fehler', pruefeHandliste([eintrag(1, 'ts10'), eintrag(2, 'tm20')], ids, []).length === 0)
const fehlerListe = (e: HandZuordnung[], a: AndereWerke[] = []) => pruefeHandliste(e, ids, a).map((f) => f.text).join(' | ')
pruefe('Unbekannte Kennung: Fehler', /kein Titel dieser Kennung/.test(fehlerListe([eintrag(99, 'ts10')])))
pruefe('jwId ohne ts/tm: Fehler', /keine JustWatch-Kennung/.test(fehlerListe([eintrag(1, '290164')])))
pruefe('Pfad ohne /de/Serie|Film: Fehler', /deutsche JustWatch-Adresse/.test(fehlerListe([eintrag(1, 'ts10', { jwPfad: 'https://www.justwatch.com/de/Serie/x' })])))
pruefe('Leerer Grund: Fehler', /grund fehlt/.test(fehlerListe([eintrag(1, 'ts10', { grund: '  ' })])))
pruefe('Kein Tag: Fehler', /kein Tag/.test(fehlerListe([eintrag(1, 'ts10', { geprueftAm: '30.11.2026' })])))
pruefe('Titel doppelt: Fehler', /zweimal/.test(fehlerListe([eintrag(1, 'ts10'), eintrag(2, 'ts11'), eintrag(1, 'ts12')])))
pruefe('Seite an zwei Titeln: Fehler', /schon bei einem anderen Titel/.test(fehlerListe([eintrag(1, 'ts10'), eintrag(2, 'ts10')])))
pruefe('Titel auch in der Gegenliste: Fehler', /anderes Werk/.test(fehlerListe([eintrag(1, 'ts10'), eintrag(2, 'ts11')], [andere(2, 'tm1')])))
pruefe('Gegenfall: Gegenliste zu einem anderen Titel: kein Fehler', fehlerListe([eintrag(1, 'ts10')], [andere(2, 'tm1')]) === '')

/* Fälligkeit */
const hand = eintrag(1, 'ts10')
pruefe('fällig: kein Befund', handFaellig(undefined, hand))
pruefe('fällig: ohne Treffer', handFaellig({ ohneTreffer: true }, hand))
pruefe('fällig: Befund mit anderer Seite', handFaellig({ jwId: 'ts99' }, hand))
pruefe('Gegenfall: Befund trägt die Handseite schon', !handFaellig({ jwId: 'ts10' }, hand))
pruefe('Gegenfall: ohne Eintrag nie fällig', !handFaellig(undefined, undefined))

/* Warteschlange: frischer Befund (Alter unter der Grenze) mit anderer Seite, davor und danach ein frischer ohne Anlass. */
const titel = (id: number) => ({ id, fsk: 12, streams: [], tmdbId: 100 + id }) as unknown as Title
const frisch = (jwId: string) => ({ geprueftAm: '2026-11-29', jwId, jwPfad: '/de/Serie/x', staffeln: [], angebote: [] })
const schlange = (h?: ReadonlyMap<number, HandZuordnung>) =>
  warteschlange({
    titles: [titel(1), titel(2), titel(3)],
    bestand: { 1: frisch('ts1'), 2: frisch('ts2'), 3: frisch('ts3') },
    tmdb: {},
    grenze: '2026-11-10',
    heute: '2026-11-30',
    cartoonIds: new Set(),
    hand: h,
  })
  .map((t) => t.id)
  .join(',')
pruefe('Schlange ohne Hand: nichts fällig', schlange() === '', schlange())
pruefe('Schlange: nur der Titel mit Handeintrag und anderer Seite kommt dran', schlange(handNachTitel([eintrag(2, 'tsHand')])) === '2', schlange(handNachTitel([eintrag(2, 'tsHand')])))
pruefe('Gegenfall: Befund trägt die Handseite schon, nichts fällig', schlange(handNachTitel([eintrag(2, 'ts2')])) === '')

/* Wächter: Eintrag „anderes Werk“ gegen den Bestand. Drei Titel, der widerlegte in der Mitte. */
const tmdbVon = (id: number): number | undefined => ({ 1: 11, 2: 22, 3: 33, 4: 44, 5: 55 })[id]
const mitDe = [{ anbieter: 'Netflix', art: 'FLATRATE', audio: ['de', 'ja'] }]
const ohneDe = [{ anbieter: 'Netflix', art: 'FLATRATE', audio: ['ja'] }]
const bestand = {
  1: { geprueftAm: '2026-11-29', jwId: 'ts1', tmdbId: 11, angebote: ohneDe },
  2: { geprueftAm: '2026-11-29', jwId: 'ts2', tmdbId: 22, angebote: mitDe },
  3: { geprueftAm: '2026-11-29', jwId: 'ts3', tmdbId: 33, angebote: mitDe, ueberName: true },
  4: { geprueftAm: '2026-11-29', jwId: 'ts4', tmdbId: 99, angebote: mitDe },
  5: { geprueftAm: '2026-11-29', angebote: [], ohneTreffer: true },
}
const liste = [andere(1, 'ts1'), andere(2, 'ts2'), andere(3, 'ts3'), andere(4, 'ts4'), andere(5, 'ts5')]
const widerlegt = widerlegteAndereWerke(bestand, liste, tmdbVon).map((e) => e.anilistId)
pruefe('Wächter: nur der Titel mit unserer Kennung und deutschem Ton wird gemeldet', widerlegt.join(',') === '2', widerlegt)
pruefe('Wächter-Gegenfall: ohne deutschen Ton (1), über Namen zugeordnet (3), fremde Kennung wie Negi (4), ohne Treffer (5) bleiben grün', !widerlegt.some((i) => [1, 3, 4, 5].includes(i)), widerlegt)
pruefe('Wächter-Gegenfall: andere jwId im Eintrag', widerlegteAndereWerke(bestand, [andere(2, 'tm7')], tmdbVon).length === 0)
pruefe('Wächter-Gegenfall: unser Titel ohne TMDB-Kennung', widerlegteAndereWerke(bestand, [andere(2, 'ts2')], () => undefined).length === 0)
pruefe('Wächter: leere Liste', widerlegteAndereWerke(bestand, [], tmdbVon).length === 0)

/* Gelistete Seite: gesperrt nur für genau diesen Titel und genau diese Kennung. */
const sperren = [andere(1, 'ts1'), andere(2, 'ts2')]
pruefe('ohneVerworfenen: gelisteter Titel und Seite', ohneVerworfenen(sperren, 2, { id: 'ts2' }) === undefined)
pruefe('ohneVerworfenen: andere Seite bleibt', ohneVerworfenen(sperren, 2, { id: 'ts1' })?.id === 'ts1')
pruefe('ohneVerworfenen: anderer Titel bleibt', ohneVerworfenen(sperren, 3, { id: 'ts2' })?.id === 'ts2')
pruefe('ohneVerworfenen: ohne Treffer bleibt ohne', ohneVerworfenen(sperren, 1, undefined) === undefined)

/* Abruf als Prozess: 900002 hat einen Handeintrag (Knoten zum Pfad trägt die Kennung H, JustWatch-TMDB 77 ≠ unsere 5), 900003 einen mit falscher Kennung am Knoten, 900004 keinen. */
const film = (id: number, tmdbId: number) => ({ id, tmdbId, titleEn: `Titel ${id}`, format: 'TV', streams: [{ platform: 'netflix', url: `https://www.netflix.com/title/${id}`, dub: true }], watchLinks: [] })
const ATTRAPPE = `
const knoten = (id, tmdb) => ({ id, objectType: 'SHOW', content: { title: 'X', originalReleaseYear: 2020, fullPath: '', ageCertification: '12', externalIds: { tmdbId: tmdb } }, offers: [{ monetizationType: 'FLATRATE', audioLanguages: ['de'], subtitleLanguages: [], standardWebURL: 'https://tv.apple.com/x', package: { clearName: 'Apple TV' } }], seasons: [] })
const SUCHTREFFER = { 'Titel 900005': knoten('V', 8), 'Titel 900006': knoten('W', 9), 'Titel 900007': knoten('V', 10) }
globalThis.fetch = async (_u, opt) => {
  const b = JSON.parse(opt.body)
  const treffer = SUCHTREFFER[b.variables.q]
  const antwort = b.query.includes('urlV2')
    ? { data: { urlV2: { node: b.variables.p === '/de/Serie/hand-ok' ? knoten('H', 77) : knoten('Y', 5) } } }
    : { data: { popularTitles: { edges: treffer ? [{ node: treffer }] : [] } } }
  return new Response(JSON.stringify(antwort), { status: 200 })
}
`
type B = { jwId?: string; tmdbId?: number; ohneTreffer?: boolean; jwPfad?: string; angebote?: { audio: string[] }[] }
function lauf(): { text: string; status: number | null; bestand: Record<string, B> } {
  const wurzel = mkdtempSync(join(tmpdir(), 'jw-hand-'))
  try {
    mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
    mkdirSync(join(wurzel, 'data'), { recursive: true })
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify([film(900002, 5), film(900003, 6), film(900004, 7), film(900005, 8), film(900006, 9), film(900007, 10)]))
    writeFileSync(join(wurzel, 'data', 'jw-namenstreffer-andere-werke.json'), JSON.stringify([andere(900005, 'V'), andere(900006, 'V')]))
    writeFileSync(join(wurzel, 'public', 'data', 'releases.json'), '[]')
    writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), '{}')
    writeFileSync(join(wurzel, 'data', 'tmdb-von-hand.yaml'), '[]\n')
    writeFileSync(join(wurzel, 'data', 'jw-zuordnung-von-hand.json'), JSON.stringify([eintrag(900002, 'H', { jwPfad: '/de/Serie/hand-ok' }), eintrag(900003, 'Z', { jwPfad: '/de/Serie/hand-falsch' })]))
    const ziel = pathToFileURL(join(REPO, 'pipeline', 'fetch-justwatch-audio.ts')).href
    const uhr = pathToFileURL(join(REPO, 'tools', 'feste-uhr.ts')).href
    const huelle = join(wurzel, 'huelle.mts')
    writeFileSync(huelle, `import { festeUhr } from '${uhr}'\nfesteUhr('2026-11-30T12:00:00Z')\n${ATTRAPPE}\nawait import('${ziel}')\n`)
    const r = spawnSync(process.execPath, [join(REPO, 'node_modules', 'tsx', 'dist', 'cli.mjs'), huelle, '--limit', '11', '--alter', '0'], {
      cwd: wurzel,
      env: { ...process.env, AK_ROOT: wurzel },
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120_000,
    })
    return { text: `${r.stdout}${r.stderr}`, status: r.status, bestand: JSON.parse(readFileSync(join(wurzel, 'data', 'justwatch-audio.json'), 'utf8')) }
  } finally {
    rmSync(wurzel, { recursive: true, force: true, maxRetries: 3 })
  }
}

const r = lauf()
pruefe('Lauf endet mit Exit 0', r.status === 0, r.text.slice(-600))
const a = r.bestand['900002']
pruefe('900002: Handseite zugeordnet, Kennung H, unsere TMDB 5, Pfad der Hand, deutscher Ton', a?.jwId === 'H' && a.tmdbId === 5 && !a.ohneTreffer && a.jwPfad === '/de/Serie/hand-ok' && !!a.angebote?.[0]?.audio.includes('de'), a)
const b = r.bestand['900003']
pruefe('900003: Knoten trägt andere Kennung als der Eintrag — nicht zugeordnet, Namenssuche entscheidet (ohneTreffer)', b?.ohneTreffer === true && !b.jwId, b)
pruefe('900003: Warnung nennt die Handzuordnung', /Handzuordnung 900003/.test(r.text), r.text.slice(-400))
const c = r.bestand['900004']
pruefe('900004: ohne Eintrag bleibt ohneTreffer', c?.ohneTreffer === true && !c.jwId, c)

const d = r.bestand['900005']
pruefe('900005: die als „anderes Werk“ gelistete Seite wird trotz TMDB-Treffer nicht zugeordnet', d?.ohneTreffer === true && !d.jwId, d)
const e = r.bestand['900006']
pruefe('900006: Eintrag nennt eine andere Seite — Treffer wird zugeordnet', e?.jwId === 'W' && !e.ohneTreffer, e)

const f = r.bestand['900007']
pruefe('900007: Eintrag eines anderen Titels sperrt die Seite nicht', f?.jwId === 'V' && !f.ohneTreffer, f)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-jw-handzuordnung: ok (Liste, Fälligkeit, Schlange, Wächter, Prozess auf Kulisse mit Fetch-Attrappe)')
