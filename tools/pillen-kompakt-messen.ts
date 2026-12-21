/**
 * Messung und Bilder zum kompakten Pillen-Raster (Daniel, 20.12.2026: „pills verbrauchen viel platz und nutzen nicht kompletten verfügbaren platz“).
 * Rendert die **echten** Pillen echter Titel (`streamZeilen` aus `public/data`, gruppiert wie der Antwortkasten: `zeilenGruppen`) mit dem
 * gebauten CSS (`dist/`) in Chromium, headless, bei Handybreite 360 px und Panelbreite (Bereich 456 px), hell und dunkel. Ausgegeben wird je Fall
 * die Höhe des Pillenbereichs in px und die Zahl der Zeilen je Bereich; `PILLE_BILD=<Präfix>` schreibt Bilder. Dieselbe Datei läuft im alten und im neuen
 * Stand (nur Teile, die es in beiden gibt): Vorher/Nachher für den PR.
 * Aufruf (nach `npx vite build`): npx tsx tools/pillen-kompakt-messen.ts [id …]
 * Messwerkzeug ohne Anteil an der Auslieferung; es braucht `dist/`, `public/data` und Chromium und läuft in keinem Test der Kette.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from 'playwright'
import type { Release, Title } from '../shared/types.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { sichtbareWege } from '../web/src/components/detail/wege-sichtbar.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { dubZeilenVon } from '../web/src/components/detail/dub-zeilen.ts'
import { zeilenGruppen } from '../web/src/components/detail/legende-zeilen.ts'
import { gruppeVon } from '../web/src/components/detail/stream-pillen.ts'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import { TEXTE_ZEILEN } from '../web/src/lib/i18n-zeilen.ts'
import { TEXTE_SPAET } from '../web/src/lib/i18n-spaet.ts'
import { festeUhr } from './feste-uhr.ts'

const FAELLE: Record<number, string> = {
  100182: 'SAO Alicization (alles deutsch)',
  108553: 'MHA Heroes Rising (deutsch, Prime offen)',
  97940: 'Black Clover (teilweise)',
  126289: 'viele Wege, Kanalnamen',
  481: 'vier Streams mit Kanal',
  552: 'Ausgabe ohne Deutsch',
}
const ids = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number)
const wahl = ids.length ? ids : Object.keys(FAELLE).map(Number)
const heute = '2026-12-20'
festeUhr(`${heute}T12:00:00Z`)
const t = translate as never
const T = (k: string, v?: Record<string, string | number>) => ((TEXTE_ZEILEN as Record<string, string>)[k] ?? (TEXTE_SPAET as Record<string, string>)[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => String(v?.[n] ?? ''))
const titel: Title[] = JSON.parse(readFileSync('public/data/titles.json', 'utf8'))
const alle = JSON.parse(readFileSync('public/data/releases.json', 'utf8')) as (Release & { titleId: number })[]
const css = readdirSync('dist/assets').filter((f) => f.endsWith('.css')).map((f) => readFileSync(`dist/assets/${f}`, 'utf8')).join('\n')

function html(ti: Title): string {
  const releases = alle.filter((r) => r.titleId === ti.id)
  const sortiert = sichtbareWege(sortiereNachZugang({ title: ti }), ti, releases)
  const je = new Map<string, Release>()
  for (const r of releases) if (!je.has(r.platform)) je.set(r.platform, r)
  const folgenAngabeFuer = folgenAuskunft({ releases, title: ti, t, releaseJePlattform: je, today: heute, jetzt: new Date(`${heute}T12:00:00Z`) })
  const dubZeilen = dubZeilenVon({ title: ti, t, releases, today: heute })
  const pillen = streamZeilen({ sortiertNachZugang: sortiert, title: ti, t, today: heute, folgenAngabeFuer, dubZeilen, releaseJePlattform: je, streamReleases: [], releases, tvVorbei: [] })
  const gruppen = new Map(zeilenGruppen(sortiert, ti, releases))
  return renderToStaticMarkup(createElement(KastenPillen, { pillen, mitBereichen: true, gruppeVon: (p) => gruppeVon(gruppen, p), kostenlosKopf: undefined, T }))
}

/** Höhe des Pillenbereichs, Zeilen je Bereichskasten (verschiedene `top`-Werte der Pillen), kleinste Pillenhöhe. */
function messen(): { hoehe: number; zeilen: number[]; pillen: number; kleinste: number } {
  const wurzel = document.querySelector('#m > div') as HTMLElement
  const kaesten = [...wurzel.querySelectorAll(':scope > div > div')] as HTMLElement[]
  const bereiche = (kaesten.length ? kaesten : [wurzel]).map((k) => [...k.querySelectorAll('a[target=_blank], span.relative.min-h-\\[44px\\], span.relative.min-h-\\[52px\\]')] as HTMLElement[])
  const zeilen = bereiche.map((ps) => new Set(ps.map((p) => Math.round(p.getBoundingClientRect().top))).size)
  const alle = bereiche.flat()
  return { hoehe: Math.round(wurzel.getBoundingClientRect().height), zeilen, pillen: alle.length, kleinste: Math.round(Math.min(...alle.map((p) => p.getBoundingClientRect().height))) }
}

const BREITEN = [{ name: 'handy-360', seite: 360, bereich: 328 }, { name: 'panel', seite: 1280, bereich: 456 }]
const browser = await chromium.launch(process.env.AK_CHROME ? { executablePath: process.env.AK_CHROME } : {})
try {
  for (const id of wahl) {
    const ti = titel.find((x) => x.id === id)
    if (!ti) { console.error(`Titel ${id} fehlt`); continue }
    const inhalt = html(ti)
    if (process.env.PILLE_HTML) writeFileSync(`${process.env.PILLE_HTML}-${id}.html`, inhalt)
    for (const thema of ['hell', 'dunkel']) for (const b of BREITEN) {
      const seite = await browser.newPage({ viewport: { width: b.seite, height: 900 } })
      /* Nur die eigene Seite und die Zeichen der Anbieter aus `dist/`; kein Netz. */
      const dokument = `<!doctype html><html class="${thema === 'dunkel' ? 'dark' : ''}"><head><style>${css}</style></head><body><div id="m" style="width:${b.bereich}px;margin:16px">${inhalt}</div></body></html>`
      await seite.route('**/*', (r) => {
        const pfad = new URL(r.request().url()).pathname
        if (pfad === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: dokument })
        const datei = `dist${pfad}`
        return /^\/anbieter\/[\w.-]+\.svg$/.test(pfad) && existsSync(datei) ? r.fulfill({ contentType: 'image/svg+xml', body: readFileSync(datei) }) : r.abort()
      })
      await seite.goto('http://ak.test/')
      await seite.evaluate('globalThis.__name = (f) => f')
      const r = await seite.evaluate(messen)
      console.log(JSON.stringify({ id, fall: FAELLE[id] ?? '', thema, breite: b.name, ...r }))
      if (process.env.PILLE_BILD) await seite.screenshot({ path: `${process.env.PILLE_BILD}-${id}-${thema}-${b.name}.png`, fullPage: true })
      await seite.close()
    }
  }
} finally {
  await browser.close()
}
