/**
 * Läuft nach dem Seitenbau (`npm run build`, `build:schlank`): interne Links, Sitemap und Feeds in `dist/` (`lib/tote-links.ts`).
 * Aufruf: `npx tsx pipeline/check-tote-links.ts [dist-Ordner]`
 */
import { resolve } from 'node:path'
import { haeltAn, toteLinks } from './lib/tote-links.ts'
import { SITE } from './lib/titel-seite.ts'
import { ROOT } from './lib/util.ts'

const ZEIGEN = 30
const beginn = performance.now()
const b = toteLinks(resolve(process.argv[2] ?? resolve(ROOT, 'dist')), { site: SITE, base: process.env.PAGES_BASE ?? '/' })
for (const f of b.fehler.slice(0, ZEIGEN)) console.error(`  ✗ ${f}`)
if (b.fehler.length > ZEIGEN) console.error(`  … und ${b.fehler.length - ZEIGEN} weitere`)
console.log(`[tote-links] ${b.seiten} Seiten, ${b.verweise} interne Verweise, ${b.sitemap} Sitemap-Adressen, ${b.feeds} Feeds in ${((performance.now() - beginn) / 1000).toFixed(1)} s: ${b.fehler.length} tot`)
const rot = haeltAn(b, process.env)
if (b.fehler.length && !rot) console.log(`::warning title=Tote interne Links::${b.fehler.length} tote Adressen, der Deploy läuft weiter: ${b.fehler[0]}`)
process.exit(rot ? 1 : 0)
