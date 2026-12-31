/**
 * Zusicherung: DTSTAMP der Abo-Feeds folgt der Erzeugungszeit des Baus (`meta.generatedAt`), nicht einem festen Datum
 * (B7, 03.12.2026). Dazu die Titel-Links des News-Feeds (25.12.2026): eigene Kennung wie in den Abo-Feeds. Der echte Aufrufer `schreibeAboFeeds` läuft gegen eine Wegwerf-Wurzel (AK_ROOT); keine echte Uhr.
 * Aufruf: `npx tsx pipeline/check-ics-dtstamp.ts`
 */
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ReleaseEvent, Title, DataMeta, PlatformId } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ics-dtstamp-'))
process.env.AK_ROOT = join(wurzel, 'wurzel')
// grundlagen.ts liest beim Laden Dateien aus data/ (nur lesend): Verweis auf den Bestand; die Ausgabe (public/data) landet in der Wegwerf-Wurzel.
mkdirSync(process.env.AK_ROOT, { recursive: true })
symlinkSync(join(process.cwd(), 'data'), join(process.env.AK_ROOT, 'data'), 'junction')
// Kennungen liest schreibeAboFeeds relativ zum Arbeitsordner: eigene Kulisse.
mkdirSync(join(wurzel, 'data'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kennungen.json'), JSON.stringify({ titel: [[1, 101], [2, 102], [3, 103]] }))
const { schreibeAboFeeds } = await import('./bau/14-ics.ts') // liest beim Laden relativ zum Arbeitsordner (Repo)
process.chdir(wurzel)

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!ok) verletzt++
}

const ev = (i: number, platform: PlatformId): ReleaseEvent =>
  ({ id: `t${i}@2099-01-0${i}#1`, releaseSlug: 't', titleId: 100 + i, name: `Titel ${i}`, date: `2099-01-0${i}`, time: '17:00', releaseType: 'weekly', platform, episode: 1, episodeCount: 12 }) as ReleaseEvent

function baue(generatedAt: string): Record<string, string[]> {
  const meta = { generatedAt, titleCount: 2, releaseCount: 2, eventCount: 2 } as unknown as DataMeta
  schreibeAboFeeds({ newsFuerRss: undefined, events: [ev(1, 'crunchyroll'), ev(2, 'netflix'), ev(3, 'crunchyroll')], platforms: ['crunchyroll', 'netflix'], allTitles: [101, 102, 103].map((id) => ({ id, genres: ['Action'] })) as unknown as Title[], genres: ['Action'], meta, keywords: [] })
  const stempel = (datei: string) => readFileSync(join(process.env.AK_ROOT!, 'public/data/feeds', datei), 'utf8').split('\r\n').filter((z) => z.startsWith('DTSTAMP:'))
  return { all: stempel('all.ics'), cr: stempel('platform-crunchyroll.ics'), nf: stempel('platform-netflix.ics'), genre: stempel('genre-action.ics') }
}

/** Jeder Feed hat `anzahl` Termine, alle mit dem Stempel `soll`. */
const traegt = (z: string[] | undefined, anzahl: number, soll: string) => z?.length === anzahl && z.every((s) => s === `DTSTAMP:${soll}`)

const a = baue('2099-01-01T08:30:15.000Z')
pruefe('all.ics: alle drei Termine tragen den Bauzeitpunkt', traegt(a.all, 3, '20990101T083015Z'), a.all)
pruefe('Plattform-Feeds (Crunchyroll 2, Netflix 1) tragen ihn auch', traegt(a.cr, 2, '20990101T083015Z') && traegt(a.nf, 1, '20990101T083015Z'), a)
pruefe('Genre-Feed trägt ihn auch', traegt(a.genre, 3, '20990101T083015Z'), a.genre)
const b = baue('2099-01-02T19:45:00.000Z')
pruefe('späterer Bau: DTSTAMP folgt in allen Feeds mit', [b.all, b.cr, b.nf, b.genre].every((z) => z!.every((s) => s === 'DTSTAMP:20990102T194500Z')), b)

const meldung = (titelId: number) => ({ am: '2099-01-01', titelId, titel: 'Titel', slug: 't', meldungen: [{ art: 'kino', platform: 'kino', datum: '2099-02-01' }] })
schreibeAboFeeds({ newsFuerRss: [meldung(101), meldung(103)] as never, events: [], platforms: [], allTitles: [{ id: 102 }, { id: 103 }] as Title[], genres: [], meta: { generatedAt: '2099-01-01T00:00:00.000Z' } as unknown as DataMeta, keywords: [] })
const rss = readFileSync(join(process.env.AK_ROOT!, 'public/data/feeds/news.xml'), 'utf8')
const links = [...rss.matchAll(/<item>.*?<link>https:\/\/anime-kalender\.de\/([^<]*)<\/link>/g)].map((m) => m[1])
pruefe('news.xml: die Links nennen die eigene Kennung; auf die Titelseite nur, wer im Hauptbestand steht (101 → 1 nicht, 103 → 3 ja)', links.join() === '#/news?t=1,t/3/', links)
pruefe('news.xml: die guid bleibt (sonst zeigen Feedreader alles neu)', rss.includes('>2099-01-01-101</guid>') && rss.includes('>2099-01-01-103</guid>'), rss.match(/<guid[^<]*<\/guid>/g))

process.chdir(tmpdir()) // Windows löscht den eigenen Arbeitsordner nicht
rmSync(wurzel, { recursive: true, force: true })
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'ICS-DTSTAMP: folgt dem Bauzeitpunkt.')
process.exit(verletzt ? 1 : 0)
