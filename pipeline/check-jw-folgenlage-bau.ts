/**
 * Verdrahtung der Staffelwahl im Wege-Bau (19.12.2026, Black Clover Staffel 2): Der Eintrag der ganzen Serie (`jwId` geteilt, fünf JustWatch-Staffeln, die
 * fünfte nur mit Crunchyroll) darf der Folgestaffel weder in der Runde „ohne jeden Weg“ (Netflix, Pluto TV) noch in der Abo-Runde (Disney+ mit deutschem Ton an
 * Staffel 1) Wege anlegen (der Kauf steht im Test der Staffelwahl). Läuft `ergaenzeWegeAusJustwatch` (alle Runden von 11-2) mit Fixture-Titeln und Wegwerf-JustWatch-Datei (Kindprozess, `AK_ROOT` vor dem Import).
 * Kontrolle: derselbe Eintrag an einem Titel ohne Reihe legt Netflix an.
 *
 * Aufruf: `npx tsx pipeline/check-jw-folgenlage-bau.ts`
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import type { Title } from '../shared/types.ts'

type Zeile = [number, string[], string[]]
const S1 = 10_000_601
const S2 = 10_000_602
const OHNE_REIHE = 10_000_603
const angebot = (anbieter: string, art: string, audio: string[], url: string) => ({ anbieter, art, audio, url })
const netflix = angebot('Netflix', 'FLATRATE', [], 'https://www.netflix.com/title/80238012')
const pluto = angebot('Pluto TV', 'ADS', [], 'http://pluto.tv/on-demand/series/fixture/season/1/episode/eins')
const disney = angebot('Disney Plus', 'FLATRATE', ['de', 'en'], 'https://www.disneyplus.com/browse/entity-fixture')
const kauf = angebot('Amazon Video', 'BUY', ['de'], 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.fixture-kauf')
const kanalJa = angebot('Crunchyroll Amazon Channel', 'FLATRATE', ['ja'], 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.fixture-ja')
const eintrag = () => ({
  jwId: 'ts-fixture',
  angebote: [netflix, pluto, disney, kauf, kanalJa],
  staffeln: [
    { nr: 1, folgen: 51, angebote: [netflix, disney, pluto] },
    { nr: 2, folgen: 51, angebote: [netflix] },
    { nr: 3, folgen: 53, angebote: [netflix] },
    { nr: 4, folgen: 16, angebote: [netflix] },
    { nr: 5, folgen: 10, angebote: [kanalJa] },
  ],
})
const JW = { [S2]: eintrag(), [OHNE_REIHE]: eintrag() }

async function kind(): Promise<void> {
  const { ergaenzeWegeAusJustwatch } = await import('./bau/11-2-justwatch.ts')
  const titel = (id: number, zusatz: Record<string, unknown>) => ({ id, streams: [], keywords: [], genres: [], format: 'TV', ...zusatz }) as unknown as Title
  const titles = new Map<number, Title>([
    [S1, titel(S1, { titleEn: 'Fixture Clover', episodes: 170, franchiseId: 9201, jpYear: 2017 })],
    [S2, titel(S2, { titleEn: 'Fixture Clover Staffel 2', franchiseId: 9201, jpYear: 2026 })],
    [OHNE_REIHE, titel(OHNE_REIHE, { titleEn: 'Fixture Allein', episodes: 170, jpYear: 2017 })],
  ])
  ergaenzeWegeAusJustwatch({ titles, tmdbMehrdeutig: new Set(), istTot: () => false })
  const zeilen: Zeile[] = [...titles.values()].map((t) => [t.id, (t.streams ?? []).map((s) => s.platform), (t.watchLinks ?? []).map((w) => w.name)])
  console.log(JSON.stringify(zeilen))
}

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

if (process.argv[2] === '--kind') {
  await kind()
} else {
  console.log('\nStaffelwahl im Wege-Bau (Black Clover Staffel 2 nachgebaut):')
  const wurzel = mkdtempSync(join(tmpdir(), 'jw-folgenlage-'))
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), JSON.stringify(JW))
  writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data', 'ankuendigungen.yaml'), 'eintraege: []\n')
  writeFileSync(join(wurzel, 'data', 'shop-wege-falsches-ziel.yaml'), '[]\n')
  const r = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), '--kind'], { encoding: 'utf8', windowsHide: true, timeout: 120000, env: { ...process.env, AK_ROOT: wurzel } })
  rmSync(wurzel, { recursive: true, force: true })
  const json = r.stdout.split('\n').filter((z) => z.startsWith('[')).pop()
  const erg = json ? (JSON.parse(json) as Zeile[]) : undefined
  pruefe('Kindprozess lief bis zum Ende', r.status === 0 && Boolean(erg), { status: r.status, err: r.stderr.slice(-600) })
  const von = (id: number) => erg?.find(([i]) => i === id)
  const alles = (id: number) => [...(von(id)?.[1] ?? []), ...(von(id)?.[2] ?? [])]
  pruefe("Kontrolle: derselbe Eintrag an einem Titel ohne Reihe legt Netflix, Pluto TV und Disney+ an", alles(OHNE_REIHE).includes('Netflix') && alles(OHNE_REIHE).includes('Pluto TV') && alles(OHNE_REIHE).includes('disneyplus'), alles(OHNE_REIHE))
  pruefe('Staffel 2: kein Netflix, kein Pluto TV (Runde ohne jeden Weg)', !alles(S2).includes('Netflix') && !alles(S2).includes('Pluto TV'), alles(S2))
  pruefe('Staffel 2: kein Disney+ (Abo-Runde mit deutschem Ton an Staffel 1)', !alles(S2).includes('disneyplus') && !alles(S2).includes('Disney Plus'), alles(S2))
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
