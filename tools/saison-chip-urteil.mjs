/**
 * Urteilsregeln der Saison-Karte mit Anbieter-Chips (Handy 360 px): reine Funktionen aus Messwerten, getestet in `saison-chip-urteil.test.mjs`.
 * Die Messung im Browser steht in `ansicht-saison-chip.mjs`.
 */
import { saisonVon } from '../shared/saison-tag.ts'
import { todayIso } from '../shared/time.ts'

/** Mindestgröße des Tippziels (die ganze Karte ist ein Knopf). */
export const MIN_KNOPF = 44

/**
 * Urteil über eine Karte. `karte`: { knopfHoehe, knopfRechts, chipsRechts (Liste), zeileRechts (oder null), gestrichelt (Anzahl Chips), laut (Karte trägt die Zeile) }.
 * `erwartet`: 'gekennzeichnet' oder 'belegt'.
 */
export function urteilKarte(karte, erwartet) {
  const f = []
  if (karte.knopfHoehe < MIN_KNOPF) f.push(`Karte ${karte.knopfHoehe} px hoch (< ${MIN_KNOPF})`)
  if (karte.chipsRechts.some((r) => r > karte.knopfRechts + 0.5)) f.push('ein Chip ragt über den Rand der Karte')
  if (karte.zeileRechts !== null && karte.zeileRechts > karte.knopfRechts + 0.5) f.push('die Zeile „laut Anbieter“ ragt über den Rand der Karte')
  if (erwartet === 'gekennzeichnet' && !(karte.laut && karte.gestrichelt > 0)) f.push('gekennzeichnete Karte ohne gestrichelten Chip und Zeile')
  if (erwartet === 'belegt' && (karte.laut || karte.gestrichelt > 0)) f.push('belegte Karte trägt Kennzeichnung')
  return f
}

/** Urteil über die Seite: kein seitlicher Überlauf. */
export function urteilSeite(scrollBreite, fensterBreite) {
  return scrollBreite > fensterBreite ? [`Seite ${scrollBreite - fensterBreite} px zu breit`] : []
}

/** Zwei eigene Serien der laufenden Saison mit Tonspur-Weg: ungerade Kennung (gekennzeichnet) und gerade (belegt). */
export const PROBE_IDS = [990011, 990012]

function probeTitel(id, heute) {
  const { jahr, saison } = saisonVon(heute)
  const name = `Saisonchipprobe ${id}`
  return {
    id,
    slug: `saisonchipprobe-${id}`,
    franchiseId: id,
    titleDe: name,
    titleEn: name,
    titleRomaji: name,
    format: 'TV',
    genres: [],
    keywords: [],
    studios: [],
    jpYear: jahr,
    jpSeason: saison,
    streams: [{ platform: 'netflix', url: `https://www.netflix.com/title/${id}`, dub: true }],
  }
}

/**
 * Fixture der Titel für die Messung, unabhängig vom Bestand: Bei ungerader Kennung tragen alle Tonspur-Wege `dubAbgeleitet: 'joyn-pauschal'`
 * (Karte „Deutsch laut Anbieter“), bei gerader keinen (belegte Karte). Der Bestand kennt je nach Saison keine gekennzeichnete Karte
 * (27.11.2026: die 97 Prime-Kanal-Wege zeigen „Deutsch“), die Messung hätte dann nichts gemessen. Zwei Probetitel kommen dazu: Am 01.01.2027
 * hatte die neue Saison einen einzigen deutschen Titel, mit gerader Kennung, und jeder PR mit Aussehen war rot.
 */
export function mitLautFixture(titles, heute = todayIso()) {
  return [...titles, ...PROBE_IDS.map((id) => probeTitel(id, heute))].map((t) => ({
    ...t,
    streams: (t.streams ?? []).map((s) => {
      if (s.dub !== true) return s
      const { dubAbgeleitet: _alt, ...rest } = s
      return t.id % 2 !== 0 ? { ...rest, dubAbgeleitet: 'joyn-pauschal' } : rest
    }),
  }))
}
