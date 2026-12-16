/**
 * Erzeugt die Bilder, die Messenger und soziale Netze in der Link-Vorschau zeigen.
 *
 * Ein Bild je Release (1200×630, das von allen Diensten erwartete Format) mit
 * Cover, Titel, Termin, Uhrzeit, Plattform und FSK — plus ein Standardbild für
 * Links ohne Release. Das Aussehen steht in `lib/og-karte.ts`.
 *
 * Das Cover kommt vom AniList-CDN und wird lokal zwischengespeichert, damit
 * wiederholte Läufe nicht jedes Mal hundert Bilder nachladen.
 *
 * Aufruf: npm run data:og   [-- --force]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { fuerBesucher } from '../shared/nur-deutsch.ts'
import { todayIso } from '../shared/time.ts'
import { ROOT, log, readJson, warn } from './lib/util.ts'
import { zeichneKarte } from './lib/og-karte.ts'
import { kartenDaten } from './lib/og-karten-daten.ts'
import { KENNUNG_DATEI, bildMussNeu, liesKennungen, ogKennung, schreibKennungen } from './lib/og-kennung.ts'
import { zeichneStandard } from './lib/og-standard-bild.ts'
import { OG_FASSUNG } from './lib/og-fassung.ts'
import { SCHAETZ_DATEI, liesSchaetzListe, neuWegenSchaetzung, nurVorhandene, schreibSchaetzListe } from './lib/og-schaetz.ts'
import { mussNeuZeichnen, standardKarte, standardKennung } from './lib/og-standard.ts'
import { baueTagesbild } from './lib/og-tag.ts'
import { baueAnsichtBilder } from './lib/og-ansicht-bild.ts'

const OUT_DIR = resolve(ROOT, 'public/og')
const COVER_CACHE = resolve(ROOT, 'data/cache/covers')

/**
 * **Fassung des Aussehens.** Ohne sie würde ein neues Design nur neue Releases erreichen — der
 * Lauf überspringt vorhandene Bilder. Weicht die gespeicherte Fassung ab, zeichnet er einmal alle
 * neu (27.09.2026: Poster-Gestaltung). Die Kennung steht in `lib/og-fassung.ts`.
 */
const FASSUNG = OG_FASSUNG
const FASSUNG_DATEI = resolve(OUT_DIR, 'fassung.txt')
const FORCE =
  process.argv.includes('--force') || !existsSync(FASSUNG_DATEI) || readFileSync(FASSUNG_DATEI, 'utf8').trim() !== FASSUNG

/** Nur diese Slugs zeichnen (`--nur a,b`) — für Stichproben, ohne die übrigen anzufassen. */
const NUR = (() => {
  const i = process.argv.indexOf('--nur')
  return i >= 0 ? new Set(process.argv[i + 1]?.split(',')) : undefined
})()

async function loadCover(url: string | undefined): Promise<Buffer | undefined> {
  if (!url) return undefined
  mkdirSync(COVER_CACHE, { recursive: true })
  const file = resolve(COVER_CACHE, url.split('/').pop()!.replace(/[^\w.-]/g, '_'))
  if (existsSync(file)) return readFileSync(file)
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    const buffer = Buffer.from(await res.arrayBuffer())
    writeFileSync(file, buffer)
    return buffer
  } catch (err) {
    warn(`Cover nicht ladbar (${url}): ${(err as Error).message}`)
    return undefined
  }
}


/** Standardbild neu zeichnen, wenn die abgelegte Kennung nicht mehr zu seinen Eingaben passt (`lib/og-standard.ts`). */
async function standardBild(): Promise<void> {
  const datei = resolve(OUT_DIR, 'default.jpg')
  const kennungDatei = resolve(OUT_DIR, 'default.txt')
  const { belegtCount } = readJson<{ belegtCount: number }>('public/data/meta.json', { belegtCount: 0 })
  const karte = standardKarte(belegtCount)
  const kennung = standardKennung(karte)
  const abgelegt = existsSync(kennungDatei) ? readFileSync(kennungDatei, 'utf8') : undefined
  if (NUR ? !NUR.has('default') : !mussNeuZeichnen(existsSync(datei), abgelegt, kennung, FORCE)) return
  await zeichneStandard(karte, datei)
  writeFileSync(kennungDatei, `${kennung}\n`)
  log('Standard-Vorschaubild geschrieben')
}

// Titel aus Kern und `titles.json`: Der Kern kennt nur Titel, deren Release beim Schreiben schon feststand („Im Angebot seit" kommt später); Cartoons stehen nur im Kern.
async function main(): Promise<void> {
  const releases = fuerBesucher(readJson<Release[]>('public/data/releases.json', []))
  const titles = [...readJson<Title[]>('public/data/titles-core.json', []), ...readJson<Title[]>('public/data/titles.json', [])]
  const titleById = new Map(titles.map((t) => [t.id, t]))
  const today = todayIso()

  mkdirSync(OUT_DIR, { recursive: true })

  // --- Standardbild für Links ohne Release ---------------------------------
  await standardBild()

  // --- Ein Bild je Reiter mit eigener Seite (`lib/og-ansicht.ts`) ----------------
  if (!NUR || NUR.has('ansichten')) log(`${await baueAnsichtBilder(OUT_DIR, today, FORCE)} Reiter-Vorschaubilder erzeugt`)

  // --- Ein Bild je Release --------------------------------------------------
  let written = 0
  const schaetzDatei = resolve(OUT_DIR, SCHAETZ_DATEI)
  const mitSchaetzung = liesSchaetzListe(existsSync(schaetzDatei) ? readFileSync(schaetzDatei, 'utf8') : undefined)
  const kennungsDatei = resolve(OUT_DIR, KENNUNG_DATEI)
  const kennungen = liesKennungen(existsSync(kennungsDatei) ? readFileSync(kennungsDatei, 'utf8') : undefined)
  for (const release of releases) {
    const file = resolve(OUT_DIR, `${release.slug}.jpg`)
    const karte = kartenDaten(release, today)
    const kennung = ogKennung(karte)
    const neuWegenKennung = bildMussNeu(existsSync(file), kennungen.get(release.slug), kennung, false)
    const schonGezeichnet = !neuWegenKennung && !neuWegenSchaetzung(karte.fakt, release.slug, mitSchaetzung)
    if (NUR ? !NUR.has(release.slug) : !FORCE && schonGezeichnet) continue

    const title = titleById.get(release.titleId)
    await zeichneKarte(karte, await loadCover(title?.coverImage), file)
    written++
    kennungen.set(release.slug, kennung)
    if (karte.fakt.includes('≈')) mitSchaetzung.add(release.slug)
    else mitSchaetzung.delete(release.slug)
  }

  // --- Bild des Tages (wichtigstes Release, `shared/tages-highlight.ts`) --------
  if (!NUR) {
    await baueTagesbild(releases, titleById, today, OUT_DIR, loadCover, process.argv.includes('--tag-neu'), { log, warn })
  }

  log(`${written} Vorschaubilder erzeugt, ${releases.length} Releases insgesamt`)
  if (!NUR) writeFileSync(schaetzDatei, schreibSchaetzListe(nurVorhandene(mitSchaetzung, new Set(releases.map((r) => r.slug)))))
  const vorhanden = new Set(releases.map((r) => r.slug))
  writeFileSync(kennungsDatei, schreibKennungen(new Map([...kennungen].filter(([slug]) => vorhanden.has(slug)))))
  if (!NUR) writeFileSync(FASSUNG_DATEI, `${FASSUNG}\n`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
