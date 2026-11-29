/**
 * Zusicherung: Die drei Leser von `public/data/ohne-synchro.json` im Bau lesen die Datei wirklich. Ohne AniList-Katalog schreibt `bau/nebendateien.ts`
 * sie nicht neu, dann ist die ausgelieferte Datei der Vorstand (`lib/vorstand.ts`, „Ausnahme ohne Umstellung“; `datensatz.md`).
 * Kulisse: `AK_ROOT` auf einen Temp-Ordner, dessen `ohne-synchro.json` Titel führt, die der Hauptbestand nicht kennt; die Kennungen stehen sonst nirgends.
 * 1. `schreibeAnisearchOffen` (`anisearch-kennung.ts`): Katalogtitel ohne aniSearch-Kennung steht in `data/anisearch-offen.json`.
 * 2. `ausgelieferteKennungen` (`pruefliste-bereinigen.ts`): Katalogkennung zählt als ausgeliefert.
 * 3. `schreibeLueckenTitel` (`luecken-titel.ts`): Katalogtitel mit Lücke steht in `data/luecken-titel.json`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'vorstand-katalog-'))
process.env.AK_ROOT = kulisse
const zurueck = festeUhr('2026-11-29T10:00:00Z')
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}
const schreibe = (pfad: string, inhalt: unknown) => writeFileSync(join(kulisse, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
const lies = <T>(pfad: string): T => JSON.parse(readFileSync(join(kulisse, pfad), 'utf8')) as T

/* Drei Kandidaten, der gesuchte in der Mitte: zwei Haupttitel, ein Katalogtitel. */
const haupt = (id: number): Title => ({ id, titleRomaji: `Haupt ${id}`, anisearchId: 4000 + id }) as unknown as Title
const katalogTitel = { id: 900032, titleRomaji: 'Nur im Katalog' }

try {
  mkdirSync(join(kulisse, 'public/data'), { recursive: true })
  mkdirSync(join(kulisse, 'data'), { recursive: true })
  mkdirSync(join(kulisse, 'data/curated'), { recursive: true })
  /* Dateien, die `bau/grundlagen.ts` beim Laden braucht (wie in `check-vorstand-vorgabe.ts`). */
  schreibe('data/kino-ankuendigungen.yaml', '[]\n')
  schreibe('data/dub-confirmed.yaml', '# leer\n')
  schreibe('data/justwatch-audio.json', {})
  schreibe('public/data/ohne-synchro.json', [katalogTitel])
  const hauptbestand = [haupt(900031), haupt(900033)]

  const { schreibeAnisearchOffen } = await import('./bau/anisearch-kennung.ts')
  schreibeAnisearchOffen(hauptbestand)
  const offen = lies<{ titel: { id: number }[] }>('data/anisearch-offen.json')
  erwarte('anisearch-kennung: Katalogtitel ohne aniSearch-Kennung steht auf der Liste (Haupttitel mit Kennung nicht)', offen.titel.map((t) => t.id), [900032])

  const { ausgelieferteKennungen } = await import('./bau/pruefliste-bereinigen.ts')
  erwarte('pruefliste-bereinigen: Hauptbestand und Katalog zählen als ausgeliefert', [...ausgelieferteKennungen(hauptbestand)].sort(), [900031, 900032, 900033])

  const { schreibeLueckenTitel } = await import('./bau/luecken-titel.ts')
  schreibeLueckenTitel(hauptbestand, {})
  const luecken = lies<{ titel: { kat: Record<string, string> } }>('data/luecken-titel.json')
  erwarte('luecken-titel: Katalogtitel mit Lücken steht in der Klasse „kat“', Object.keys(luecken.titel.kat), ['900032'])
} finally {
  zurueck()
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler.length) {
  for (const f of fehler) console.error(`✖ ${f}`)
  process.exit(1)
}
console.log(`✓ vorstand-katalog-leser: ${pruefungen} Fälle (anisearch-kennung, pruefliste-bereinigen, luecken-titel)`)
