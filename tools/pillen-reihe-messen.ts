/**
 * Wächter (Daniel, 15.12.2026, „Reborn as a Space Mercenary“): Anbieter-Pillen im Kasten „Abo“ stehen nebeneinander, wo Platz ist, und bei keiner
 * Breite überdeckt die Blase („✓ Deutsch“) oder der Eckknopf (Kalender) einer Pille eine andere. Rendert die echte `KastenPillen` mit zwei bis drei Pillen
 * (echte `Pille`, `DubStatus`, `MerkenKnopf`) samt gebautem CSS (`dist/`) in Chromium und misst bei 360, 405 (knapp über dem Umbruchpunkt), 412 und 1280 px (Panel: `max-w-lg` mit 16 px Rand,
 * also 480 px Inhalt; darunter Seitenbreite minus Ränder), hell und dunkel:
 * - Blase und Eckknopf überdecken keine andere Pille (Bounding-Boxen gegen alle anderen Pillen samt deren Blase und Knopf),
 * - frühere Pille liegt über späterer (`elementFromPoint` an der Eckknopfmitte trifft den eigenen Knopf),
 * - Pille-Link und Eckknopf haben mindestens 44 px Trefferfläche (Pille: Höhe; Knopf: sein `::after` ist 44 px),
 * - ausgegeben werden Zeilenzahl, Pillenmaße und die Zahl der Überlappungen.
 * Aufruf (nach `npx vite build`): npx tsx tools/pillen-reihe-messen.ts   (Exit 1 bei Verletzung; PILLE_BILD=<Präfix> schreibt Screenshots)
 * Messwerkzeug ohne Anteil an der Auslieferung; es braucht `dist/` und Chromium und läuft in keinem Test der Kette.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from 'playwright'
import { PLATFORMS, type Release } from '../shared/types.ts'
import { DubStatus, Pille } from '../web/src/components/detail/pille.tsx'
import { MerkenKnopf } from '../web/src/components/detail/merken.tsx'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'

const kuenftig = {
  slug: 'probe',
  titleId: 1,
  name: 'Probe',
  platform: 'crunchyroll',
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2999-01-01', episodeCount: 2 },
  year: 2999,
  sources: ['https://example.org'],
} as unknown as Release

const FAELLE: { name: string; unten: string; farbe: string }[] = [
  { name: PLATFORMS.crunchyroll.name, unten: 'Fg. 1–11 · seit 04.10.2026', farbe: PLATFORMS.crunchyroll.color },
  { name: `${PLATFORMS.primevideo.name} (Crunchyroll)`, unten: 'Fg. 1–11', farbe: PLATFORMS.primevideo.color },
  { name: PLATFORMS.netflix.name, unten: 'Staffel 1–3 · Staffel 4 Fg. 1–12 · seit 12.09.2026', farbe: PLATFORMS.netflix.color },
]
/** Seitenbreite → Breite des Pillenbereichs (Handy: Seite minus 2 × 16 px; Desktop: Panel `max-w-lg` minus 2 × 16 px Rand). */
const BREITEN = [
  { seite: 360, bereich: 328 },
  { seite: 393, bereich: 361 },
  { seite: 405, bereich: 373 },
  { seite: 412, bereich: 380 },
  { seite: 1280, bereich: 480 },
]

const css = readdirSync('dist/assets').filter((f) => f.endsWith('.css')).map((f) => readFileSync(`dist/assets/${f}`, 'utf8')).join('\n')
/* Die erste Pille mit Hinweistext (Tooltip-Hülle um den Link, wie an den echten Pillen), die zweite ohne. */
const pillen: ReactNode[] = FAELLE.map(({ name, unten, farbe }, i) =>
  createElement(Pille, {
    key: name,
    titel: i === 0 ? 'Hinweis' : undefined,
    name,
    farbe,
    url: 'https://x',
    unten,
    status: createElement(DubStatus, { art: 'belegt' }),
    eckKnopf: createElement(MerkenKnopf, { release: kuenftig, today: '2026-12-15', farbe, anbieter: name }),
  }))
/** Der Fall aus der Meldung (zwei Pillen) und der mit drei Pillen. */
const ANZAHLEN = [2, 3]
const htmlFuer = (n: number) => renderToStaticMarkup(createElement(KastenPillen, { pillen: pillen.slice(0, n), mitBereichen: true, gruppeVon: () => 'abo' as const, kostenlosKopf: undefined, T: (k: string) => k.replace('bereich.', '') }))

/** Misst alle Pillen im Bereich; liefert Maße und je Verletzung eine Zeile. */
function messen(anzahl: number): { fehler: string[]; zeilen: number; maße: string } {
  const schneidet = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  const huellen = [...document.querySelectorAll('a[target=_blank]')].map((a) => a.parentElement!.matches('div') && a.parentElement!.classList.contains('relative') ? a.parentElement! : a.closest('div.relative')!) as HTMLElement[]
  const teile = huellen.map((h) => {
    const link = h.querySelector('a') as HTMLElement
    return {
      name: link.innerText.trim().split('\n')[0]!,
      link,
      pille: link.getBoundingClientRect(),
      blase: (h.querySelector('a span.absolute') as HTMLElement).getBoundingClientRect(),
      knopf: h.querySelector('button') as HTMLElement,
    }
  })
  const fehler: string[] = []
  for (const [i, t] of teile.entries()) {
    const k = t.knopf.getBoundingClientRect()
    for (const [j, o] of teile.entries()) {
      if (i === j) continue
      const ok = o.knopf.getBoundingClientRect()
      if (schneidet(t.blase, o.pille)) fehler.push(`Blase von „${t.name}“ überdeckt Pille „${o.name}“`)
      if (schneidet(k, o.pille)) fehler.push(`Eckknopf von „${t.name}“ überdeckt Pille „${o.name}“`)
      if (schneidet(t.blase, o.blase)) fehler.push(`Blase von „${t.name}“ überdeckt Blase von „${o.name}“`)
      if (schneidet(k, o.blase)) fehler.push(`Eckknopf von „${t.name}“ überdeckt Blase von „${o.name}“`)
      if (schneidet(k, ok)) fehler.push(`Eckknopf von „${t.name}“ überdeckt Eckknopf von „${o.name}“`)
      if (schneidet(t.blase, ok)) fehler.push(`Blase von „${t.name}“ überdeckt Eckknopf von „${o.name}“`)
    }
    /* Trefferfläche: Pille mindestens 44 px hoch, Knopf mit `::after` 44 px. */
    if (t.pille.height < 44) fehler.push(`„${t.name}“: Pille nur ${Math.round(t.pille.height)} px hoch`)
    const nach = getComputedStyle(t.knopf, '::after')
    if (parseFloat(nach.width) < 44 || parseFloat(nach.height) < 44) fehler.push(`„${t.name}“: Eckknopf-Trefferfläche ${nach.width} × ${nach.height}`)
    const mitte = document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2)
    if (!mitte || !t.knopf.contains(mitte)) fehler.push(`„${t.name}“: Knopfmitte trifft ${mitte?.tagName ?? 'nichts'}`)
  }
  const zeilen = new Set(teile.map((t) => Math.round(t.pille.top))).size
  /* Zwei Pillen stehen ab 360 px in einer Zeile (die Nebeneinander-Regel `ZWEI_NEBENEINANDER`) und sind dort gleich hoch. */
  if (anzahl === 2 && innerWidth >= 360) {
    if (zeilen !== 1) fehler.push(`2 Pillen stehen in ${zeilen} Zeilen statt in einer`)
    else if (Math.abs(teile[0]!.pille.height - teile[1]!.pille.height) > 1) fehler.push(`Pillen einer Reihe ungleich hoch (${Math.round(teile[0]!.pille.height)} und ${Math.round(teile[1]!.pille.height)} px)`)
  }
  return { fehler, zeilen, maße: teile.map((t) => `${Math.round(t.pille.width)}×${Math.round(t.pille.height)}`).join(' | ') }
}

const browser = await chromium.launch(process.env.AK_CHROME ? { executablePath: process.env.AK_CHROME } : {})
let verletzt = 0
try {
  for (const thema of ['hell', 'dunkel']) {
    for (const n of ANZAHLEN) for (const { seite: breite, bereich } of BREITEN) {
      const html = htmlFuer(n)
      const seite = await browser.newPage({ viewport: { width: breite, height: 900 } })
      await seite.route('**/*', (r) => r.abort())
      await seite.setContent(`<!doctype html><html class="${thema === 'dunkel' ? 'dark' : ''}"><head><style>${css}</style></head><body><div style="width:${bereich}px;margin:16px">${html}</div></body></html>`)
      await seite.evaluate('globalThis.__name = (f) => f')
      const r = await seite.evaluate(messen, n)
      for (const f of r.fehler) { verletzt++; console.error(`  ✖ ${thema} ${breite}px, ${n} Pillen: ${f}`) }
      console.log(`  ${r.fehler.length ? '✖' : '✓'} ${thema} ${breite}px: ${n} Pillen in ${r.zeilen} Zeile(n), ${r.maße}, ${r.fehler.length} Überlappung/Verstöße`)
      if (process.env.PILLE_BILD) await seite.screenshot({ path: `${process.env.PILLE_BILD}-${n}-${thema}-${breite}.png`, fullPage: true })
      await seite.close()
    }
  }
} finally {
  await browser.close()
}
process.exit(verletzt ? 1 : 0)
