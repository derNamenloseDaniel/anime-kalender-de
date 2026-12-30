/**
 * Zusicherung: Jede angebotene und jede je gebaute Plattform hat immer eine gültige Kalenderdatei (N59, 25.12.2026). Vorher gab es
 * `platform-<p>.ics` nur bei Terminen ab heute minus 7 Tagen: Die Abo-Seite bot „Aniverse“ an (404), und wer eine ruhige
 * Plattform abonniert hatte, bekam 404. RFC 5545 verlangt mindestens eine Komponente je Kalender, darum trägt ein leerer Feed die
 * Zeitzone. Der echte Aufrufer `schreibeAboFeeds` läuft gegen eine Wegwerf-Wurzel; keine echte Uhr, keine echten Daten.
 * Aufruf: `npx tsx pipeline/check-abo-feeds.ts`
 */
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PLATFORMS, type ReleaseEvent, type DataMeta, type PlatformId } from '../shared/types.ts'
import { buildIcs } from '../shared/ics.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'abo-feeds-'))
process.env.AK_ROOT = join(wurzel, 'wurzel')
mkdirSync(process.env.AK_ROOT, { recursive: true })
symlinkSync(join(process.cwd(), 'data'), join(process.env.AK_ROOT, 'data'), 'junction')
mkdirSync(join(wurzel, 'data'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kennungen.json'), JSON.stringify({ titel: [[1, 101]] }))
const { schreibeAboFeeds } = await import('./bau/14-ics.ts')
process.chdir(wurzel)

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!ok) verletzt++
}

/** Die je gebauten oder angebotenen Plattformen, als feste Liste: Eine gestrichene Plattform braucht eine bewusste Entscheidung. */
const DAUERHAFT = ['adn', 'aniverse', 'crunchyroll', 'disc', 'disneyplus', 'joyn', 'kino', 'netflix', 'paramountplus', 'primevideo', 'rtlplus', 'tv', 'wow', 'plutotv', 'youtube']

const lies = (ordner: string, name: string): string => (existsSync(join(ordner, name)) ? readFileSync(join(ordner, name), 'utf8') : '')
const zeilen = (ics: string, anfang: string) => ics.split('\r\n').filter((z) => z === anfang).length
/** Gültiger Kalender: Rahmen, Version, Hersteller, mindestens eine Komponente, jede geschlossen. */
function gueltig(ics: string): boolean {
  const komponenten = ['VEVENT', 'VTIMEZONE'].map((k) => [zeilen(ics, `BEGIN:${k}`), zeilen(ics, `END:${k}`)] as const)
  return ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:') && ics.endsWith('END:VCALENDAR\r\n') && komponenten.some(([a]) => a > 0) && komponenten.every(([a, z]) => a === z)
}

const ev = { id: 't@2099-01-02#1', releaseSlug: 't', titleId: 101, name: 'Titel', date: '2099-01-02', time: '17:00', releaseType: 'weekly', platform: 'crunchyroll', episode: 1, episodeCount: 12 } as ReleaseEvent
const meta = { generatedAt: '2099-01-01T00:00:00.000Z', titleCount: 1, releaseCount: 1, eventCount: 1 } as unknown as DataMeta
const feeds = join(process.env.AK_ROOT, 'public/data/feeds')
const baue = (events: ReleaseEvent[], platforms: PlatformId[]) => schreibeAboFeeds({ newsFuerRss: undefined, events, platforms, allTitles: [], genres: [], meta, keywords: [] })

baue([ev], ['crunchyroll', 'aniverse'])
const fehlend = DAUERHAFT.filter((p) => !gueltig(lies(feeds, `platform-${p}.ics`)))
pruefe('jede Plattform hat eine gültige Datei, auch ohne Termin', fehlend.length === 0, fehlend)
pruefe('die Liste umfasst jede bekannte Plattform', Object.keys(PLATFORMS).filter((p) => p !== 'unbekannt').sort().join() === [...DAUERHAFT].sort().join(), Object.keys(PLATFORMS))
pruefe('„unbekannt“ bekommt ohne Angebot keine Datei', !existsSync(join(feeds, 'platform-unbekannt.ics')))
const leer = lies(feeds, 'platform-aniverse.ics')
pruefe('leerer Feed: Name bleibt, kein Termin, eine Zeitzone', leer.includes('X-WR-CALNAME:Anime-Kalender DE – Aniverse\r\n') && zeilen(leer, 'BEGIN:VEVENT') === 0 && zeilen(leer, 'BEGIN:VTIMEZONE') === 1 && leer.includes('TZID:Europe/Berlin\r\n'), leer)
pruefe('Zeitzone nennt Sommer- und Winterzeit', zeilen(leer, 'BEGIN:DAYLIGHT') === 1 && zeilen(leer, 'BEGIN:STANDARD') === 1 && leer.includes('TZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200') && leer.includes('TZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100'))
const cr = lies(feeds, 'platform-crunchyroll.ics')
const flach = cr.replaceAll('\r\n ', '')
pruefe('Plattform-Feed: Stempel des Baus und Link mit der eigenen Kennung', flach.includes('DTSTAMP:20990101T000000Z') && flach.includes('Details: https://anime-kalender.de/t/1/'), flach)
pruefe('Feed mit Termin bleibt ohne Zeitzone', zeilen(cr, 'BEGIN:VEVENT') === 1 && zeilen(cr, 'BEGIN:VTIMEZONE') === 0, cr)

const alle = lies(feeds, 'all.ics').replaceAll('\r\n ', '')
pruefe('all.ics: Name, Stempel des Baus und Link mit der eigenen Kennung', alle.includes('X-WR-CALNAME:Anime-Kalender DE\r\n') && alle.includes('DTSTAMP:20990101T000000Z') && alle.includes('Details: https://anime-kalender.de/t/1/'), alle)

baue([ev], ['unbekannt'])
pruefe('eine angebotene Plattform bekommt immer ihre Datei', gueltig(lies(feeds, 'platform-unbekannt.ics')))

baue([], [])
pruefe('all.ics ohne jeden Termin ist gültig', gueltig(lies(feeds, 'all.ics')), lies(feeds, 'all.ics'))
pruefe('buildIcs: nur der Abo-Kalender ohne Termine trägt die Zeitzone', gueltig(buildIcs([], { abo: true })) && !buildIcs([]).includes('VTIMEZONE') && !buildIcs([ev], { abo: true }).includes('VTIMEZONE'))

/* Seitenbau: Daten aus einem früheren Bau kennen die leeren Feeds nicht; die ausgelieferten Daten bekommen sie trotzdem. */
const { ergaenzeFeeds, feedPlattformen, plattformFeed, plattformKalender } = await import('./lib/abo-feeds.ts')
pruefe('die Liste nennt Angebotenes einmal und dazu', feedPlattformen(['netflix', 'unbekannt']).join() === [...feedPlattformen([]), 'unbekannt'].join() && feedPlattformen([]).length === 15, feedPlattformen(['netflix', 'unbekannt']))
pruefe('Dateiname bleibt die Kennung, der Kalender trägt den Anzeigenamen', plattformFeed('primevideo') === 'platform-primevideo.ics' && plattformKalender('primevideo') === 'Anime-Kalender DE – Prime Video', [plattformFeed('primevideo'), plattformKalender('primevideo')])
pruefe('ohne Feed-Ordner und meta.json: alle bekannten entstehen', ergaenzeFeeds(join(wurzel, 'leer')) === 15)
const daten = join(wurzel, 'daten')
const imDist = join(daten, 'feeds')
mkdirSync(imDist, { recursive: true })
writeFileSync(join(daten, 'meta.json'), JSON.stringify({ platforms: ['netflix', 'unbekannt'] }))
writeFileSync(join(imDist, 'platform-netflix.ics'), 'vorhanden')
const neu = ergaenzeFeeds(daten)
pruefe('fehlende Feeds entstehen, auch der angebotene', [...DAUERHAFT.filter((p) => p !== 'netflix'), 'unbekannt'].every((p) => gueltig(lies(imDist, `platform-${p}.ics`))))
pruefe('die neue Datei heißt wie im Datenbau', lies(imDist, 'platform-aniverse.ics').includes('X-WR-CALNAME:Anime-Kalender DE – Aniverse\r\n'))
pruefe('vorhandene Datei bleibt unberührt', lies(imDist, 'platform-netflix.ics') === 'vorhanden')
pruefe('meldet genau die 15 neuen', neu === 15, neu)

process.chdir(tmpdir()) // Windows löscht den eigenen Arbeitsordner nicht
rmSync(wurzel, { recursive: true, force: true })
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Abo-Feeds: jede Plattform hat eine gültige Datei.')
process.exit(verletzt ? 1 : 0)
