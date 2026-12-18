/**
 * **Katalogtreffer bei Titeln ohne Streaming-Weg** (17.12.2026, Regeln: `lib/katalog-ohne-weg.ts`). Liest wie `13-13` die fertig geschriebenen Dateien.
 * Unsichere Treffer landen mit Grund in `data/katalog-ohne-weg-pruefliste.json` (nie als Weg); eindeutige ohne Erklärung machen den Lauf gelb,
 * `check-katalog-ohne-weg-bestand.ts` macht sie rot.
 */
import { log, readJson, warn, writeJson } from '../lib/util.ts'
import { ladeHandbelege } from '../lib/dub-confirmed.ts'
import { katalogTreffer, katalogZeile, type KatalogEingabe, type KatalogTreffer } from '../lib/katalog-ohne-weg.ts'
import { todayIso } from '../../shared/time.ts'
import type { Title } from '../../shared/types.ts'

export const KATALOG_PRUEFLISTE = 'data/katalog-ohne-weg-pruefliste.json'

/** Die Eingabe aus den fertig geschriebenen Dateien; der Bestandswächter liest genauso. */
export function ladeKatalogEingabe(): KatalogEingabe {
  return {
    titel: [...readJson<Title[]>('public/data/titles.json', []), ...readJson<Title[]>('public/data/cartoons.json', [])],
    justwatch: readJson('data/justwatch-audio.json', {}),
    handbelege: ladeHandbelege(),
    entfernt: readJson<{ verweise?: KatalogEingabe['entfernt'] }>('data/verweise-entfernt.json', {}).verweise ?? [],
    heute: todayIso(),
  }
}

/** Die Zeile für eindeutige Treffer ohne Weg, oder `undefined`. */
export function eindeutigZeile(treffer: readonly KatalogTreffer[]): string | undefined {
  const offen = treffer.filter((t) => t.urteil === 'eindeutig')
  if (!offen.length) return undefined
  return `${offen.length} Katalogtreffer mit deutscher Tonspur ohne Weg: ${offen.map((t) => `${t.titel} (${t.titleId}, ${t.plattform})`).join('; ')}`
}

export function schreibeKatalogPruefliste(): void {
  const treffer = katalogTreffer(ladeKatalogEingabe())
  /* Ohne Tag in der Datei: sie ändert sich nur, wenn sich ein Treffer ändert. */
  writeJson(KATALOG_PRUEFLISTE, { unsicher: treffer.filter((t) => t.urteil === 'unsicher') }, true)
  log(katalogZeile(treffer))
  const zeile = eindeutigZeile(treffer)
  if (zeile) warn(`⚠ WARNUNG ${zeile}`)
}
