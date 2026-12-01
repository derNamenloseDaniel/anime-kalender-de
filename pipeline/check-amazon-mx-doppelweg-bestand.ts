/**
 * Zusicherung: **Kein Titel führt „Amazon MX Player“ als Weg** und keinen Amazon-Bezugsweg (ohne Kanal), dessen Zielseite schon ein
 * Prime-Stream des Titels ist (01.12.2026, Anlass Chaika; auf main 10 Mx-Player-Links neben Prime, jetzt 0). Kanal-Links tragen den
 * Kanal im Namen („Amazon Prime (Aniverse)“) und sind ein eigenes Abo, sie zählen nicht.
 */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { primeGti, type GtiBelegt } from './lib/prime-gleiche-gti.ts'
import { meldeVerletzte } from './lib/quarantaene.ts'
import type { StreamLink, WatchLink } from '../shared/types.ts'

type T = { id: number; streams?: StreamLink[]; watchLinks?: WatchLink[] }

export function findeAmazonDoppelwege(titel: T[], belegt: GtiBelegt): string[] {
  const treffer: string[] = []
  for (const t of titel) {
    const gtis = new Set((t.streams ?? []).filter((s) => s.platform === 'primevideo' && !s.kanal && !s.entferntAm).map((s) => primeGti(s, belegt)))
    for (const w of t.watchLinks ?? []) {
      const kanalName = /^Amazon Prime \(/.test(w.name)
      const gleiche = !kanalName && /amazon\./.test(w.url) && w.kind === 'stream' && gtis.has(primeGti(w, belegt))
      if (/mx player/i.test(w.name) || gleiche) treffer.push(`${t.id}:${w.name}`)
    }
  }
  return treffer
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const titel = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as (T & { id: number })[]
  const belegt = JSON.parse(readFileSync('data/amazon-gti-belegt.json', 'utf8')) as GtiBelegt
  const treffer = findeAmazonDoppelwege(titel, belegt)
  const ids = new Set(treffer.map((t) => Number(t.split(':')[0])))
  meldeVerletzte(titel, 'amazon-mx-doppelweg', 'Amazon MX Player oder zweiter Amazon-Weg zur selben Prime-Seite', (t) => ids.has(t.id))
  console.log('\nAmazon-Wege zur selben Prime-Seite:')
  if (treffer.length) console.error(`  ✖ Treffer: ${treffer.join(', ')}`)
  else console.log('  ✓ Kein Treffer')
  console.log(`check-amazon-mx-doppelweg-bestand: ${treffer.length} Treffer (Ziel 0).`)
  console.log(`VERSTÖSSE: ${treffer.length}`)
  process.exit(treffer.length ? 1 : 0)
}
