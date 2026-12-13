/**
 * Wachzeile `verlaufsZeile` bei langer Notiz (Anlass 13.12.2026: „Mängel Stillstand … (Arten: Logzeile MAENGEL_STIL…“ war mitten im Verweis abgeschnitten).
 * Zusicherung: Ist die Notiz länger als 160 Zeichen, fällt der Verweis „(Arten: Logzeile …)“ weg, damit die Artnamen dahinter lesbar bleiben;
 * passt die Notiz, bleibt sie unverändert. Der Test ist eigenständig und schnell (`laeufe-abruf.test.mjs` fährt Kindprozesse).
 */
import assert from 'node:assert/strict'
import { verlaufsZeile } from './laeufe-abruf.mjs'

const art = { art: 'Bestand — zusammenführen und bauen', zustand: 'warnung', am: '2026-12-13T00:32:00Z', stunden: 1.2 }
// Form aus `bestand-bauen.yml` („Lauf abmelden“): Kurzzeile, Verweis, „ — “, Artnamen ohne Zahlen; Kurzzeile gemessen am 13.12.2026.
const STILL =
  'Mängel Stillstand: seit 2026-12-10: 4 auto/2 hand-Arten ohne Abbau, 7 gestiegen (Arten: Logzeile MAENGEL_STILLSTAND_ARTEN) — ohne Abbau: laufzeit; weg-ohne-adresse; tv-sichtung-ohne-folge; folgentitel; titel-de; synchro-schwach | gestiegen: sprecher'

for (const vorher of ['Mängel neu: 3 Titel in studio', 'Mängel Rückfall: fsk 2', 'Crunchyroll ohne Termin (1): Last Boss']) {
  const zeile = verlaufsZeile(art, `${vorher} · ${STILL}`)
  assert.ok(!zeile.includes('Logzeile'), `Verweis fällt bei langer Notiz weg: ${zeile}`)
  assert.ok(zeile.includes('7 gestiegen — ohne Abbau: '), `Beginn der Artnamen sichtbar: ${zeile}`)
  assert.ok(zeile.endsWith('…') && !zeile.includes('\n'), 'zu lange Notiz bleibt auf eine Zeile gekürzt')
}

const kurz = 'Mängel Stillstand: seit 2026-12-10: 1 auto-Arten ohne Abbau (Arten: Logzeile MAENGEL_STILLSTAND_ARTEN)'
assert.ok(verlaufsZeile(art, kurz).endsWith(`: ${kurz}`), 'passt die Notiz in 160 Zeichen, bleibt der Verweis')

// Grenze: genau 160 Zeichen bleiben unberührt, 161 verlieren den Verweis.
const verweis = ' (Arten: Logzeile MAENGEL_STILLSTAND_ARTEN)'
const fuell = (n) => `${'x'.repeat(n - verweis.length)}${verweis}`
assert.ok(verlaufsZeile(art, fuell(160)).endsWith(verweis), '160 Zeichen: Verweis bleibt')
assert.ok(!verlaufsZeile(art, fuell(161)).includes('Logzeile'), '161 Zeichen: Verweis fällt weg')

// Andere Klammern bleiben auch bei langer Notiz erhalten.
const andere = verlaufsZeile(art, `${'y'.repeat(100)} (Arten: siehe Log) ${'z'.repeat(80)}`)
assert.ok(andere.includes('(Arten: siehe'), 'nur der Verweis auf die Logzeile fällt weg')

console.log('laeufe-abruf-notiz: ok')
