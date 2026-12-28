/**
 * Test für `tools/seiten-bedienung/reiter-zurueck.mjs`: vier Reiter als Kulisse, einmal mit einem Eintrag je Reiter und einmal so, dass der
 * laufende umgeschrieben wird, die Suche je Buchstabe einen anlegt und das Panel keinen hat. Echter Browser, ohne Server. Dazu das Urteil je Bedingung.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { pruefeReiterZurueck, urteile } from './seiten-bedienung/reiter-zurueck.mjs'
import { browserPfad, neueSeite, starteBrowser } from './seiten-bedienung/seite.mjs'

const KULISSE = (gut, hoehe = 5000) => `<!doctype html><html lang="de"><meta name="viewport" content="width=device-width"><body style="margin:0">
<header style="position:sticky;top:0;background:#fff"><nav><button>News</button><button>Saison</button><button>Kalender</button></nav><input type="search"></header>
<main style="height:${hoehe}px"><button class="ak-oeffnen">Titel</button></main>
<script>
const ZIEL = { News: '#/news', Saison: '#/saison', Kalender: '#/woche' }
const zeichne = () => { document.querySelector('[data-panel]')?.remove(); if (history.state?.panel) document.body.insertAdjacentHTML('beforeend', '<div data-panel="titel">Panel</div>') }
for (const b of document.querySelectorAll('nav button')) b.onclick = () => { history[${gut} ? 'pushState' : 'replaceState'](null, '', ZIEL[b.textContent]); scrollTo(0, 0); zeichne() }
document.querySelector('input').oninput = (e) => history[${gut} ? 'replaceState' : 'pushState'](null, '', '#/datenbank?q=' + e.target.value)
document.querySelector('.ak-oeffnen').onclick = () => { history.pushState({ panel: 1 }, ''); zeichne() }
onpopstate = () => { if (${gut}) zeichne() }
</script></body></html>`

const urteilJeBedingung = () => {
  const l = (ansicht, y = 0) => ({ ansicht, y })
  const gut = { suche: 0, titel: { offen: false, ansicht: 'datenbank' }, start: l('datenbank', 1500), hin: [l('news'), l('saison'), l('woche')], zurueck: [l('saison'), l('news'), l('datenbank', 1502)] }
  const texte = (mehr) => urteile({ ...gut, ...mehr }).map((f) => `${f.art}: ${f.text}`)
  assert.deepEqual(texte({}), [])
  assert.deepEqual(texte({ suche: undefined }), [])
  assert.deepEqual(texte({ suche: 1 }), ['Zurück: Suche in der Datenbank legt Schritte im Verlauf an: 1 für drei Buchstaben'])
  assert.deepEqual(texte({ titel: { offen: true, ansicht: 'datenbank' } }), ['Zurück: Titel-Panel bleibt nach Zurück offen'])
  assert.deepEqual(texte({ titel: { offen: false, ansicht: '' } }), ['Zurück: Titel in der Datenbank, Zurück: steht in nichts'])
  assert.deepEqual(texte({ zurueck: [l('news'), l('saison'), l('datenbank', 1500)] }), ['Zurück: Reiter datenbank → news → saison → woche, dreimal Zurück: news → saison → datenbank'])
  assert.deepEqual(texte({ zurueck: [l('')] }), ['Zurück: Reiter datenbank → news → saison → woche, dreimal Zurück: Seite verlassen'])
  assert.deepEqual(texte({ zurueck: [...gut.zurueck.slice(0, 2), l('datenbank', 1503)] }), ['Zurück: Datenbank nach dreimal Zurück bei 1503 statt 1500'])
}

async function imBrowser() {
  if (!browserDa('seiten-bedienung-reiter-zurueck.test', { executablePath: () => browserPfad() ?? chromium.executablePath() })) return
  const dist = mkdtempSync(join(tmpdir(), 'ak-reiter-zurueck-'))
  for (const [name, html] of [['gut', KULISSE(true)], ['schlecht', KULISSE(false)], ['kurz', KULISSE(true, 100)], ['anders', KULISSE(true).replace("News: '#/news'", "News: '#/abo'")]]) writeFileSync(join(dist, `${name}.html`), html)
  const browser = await starteBrowser()
  try {
    const { seite } = await neueSeite(browser, { dist, breite: 1280 })
    const texte = async (adresse) => (await pruefeReiterZurueck(seite, adresse)).map((f) => `${f.art}: ${f.text}`)
    assert.deepEqual(await texte('gut.html#/datenbank'), [])
    const schlecht = await texte('schlecht.html#/datenbank')
    assert.equal(schlecht.length, 3, schlecht.join('\n'))
    assert.match(schlecht[0], /^Zurück: Suche in der Datenbank legt Schritte im Verlauf an: 3 für drei Buchstaben$/)
    assert.equal(schlecht[1], 'Zurück: Titel-Panel bleibt nach Zurück offen')
    assert.match(schlecht[2], /dreimal Zurück: Seite verlassen$/)
    assert.deepEqual(await texte('kurz.html#/datenbank'), ['Werkzeug: Reiter und Zurück: die Datenbank lässt sich nicht scrollen, nichts geprüft'])
    assert.deepEqual(await texte('anders.html#/datenbank'), ['Werkzeug: Reiter und Zurück: News führt auf abo, nichts geprüft'])
  } finally {
    await browser.close()
    rmSync(dist, { recursive: true, force: true })
  }
}

urteilJeBedingung()
await imBrowser()
console.log('ok seiten-bedienung-reiter-zurueck')
