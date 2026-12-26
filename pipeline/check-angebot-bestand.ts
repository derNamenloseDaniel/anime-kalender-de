/**
 * Zusicherung am gebauten Bestand (`public/data`): jedes „Im Angebot seit“-Release (`dateMeaning: 'available-from'`) hat seinen Termin, der Termin trägt die Marke
 * `imAngebot` (oder `erstausgabe`, wo es laut aniSearch oder „weltweit exklusiv“ in der Quelle der erste Tag der deutschen Fassung ist), und der Titel steht im Kern (`titles-core.json`), den der Kalender lädt. Bis 13.10.2026 fehlten alle 108 späten Releases (`motn-*`, `anisearch-*`):
 * ihre Termine entstanden vor dem Anhängen der Releases (`pipeline/bau/13-7-angebot-termine.ts`).
 * Läuft in `check:bestand`, nicht in `check:logic` (der Bestand liegt hinter neueren Rohdaten zurück).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { STICHTAG_AB } from './bau/angebot-stichtag.ts'
import { releasesOhneQuelle } from './lib/release-ohne-quelle.ts'
import { erstausgabeBeimAnbieterBis } from '../shared/verlag-anbieter.ts'
import { istNurUntertitel } from '../shared/nur-deutsch.ts'
import { ROOT } from './lib/util.ts'
import { meldeTitel } from './lib/quarantaene.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
/** Zusicherung „keiner dieser Funde“: je betroffenem Titel eine Marke, die ersten fünf Funde im Fehler. */
function keine<T extends { titleId: number }>(name: string, funde: T[], zeige: (f: T) => string, genug = true): void {
  meldeTitel(funde.map((f) => f.titleId), 'angebot', `verletzt: ${name}`)
  pruefe(name, genug && !funde.length, funde.slice(0, 5).map(zeige))
}
const slug = (r: Release): string => r.slug
const lies = <T>(datei: string): T => JSON.parse(readFileSync(resolve(ROOT, 'public/data', datei), 'utf8')) as T

console.log('\n„Im Angebot seit“ im Bestand:')
{
  const katalog = lies<Release[]>('releases.json').filter((r) => r.dateMeaning === 'available-from' && !r.widerlegt && r.schedule?.firstEpisodeDate)
  /* Kommt nur die Untertitelfassung dazu (`sprache: omu`), steht nichts im Kalender (Conan 1–150 und 151–235, PR 7958). */
  const releases = katalog.filter((r) => !istNurUntertitel(r))
  const termine = new Map(lies<ReleaseEvent[]>('events.json').map((e) => [e.releaseSlug, e]))
  const kern = new Set(lies<Title[]>('titles-core.json').map((t) => t.id))
  const ohneTermin = releases.filter((r) => !termine.has(r.slug))
  keine(`alle ${releases.length} Katalog-Releases haben einen Termin`, ohneTermin, slug, releases.length > 0)
  const omuMitTermin = katalog.filter((r) => istNurUntertitel(r) && termine.has(r.slug))
  keine('kein Katalog-Release nur mit Untertiteln hat einen Termin', omuMitTermin, slug)
  const ohneMarke = releases.filter((r) => termine.has(r.slug) && !termine.get(r.slug)!.imAngebot && !termine.get(r.slug)!.erstausgabe)
  keine('jeder dieser Termine trägt „imAngebot“ oder „erstausgabe“', ohneMarke, slug)
  const beides = [...termine.values()].filter((e) => e.imAngebot && e.erstausgabe)
  keine('kein Termin trägt beide Marken', beides, (e) => e.id)
  const titel = new Map(lies<Title[]>('titles.json').map((t) => [t.id, t]))
  const exklusiv = new Set(lies<Release[]>('releases.json').filter((r) => r.exklusivBeleg && r.sources?.includes(r.exklusivBeleg)).map(slug))
  const falsch = [...termine.values()].filter((e) => e.erstausgabe && titel.get(e.titleId)?.deErstausgabe?.von !== e.date && !exklusiv.has(e.releaseSlug))
  keine('jede Erstveröffentlichung liegt auf dem aniSearch-Erstausgabetag des Titels oder nennt den Artikel „weltweit exklusiv“', falsch, (e) => e.id)
  /* Eine MOTN-Neulistung beim Erstausgabe-Anbieter ist kein „Neu bei …“ (Exception: Netflix seit 13.10.2022, Feed „new“ am 25.11.2026). */
  const neulistung = releases.filter((r) => r.slug.startsWith('motn-') && r.schedule.firstEpisodeDate !== titel.get(r.titleId)?.deErstausgabe?.von && erstausgabeBeimAnbieterBis(titel.get(r.titleId)?.deErstausgabe, r.platform, r.schedule.firstEpisodeDate))
  keine('kein „Neu bei …“ aus MOTN beim Anbieter, der den Titel laut aniSearch schon vorher führte', neulistung, slug)
  /* Alle Releases des Titels, auch Disc und Fernsehen: ein früherer Termin heißt, die Synchro war nicht „zuerst“ hier (Bleach, Snowball Earth). */
  const alle = lies<Release[]>('releases.json').filter((r) => !r.widerlegt && r.schedule?.firstEpisodeDate)
  const fruehesterTag = new Map<number, string>()
  for (const r of alle) {
    const tag = r.schedule.firstEpisodeDate
    if (tag < (fruehesterTag.get(r.titleId) ?? '9999')) fruehesterTag.set(r.titleId, tag)
  }
  const nichtErst = [...termine.values()].filter((e) => e.erstausgabe && (fruehesterTag.get(e.titleId) ?? e.date) < e.date)
  keine('keine Erstveröffentlichung, wenn der Titel einen früheren Termin hat (Disc eingeschlossen)', nichtErst, (e) => e.id)
  const ohneKern = releases.filter((r) => termine.has(r.slug) && !kern.has(r.titleId))
  keine('jeder Titel mit solchem Termin steht im Kern (Cover und Name für die Karte)', ohneKern, (r) => `${r.slug}:${r.titleId}`)
  const jeTag = new Map<string, number>()
  for (const r of releases.filter((x) => x.slug.startsWith('motn-'))) jeTag.set(`${r.platform} ${r.schedule.firstEpisodeDate}`, (jeTag.get(`${r.platform} ${r.schedule.firstEpisodeDate}`) ?? 0) + 1)
  const wellen = [...jeTag].filter(([, n]) => n >= STICHTAG_AB)
  pruefe('kein Erfassungsstichtag als Termin (Anbieter, Tag, Zahl)', !wellen.length, wellen)
  /* Kein Termin ohne Quelle, am fertigen Bestand: `pruefeErgebnis` läuft in Phase 10 und sieht die später angehängten Releases (Phase 13) nie (05.11.2026: 15 ohne `sources`). */
  const bestand = lies<Release[]>('releases.json')
  const slugsOhneQuelle = new Set(releasesOhneQuelle(bestand))
  const ohneQuelle = bestand.filter((r) => slugsOhneQuelle.has(r.slug))
  console.log(`  Releases ohne Quelle: ${ohneQuelle.length}`)
  keine('jedes Release trägt mindestens eine Quelle (sources)', ohneQuelle, slug)
  const frueh = releases.filter((r) => /^(motn|anisearch)-/.test(r.slug) && r.schedule.firstEpisodeDate < '2026-01-01')
  keine('die späten Angebots-Releases beginnen alle ab 2026 (Daniels Grenze vom 27.08.2026)', frueh, slug)
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('\nOK')
console.log('VERSTÖSSE: 0')
