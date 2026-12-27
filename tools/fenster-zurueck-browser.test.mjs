/**
 * „Zurück“ bei Patch Notes, Einstellungen und Menü, mit echten Klicks (27.12.2026): Zurück schließt das Fenster statt die Seite zu verlassen;
 * Escape, Schließen-Knopf, Tippen daneben, ein Link, Neuladen und ein Reiterwechsel lassen keinen Schritt ohne Wirkung im Verlauf. Die echten
 * Bausteine (`AboMenue`, `PatchnotesKnopf`, `EinstellungenLazy`) mit dem echten Stylesheet, von Vite in den Speicher gebaut; kein `dist/`, kein Server.
 */
import assert from 'node:assert/strict'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { chromium } from 'playwright'
import { build } from 'vite'
import { browserDa } from './browser-weiche.mjs'
import { browserPfad, starteBrowser } from './seiten-bedienung/seite.mjs'

const WURZEL = join(import.meta.dirname, '..')
const WEB = join(WURZEL, 'web')
const EINGANG = 'virtual:fenster-probe'

/* `onView` legt wie ein Reiterwechsel einen Eintrag an; „darunter“ liegt außerhalb jedes Fensters und darf vom Tipp daneben nicht getroffen werden. */
const PROBE = `
import './src/styles.css'
import './src/lib/i18n-spaet.ts'
import { createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AboMenue } from './src/components/kalender/AboMenue.tsx'
import { Schwebe } from './src/components/kalender/Schwebe.tsx'
import { PatchnotesKnopf } from './src/components/PatchnotesKnopf.tsx'
import { EinstellungenLazy } from './src/components/EinstellungenLazy.tsx'
window.__darunter = 0
/* Wie in der App: Verweise in der Seite zählen als Wechsel der Seite, wenn ihr Klick ankommt und kein Fenster mehr davor liegt. */
window.__verweise = []
document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#/"]'); if (a) window.__verweise.push([a.getAttribute('href'), Boolean(history.state?.filter)]) }, true)
function Probe() {
  const [offen, setOffen] = useState(false)
  return h('div', { style: { height: 3000, padding: 8 } },
    h('header', null, h(AboMenue, { onView: (v) => history.pushState(null, '', '/' + v + '/'), favorites: new Set(), einstellungen: () => setOffen(true) })),
    h('button', { id: 'darunter', style: { position: 'fixed', left: 4, bottom: 4 }, onClick: () => window.__darunter++ }, 'darunter'),
    h(Schwebe, { art: 'klick', label: 'schlicht', inhalt: h('p', { id: 'innen' }, 'innen') }, h('button', { id: 'schlicht' }, 'schlicht')),
    h('div', { style: { marginTop: 80 } }, h(PatchnotesKnopf, { stand: '2026-12-27' })),
    h(EinstellungenLazy, { offen, schliessen: () => setOffen(false) }))
}
createRoot(document.getElementById('wurzel')).render(h(Probe))
`

const PATCHES = [{ datum: '2026-12-27', kategorie: 'feature', text: 'Probe', link: '#/datenbank?t=900001', id: 'neu' }]

async function baue() {
  const ergebnis = await build({
    root: WEB,
    publicDir: false,
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', __PATCHNOTES_KENNUNGEN__: '[]', __DATEI_KENNUNGEN__: '{}', __BUILD_ID__: '"probe"', __APP_VERSION__: '"probe"' },
    resolve: { alias: { '@/lib/i18n-knoten.ts': join(WEB, 'src/lib/i18n-knoten-leer.ts'), '@': join(WEB, 'src'), '@shared': join(WURZEL, 'shared') } },
    plugins: [
      { name: 'probe', resolveId: (id) => (id === EINGANG ? join(WEB, 'fenster-probe.js') : undefined), load: (id) => (id.endsWith('fenster-probe.js') ? PROBE : undefined) },
      react(),
      tailwindcss(),
    ],
    build: { write: false, minify: false, modulePreload: false, rollupOptions: { input: EINGANG, output: { inlineDynamicImports: true } } },
  })
  const teile = [ergebnis].flat().flatMap((r) => r.output)
  return { js: teile.find((t) => t.type === 'chunk').code, css: teile.filter((t) => t.fileName.endsWith('.css')).map((t) => t.source).join('\n') }
}

/** Eine Seite in der Breite samt den Handgriffen. */
async function seite(browser, { js, css }, breite) {
  const handy = breite < 700
  const kontext = await browser.newContext({ viewport: { width: breite, height: 800 }, hasTouch: handy, isMobile: handy, serviceWorkers: 'block' })
  kontext.setDefaultTimeout(5000)
  const s = await kontext.newPage()
  const fehler = []
  s.on('pageerror', (e) => fehler.push(e.message))
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${css}</style><body style="margin:0"><div id="wurzel"></div><script type="module" src="/probe.js"></script></body>`
  await s.route('**/*', (r) => {
    const pfad = new URL(r.request().url()).pathname
    if (pfad === '/probe.js') return r.fulfill({ contentType: 'text/javascript', body: js })
    if (pfad.endsWith('patchnotes.json')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(PATCHES) })
    return r.fulfill({ contentType: 'text/html', body: pfad === '/vorher' ? '<p>vorher</p>' : html })
  })

  const tipp = (l) => (handy ? l.tap() : l.click())
  const ruhe = () => s.waitForTimeout(250)
  const pfad = () => new URL(s.url()).pathname + new URL(s.url()).hash
  const fenster = () => s.locator('[role=dialog]').count()
  const menueKnopf = s.locator('header button[aria-haspopup=dialog]')
  const imMenue = (text) => s.locator('[role=dialog] button', { hasText: text })
  const schliessKnopf = () => s.locator('[role=dialog] button[aria-label*="chließen"]')

  const frisch = async () => {
    await s.goto('about:blank')
    await s.goto('http://ak.test/vorher')
    await s.evaluate(() => (localStorage.clear(), window.sessionStorage.clear()))
    await s.goto('http://ak.test/seite')
    await menueKnopf.waitFor()
  }
  const oeffne = {
    'Patch Notes': async () => tipp(s.getByRole('button', { name: /Neu auf der Webseite/ })),
    Menü: async () => tipp(menueKnopf),
    Einstellungen: async () => {
      await tipp(menueKnopf)
      await tipp(imMenue('Einstellungen'))
      await s.locator('[role=dialog][aria-label="Einstellungen"]').waitFor()
    },
  }
  const zurueck = async () => {
    await s.goBack()
    await ruhe()
    return pfad()
  }
  /* Beim Menü dort, wo „darunter“ liegt; bei den Dialogen in der Ecke oben (am Handy liegt unten das Blatt). */
  const daneben = (name) => {
    const [x, y] = name === 'Menü' ? [12, 785] : [6, 6]
    return handy ? s.touchscreen.tap(x, y) : s.mouse.click(x, y)
  }
  const wege = {
    Zurück: async () => s.goBack(),
    Escape: async () => s.keyboard.press('Escape'),
    Knopf: async () => tipp(schliessKnopf()),
    daneben,
  }

  return { s, kontext, fehler, breite, handy, tipp, ruhe, pfad, fenster, menueKnopf, frisch, oeffne, zurueck, wege }
}

/** Jedes Fenster auf jedem Weg zu: Die Seite bleibt, und ein Zurück verlässt sie. */
async function schliessWege({ s, breite, frisch, oeffne, wege, ruhe, fenster, pfad, zurueck }) {
  for (const [name, auf] of Object.entries(oeffne)) {
    for (const [art, zu] of Object.entries(wege)) {
      /* Das Menü hat keinen Schließen-Knopf; sein Auslöser liegt unter dem Schleier. */
      if (name === 'Menü' && art === 'Knopf') continue
      const fall = `${breite} ${name}, ${art}`
      await frisch()
      await auf()
      await ruhe()
      assert.equal(await fenster(), 1, `${fall}: offen`)
      assert.equal(await s.evaluate(() => history.scrollRestoration), 'auto', `${fall}: Rollstelle am Eintrag des Fensters unberührt`)
      await zu(name)
      await ruhe()
      await ruhe()
      assert.equal(await fenster(), 0, `${fall}: zu`)
      assert.equal(pfad(), '/seite', `${fall}: die Seite bleibt`)
      assert.equal(await s.evaluate(() => window.__darunter), 0, `${fall}: nichts darunter getroffen`)
      assert.equal(await s.evaluate(() => history.scrollRestoration), 'auto', `${fall}: Rollstelle wieder wie zuvor`)
      assert.equal(await zurueck(), '/vorher', `${fall}: kein Schritt ohne Wirkung`)
    }
  }

}

/** Zweimal öffnen, Reiter wechseln, Link im Dialog. */
async function wechselWege({ s, breite, tipp, ruhe, pfad, fenster, frisch, oeffne, zurueck }) {
  /* Zweimal öffnen: Jedes Fenster nimmt seinen eigenen Eintrag wieder mit. */
  await frisch()
  for (const lauf of [1, 2]) {
    await oeffne.Menü()
    await ruhe()
    await s.goBack()
    await ruhe()
    assert.deepEqual([await fenster(), pfad()], [0, '/seite'], `${breite}: Menü, Lauf ${lauf}`)
  }
  assert.equal(await zurueck(), '/vorher')

  /* Reiterwechsel aus dem Menü: genau ein Schritt. */
  for (const [platz, text, ziel] of [[0, 'Abo', '/abo/'], [1, 'Newsletter', '/newsletter/']]) {
    await frisch()
    await oeffne.Menü()
    await tipp(s.locator('[role=dialog] button').nth(platz))
    await ruhe()
    assert.deepEqual([await fenster(), pfad()], [0, ziel], `${breite}: Menü, ${text}`)
    assert.equal(await zurueck(), '/seite', `${breite}: Zurück nach ${text}`)
    assert.equal(await zurueck(), '/vorher', `${breite}: zweites Zurück nach ${text}`)
  }

  /* Ein Link im Dialog: Ziel, zurück zur Seite ohne Dialog, zurück hinaus. */
  await frisch()
  await oeffne['Patch Notes']()
  await tipp(s.locator('a.pn-link').first())
  await ruhe()
  await ruhe()
  assert.deepEqual([await fenster(), pfad()], [0, '/seite#/datenbank?t=900001'], `${breite}: Link`)
  const link = '#/datenbank?t=900001'
  assert.deepEqual(await s.evaluate(() => window.__verweise), [[link, true], [link, false]], `${breite}: Link nach dem Schließen noch einmal geklickt`)
  assert.equal(await s.locator('body > a').count(), 0, `${breite}: kein Verweis übrig`)
  assert.equal(await zurueck(), '/seite', `${breite}: Zurück nach dem Link`)
  assert.equal(await fenster(), 0)
  assert.equal(await zurueck(), '/vorher', `${breite}: zweites Zurück nach dem Link`)

  /* Zwei Klicks, bevor der Schritt zurück angekommen ist: Es geht trotzdem nur ein Schritt. */
  await frisch()
  await oeffne['Patch Notes']()
  await s.locator('a.pn-link').first().evaluate((a) => (a.click(), a.click()))
  await ruhe()
  await ruhe()
  assert.deepEqual([await fenster(), pfad()], [0, '/seite#/datenbank?t=900001'], `${breite}: Doppelklick auf den Link`)
  assert.equal(await zurueck(), '/seite', `${breite}: Zurück nach dem Doppelklick`)

}

/** Neuladen aus dem Fenster heraus und Rollen bei offenem Menü. */
async function neuLadenUndRollen({ s, breite, handy, tipp, ruhe, pfad, fenster, menueKnopf, frisch, oeffne, zurueck }) {
  /* „Neu laden“ im Dialog öffnet ihn danach wieder; Escape schließt ihn, und ein Zurück verlässt die Seite. */
  await frisch()
  await oeffne['Patch Notes']()
  await Promise.all([s.waitForEvent('load'), tipp(s.locator('.pn-neuladen-knopf'))])
  await s.locator('[role=dialog]').waitFor()
  await ruhe()
  await s.keyboard.press('Escape')
  await ruhe()
  await ruhe()
  assert.deepEqual([await fenster(), pfad()], [0, '/seite'], `${breite}: Escape nach Neuladen`)
  assert.equal(await zurueck(), '/vorher', `${breite}: nach Neuladen kein Schritt ohne Wirkung`)

  /* Am Rechner: Das Menü geht erst beim Loslassen zu, sonst träfe das Loslassen, was darunter liegt. */
  if (!handy) {
    await frisch()
    await oeffne.Menü()
    await s.mouse.move(12, 785)
    await s.mouse.down()
    await ruhe()
    assert.equal(await fenster(), 1, 'Menü bleibt beim Drücken daneben')
    await s.mouse.up()
    await ruhe()
    assert.equal(await fenster(), 0, 'Menü geht beim Loslassen zu')
  }

  /* Der Ecchi-Schalter lädt neu: auch dabei bleibt kein Eintrag des Dialogs zurück. */
  await frisch()
  await oeffne.Einstellungen()
  await Promise.all([s.waitForEvent('load'), tipp(s.locator('[role=dialog] input[type=checkbox]').last())])
  await menueKnopf.waitFor()
  assert.deepEqual([await fenster(), pfad()], [0, '/seite'], `${breite}: nach dem Ecchi-Schalter`)
  assert.equal(await zurueck(), '/vorher', `${breite}: Ecchi ohne Schritt ohne Wirkung`)

  /* Bei offenem Menü weiterrollen: Es schließt, die Seite bleibt, wohin gerollt wurde. */
  await frisch()
  await s.evaluate(() => window.scrollTo(0, 30))
  await oeffne.Menü()
  await ruhe()
  await s.evaluate(() => window.scrollTo(0, 600))
  await ruhe()
  await ruhe()
  assert.equal(await fenster(), 0, `${breite}: Rollen schließt das Menü`)
  assert.equal(await s.evaluate(() => window.scrollY), 600, `${breite}: kein Rücksprung`)
  assert.equal(await zurueck(), '/vorher')

  /* Hinter den Dialogen gerollt (Mausrad am Rand): Auch ihr Schließen springt nicht zurück. */
  for (const name of ['Patch Notes', 'Einstellungen']) {
    await frisch()
    await oeffne[name]()
    await ruhe()
    await s.evaluate(() => window.scrollTo(0, 60))
    await ruhe()
    await s.keyboard.press('Escape')
    await ruhe()
    await ruhe()
    assert.deepEqual([await fenster(), await s.evaluate(() => window.scrollY)], [0, 60], `${breite} ${name}: kein Rücksprung`)
  }
}

/** Am Rechner: eine Schwebe ohne Verlauf bleibt, wie sie war, und ein Link im neuen Tab lässt die Seite stehen. */
async function unveraendertes({ s, kontext, tipp, ruhe, pfad, fenster, frisch, oeffne, zurueck }) {
  await frisch()
  await tipp(s.locator('#schlicht'))
  await ruhe()
  await s.locator('#innen').hover()
  await s.mouse.down()
  await ruhe()
  assert.equal(await fenster(), 1, 'schlichte Schwebe: Drücken in der Karte lässt sie offen')
  await s.mouse.up()
  await s.mouse.move(12, 785)
  await s.mouse.down()
  await ruhe()
  assert.equal(await fenster(), 0, 'schlichte Schwebe: schließt schon beim Drücken daneben')
  await s.mouse.up()
  assert.equal(await zurueck(), '/vorher', 'schlichte Schwebe: kein Eintrag im Verlauf')

  await frisch()
  await oeffne['Patch Notes']()
  const [tab] = await Promise.all([kontext.waitForEvent('page'), s.locator('a.pn-link').first().click({ modifiers: ['Control'] })])
  await tab.close()
  await ruhe()
  await ruhe()
  assert.deepEqual([await fenster(), pfad()], [0, '/seite'], 'Strg-Klick: Dialog zu, die Seite bleibt')
  assert.equal(await zurueck(), '/vorher', 'Strg-Klick: kein Schritt ohne Wirkung')
}

async function pruefe(browser, gebaut, breite) {
  const h = await seite(browser, gebaut, breite)
  await schliessWege(h)
  await wechselWege(h)
  await neuLadenUndRollen(h)
  if (!h.handy) await unveraendertes(h)
  assert.deepEqual(h.fehler, [])
  await h.kontext.close()
}

if (browserDa('fenster-zurueck-browser.test', { executablePath: () => browserPfad() ?? chromium.executablePath() })) {
  const gebaut = await baue()
  const browser = await starteBrowser()
  try {
    for (const breite of [390, 1280]) await pruefe(browser, gebaut, breite)
  } finally {
    await browser.close()
  }
  console.log('ok fenster-zurueck-browser')
}
