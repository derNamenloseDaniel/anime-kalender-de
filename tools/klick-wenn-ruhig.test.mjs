/** Test für `klick()`: wartet das Einblenden ab, bleibt bei echter Überlagerung rot. Aufruf: node tools/klick-wenn-ruhig.test.mjs */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { klick } from './klick-wenn-ruhig.mjs'

const KNOPF = '<button id="k" style="position:absolute;left:100px;top:100px;width:40px;height:20px">k</button>'
const DECKE = '<div id="d" style="position:fixed;inset:0;background:#fff"></div>'

async function seiteMit(browser, html, skript = '') {
  const seite = await browser.newPage()
  await seite.route('**/*', (r) => r.abort()) // die Seite kommt aus setContent, nichts geht ins Netz
  await seite.setContent(`<body>${html}<script>window.klicks = 0
    document.querySelector('#k')?.addEventListener('click', () => { window.klicks++; window.inBewegung = document.getAnimations().length })
    ${skript}</script>`)
  return seite
}

async function gelingt(browser, fall, html, skript, bewegungen = 0) {
  const seite = await seiteMit(browser, html, skript)
  await klick(seite, '#k', fall)
  assert.equal(await seite.evaluate(() => window.klicks), 1, `${fall}: Klick traf den Knopf nicht`)
  assert.equal(await seite.evaluate(() => window.inBewegung), bewegungen, `${fall}: geklickt, während der Knopf noch wandert`)
  await seite.close()
}

async function scheitert(browser, fall, html, meldung, skript) {
  const seite = await seiteMit(browser, html, skript)
  const start = Date.now() // uhr-echt: gemessen wird die Wartezeit selbst
  await assert.rejects(klick(seite, '#k', fall, 600), meldung)
  assert.ok(Date.now() - start >= 600, `${fall}: scheitert vor Ablauf der Frist`) // uhr-echt: Frist messen
  assert.equal(await seite.evaluate(() => window.klicks), 0, `${fall}: trotzdem geklickt`)
  await seite.close()
}

const gleitet = (von) => `document.querySelector('#k').animate([{ transform: '${von}' }, { transform: 'none' }], 800)`
/* Beginnt erst nach 400 ms und steht so lange am Startplatz: so sieht eine Einblendung unter Last aus. */
const spaet = (wer) => `document.querySelector('${wer}').animate([{ transform: 'translateY(300px)' }, { transform: 'none' }], { duration: 300, delay: 400, fill: 'backwards' })`
const PULS = `document.querySelector('#k').animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 500, iterations: Infinity })`
const pendelt = (weg) => `document.querySelector('#k').animate([{ transform: 'none' }, { transform: '${weg}' }],
  { duration: 700, iterations: Infinity, direction: 'alternate' })`

if (!browserDa('klick-wenn-ruhig', chromium)) process.exit()
const browser = await chromium.launch()
try {
  await gelingt(browser, 'Ruhe', KNOPF)
  await gelingt(browser, 'Überlagerung verschwindet', KNOPF + DECKE, `setTimeout(() => document.querySelector('#d').remove(), 400)`)
  /* Der Knopf wandert 800 ms lang: geklickt wird erst, wenn er steht. */
  await gelingt(browser, 'Einblendung', KNOPF, gleitet('translateX(400px)'))
  await gelingt(browser, 'senkrechte Einblendung', KNOPF, gleitet('translateY(300px)'))
  await gelingt(browser, 'Einblendung beginnt spät', KNOPF, spaet('#k'))
  await gelingt(browser, 'Elternteil blendet spät ein', `<div id="e">${KNOPF}</div>`, spaet('#e'))
  await gelingt(browser, 'endloses Pulsieren', KNOPF, PULS, 1)
  await scheitert(browser, 'Decke', KNOPF + DECKE, /Decke: #k liegt nicht oben \(Überlagerung\)/)
  await scheitert(browser, 'fehlt', '', /fehlt: Knopf #k fehlt/)
  await scheitert(browser, 'Dauerlauf', KNOPF, /Dauerlauf: #k kommt nicht zur Ruhe/, pendelt('translateX(400px)'))
  await scheitert(browser, 'Dauerlauf senkrecht', KNOPF, /Dauerlauf senkrecht: #k kommt nicht zur Ruhe/, pendelt('translateY(300px)'))
  console.log('klick-wenn-ruhig: 11 Fälle ✓')
} finally {
  await browser.close()
}
