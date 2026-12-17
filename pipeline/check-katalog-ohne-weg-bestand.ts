/**
 * Bestandswächter (17.12.2026): Ein Titel ohne Streaming-Weg, zu dem JustWatch eindeutig ein Abo mit deutscher Tonspur bei einer unserer Plattformen
 * führt, ohne dass ein Handbeleg „nein“ oder ein entfernter Verweis den Anbieter ausschließt, ist rot: der Bau hat den Weg still verloren.
 * Unsichere Treffer sind kein Fehler, sie stehen in `data/katalog-ohne-weg-pruefliste.json`. Regeln: `lib/katalog-ohne-weg.ts`; Fälle: `check-katalog-ohne-weg.ts`.
 * Aufruf: `npm run check:bestand-liste`.
 */
import { pathToFileURL } from 'node:url'
import { katalogTreffer, katalogZeile, type KatalogTreffer } from './lib/katalog-ohne-weg.ts'
import { eindeutigZeile, ladeKatalogEingabe } from './bau/13-14-katalog-pruefliste.ts'

/** Exit-Code und Ausgabe zum gebauten Bestand: 1, sobald ein eindeutiger Treffer ohne Weg bleibt. */
export function urteil(treffer: readonly KatalogTreffer[]): { code: number; zeilen: string[] } {
  const rot = eindeutigZeile(treffer)
  const zeilen = [`  ${rot ? '✖' : '✓'} ${katalogZeile(treffer)}`]
  if (rot) zeilen.push(`  ✖ ${rot} — Weg anlegen oder den Ausschluss belegen (Handbeleg in data/dub-confirmed.yaml)`)
  zeilen.push(`VERSTÖSSE: ${rot ? treffer.filter((t) => t.urteil === 'eindeutig').length : 0}`)
  return { code: rot ? 1 : 0, zeilen }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { code, zeilen } = urteil(katalogTreffer(ladeKatalogEingabe()))
  for (const z of zeilen) (code ? console.error : console.log)(z)
  process.exit(code)
}
