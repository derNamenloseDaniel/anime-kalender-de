/**
 * Trefferflächen der Knöpfe mit engen Nachbarn (Issue 7883): die echten Bauteile (Abo, Saison, News, Handy-Navigation), gebündelt und
 * serverseitig gerendert, mit dem echten Stylesheet, gemessen in Chromium bei 320, 390 und 820 px. Geprüft wird je Knopf die
 * Höhe/Breite, die ein Finger wirklich trifft, und dass keine zwei Flächen überlappen. Bei 820 px (Tablet) zusätzlich Monatszelle,
 * Kopfzeile, Karten und Formularfelder. Ohne Vite-Bau und ohne Server.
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
import { NewsAusgabe } from './web/src/components/news-ausgabe.tsx'
import { HandyNavigation } from './web/src/components/HandyNavigation.tsx'
import { MonthView } from './web/src/components/MonthView.tsx'
import { KopfNavigation } from './web/src/components/KopfNavigation.tsx'
import { SteuerElemente } from './web/src/components/kalender/KalenderKopf.tsx'
import { PosterKarte } from './web/src/components/kalender/PosterKarte.tsx'
import { KartenCover } from './web/src/components/db-karte-teile.tsx'
import { DbSortWahl, MehrKnopf } from './web/src/components/db-bedienung.tsx'
import { DbSchalter } from './web/src/components/db-kopfzeile.tsx'

const nichts = () => {}
const meldungen = (n) => ({ titelId: n, titel: 'Titel ' + n, datum: '2026-01-01', teil: '', meldungen: [{ art: 'folge', titelId: n, datum: '2026-01-01' }] })
const gleich = (n) => ({ ...meldungen(n), meldungen: [{ art: 'neu', weiterer: true, titelId: n, datum: '2026-01-01' }] })
/* Juni 2026: Der 2. ist leer, der 3. hat ein Cover und eine Disc, der 4. ist voll (fünf Cover, also „+2“) und hat eine TV-Zeile, darunter Discs. */
const termin = (n, date, platform = 'crunchyroll') => ({ id: 'e' + n, titleId: n, name: 'Titel ' + n, date, releaseSlug: 's' + n, platform, releaseType: 'weekly', episode: 1 })
const termine = [termin(1, '2026-06-03'), ...[2, 3, 4, 5, 6].map((n) => termin(n, '2026-06-04')), termin(7, '2026-06-04', 'tv'), ...['2026-06-03', '2026-06-04'].map((tag, i) => ({ ...termin(8 + i, tag, 'disc'), releaseType: 'disc' }))]
const titel = { id: 1, coverImage: '/c.jpg', titleDe: 'Titel 1', titleRomaji: 'Titel 1' }
const bestand = { titleById: new Map([1, 2, 3, 4, 5, 6, 7].map((n) => [n, { ...titel, id: n }])), releaseBySlug: new Map(), releasesByTitle: new Map(), titles: [] }
const karte = (kind, breite) => h('div', { className: 'group relative overflow-hidden rounded-xl', style: { width: breite, aspectRatio: '2 / 3', margin: 20 } }, kind)

export const tablet = () => ({
  monat: renderToStaticMarkup(h('div', { className: 'px-4' }, h(MonthView, { data: bestand, events: termine, anchorDate: '2026-06-01', hidden: new Set(), favorites: new Set(), onOpen: nichts, onPickDay: nichts }))),
  /* Kleine Schrift: „News“ ist damit in jeder Systemschrift weit schmaler als 44 px (mit 14 px hing das Urteil am Gerät). */
  kopf: '<style>nav a { font-size: 8px }</style>' + renderToStaticMarkup(h('div', { className: 'flex flex-col items-start gap-16 px-6' },
    h(KopfNavigation, { view: 'woche', aktiv: 'kalender', onView: nichts, hrefFuer: () => '#' }),
    h('div', { className: 'flex items-center gap-2' }, h(SteuerElemente, { view: 'monat', date: '2026-06-01', filterOffen: false, filterAnzahl: 0, termine: { alle: [], sichtbar: [] }, onFilter: nichts, onDate: nichts, onWoche: nichts, onMonat: nichts })),
  )),
  datenbank: renderToStaticMarkup(karte(h(KartenCover, { main: titel, keinDub: false, members: [titel], t: (k) => k, today: '2026-06-01', favorite: true, onToggleFavorite: nichts, onToggleHidden: nichts, teilbar: 'x', share: nichts, copiedSlug: undefined, grouped: false }), 180)),
  wochenkachel: renderToStaticMarkup(h('div', { style: { width: 150, margin: 40 } }, h(PosterKarte, { event: termine[0], title: titel, favorite: true, hidden: false, onToggleFavorite: nichts, onToggleHidden: nichts, onOpen: nichts }))),
  /* 40 px fest: Ob „Quellen“ von selbst auf 43,5 px kommt, hängt an der Schrift des Rechners. */
  fuss: renderToStaticMarkup(h('footer', { className: 'px-4 text-xs' }, h('p', { className: 'flex flex-wrap gap-x-3' }, h('a', { href: '#', style: { width: 40 } }, 'Quellen'), h('a', { href: '#', style: { width: 40 } }, 'AGB')))),
  formular: renderToStaticMarkup(h('div', { className: 'flex flex-col gap-8 px-4' },
    h(DbSchalter, { ohneSynchro: false, onOhneSynchroChange: nichts, laedt: false, grouped: true, onGroupedChange: nichts }),
    h('div', { className: 'flex' }, h(DbSortWahl, { sort: 'relevanz', onChange: nichts, suche: false })),
    h(MehrKnopf, { schritt: 120, rest: 500, onClick: nichts }),
  )),
})

export const seiten = (teile) => ({
  abo: renderToStaticMarkup(h('div', { className: 'px-4' }, h(SubscribeView, { meta: { platforms: ['disneyplus', 'netflix', 'crunchyroll', 'adn', 'disc', 'kino', 'rtlplus', 'primevideo', 'joyn', 'paramountplus', 'tv', 'aniverse'] } }))),
  saison: renderToStaticMarkup(h(SaisonView, { data: { titles: [], releasesByTitle: new Map() }, favorites: new Set(), oeffne: nichts, reiter: 'jetzt', setReiter: nichts })),
  news: renderToStaticMarkup(h('div', { className: 'px-3' }, h(NewsAusgabe, { tag: '2026-01-01', alle: teile ?? [meldungen(1), meldungen(2), gleich(3), gleich(4), gleich(5), gleich(6), gleich(7)], offen: new Set(), buendelOffen: new Set(), schalteBuendel: nichts, umschalten: nichts, oeffne: nichts, verlaeufe: new Map() }))),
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
  /* `useAbSm` rendert serverseitig die Desktop-Teile (Momentaufnahme „ab sm“). */
  globalThis.window = { location: globalThis.location }
  const modul = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0].text)(createRequire(import.meta.url), modul, modul.exports)
  return modul.exports
}

async function stylesheet(html) {
  const base = path.join(WURZEL, 'web/src')
  const c = await compile(readFileSync(path.join(base, 'styles.css'), 'utf8'), { base, onDependency: () => {} })
  const klassen = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].replaceAll('&amp;', '&').replaceAll('&#x27;', "'").split(/\s+/))
  return `${c.build(klassen)}\n${readFileSync(path.join(base, 'tippziele.css'), 'utf8')}`
}

/* Tablet (820 px): Sollhöhe und -breite je Ziel. Unter 44 nur, wo ein Nachbar enger steht (`tippziele.css`). */
const TABLET = [
  { seite: 'monat', auswahl: '.ak-tz-tag', zahl: 30, h: () => 44, w: () => 44, links: 10 },
  { seite: 'monat', auswahl: '.ak-tz-tvzeile', zahl: 3, h: () => 44, w: () => 44 },
  { seite: 'monat', auswahl: '[data-monatscover]', zahl: 5, h: () => 44, w: () => 36 },
  { seite: 'kopf', auswahl: 'nav a', zahl: 6, h: () => 44, w: () => 44 },
  { seite: 'kopf', auswahl: 'button[aria-pressed]', zahl: 2, h: () => 44, w: () => 44 },
  /* Stern, Ausblenden, Teilen stehen 32 px untereinander; über dem Stern schneidet der Kartenrand. */
  { seite: 'datenbank', auswahl: '.ak-tz-spalte button', zahl: 3, h: (_, i) => [36, 32, 44][i], w: () => 44 },
  /* Teilen, Ausblenden, Stern stehen 22 px nebeneinander. */
  { seite: 'wochenkachel', auswahl: '.ak-tz-reihe button', zahl: 3, h: () => 44, w: (i) => [44, 24, 30][i] },
  { seite: 'fuss', auswahl: 'footer a', zahl: 2, h: () => 44, w: () => 44 },
  { seite: 'formular', auswahl: 'input[type=checkbox]', zahl: 2, h: () => 44, w: () => 44 },
  { seite: 'formular', auswahl: 'select, button.ak-tz', zahl: 2, h: () => 44, w: () => 44 },
]

async function pruefeTablet(seite, name, verstoesse) {
  const alle = []
  for (const s of TABLET.filter((s) => s.seite === name)) {
    const ziele = await seite.evaluate(messen, s.auswahl)
    assert.equal(ziele.length, s.zahl, `${name}: ${s.auswahl} findet ${ziele.length} statt ${s.zahl}`)
    ziele.forEach((z, i) => {
      if (z.h < s.h(820, i) - 0.5) verstoesse.push(`820 ${name} „${z.name}“: ${z.h} px hoch, Soll ${s.h(820, i)}`)
      if (s.links && z.links < s.links - 0.5) verstoesse.push(`820 ${name} „${z.name}“: reicht ${z.links} px nach links, Soll ${s.links}`)
      if (z.flaeche.w < s.w(i) - 0.5) verstoesse.push(`820 ${name} „${z.name}“: ${z.flaeche.w} px breit, Soll ${s.w(i)}`)
    })
    alle.push(...ziele)
  }
  for (const p of ueberlappungen(alle)) verstoesse.push(`820 ${name}: Flächen überlappen: ${p}`)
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
    return { name: (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 30), h: lauf(0, -1) + lauf(0, 1), w: lauf(-1, 0) + lauf(1, 0), flaeche, links: r.left - flaeche.x }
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
  { seite: 'news', auswahl: '[data-buendel] > button[aria-expanded]', zahl: 1, h: () => 44 },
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
  const modul = await markup()
  const seiten = modul.seiten()
  const tablet = modul.tablet()
  const css = await stylesheet(Object.values({ ...seiten, ...tablet }).join(''))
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
      if (breite === 820)
        for (const [name, html] of Object.entries(tablet)) {
          await seite.setContent(`<!doctype html><html lang="de" data-tippziele="gross"><meta name="viewport" content="width=device-width"><style>${css}</style><body style="margin:0;padding:60px 0">${html}</body></html>`)
          await pruefeTablet(seite, name, verstoesse)
        }
      /* Handy: Auf der Datenbank-Karte steht nur der Stern, er wächst nach unten auf 44. */
      if (breite === 390) {
        await seite.setContent(`<!doctype html><html lang="de" data-tippziele="gross"><meta name="viewport" content="width=device-width"><style>${css}</style><body style="margin:0;padding:60px 0">${tablet.datenbank}</body></html>`)
        const [stern] = await seite.evaluate(messen, '.ak-tz-spalte > :first-child button')
        if (stern.h < 43.5 || stern.w < 43.5) verstoesse.push(`390 datenbank Stern: ${stern.w}×${stern.h} px, Soll 44`)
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
