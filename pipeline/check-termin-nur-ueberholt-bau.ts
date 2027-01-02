/**
 * Verdrahtung (N261, 02.01.2027): Der Bau (`ergaenzeTermineAusNewsUndTv`) löst jeden Disc-Termin auf, dessen einzige Quelle einen anderen Tag nennt, und die Bestandsprüfung
 * `check-termin-nur-ueberholt-bestand.ts` ist am Ergebnis grün, am Stand davor rot. Vier Fälle nach Memories (neuer Tag), I Parry Everything! (Ausgabe aus Großbritannien; dieselben
 * Tage bei einem deutschen Verlag), Gods’ Games We Play (Platzhalter). Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`); die Tage liegen im Jahr 2999, damit die echte Uhr nichts ändert.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Release } from '../shared/types.ts'

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)))
const wurzel = mkdtempSync(join(tmpdir(), 'termin-nur-ueberholt-'))
process.env.AK_ROOT = wurzel

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const schreibe = (name: string, inhalt: unknown): void => writeFileSync(join(wurzel, 'data', name), JSON.stringify(inhalt))
const seite = (nr: number): string => `https://www.anisearch.de/article/${nr},probe`

interface Fall {
  id: number
  name: string
  nr: number
  unser: string
  /** Tag auf der Titelseite; fehlt er, führt sie die Ausgabe nicht mehr. */
  titelseite?: string
  /** Tag der letzten Lesung der Artikelseite. */
  gelesen?: string
}
const FAELLE: Fall[] = [
  { id: 900001, name: 'Memoiren', nr: 916207, unser: '2999-11-18', titelseite: '2999-11-19', gelesen: '2999-11-19' },
  { id: 900002, name: 'Parade London', nr: 909338, unser: '2999-09-28', titelseite: '2999-12-08', gelesen: '2999-10-14' },
  { id: 900003, name: 'Parade Berlin', nr: 909339, unser: '2999-09-28', titelseite: '2999-12-08', gelesen: '2999-10-14' },
  { id: 900004, name: 'Spiele der Götter', nr: 985053, unser: '2999-12-01', gelesen: '3000-12-31' },
  { id: 900006, name: 'Parade Leeds', nr: 909340, unser: '2999-09-29', titelseite: '2999-12-09' },
  { id: 900007, name: 'Spiele der Riesen', nr: 985054, unser: '2999-12-02', gelesen: '3000-12-31' },
  { id: 900005, name: 'Unverändert', nr: 916205, unser: '2999-11-19', titelseite: '2999-11-19', gelesen: '2999-11-19' },
]
const releases = (): Release[] => FAELLE.map((f) => ({ slug: `fall-${f.id}`, titleId: f.id, name: f.name, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: f.unser }, year: 2999, sources: [seite(f.nr)] }) as Release)

function kulisse(): void {
  mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data', 'proposals', 'anime2you.json'), JSON.stringify({ proposals: [] }))
  schreibe('quellen-historie.json', {})
  schreibe('disc-ausgaben.json', Object.fromEntries(FAELLE.map((f) => [f.id, f.titelseite ? [{ edition: `${f.name} [Blu-ray]`, kurz: f.name, datum: f.titelseite, url: seite(f.nr), format: 'Blu-ray' }] : []])))
  schreibe('anisearch-artikel.json', {
    909338: { ean: '5061085520475', publisher: 'MVM Entertainment Ltd.' },
    909340: { ean: '5061085520314', publisher: 'MVM Entertainment Ltd.' },
    909339: { ean: '4020628554729', publisher: 'KSM Anime', audio: ['Deutsch', 'Japanisch'] },
  })
  schreibe('beleg-lesungen.json', Object.fromEntries(FAELLE.map((f) => [seite(f.nr), { zuletzt: '2026-10-28', lesungen: [{ am: '2026-10-28', hash: 'h', ausgabe: f.gelesen, bild: 'b.webp', markierungen: { [f.id]: [0, 0, 1, f.id] } }] }])))
}

/** Exit-Code und Ausgabe der Bestandsprüfung an diesem Bestand. */
function bestand(rs: unknown): { status: number | null; text: string } {
  const pfad = join(wurzel, 'releases.json')
  writeFileSync(pfad, JSON.stringify(rs))
  const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-termin-nur-ueberholt-bestand.ts'), pfad], { cwd: repo, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
  return { status: r.status, text: `${r.stdout}${r.stderr}` }
}

/** Der Stand vor dem Fix: unsere Tage, die Quellen mit dem heutigen Tag ihrer Seite. */
const ohneRegel = (): Release[] => releases().map((r, i) => ({ ...r, quellen: [{ url: r.sources[0]!, name: 'anisearch.de', gesehenAm: '2026-10-02', stand: 'aktuell' as const, ausgabeAm: FAELLE[i]!.gelesen }] }))

async function main(): Promise<void> {
  kulisse()
  const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
  const titles = new Map(FAELLE.map((f) => [f.id, { id: f.id, franchiseId: f.id, titleEn: f.name, format: 'TV' }]))
  const bau = (rs: Release[]): string => {
    const zeilen: string[] = []
    const [log, warnen] = [console.log, console.warn]
    console.log = console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
    try {
      ergaenzeTermineAusNewsUndTv({ titles, releases: rs } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0])
    } finally {
      console.log = log
      console.warn = warnen
    }
    return zeilen.join('\n')
  }

  const rs = releases()
  const protokoll = bau(rs)
  const stand = (liste: Release[]) => liste.map((r) => [r.name, r.schedule.firstEpisodeDate, r.schedule.estimated ?? false])
  const SOLL = [['Memoiren', '2999-11-19', false], ['Parade Berlin', '2999-12-08', false], ['Spiele der Götter', '2999-12-01', true], ['Spiele der Riesen', '2999-12-02', true], ['Unverändert', '2999-11-19', false]]
  gleich('Bau: neuer Tag übernommen, britische Ausgaben entfallen, Platzhalter als „≈“, Unverändertes bleibt', stand(rs), SOLL)
  gleich('Bau: die ältere Lesung der Artikelseite stellt den alten Tag nicht wieder her', rs[1]?.quellen?.map((q) => [q.sagt, q.ausgabeAm]), [['2999-12-08', '2999-12-08']])
  gleich('Bau: die Fundstelle im Beleg-Bild ist die des eigenen Titels', rs[0]?.quellen?.[0]?.markierung, [0, 0, 1, 900001])
  gleich('Bau: das Protokoll nennt entfallene und gekennzeichnete Termine', [protokoll.includes('2 Disc-Termine entfallen, ihre einzige Quelle ist eine ausländische Ausgabe: Parade London (2999-09-28), Parade Leeds (2999-09-29)'), protokoll.includes('2 Termine tragen „≈“, weil jede ihrer Quellen einen anderen Tag nennt: Spiele der Götter (2999-12-01), Spiele der Riesen (2999-12-02)')], [true, true])
  const zweiter = releases()
  const stumm = bau(zweiter)
  gleich('zweiter Bau auf der fortgeschriebenen Historie: derselbe Stand', [stand(zweiter), stumm.includes('Spiele der Götter (2999-12-01)')], [SOLL, true])

  const gruen = bestand(rs)
  gleich('Bestandsprüfung am gebauten Stand: grün, der „≈“-Fall steht als Hinweis da', [gruen.status, gruen.text.includes('VERSTÖSSE: 0'), /⚠ WARNUNG.*900004/.test(gruen.text)], [0, true, true])
  const rot = bestand(ohneRegel())
  gleich('Bestandsprüfung ohne die Regel: rot an genau den fünf Terminen', [rot.status, rot.text.includes('VERSTÖSSE: 5'), FAELLE.map((f) => rot.text.includes(`(fall-${f.id})`))], [1, true, [true, true, true, true, false, true, false]])
  gleich('sie meldet je Titel und nennt den Tag', rot.text.includes('"titleId":900001') && rot.text.includes('fall-900001: keine Quelle nennt den 2999-11-18'), true)
  gleich('ein Bestand ohne jede Quelle ist rot, nicht grün', bestand(releases()).status, 1)
  gleich('ein verstrichener Tag ändert nichts: dieselben Abstände im Jahr 1999', bestand(JSON.parse(JSON.stringify(rs).replaceAll('2999-', '1999-'))).status, 0)
}

try {
  await main()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`Termin mit nur überholten Quellen im Bau: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
