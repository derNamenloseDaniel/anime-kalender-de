/**
 * Belegstärke aus Disc-Terminen (28.12.2026, N203) gegen eine Kulisse (`AK_ROOT`, erfundene Kennungen ab 900001): Nennt der Handeintrag einer Disc die
 * deutsche Tonspur und ist ihr gebauter Tag vorbei, ist der Titel nicht mehr `low`. Alles andere hebt nicht. Läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'

const HEUTE = '2026-12-28'
/** Kennung, Notiz am Handeintrag, gebauter Tag, erwartet gehoben; `extra` ergänzt das gebaute Release. */
type Fall = { id: number; name: string; notiz?: string; tag: string; hebt: boolean; extra?: Partial<Release>; art?: string }
const FAELLE: Fall[] = [
  { id: 900001, name: 'Tonspur mit Format, Tag vorbei', notiz: 'Deutsche Tonspur (DTS-HD MA 2.0 Mono), limitiert.', tag: '2022-11-25', hebt: true },
  { id: 900002, name: 'Tonspur ohne Format, Tag gestern', notiz: 'Deutsche Tonspur, dazu Japanisch.', tag: '2026-12-27', hebt: true },
  { id: 900003, name: 'ohne Notiz', tag: '2026-10-30', hebt: false },
  { id: 900004, name: 'Notiz nennt nur eine Ankündigung', notiz: 'Deutsche Tonspur angekündigt.', tag: '2026-10-30', hebt: false },
  { id: 900005, name: 'Notiz verneint', notiz: 'Keine deutsche Tonspur; nur Japanisch.', tag: '2026-10-30', hebt: false },
  { id: 900006, name: 'Tag heute', notiz: 'Deutsche Tonspur.', tag: HEUTE, hebt: false },
  { id: 900007, name: 'verschoben: Handtag vorbei, gebauter Tag in der Zukunft', notiz: 'Deutsche Tonspur.', tag: '2027-03-26', hebt: false },
  { id: 900008, name: 'zweiter Kandidat liegt in der Zukunft', notiz: 'Deutsche Tonspur.', tag: '2026-12-18', hebt: false, extra: { disputedDates: [{ date: '2027-01-15', source: 'x' }] } },
  { id: 900009, name: 'kein Disc-Termin', notiz: 'Deutsche Tonspur.', tag: '2022-11-25', hebt: false, art: 'movie' },
]

const kulisse = mkdtempSync(join(tmpdir(), 'belegstaerke-disc-'))
process.env.AK_ROOT = kulisse
mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
writeFileSync(join(kulisse, 'data', 'synchron-forum-treffer.yaml'), '# leer\n')
writeFileSync(join(kulisse, 'data', 'dub-confirmed.yaml'), '[]\n')
writeFileSync(
  join(kulisse, 'data', 'curated', 'disc.yaml'),
  FAELLE.map(
    (f) => `- slug: k-${f.id}\n  anilistId: ${f.id}\n  platform: disc\n  releaseType: ${f.art ?? 'disc'}\n${f.notiz ? `  note: "${f.notiz}"\n` : ''}  schedule: { firstEpisodeDate: "2022-01-01" }\n`,
  ).join(''),
)
const releases = FAELLE.map((f) => ({ slug: `k-${f.id}`, titleId: f.id, platform: 'disc', releaseType: f.art ?? 'disc', schedule: { firstEpisodeDate: f.tag }, sources: [], ...f.extra }) as unknown as Release)

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

try {
  const { ladeBelegsignale, belegstaerke } = await import('./lib/belegstaerke.ts')
  console.log('\nBelegstärke: Disc mit deutscher Tonspur')
  const signale = ladeBelegsignale(releases, HEUTE)
  const titel = (id: number, extra: Partial<Title> = {}) => ({ id, streams: [], ...extra }) as unknown as Title
  for (const f of FAELLE) {
    const stufe = belegstaerke(titel(f.id), signale)
    pruefe(`${f.name}: ${f.hebt ? 'normal' : 'low'}`, stufe === (f.hebt ? 'normal' : 'low'), stufe)
  }
  const mitErstausgabe = belegstaerke(titel(900001, { deErstausgabe: { synchro: true } } as Partial<Title>), signale)
  pruefe('Disc plus Erstausgabe derselben Ausgabe zählt einmal: normal', mitErstausgabe === 'normal', mitErstausgabe)
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nBelegstärke (Disc): alle Zusicherungen halten.')
