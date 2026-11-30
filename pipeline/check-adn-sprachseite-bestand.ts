/**
 * Wächter auf `data/adn-raw`: kein Archiv darf Videos mit einer Adresse ohne `/de/` tragen (französische Seite, Anlass PR 5503, 30.11.2026).
 *
 * `BEKANNT` ist die Ratsche „darf nur sinken" (Stand 30.11.2026 auf main): 561 One Piece trägt 300 von 1000 Videos, 1208 100 von 240 in der
 * französischen Sicht (1208 bereinigt der offene Sammler-PR 5503). Der nächste Lauf mit dem Seitenriegel (`pipeline/fetch-adn.ts`) zieht
 * 561 neu; danach gehört die Kennung hier gestrichen.
 */
import { resolve } from 'node:path'
import { archiveMitFranzoesischenSeiten } from './lib/adn-sprachriegel.ts'
import { ROOT } from './lib/util.ts'

const BEKANNT = ['561', '1208']

const treffer = archiveMitFranzoesischenSeiten(resolve(ROOT, 'data/adn-raw'))
const neu = treffer.filter((k) => !BEKANNT.includes(k))
const erledigt = BEKANNT.filter((k) => !treffer.includes(k))
console.log(`ADN-Archive mit französischer Seite: ${treffer.length} (bekannt ${BEKANNT.length}: ${BEKANNT.join(', ')})`)
for (const k of neu) console.error(`  ✗ data/adn-raw/${k}.json.gz trägt Videos mit Adresse ohne /de/ (französische Seite) — neu abrufen, nicht übernehmen`)
// Nur ein Hinweis: ein offener Sammler-PR kann ein Archiv bereinigen, bevor diese Liste nachgezogen ist.
for (const k of erledigt) console.log(`  Hinweis: ${k} steht in BEKANNT, ist aber sauber — Kennung streichen`)
if (neu.length) process.exit(1)
