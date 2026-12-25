/**
 * Zusicherung (25.12.2026, DRAMAtical Murder): Die Karte der News-Liste sagt „zurückgezogen“, nicht erst die aufgeklappte Zeile.
 * Eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { NewsEintrag, NewsMeldung } from '../shared/types.ts'
import { NewsTag } from '../web/src/components/news-tag.tsx'
import '../web/src/lib/i18n-spaet.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const meldung = (art: NewsMeldung['art'], datum: string, weg: boolean): NewsMeldung =>
  ({ art, datum, platform: 'primevideo', ...(weg ? { zurueckgezogen: { grund: 'x' } } : {}) }) as NewsMeldung

function karte(meldungen: NewsMeldung[]): string {
  const e = { am: '2026-12-21', titelId: 900001, titel: 'Beispiel', slug: '900001', meldungen } as NewsEintrag
  return renderToStaticMarkup(createElement(NewsTag, { tag: e.am, alle: [e], offen: new Set<string>(), gleichOffen: false, schalteGleich: () => {}, umschalten: () => {}, oeffne: () => {}, verlaeufe: { vorgaenger: new Map() } } as never))
}
const text = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const gestrichen = (h: string): string[] => [...h.matchAll(/<span class="[^"]*line-through[^"]*">(.*?)<\/span>/g)].map((m) => m[1]!)

const zurueck = karte([meldung('angekuendigt', '2026-12-21', true)])
pruefe('zurückgezogen: die Karte sagt es', text(zurueck).includes('zurückgezogen'), text(zurueck))
pruefe('… Art und Termin gestrichen', gestrichen(zurueck).join('|').includes('Angekündigt') && gestrichen(zurueck).join('|').includes('21.12.2026'), gestrichen(zurueck))

const gilt = karte([meldung('angekuendigt', '2026-12-21', false)])
pruefe('geltende Meldung: nichts gestrichen, kein Hinweis', !text(gilt).includes('zurückgezogen') && !gilt.includes('line-through'), text(gilt))

/* Eine von zwei Meldungen derselben Art gilt: Chip bleibt, die Kurzform nennt die geltende. */
const halb = karte([meldung('disc', '2027-01-15', true), meldung('disc', '2027-02-05', false)])
pruefe('eine gilt: kein „zurückgezogen“ auf der Karte', !text(halb).includes('zurückgezogen') && !halb.includes('line-through'), text(halb))
pruefe('zwei Meldungen einer Art: Zähler 2 am Chip', /Auf Disc<span[^>]*>2<\/span>/.test(halb), halb)
pruefe('eine Meldung: kein Zähler', !gilt.includes("Angekündigt<span"), gilt)
pruefe('… und sie steht in der Kurzform', text(halb).includes('05.02.2027') && !text(halb).includes('15.01.2027'), text(halb))

/* Zwei Arten, eine zurückgezogen: nur deren Chip ist gestrichen. */
const zwei = karte([meldung('angekuendigt', '2026-12-21', false), meldung('disc', '2027-01-15', true)])
pruefe('nur die zurückgezogene Art ist gestrichen', gestrichen(zwei).length === 1 && gestrichen(zwei)[0]!.includes('Disc') && text(zwei).split('zurückgezogen').length === 2, gestrichen(zwei))

if (verletzt) {
  console.error(`check-news-karte-zurueckgezogen: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-news-karte-zurueckgezogen: in Ordnung')
