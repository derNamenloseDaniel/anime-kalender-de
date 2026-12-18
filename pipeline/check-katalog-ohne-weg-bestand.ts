/**
 * Bestandswächter (17.12.2026): Ein Titel ohne Streaming-Weg, zu dem JustWatch eindeutig ein Abo mit deutscher Tonspur bei einer unserer Plattformen
 * führt, ohne dass ein Handbeleg „nein“ oder ein entfernter Verweis den Anbieter ausschließt, ist rot: der Bau hat den Weg still verloren.
 * Jeder solche Titel wird mit Marke gemeldet (`melde`), damit der Bestandsbau nur ihn zurückstellt. Unsichere Treffer sind kein Fehler, sie stehen
 * in `data/katalog-ohne-weg-pruefliste.json`. Regeln: `lib/katalog-ohne-weg.ts`; Fälle: `check-katalog-ohne-weg.ts`. Aufruf: `npm run check:bestand-liste`.
 */
import { pathToFileURL } from 'node:url'
import { katalogTreffer, katalogZeile, type KatalogTreffer } from './lib/katalog-ohne-weg.ts'
import { melde } from './lib/quarantaene.ts'
import { eindeutigZeile, ladeKatalogEingabe } from './bau/13-15-katalog-pruefliste.ts'

export const PRUEFUNG = 'katalog-ohne-weg'

/** Exit-Code und Ausgabe zum gebauten Bestand: 1, sobald ein eindeutiger Treffer ohne Weg bleibt; jeder solche Titel geht an `marke`. */
export function urteil(treffer: readonly KatalogTreffer[], marke: typeof melde = (id, pruefung, grund) => melde(id, pruefung, grund)): { code: number; zeilen: string[]; verstoesse: number } {
  const rot = eindeutigZeile(treffer)
  const eindeutig = treffer.filter((t) => t.urteil === 'eindeutig')
  for (const t of eindeutig) marke(t.titleId, PRUEFUNG, `${t.plattform}: Abo mit deutscher Tonspur laut JustWatch, aber kein Weg`)
  const zeilen = [`  ${rot ? '✖' : '✓'} ${katalogZeile(treffer)}`]
  if (rot) zeilen.push(`  ✖ ${rot} — Weg anlegen oder den Ausschluss belegen (Handbeleg in data/dub-confirmed.yaml)`)
  return { code: rot ? 1 : 0, zeilen, verstoesse: eindeutig.length }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { code, zeilen, verstoesse } = urteil(katalogTreffer(ladeKatalogEingabe()))
  for (const z of zeilen) console.log(z)
  console.log(`VERSTÖSSE: ${verstoesse}`)
  process.exit(code)
}
