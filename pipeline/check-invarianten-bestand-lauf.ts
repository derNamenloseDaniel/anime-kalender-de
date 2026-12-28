/**
 * Prozess-Test für `pipeline/check-invarianten-bestand.ts` (Q9aa, 05.12.2026): Der Wächter muss als eigener Prozess mit Exit 1 und `VERSTÖSSE: <n>` enden,
 * wenn der Bestand eine Invariante verletzt (Kanal-Weg fehlt, Slug doppelt) oder keiner da ist, und mit Exit 0 und `VERSTÖSSE: 0` bei sauberem Bestand
 * (Prime-Weg in `url` wie in `seite`). Läuft auf einer Wegwerf-Wurzel (`AK_ROOT`), nie am echten Bestand. Aufruf: `npm run check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { KANAL_FAELLE } from './check-invarianten-kanal.ts'

const REPO = join(import.meta.dirname, '..')
const TSX = createRequire(join(REPO, 'package.json')).resolve('tsx/cli')
const SKRIPT = join(REPO, 'pipeline', 'check-invarianten-bestand.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, info: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(info)}`)
}

type Weg = { platform: string; url: string; seite?: string }
const titel = (id: number, streams: Weg[]) => ({ id, titleRomaji: `T${id}`, titleEnglish: `T${id}`, streams })
/** Prime-Weg eines Kanal-Falls: Adresse in `url` (alt) oder, nach der gti-Umstellung, in `seite`. */
const primeWeg = (asin: string, inSeite: boolean): Weg => (inSeite
  ? { platform: 'primevideo', url: 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.test', seite: `https://www.amazon.de/dp/${asin}` }
  : { platform: 'primevideo', url: `https://www.amazon.de/dp/${asin}` })
const kanalTitel = (inSeite: boolean, ohne: number[] = []) => KANAL_FAELLE.map(([id, asin]) => titel(id, ohne.includes(id) ? [] : [primeWeg(asin, inSeite)]))
const release = (slug: string, titleId: number) => ({ slug, titleId, name: slug, platform: 'adn', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-09-01' }, year: 2026, sources: ['x'] })

/** Wegwerf-Wurzel mit den Dateien, die der Bestandslauf liest; der Wächter als Prozess, beide Ströme zusammen. */
function lauf(titles: unknown[] | null, releases: unknown[] = []): { status: number | null; text: string } {
  const wurzel = mkdtempSync(join(tmpdir(), 'invarianten-bestand-'))
  try {
    mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
    mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true }) // der Lauf liest das Verzeichnis beim Laden der Bauphasen
    for (const y of ['dub-confirmed.yaml', 'ohne-synchro-von-hand.yaml', 'anisearch-ids-hand.yaml', 'kino-ankuendigungen.yaml']) writeFileSync(join(wurzel, 'data', y), '[]\n')
    writeFileSync(join(wurzel, 'data', 'amazon-gti-belegt.json'), '{}\n') // die gti-Tabelle, mit der ein Kanal-Weg über eine Schwesterseite gilt
    if (titles) {
      const d = (datei: string, inhalt: unknown) => writeFileSync(join(wurzel, 'public', 'data', datei), JSON.stringify(inhalt))
      d('titles.json', titles)
      d('releases.json', releases)
      d('events.json', [])
      d('meta.json', { titleCount: titles.length, releaseCount: releases.length, eventCount: 0 })
      d('ohne-synchro.json', [])
      d('cartoons.json', [])
      d('animationsfilme.json', [])
      d('franchises.json', {})
    }
    const r = spawnSync(process.execPath, [TSX, SKRIPT], { cwd: REPO, encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, AK_ROOT: wurzel } })
    return { status: r.status, text: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

console.log('\nBestandslauf der Invarianten als Prozess:')
const sauberUrl = lauf(kanalTitel(false))
pruefe('sauberer Bestand, Prime-Weg in url: Exit 0, VERSTÖSSE: 0, keine Marke', sauberUrl.status === 0 && !sauberUrl.text.includes('"titleId"') &&sauberUrl.text.includes('VERSTÖSSE: 0'), sauberUrl.text.slice(-400))
const sauberSeite = lauf(kanalTitel(true))
pruefe('sauberer Bestand, Prime-Weg in seite (nach gti): Exit 0, VERSTÖSSE: 0', sauberSeite.status === 0 && sauberSeite.text.includes('VERSTÖSSE: 0'), sauberSeite.text.slice(-400))
const sauberMitRelease = lauf([...kanalTitel(false), titel(900001, [])], [release('a-s1', 900001), release('b-s1', 900001)])
pruefe('sauberer Bestand mit zwei Releases verschiedener Slugs: Exit 0', sauberMitRelease.status === 0 && sauberMitRelease.text.includes('VERSTÖSSE: 0'), sauberMitRelease.text.slice(-400))

const ohneWeg = lauf(kanalTitel(false, [4155]))
pruefe('Kanal-Weg fehlt (Titel 4155 ohne Streams): Exit 1, VERSTÖSSE: 1, Marke für 4155',
  ohneWeg.status === 1 && ohneWeg.text.includes('Titel 4155: der Prime-Weg B0DQM5BCFD (Kanal) fehlt im Bestand') && /^VERSTÖSSE: 1$/m.test(ohneWeg.text) && ohneWeg.text.includes('"titleId":4155'), ohneWeg.text.slice(-500))
const zweiOhne = lauf(kanalTitel(true, [4155, 100010]))
pruefe('zwei Kanal-Wege fehlen (4155, 100010): Exit 1, VERSTÖSSE: 2, zwei Marken', zweiOhne.status === 1 && /^VERSTÖSSE: 2$/m.test(zweiOhne.text) &&zweiOhne.text.includes('"titleId":4155') && zweiOhne.text.includes('"titleId":100010'), zweiOhne.text.slice(-500))
const slugDoppelt = lauf([...kanalTitel(false), titel(900001, [])], [release('a-s1', 900001), release('a-s1', 900001)])
pruefe('doppelter Slug im Bestand: Exit 1, VERSTÖSSE ab 1', slugDoppelt.status === 1 && slugDoppelt.text.includes('der Slug kommt mehrfach vor') && /^VERSTÖSSE: [1-9]\d*$/m.test(slugDoppelt.text), slugDoppelt.text.slice(-500))
const keiner = lauf(null)
pruefe('kein Bestand (Lauf stürzt ab): Exit 1, VERSTÖSSE: 1, nie grün', keiner.status === 1 && /^VERSTÖSSE: 1$/m.test(keiner.text), keiner.text.slice(-500))

process.exit(verletzt ? 1 : 0)
