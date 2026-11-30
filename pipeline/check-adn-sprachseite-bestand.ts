/**
 * Wächter auf `data/adn-raw`: kein Archiv darf Videos mit einer Adresse ohne `/de/` tragen (französische Seite, Anlass PR 5503, 30.11.2026).
 *
 * `BEKANNT` ist die Ratsche „darf nur sinken"; seit 30.11.2026 leer (561 und 1208 nach dem ersten Lauf mit Seitenriegel sauber).
 */
import { resolve } from 'node:path'
import { archiveMitFranzoesischenSeiten, ratscheAdnSprachseite } from './lib/adn-sprachriegel.ts'
import { ROOT } from './lib/util.ts'

const BEKANNT: string[] = []

// `AK_ADN_ARCHIV` lässt den Test einen Fixture-Ordner prüfen, ohne unter `data/` zu schreiben.
const treffer = archiveMitFranzoesischenSeiten(process.env.AK_ADN_ARCHIV ?? resolve(ROOT, 'data/adn-raw'))
const { neu, erledigt } = ratscheAdnSprachseite(treffer, BEKANNT)
console.log(`ADN-Archive mit französischer Seite: ${treffer.length} (bekannt ${BEKANNT.length}: ${BEKANNT.join(', ')})`)
for (const k of neu) console.error(`  ✗ data/adn-raw/${k}.json.gz trägt Videos mit Adresse ohne /de/ (französische Seite) — neu abrufen, nicht übernehmen`)
// Nur ein Hinweis: ein offener Sammler-PR kann ein Archiv bereinigen, bevor diese Liste nachgezogen ist.
for (const k of erledigt) console.log(`  Hinweis: ${k} steht in BEKANNT, ist aber sauber — Kennung streichen`)
if (neu.length) process.exit(1)
