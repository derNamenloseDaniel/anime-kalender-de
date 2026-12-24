/**
 * Trefferflächen der Knöpfe mit engen Nachbarn (Issue 7883): die echten Bauteile (Abo, Saison, News, Handy-Navigation), gebündelt und
 * serverseitig gerendert, mit dem echten Stylesheet, gemessen in Chromium bei 320, 390 und 820 px. Geprüft wird je Knopf die
 * Höhe/Breite, die ein Finger wirklich trifft, und dass keine zwei Flächen überlappen. Ohne Vite-Bau und ohne Server.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compile } from '@tailwindcss/node'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { starteBrowser } from './seiten-bedienung/seite.mjs'

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const EINSTIEG = `
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SubscribeView } from './web/src/components/StaticViews.tsx'
import { SaisonView } from './web/src/components/SaisonView.tsx'
import { NewsTag } from './web/src/components/news-tag.tsx'
import { HandyNavigation } from './web/src/components/HandyNavigation.tsx'

const nichts = () => {}
const meldungen = (n) => ({ titelId: n, titel: 'Titel ' + n, datum: '2026-01-01', teil: '', meldungen: [{ art: 'folge', titelId: n, datum: '2026-01-01' }] })
const gleich = (n) => ({ ...meldungen(n), meldungen: [{ art: 'neu', weiterer: true, titelId: n, datum: '2026-01-01' }] })
export const seiten = (teile) => ({
  abo: renderToStaticMarkup(h('div', { className: 'px-4' }, h(SubscribeView, { meta: { platforms: ['disneyplus', 'netflix', 'crunchyroll', 'adn', 'disc', 'kino', 'rtlplus', 'primevideo', 'joyn', 'paramountplus', 'tv', 'aniverse'] } }))),
  saison: renderToStaticMarkup(h(SaisonView, { data: { titles: [], releasesByTitle: new Map() }, favorites: new Set(), oeffne: nichts, reiter: 'jetzt', setReiter: nichts })),
  news: renderToStaticMarkup(h('div', { className: 'px-3' }, h(NewsTag, { tag: '2026-01-01', alle: teile ?? [meldungen(1), meldungen(2), gleich(3), gleich(4), gleich(5), gleich(6)], offen: new Set(), gleichOffen: false, schalteGleich: nichts, umschalten: nichts, oeffne: nichts, verlaeufe: new Map() }))),
  nav: renderToStaticMarkup(h(HandyNavigation, { aktiv: 'news', onView: nichts, kalender: 'woche' })),
})
`

async function markup() {
  const r = await build({
    stdin: { contents: EINSTIEG, resolveDir: WURZEL, loader: 'js' },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    logLevel: 'silent',
    alias: { '@shared': path.join(WURZEL, 'shared') },
    define: { 'import.meta.env': '{}' },
    loader: { '.css': 'empty' },
  })
  /* Die Abo-Ansicht baut beim Rendern Feed-Adressen aus `window.location`. */
  globalThis.location = { href: 'http://ak.test/', hash: '' }
  globalThis.window = { location: globalThis.location }
  const modul = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0].text)(createRequire(import.meta.url), modul, modul.exports)
  return modul.exports.seiten()
}

async function stylesheet(html) {
  const base = path.join(WURZEL, 'web/src')
  const c = await compile(readFileSync(path.join(base, 'styles.css'), 'utf8'), { base, onDependency: () => {} })
  const klassen = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].replaceAll('&amp;', '&').replaceAll('&#x27;', "'").split(/\s+/))
  return `${c.build(klassen)}\n${readFileSync(path.join(base, 'tippziele.css'), 'utf8')}`
}

/** Läuft in der Seite: je Ziel Name, getroffene Höhe/Breite über die Mitte und die Fläche (`::after`, sonst die Box). */
function messen(auswahl) {
  return [...document.querySelectorAll(auswahl)].map((el) => {
    el.scrollIntoView({ block: 'center', behavior: 'instant' })
    const traeger = el.closest('label') ?? el
    const r = traeger.getBoundingClientRect()
    const trifft = (x, y) => traeger.contains(document.elementFromPoint(x, y))
    const lauf = (dx, dy) => {
      let n = 0
      while (n < 40 && trifft(r.left + r.width / 2 + dx * (n + 0.25), r.top + r.height / 2 + dy * (n + 0.25))) n += 0.5
      return n
    }
    const s = getComputedStyle(traeger, '::after')
    const eigene = s.content === '""'
    let flaeche = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }
    if (eigene) {
      const rahmen = getComputedStyle(traeger)
      const m = s.transform === 'none' ? { m41: 0, m42: 0 } : new globalThis.DOMMatrix(s.transform)
      flaeche = { x: r.left + parseFloat(rahmen.borderLeftWidth) + parseFloat(s.left) + m.m41, y: r.top + scrollY + parseFloat(rahmen.borderTopWidth) + parseFloat(s.top) + m.m42, w: parseFloat(s.width), h: parseFloat(s.height) }
    }
    return { name: (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 30), h: lauf(0, -1) + lauf(0, 1), w: lauf(-1, 0) + lauf(1, 0), flaeche }
  })
}

/** Paare, deren Flächen sich um mehr als 0,1 px schneiden. */
function ueberlappungen(ziele) {
  const schnitt = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.1
  return ziele.flatMap((a, i) => ziele.slice(i + 1).filter((b) => schnitt(a.flaeche, b.flaeche)).map((b) => `${a.name} / ${b.name}`))
}

/* Jedes Gerät hat seine eigene Systemschrift: Auf den Linux-Runnern der Kette ist „News“ bei 390 px nur 42 px breit, weil die langen Nachbarn mehr Platz nehmen. Der zweite Lauf stellt das mit breiterer Schrift nach. */
const BREITE_SCHRIFT = '<style>nav button span { letter-spacing: 0.1em }</style>'

/* Sollhöhen als Zahl: 44, wo Platz ist; die Chips stehen 32 px auseinander; über der umgebrochenen Abo-Reihe sind unter 364 px nur 38 frei. */
const SOLL = [
  { seite: 'abo', auswahl: 'button.rounded-full', zahl: 13, h: () => 32 },
  { seite: 'abo', auswahl: 'input, .ak-tz-kopieren > button, input + button, label + button', zahl: 2, h: () => 44 },
  { seite: 'abo', auswahl: 'a.rounded-lg', zahl: 2, h: (breite, i) => (breite < 364 && i === 0 ? 38 : 44) },
  { seite: 'abo', auswahl: 'summary', zahl: 1, h: () => 44 },
  { seite: 'saison', auswahl: '[role="tab"]', zahl: 3, h: () => 44 },
  { seite: 'news', auswahl: 'button[aria-expanded].w-full.rounded-lg', zahl: 1, h: () => 44 },
]

async function pruefe(seite, name, breite, verstoesse) {
  for (const s of SOLL.filter((s) => s.seite === name)) {
    const ziele = await seite.evaluate(messen, s.auswahl)
    assert.equal(ziele.length, s.zahl, `${name}: ${s.auswahl} findet ${ziele.length} statt ${s.zahl}`)
    ziele.forEach((z, i) => {
      if (z.h < s.h(breite, i) - 0.5) verstoesse.push(`${breite} ${name} „${z.name}“: ${z.h} px hoch, Soll ${s.h(breite, i)}`)
      if (z.flaeche.w < 43.9) verstoesse.push(`${breite} ${name} „${z.name}“: ${z.flaeche.w} px breit`)
    })
    for (const p of ueberlappungen(ziele)) verstoesse.push(`${breite} ${name}: Flächen überlappen: ${p}`)
  }
  if (!name.startsWith('nav')) return
  const nav = await seite.evaluate(messen, 'nav button')
  assert.equal(nav.length, 6)
  for (const z of nav) if (z.w < 43.5) verstoesse.push(`${breite} ${name} „${z.name}“: nur ${z.w} px breit`)
}

async function main() {
  if (!browserDa('treffer-44.test', chromium)) return
  const seiten = await markup()
  const css = await stylesheet(Object.values(seiten).join(''))
  const browser = await starteBrowser()
  const verstoesse = []
  try {
    for (const breite of [320, 360, 390, 430, 820]) {
      const kontext = await browser.newContext({ viewport: { width: breite, height: 844 }, isMobile: breite < 600, hasTouch: true })
      const seite = await kontext.newPage()
      await seite.route('**/*', (r) => r.abort())
      for (const [name, html] of Object.entries({ ...seiten, 'nav breite Schrift': `${BREITE_SCHRIFT}${seiten.nav}` })) {
        /* `md:hidden` nimmt die Handy-Navigation ab 768 px weg. */
        if (name.startsWith('nav') && breite >= 768) continue
        await seite.setContent(`<!doctype html><html lang="de" data-tippziele="gross"><meta name="viewport" content="width=device-width"><style>${css}</style><body style="margin:0;padding:40px 0">${html}</body></html>`)
        /* Ohne Datei steht unter den Saison-Reitern der Ladeplatz; geprüft wird der geladene Zustand (Textzeile mit `mt-3`). */
        if (name === 'saison')
          await seite.evaluate(() => {
            const reiter = document.querySelector('[role="tablist"]')
            while (reiter.nextSibling) reiter.nextSibling.remove()
            reiter.insertAdjacentHTML('afterend', '<p class="mt-3 text-sm">Hinweis</p>')
          })
        await pruefe(seite, name, breite, verstoesse)
      }
      await kontext.close()
    }
  } finally {
    await browser.close()
  }
  assert.deepEqual(verstoesse, [], `\n${verstoesse.join('\n')}`)
  console.log('treffer-44.test: ok')
}

await main()
