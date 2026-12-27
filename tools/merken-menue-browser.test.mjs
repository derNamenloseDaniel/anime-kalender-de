/**
 * Kalenderknopf im Titel-Panel mit echten Klicks (27.12.2026): Das Menü bleibt offen, wenn nur die Seite hinter dem Panel rollt (die Woche springt
 * beim ersten Tipp zu heute), es schließt, wenn sich der Knopf bewegt, und es liegt auch in der linken Spalte ganz im Bild. Der echte
 * `MerkenKnopf` mit dem echten Stylesheet, von Vite in den Speicher gebaut; kein `dist/`, kein Server.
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
const EINGANG = 'virtual:merken-probe'

/* Zwei Knöpfe im festen Panel (linke Spalte: rechte Kante 199, rechte Spalte: 16 px vom Rand), einer im Fluss der Seite; dahinter viel Seite. */
const PROBE = `
import './src/styles.css'
import './src/lib/i18n-spaet.ts'
import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { MerkenKnopf } from './src/components/detail/merken.tsx'
const termin = { id: 't', releaseSlug: 't', titleId: 1, date: '2999-01-01', name: 'Probe', platform: 'netflix', releaseType: 'weekly' }
const knopf = (id, style) => h('div', { id, style }, h(MerkenKnopf, { termine: [termin, { ...termin, id: 'u', date: '2999-01-08' }], today: '2026-12-27' }))
createRoot(document.getElementById('wurzel')).render(h('div', null,
  h('div', { style: { height: 4000 } }, knopf('fluss', { position: 'absolute', top: 300, left: 40 })),
  h('div', { id: 'panel', style: { position: 'fixed', left: 0, right: 0, bottom: 0, height: 500, overflow: 'auto', zIndex: 20 } },
    h('div', { style: { position: 'relative', height: 1500 } },
      knopf('links', { position: 'absolute', top: 100, left: 171 }),
      knopf('rechts', { position: 'absolute', top: 200, right: 16 })))))
`

async function baue() {
  const ergebnis = await build({
    root: WEB,
    publicDir: false,
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    resolve: { alias: { '@/lib/i18n-knoten.ts': join(WEB, 'src/lib/i18n-knoten-leer.ts'), '@': join(WEB, 'src'), '@shared': join(WURZEL, 'shared') } },
    plugins: [
      { name: 'probe', resolveId: (id) => (id === EINGANG ? join(WEB, 'merken-probe.js') : undefined), load: (id) => (id.endsWith('merken-probe.js') ? PROBE : undefined) },
      react(),
      tailwindcss(),
    ],
    build: { write: false, minify: false, modulePreload: false, rollupOptions: { input: EINGANG, output: { inlineDynamicImports: true } } },
  })
  const teile = [ergebnis].flat().flatMap((r) => r.output)
  return { js: teile.find((t) => t.type === 'chunk').code, css: teile.filter((t) => t.fileName.endsWith('.css')).map((t) => t.source).join('\n') }
}

async function seite(browser, { js, css }, breite) {
  const handy = breite < 700
  const kontext = await browser.newContext({ viewport: { width: breite, height: 800 }, hasTouch: handy, isMobile: handy })
  const s = await kontext.newPage()
  const fehler = []
  s.on('pageerror', (e) => fehler.push(e.message))
  await s.route('**/*', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="margin:0"><div id="wurzel"></div></body>' }))
  await s.goto('http://ak.test/')
  await s.addStyleTag({ content: css })
  await s.addScriptTag({ content: js, type: 'module' })
  await s.locator('#links button').waitFor({ timeout: 5000 })
  const antippen = (ziel) => (handy ? s.locator(ziel).tap() : s.locator(ziel).click())
  const tippe = (x, y) => (handy ? s.touchscreen.tap(x, y) : s.mouse.click(x, y))
  /* Zwei Frames: Rollen meldet sich erst im nächsten, React schließt danach. */
  const ruhe = () => s.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(f, 50)))))
  const menue = async () => {
    const l = s.locator('body > span a')
    return (await l.count()) ? l.first().evaluate((a) => a.parentElement.getBoundingClientRect().toJSON()) : null
  }
  const offen = async () => Boolean(await menue())
  return { s, kontext, fehler, antippen, tippe, ruhe, menue, offen }
}

async function pruefe(browser, gebaut, breite) {
  const { s, kontext, fehler, antippen, tippe, ruhe, menue, offen } = await seite(browser, gebaut, breite)
  const kante = (id) => s.locator(`#${id} button`).evaluate((b) => b.getBoundingClientRect().right)

  /* Zählt die offenen Roll-Hörer am Fenster: Jedes geschlossene Menü meldet seinen wieder ab. */
  await s.evaluate(() => {
    const hoerer = new Set()
    const an = window.addEventListener.bind(window)
    const ab = window.removeEventListener.bind(window)
    const fang = (o) => Boolean(o === true || o?.capture)
    window.addEventListener = (art, f, o) => (art === 'scroll' && fang(o) && hoerer.add(f), an(art, f, o))
    window.removeEventListener = (art, f, o) => (art === 'scroll' && fang(o) && hoerer.delete(f), ab(art, f, o))
    window.__rollHoerer = () => hoerer.size
  })

  for (const id of ['links', 'rechts']) {
    await antippen(`#${id} button`)
    await ruhe()
    const m = await menue()
    assert.ok(m, `${breite} ${id}: Menü offen`)
    assert.ok(m.left >= 8 && m.right <= breite - 8, `${breite} ${id}: Menü im Bild, ist ${m.left} bis ${m.right}`)
    /* Passt es links vom Knopf, bleibt es rechtsbündig an ihm. */
    const rechts = await kante(id)
    if (rechts - m.width >= 8) assert.ok(Math.abs(m.right - rechts) <= 1, `${breite} ${id}: rechtsbündig, Menü ${m.right}, Knopf ${rechts}`)
    else assert.equal(Math.round(m.left), 8, `${breite} ${id}: am linken Rand`)
    /* Daneben, auf Höhe des Menüs: Der Streifen um das Menü darf den Tipp nicht schlucken. */
    await tippe(m.left >= 30 ? m.left - 20 : m.right + 20, m.top + m.height / 2)
    await ruhe()
    assert.equal(await offen(), false, `${breite} ${id}: Tippen daneben schließt`)
    assert.equal(await s.evaluate(() => window.__rollHoerer()), 0, `${breite} ${id}: Roll-Hörer abgemeldet`)
  }

  await antippen('#links button')
  await ruhe()
  for (const art of ['instant', 'smooth']) {
    await s.evaluate((behavior) => window.scrollTo({ top: behavior === 'instant' ? 1200 : 2400, behavior }), art)
    await s.waitForFunction((ziel) => Math.abs(window.scrollY - ziel) < 2, art === 'instant' ? 1200 : 2400, { timeout: 5000 })
    await ruhe()
    assert.equal(await offen(), true, `${breite}: Rollen hinter dem Panel (${art}) lässt das Menü offen`)
  }
  await s.locator('#panel').evaluate((p) => (p.scrollTop = 40))
  await ruhe()
  assert.equal(await offen(), false, `${breite}: Rollen im Panel schließt`)

  await s.evaluate(() => window.scrollTo(0, 0))
  await s.locator('#panel').evaluate((p) => (p.style.display = 'none'))
  await ruhe()
  await antippen('#fluss button')
  await ruhe()
  assert.equal(await offen(), true)
  await s.evaluate(() => window.scrollTo(0, 60))
  await ruhe()
  assert.equal(await offen(), false, `${breite}: Rollen der Seite unter dem Knopf schließt`)
  assert.deepEqual(fehler, [])
  await kontext.close()
}

if (browserDa('merken-menue-browser.test', { executablePath: () => browserPfad() ?? chromium.executablePath() })) {
  const gebaut = await baue()
  const browser = await starteBrowser()
  try {
    for (const breite of [375, 390, 412, 1280]) await pruefe(browser, gebaut, breite)
  } finally {
    await browser.close()
  }
  console.log('ok merken-menue-browser')
}
