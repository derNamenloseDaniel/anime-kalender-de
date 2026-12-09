/**
 * Wächter (Daniel, 09.12.2026, Daemons; Prüfer-Auflage PR 6381): Der Kalenderknopf sitzt als Eckknopf unten rechts in der Pille, das Abzeichen
 * „Fg. 24 ab 12.12.“ steht unter der Zeile. Rendert die echte `Pille` mit `MerkenKnopf` (Markenfarbe) und dem längsten Abzeichen samt dem gebauten
 * CSS (`dist/`) in Chromium, an der schmalsten und der breitesten Pille, und misst je Fall:
 * - der Knopf überdeckt keinen Text der Pille (Name, Zeile, Abzeichen, „✓ Deutsch“),
 * - der Knopf ragt höchstens um seinen Eckversatz (6 px) über die Pille und bleibt im Bereich,
 * - der Knopf ist mindestens 24 × 24 px groß und an seiner Mitte selbst trifft (`elementFromPoint`),
 * - das Abzeichen bleibt in der Pille,
 * bei 360, 375 und 480 px, hell und dunkel.
 * Aufruf (nach `npx vite build`): npx tsx tools/pille-eckknopf-messen.ts   (Exit 1 bei Verletzung)
 */
import { readdirSync, readFileSync } from 'node:fs'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from 'playwright'
import { PLATFORMS, type Release } from '../shared/types.ts'
import { DubStatus, Pille } from '../web/src/components/detail/pille.tsx'
import { MerkenKnopf } from '../web/src/components/detail/merken.tsx'
import { FolgeAbAbzeichen } from '../web/src/components/detail/pille-naechste-folge.tsx'

/** Der längste Abzeichentext, den die Regel bilden kann: Spanne, geschätzter Tag und belegte Uhrzeit. */
const ABZEICHEN = { text: 'Fg. 24–25 ab ≈ 12.12. 17:00', vorlesen: 'Folge 24–25 ab etwa 12.12.2026 17:00' }
/* Jede Anbieterfarbe einmal; die Zeilen wechseln zwischen kürzester und längster Form, dazu der längste Name (Prime mit Kanal). */
const UNTEN = ['Fg. 1', 'Fg. 1–23 · seit 12.09.2026', 'Staffel 1–3 · Staffel 4 Fg. 1–12 · seit 12.09.2026']
const FAELLE = [
  ...Object.values(PLATFORMS).map((p, i) => ({ name: p.name, unten: UNTEN[i % UNTEN.length]!, farbe: p.color })),
  { name: `${PLATFORMS.primevideo.name} (Crunchyroll)`, unten: UNTEN[2]!, farbe: PLATFORMS.primevideo.color },
]
const BREITEN = [360, 375, 480]
const kuenftig = {
  slug: 'probe',
  titleId: 1,
  name: 'Probe',
  platform: 'netflix',
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2999-01-01', episodeCount: 2 },
  year: 2999,
  sources: ['https://example.org'],
} as unknown as Release

const css = readdirSync('dist/assets').filter((f) => f.endsWith('.css')).map((f) => readFileSync(`dist/assets/${f}`, 'utf8')).join('\n')
const zeilen = FAELLE.map(({ name, unten, farbe }) =>
  createElement('div', { key: name, className: 'pille-test mt-6' },
    createElement(Pille, {
      name,
      farbe,
      url: 'https://x',
      unten: createElement(Fragment, null, unten, createElement(FolgeAbAbzeichen, { ab: ABZEICHEN })),
      status: createElement(DubStatus, { art: 'belegt' }),
      eckKnopf: createElement(MerkenKnopf, { release: kuenftig, today: '2026-12-09', farbe, anbieter: name }),
    })))
const html = renderToStaticMarkup(createElement('div', { id: 'bereich', className: 'p-0' }, zeilen))

/** Misst alle Pillen einer Seite; liefert je Verletzung eine Zeile. */
function messen(): string[] {
  const bereich = document.getElementById('bereich')!.getBoundingClientRect()
  const schneidet = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  return [...document.querySelectorAll('.pille-test')].flatMap((z) => {
    const pille = (z.querySelector('a') as HTMLElement).getBoundingClientRect()
    const knopf = z.querySelector('button') as HTMLElement
    const k = knopf.getBoundingClientRect()
    const name = (z.querySelector('a') as HTMLElement).innerText.trim().split('\n')[0]
    const fehler: string[] = []
    const texte = [...z.querySelectorAll('a span')].filter((s) => [...s.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
    for (const s of texte) {
      const r = document.createRange()
      r.selectNodeContents(s)
      for (const box of r.getClientRects()) if (schneidet(box, k)) fehler.push(`${name}: Knopf überdeckt „${s.textContent!.trim().slice(0, 30)}“`)
    }
    if (k.right > pille.right + 6.5 || k.bottom > pille.bottom + 6.5) fehler.push(`${name}: Knopf ragt ${Math.round(k.right - pille.right)}/${Math.round(k.bottom - pille.bottom)} px über die Pille`)
    if (k.right > bereich.right + 6.5) fehler.push(`${name}: Knopf ragt über den Bereich (${Math.round(k.right)} > ${Math.round(bereich.right)})`)
    if (k.width < 24 || k.height < 24) fehler.push(`${name}: Knopf ${Math.round(k.width)} × ${Math.round(k.height)} px`)
    const mitte = document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2)
    if (!mitte || !knopf.contains(mitte)) fehler.push(`${name}: Knopfmitte trifft ${mitte?.tagName ?? 'nichts'}`)
    /* Symbol und Rand in Markenfarbe gegen die Knopffläche: nichttextlicher Kontrast mindestens 3:1 (WCAG 1.4.11). */
    const kanal = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    const teile = (farbe: string) => farbe.match(/\d+(\.\d+)?/g)!.map(Number)
    const hell = ([r, g, b]: number[]) => 0.2126 * kanal(r!) + 0.7152 * kanal(g!) + 0.0722 * kanal(b!)
    const stil = getComputedStyle(knopf)
    /* Die Tönung ist halbtransparent: über der Pillenfläche mischen, auf der der Knopf liegt. */
    const unter = teile(getComputedStyle(z.querySelector('a') as HTMLElement).backgroundColor)
    const [r, g, b, a = 1] = teile(stil.backgroundColor)
    const flaeche = [r!, g!, b!].map((c, i) => c * a + unter[i]! * (1 - a))
    const [l1, l2] = [hell(teile(stil.color)), hell(flaeche)].sort((x, y) => y - x)
    const kontrast = (l1! + 0.05) / (l2! + 0.05)
    if (kontrast < 3) fehler.push(`${name}: Knopf-Kontrast ${kontrast.toFixed(2)}:1 (${stil.color} auf ${stil.backgroundColor})`)
    const abz = (z.querySelector('[data-folge-ab]') as HTMLElement).getBoundingClientRect()
    if (abz.right > pille.right + 0.5 || abz.bottom > pille.bottom + 0.5) fehler.push(`${name}: Abzeichen ragt aus der Pille`)
    return fehler
  })
}

const browser = await chromium.launch(process.env.AK_CHROME ? { executablePath: process.env.AK_CHROME } : {})
let verletzt = 0
try {
  for (const thema of ['hell', 'dunkel']) {
    for (const breite of BREITEN) {
      const seite = await browser.newPage({ viewport: { width: breite, height: 2600 } })
      await seite.route('**/*', (r) => r.abort())
      await seite.setContent(`<!doctype html><html class="${thema === 'dunkel' ? 'dark' : ''}"><head><style>${css}</style></head><body><div style="width:${breite - 32}px;margin:16px">${html}</div></body></html>`)
      /* tsx benennt Pfeilfunktionen mit __name; im Browser gibt es den Helfer nicht. */
      await seite.evaluate('globalThis.__name = (f) => f')
      const raus = await seite.evaluate(messen)
      for (const r of raus) { verletzt++; console.error(`  ✖ ${thema} ${breite}px: ${r}`) }
      console.log(`  ${raus.length ? '✖' : '✓'} ${thema} ${breite}px: ${FAELLE.length} Pillen mit Eckknopf und Abzeichen „${ABZEICHEN.text}“ gemessen`)
      if (process.env.PILLE_BILD) await seite.screenshot({ path: `${process.env.PILLE_BILD}-${thema}-${breite}.png`, fullPage: true })
      await seite.close()
    }
  }
} finally {
  await browser.close()
}
process.exit(verletzt ? 1 : 0)
