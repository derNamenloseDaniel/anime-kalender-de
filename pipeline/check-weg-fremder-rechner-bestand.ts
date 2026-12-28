/**
 * Bestandswache: **Der Knopf öffnet den Anbieter, den er nennt.** Jeder Weg (`streams`) aller Titeldateien und jede Terminadresse
 * (`releases.json`) liegt auf einem Rechner des genannten Anbieters. Anlass (28.12.2026): 77 Filme und 27 Cartoons nannten „RTL+“ oder
 * „Crunchyroll“ und öffneten Amazon, weil ein Amazon-Kanal als der Anbieter galt (`bau/westlich-adressen.ts`).
 * Einzige Ausnahme: ein Anbieter ohne eigene Webseite (`hatKeineEigeneSeite`, Aniverse) liegt bei Amazon.
 * Rot bei einer leeren Datei. Test: `check-westlich-adressen.ts`.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { adressePasst } from '../shared/adresse-passt.ts'
import { hatKeineEigeneSeite } from '../shared/kanal-anbieter.ts'
import type { PlatformId, Release, Title } from '../shared/types.ts'
import { meldeTitel } from './lib/quarantaene.ts'

const TITELDATEIEN = ['titles', 'cartoons', 'animationsfilme', 'ohne-synchro']

const passt = (url: string | undefined, platform: PlatformId): boolean =>
  !url || adressePasst(url, platform) || (hatKeineEigeneSeite(platform) && adressePasst(url, 'primevideo'))

export function main(wurzel: string): number {
  const lies = <T>(name: string): T[] => JSON.parse(readFileSync(join(wurzel, 'public', 'data', `${name}.json`), 'utf8')) as T[]
  const funde: { id: number; text: string }[] = []
  const leer: string[] = []
  let wege = 0
  for (const name of TITELDATEIEN) {
    const titel = lies<Title>(name)
    if (!titel.length) leer.push(name)
    for (const t of titel) {
      for (const s of t.streams ?? []) {
        wege++
        if (!passt(s.url, s.platform) || !passt(s.seite, s.platform)) funde.push({ id: t.id, text: `${name} ${t.id}: ${s.platform} öffnet ${s.url}` })
      }
    }
  }
  const releases = lies<Release>('releases')
  if (!releases.length) leer.push('releases')
  for (const r of releases) if (!passt(r.platformUrl, r.platform)) funde.push({ id: r.titleId, text: `Termin ${r.slug}: ${r.platform} öffnet ${r.platformUrl}` })

  meldeTitel(funde.map((f) => f.id), 'weg-fremder-rechner-bestand', 'Knopf nennt einen Anbieter und öffnet einen anderen')
  for (const f of funde.slice(0, 20)) console.error(`  ✖ ${f.text}`)
  for (const name of leer) console.error(`  ✖ public/data/${name}.json ist leer`)
  if (!funde.length && !leer.length) console.log(`  ✓ ${wege} Wege und ${releases.length} Termine öffnen den Anbieter, den sie nennen`)
  console.log(`VERSTÖSSE: ${funde.length + leer.length}`)
  return funde.length || leer.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  process.exit(main(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url))))
}
