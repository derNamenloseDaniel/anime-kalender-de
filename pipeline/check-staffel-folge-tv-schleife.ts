/**
 * Zusicherung (F157, 24.11.2026): **Die Bauschleife schreibt `staffelFolge` an Fernsehtermine** — `rolleTermineAus`
 * (`pipeline/bau/10-termine.ts`) ruft `schreibeTvStaffelFolgen` wirklich auf. Ein Termin am Sendeplatz einer Sendung, deren Folgentitel die
 * Wikipedia-Liste eindeutig zuordnet, läuft durch die ganze Schleife und muss mit Staffel und Folge herauskommen. Läuft in `check:bestand`.
 *
 * Zwei Läufe: am Bestand je Titel mit Staffelgrenzen, der eine zuordenbare Sendung in `data/tv-programm.json` hat, und an einem Kunstfall mit
 * erfundenem Programm. Das Programm verliert Sendungen nach 120 Tagen (`aelteresEntfernen`): Ohne Sendung am Bestand steht eine Warnung im
 * Lauf-Log, rot wird die Prüfung davon nicht (23.12.2026, sie hing allein an 158871).
 */
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import { melde } from './lib/quarantaene.ts'

const REGEL = 'staffel-folge-tv-schleife'
/** Der Titel des Kunstfalls: Er braucht Staffelgrenzen in `data/curated/horizonte-staffeln.yaml`, Sendungen und Folgenliste sind erfunden. */
const KUNST_ID = 158871
const KUNST_FOLGEN = ['Kunstfolge Alpha', 'Kunstfolge Beta']
const kunstTag = (i: number) => `2030-01-0${i + 1}`

/* Die Schleife schreibt nach `data/` (Sprecher-Zählung): Sie läuft gegen eine Kulisse (`AK_ROOT`) mit nur den gelesenen Eingaben. */
if (!process.env.AK_ROOT) {
  const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
  let status = 0
  for (const lauf of ['bestand', 'kunst']) {
    const wo = mkdtempSync(join(tmpdir(), 'staffel-folge-tv-schleife-'))
    try {
      /*
        Die Sammlerdateien stehen mit Pfad da (`check-sammler-lesezugriffe.ts` sieht sie so), die Handdateien ohne `data/`:
        `tools/check-workflows.mjs` hielte sie in einer schreibenden Datei sonst für Schreibziele der Pipeline.
      */
      const hand = ['curated/horizonte-staffeln.yaml', 'curated/pokemon-staffeln.yaml', 'kino-ankuendigungen.yaml', 'ankuendigungen.yaml', 'ohne-synchro-von-hand.yaml'].map((n) => join('data', n))
      for (const d of ['data/tv-programm.json', 'data/wikipedia-folgen.json', ...hand]) {
        mkdirSync(dirname(join(wo, d)), { recursive: true })
        cpSync(join(repo, d), join(wo, d))
      }
      if (lauf === 'kunst') schreibeKunstProgramm(wo)
      const r = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], { env: { ...process.env, AK_ROOT: wo, TV_SCHLEIFE_LAUF: lauf }, stdio: 'inherit', timeout: 120_000 })
      if (r.status !== 0) {
        console.error(`✖ check-staffel-folge-tv-schleife: Lauf „${lauf}“ in der Kulisse endete mit ${r.status}`)
        status = 1
      }
    } finally {
      rmSync(wo, { recursive: true, force: true })
    }
  }
  process.exit(status)
}

function schreibeKunstProgramm(wo: string): void {
  const sendungen = Object.fromEntries(KUNST_FOLGEN.map((folge, i) => [`kunst-${i}`, { titleId: KUNST_ID, titel: 'Kunstreihe', folge, sender: 'Kunstsender', start: `${kunstTag(i)}T10:00:00+01:00`, ende: `${kunstTag(i)}T10:30:00+01:00`, gesehenAm: kunstTag(0) }]))
  writeFileSync(join(wo, 'data/tv-programm.json'), JSON.stringify({ sendungen }))
  const folgen = KUNST_FOLGEN.map((dt, i) => ({ nr: i + 1, st: i + 1, dt }))
  writeFileSync(join(wo, 'data/wikipedia-folgen.json'), JSON.stringify({ titel: { [KUNST_ID]: { folgen } } }))
}

const { rolleTermineAus } = await import('./bau/10-termine.ts')
const { ladeTvStaffelEingaben, schreibeTvStaffelFolgen } = await import('./bau/staffel-folge-tv.ts')

interface Fall { sender: string; date: string; time: string; staffelFolge: [number, number]; episode: number }
const eingaben = ladeTvStaffelEingaben()
let verstoesse = 0
function verletzt(id: number, grund: string, ausfuehrlich: string): void {
  verstoesse++
  melde(id, REGEL, grund)
  console.error(`✖ check-staffel-folge-tv-schleife: ${ausfuehrlich}`)
}

/** Die erste Sendung eines Titels, deren Folgentitel eindeutig ist: Sender, Tag, Uhrzeit und die Staffel/Folge, die die Regel ihr gibt. */
function ersteZuordenbare(id: number): Fall | undefined {
  const g = eingaben.grenzen.find((x) => x.anilistId === id)!
  for (const s of eingaben.sendungen.filter((x) => x.titleId === id)) {
    const probe = { id: 'p', releaseSlug: 'p', titleId: id, platform: 'tv', sender: s.sender, date: s.start.slice(0, 10), time: s.start.slice(11, 16) } as never
    schreibeTvStaffelFolgen([probe], eingaben)
    const sf = (probe as { staffelFolge?: [number, number] }).staffelFolge
    if (sf) return { sender: s.sender, date: s.start.slice(0, 10), time: s.start.slice(11, 16), staffelFolge: sf, episode: g.staffeln.find((x) => x.nr === sf[0])!.von - 1 + sf[1] }
  }
  return undefined
}

/** Ein Termin an diesem Sendeplatz läuft durch die Schleife und muss `soll` tragen. */
function pruefeSchleife(titel: Title, fall: Fall, soll: [number, number]): void {
  const release = {
    slug: 'probe-tv',
    titleId: titel.id,
    name: 'Probe',
    platform: 'tv',
    sender: fall.sender,
    releaseType: 'weekly',
    sources: ['https://www.tv.de/'],
    schedule: { firstEpisodeDate: fall.date, time: fall.time, episodeCount: 1, firstEpisodeNumber: fall.episode },
  } as unknown as Release
  const { events } = rolleTermineAus({ releases: [release], titles: new Map([[titel.id, titel]]), jpStart: new Map() })
  const ev = events.find((e) => e.releaseSlug === 'probe-tv' && e.platform === 'tv')
  if (JSON.stringify(ev?.staffelFolge) === JSON.stringify(soll)) return void console.log(`  ✓ ${titel.id}: ${fall.date} → Staffel ${soll.join(' Folge ')}`)
  verletzt(titel.id, 'Fernsehtermin kam ohne staffelFolge aus rolleTermineAus', `Termin ${fall.date} ${fall.time} ${fall.sender} kam ohne staffelFolge ${JSON.stringify(soll)} aus rolleTermineAus (${JSON.stringify(ev)})`)
}

function bestandsLauf(): void {
  const titelRoh = JSON.parse(readFileSync(new URL('../public/data/titles.json', import.meta.url), 'utf8')) as Title[] | { titles: Title[] }
  const titelAlle = Array.isArray(titelRoh) ? titelRoh : titelRoh.titles
  let faelle = 0
  for (const g of eingaben.grenzen) {
    const titel = titelAlle.find((t) => t.id === g.anilistId)
    if (!titel) {
      verletzt(g.anilistId, 'Titel mit Staffelgrenzen fehlt im Bestand', `Titel ${g.anilistId} fehlt in public/data/titles.json`)
      continue
    }
    const fall = ersteZuordenbare(g.anilistId)
    if (!fall) continue
    faelle++
    pruefeSchleife(titel, fall, fall.staffelFolge)
  }
  if (!faelle) console.log('⚠ WARNUNG check-staffel-folge-tv-schleife: keine zuordenbare Sendung im Bestand (data/tv-programm.json), nur der Kunstfall hat geprüft')
}

/** Beide erfundenen Sendungen, mit festem Soll: Staffel 1, Folge 1 und 2. */
function kunstLauf(): void {
  const titel = { id: KUNST_ID, slug: 't-kunst', titleDe: 'Kunstreihe', streams: [], watchLinks: [] } as unknown as Title
  KUNST_FOLGEN.forEach((_, i) => pruefeSchleife(titel, { sender: 'Kunstsender', date: kunstTag(i), time: '10:00', staffelFolge: [1, i + 1], episode: i + 1 }, [1, i + 1]))
}

if (process.env.TV_SCHLEIFE_LAUF === 'kunst') kunstLauf()
else bestandsLauf()
console.log(`VERSTÖSSE: ${verstoesse}`)
process.exit(verstoesse ? 1 : 0)
