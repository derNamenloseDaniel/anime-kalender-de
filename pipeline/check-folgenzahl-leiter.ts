/**
 * Zusicherung über den Bestand: **die Belegleiter der Folgenzahl hält** (Daniel, 20.12.2026; Regel `shared/folgenzahl-cours.ts`).
 *
 * Hart (rot):
 * 1. Eine Zahl aus einer Cours-Aussage (`episodeCountSource: 'cours'`) ist „≈“ (`episodeCountAssumed`), trägt die Tatsache (`cours`) und
 *    liegt nicht unter dem, was die Aussage ergibt (außer wenn mehr Folgen gesichtet sind, dann darüber).
 * 2. `cours` ohne Herkunft `cours` bleibt nicht stehen (sonst stünde ein Hinweis an einer Zahl, die nicht daraus stammt).
 * 3. Die Adresse der Aussage steht in `sources` des Termins; „Kein Termin ohne Quelle“.
 * 4. Jeder Eintrag in `data/laufzeit-aussagen.yaml` hat einen Titel im Bestand (sonst wirkt er nirgends: stille Ausfälle zählen).
 *
 * Weich (nur Meldung mit Zahl, kein Rot): eine ausdrückliche Zahl, die bei laufender Serie höchstens „gesendet + 1“ ist und von AniList
 * nicht bestätigt wird, gilt nicht als Gesamtzahl (`istGesamtzahlGlaubwuerdig`): die Falle der Tabelle gesendeter Folgen (Devils' Crest,
 * en-Wikipedia 9 Zeilen bei 8 gesendeten). Eine echte zwölfte Folge in der vorletzten Woche meldet sich dort ebenfalls, einmal je Serie.
 *
 * Liest `public/data` und gehört deshalb in `check:bestand`, nicht in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { coursFolgenzahl, coursHinweis, istGesamtzahlGlaubwuerdig } from '../shared/folgenzahl-cours.ts'
import { addDays, todayIso } from '../shared/time.ts'
import { laufzeitAussage } from './lib/laufzeit-aussagen.ts'
import { parseLaufzeitAussagen } from './lib/laufzeit-aussagen.ts'
import yaml from 'js-yaml'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${info}`)
}

const lies = <T>(pfad: string): T => JSON.parse(readFileSync(pfad, 'utf8')) as T
const releases = lies<Release[] | { releases: Release[] }>('public/data/releases.json')
const alle = Array.isArray(releases) ? releases : releases.releases
const titelRoh = lies<Title[] | { titles: Title[] }>('public/data/titles.json')
const titel = new Map((Array.isArray(titelRoh) ? titelRoh : titelRoh.titles).map((t) => [t.id, t]))

const hoechste = (r: Release): number => Math.max(0, ...Object.keys(r.schedule.observed ?? {}).map(Number))
let ausCours = 0
for (const r of alle) {
  const s = r.schedule
  if (s.cours && s.episodeCountSource !== 'cours') pruefe(`${r.slug}: cours ohne Herkunft „cours“`, false)
  if (s.episodeCountSource !== 'cours') continue
  ausCours++
  pruefe(`${r.slug}: Zahl aus Cours-Aussage muss „≈“ tragen`, s.episodeCountAssumed === true)
  pruefe(`${r.slug}: Herkunft „cours“ ohne Tatsache`, Boolean(s.cours) && Boolean(coursHinweis(s)))
  if (!s.cours) continue
  pruefe(`${r.slug}: Zahl ${s.episodeCount} unter der Ableitung`, (s.episodeCount ?? 0) >= Math.max(coursFolgenzahl(s.cours.anzahl, s.cours.geteilt), hoechste(r)))
  const aussage = laufzeitAussage(r.titleId)
  pruefe(`${r.slug}: Adresse der Aussage fehlt in sources`, !aussage || r.sources.includes(aussage.url), aussage?.url)
}

const dateiEintraege = parseLaufzeitAussagen(yaml.load(readFileSync('data/laufzeit-aussagen.yaml', 'utf8')) as never)
for (const id of dateiEintraege.keys()) pruefe(`laufzeit-aussagen: Titel ${id} fehlt im Bestand`, titel.has(id))

/* Weich: Zahl nahe an den gesendeten Folgen, laufende Serie, von AniList nicht bestätigt. */
const heute = todayIso()
const verdaechtig = alle.filter((r) => {
  const s = r.schedule
  if (r.releaseType !== 'weekly' || !s.episodeCount || s.episodeCountAssumed || s.episodeCountNurGesichtet) return false
  const gesendet = hoechste(r)
  const letzter = Object.values(s.observed ?? {}).sort().at(-1)
  if (!gesendet || !letzter || letzter < addDays(heute, -14) || gesendet >= s.episodeCount) return false
  const t = titel.get(r.titleId)
  return !istGesamtzahlGlaubwuerdig(s.episodeCount, gesendet, true, t?.episodes === s.episodeCount)
})
if (verdaechtig.length) console.log(`Hinweis: ${verdaechtig.length} laufende Serie(n) mit Zahl ≤ gesendet + 1 ohne AniList-Bestätigung: ${verdaechtig.map((r) => `${r.slug}=${r.schedule.episodeCount}`).join(', ')}`)

console.log(`${ausCours} Termin(e) mit Zahl aus Cours-Aussage, ${dateiEintraege.size} Aussage(n) in der Datei, ${verdaechtig.length} Hinweis(e)`)
if (fehler) process.exit(1)
console.log('✓ check-folgenzahl-leiter')
