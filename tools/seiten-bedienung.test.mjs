/**
 * Test für `tools/seiten-bedienung.mjs`: eine Kulisse mit eingebauten Fehlern (Knopf ohne Wirkung, Überstand, zu kleines Ziel, toter
 * Verweis, Knopf unter einer Fläche) und daneben dasselbe richtig gebaut — nur die Fehler dürfen gemeldet werden. Echter Browser, ohne Server.
 * Dazu die reinen Rechnungen (Auswahl, Ausnahmen, Titelgruppen, Kalenderdatei, Ansicht aus der Adresse).
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { auswahl, bedieneAnsicht, linkUrteil } from './seiten-bedienung/bedienen.mjs'
import { ausgenommen, pruefeLayout } from './seiten-bedienung/layout.mjs'
import { browserPfad, laden, neueSeite, starteBrowser } from './seiten-bedienung/seite.mjs'
import { gruppen, waehle } from './seiten-bedienung/titel.mjs'
import { ansichtVon, icsTage, pruefeKalenderZeichen } from './seiten-bedienung/verhalten.mjs'
import { abarbeiten, bericht, ergebnisDatei, nenne, reihenfolge, sammler } from './seiten-bedienung.mjs'

const reine = () => {
  const zeilen = Array.from({ length: 9 }, (_, n) => ({ n, art: 'karte' }))
  assert.deepEqual(auswahl(zeilen).map((z) => z.n), [0, 4, 8])
  assert.equal(auswahl(zeilen.slice(0, 6)).length, 6)
  assert.equal(linkUrteil({ href: '#' }), 'tot')
  assert.equal(linkUrteil({ href: 'https://example.org/' }), 'aussen')
  assert.equal(linkUrteil({ href: '#/news' }), 'klicken')
  assert.equal(linkUrteil({ href: null }), 'klicken')
  assert.equal(ausgenommen({ schluessel: 'button „Details zu X“', w: 1, h: 1 }), true)
  assert.equal(ausgenommen({ schluessel: 'button „01.12.2026: X“', w: 38, h: 123 }), true)
  assert.equal(ausgenommen({ schluessel: 'button „01.12.2026: X“', w: 38, h: 40 }), false)
  assert.equal(ausgenommen({ schluessel: 'button „News“', w: 36, h: 48 }), false)
  assert.deepEqual(icsTage('DTSTART;VALUE=DATE:20270204\r\nDTSTART:20261226T120000Z\r\n'), ['20270204', '20261226'])
  assert.equal(ansichtVon('http://ak.test/datenbank/#?fsk=12'), 'datenbank')
  assert.equal(ansichtVon('#/news?x=1'), 'news')
}

const titelGruppen = () => {
  const titel = [{ id: 1, format: 'MOVIE' }, { id: 2, streams: [{ zugang: 'kauf' }] }, { id: 3 }]
  const g = gruppen(titel, [{ titleId: 2, date: '2030-01-01' }], [{ titleId: 3, releaseType: 'disc' }], '2026-01-01')
  assert.deepEqual([g.film[0].id, g.kaufLeihe[0].id, g.laufend[0].id, g.nurDisc[0].id, g.ohneTermin[0].id], [1, 2, 2, 3, 1])
  const viele = Array.from({ length: 100 }, (_, id) => ({ id }))
  const gewaehlt = waehle({ a: viele, b: viele.slice(0, 3) }, 40)
  assert.equal(gewaehlt.length, 40)
  assert.equal(new Set(gewaehlt.map((t) => t.id)).size, 40)
}

const berichtOhneDoppel = () => {
  const s = sammler()
  s.melde('Woche', 320, [{ art: 'Tippziel', text: 'x' }])
  s.melde('News', 390, [{ art: 'Tippziel', text: 'x' }, { art: 'ohne Wirkung', text: 'y' }])
  assert.deepEqual(bericht(s), ['ohne Wirkung: y — News 390', 'Tippziel: x — Woche 320, News 390'])
}

/* Zeit reicht nur für ein Drittel: Über drei Tage kommt trotzdem jeder Auftrag dran, und das Ausgelassene wird benannt. */
const rotation = async () => {
  const gelaufen = new Set()
  const liste = Array.from({ length: 10 }, (_, n) => ({ ansicht: 'A', breite: n, lauf: async () => gelaufen.add(n) }))
  const tage = ['2026-12-24', '2026-12-25', '2026-12-26']
  for (const tag of tage) {
    const heute = reihenfolge(liste, tag)
    assert.equal(new Set(heute).size, 10)
    for (const a of heute.slice(0, 4)) await a.lauf()
  }
  assert.equal(gelaufen.size, 10)
  assert.deepEqual(reihenfolge(liste, '1970-01-01').map((a) => a.breite), [0, 3, 6, 9, 1, 4, 7, 2, 5, 8])
  assert.deepEqual(reihenfolge(liste, '1970-01-02').map((a) => a.breite), [1, 4, 7, 2, 5, 8, 0, 3, 6, 9])
  const offen = [{ ansicht: 'Woche', breite: 1280 }, { ansicht: 'Titelpanel', breite: 390 }, { ansicht: 'Titelpanel', breite: 390 }].map((a) => ({ ...a, lauf: async () => assert.fail('nach dem Ende begonnen') }))
  const ausgelassen = await abarbeiten(offen, Date.now() - 1, sammler())
  assert.equal(nenne(ausgelassen), 'Woche 1280, Titelpanel 390 ×2')
  const datei = ergebnisDatei(sammler(), { titel: [], ausgelassen, offen: [], sekunden: 1 })
  assert.deepEqual(datei, { funde: [], zaehler: {}, titel: [], ausgelassen: 3, ausgelassenWas: 'Woche 1280, Titelpanel 390 ×2', offen: [], sekunden: 1 })
}

const KULISSE = `<!doctype html><html lang="de"><meta name="viewport" content="width=device-width"><body style="margin:0">
<style>button,a{min-width:48px;min-height:48px;display:inline-block;margin:4px}</style>
<button class="a" id="stumm">Stumm</button>
<button class="b" id="klein" style="min-width:0;min-height:0;width:20px;height:20px" onclick="this.after('k')">k</button>
<a href="#">Tot</a>
<button onclick="document.body.append('gut')">Wirkt</button>
<button aria-pressed="true" onclick="0">An</button><button aria-pressed="false" onclick="this.setAttribute('aria-pressed','true')">Aus</button>
<a href="https://example.org/">Außen</a>
<label style="display:block;min-height:48px"><input type="checkbox"> Haken</label>
<div style="width:700px;height:10px;background:red">Balken</div>
<div style="position:relative;width:120px;height:60px"><button class="c" id="unten">Unten</button><div style="position:absolute;inset:0"><button style="width:120px;height:60px" onclick="this.after('o')">Oben</button></div></div>
</body></html>`

/* Zwei Kalender-Knöpfe: eine Ladung je Knopf, keine nach dem letzten. */
const KALENDER = `<!doctype html><div data-panel="titel"><button aria-label="In den Kalender: A">A</button><button aria-label="In den Kalender: B">B</button><button>Kalenderdatei (.ics)</button></div>
<script>document.querySelector('div').lastElementChild.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['DTSTART:20990101'])); a.download = 'x.ics'; a.click() }</script>`

async function kalender(browser, dist) {
  writeFileSync(join(dist, 'kalender.html'), KALENDER)
  const { seite } = await neueSeite(browser, { dist, breite: 390 })
  let ladungen = 0
  const goto = seite.goto.bind(seite)
  seite.goto = (adresse, ...rest) => {
    if (adresse !== 'about:blank') ladungen += 1
    return goto(adresse, ...rest)
  }
  assert.deepEqual(await pruefeKalenderZeichen(seite, 'kalender.html', '2026-12-24'), [])
  assert.equal(ladungen, 2)
}

async function kulisse() {
  if (!browserDa('seiten-bedienung.test', { executablePath: () => browserPfad() ?? chromium.executablePath() })) return
  const dist = mkdtempSync(join(tmpdir(), 'ak-bedienung-'))
  writeFileSync(join(dist, 'index.html'), KULISSE)
  const browser = await starteBrowser()
  try {
    const { seite } = await neueSeite(browser, { dist, breite: 390 })
    await laden(seite, '')
    const layout = await pruefeLayout(seite, true)
    const texte = (art) => layout.filter((f) => f.art === art).map((f) => f.text).join('\n')
    assert.match(texte('Überstand'), /Balken/)
    assert.match(texte('Tippziel'), /„k“ nur 20×20/)
    assert.doesNotMatch(texte('Tippziel'), /Wirkt/)
    assert.match(texte('verdeckt'), /„Unten“ liegt unter button „Oben“/)
    let ladungen = 0
    const goto = seite.goto.bind(seite)
    seite.goto = (adresse, ...rest) => {
      if (adresse !== 'about:blank') ladungen += 1
      return goto(adresse, ...rest)
    }
    const { funde } = await bedieneAnsicht(seite, '')
    /* Sieben Klicks (Stumm, k, Wirkt, Aus, Haken, Unten, Oben): je Klick eine frische Seite, keine Ladung nach dem letzten. */
    assert.equal(ladungen, 7)
    const je = funde.map((f) => `${f.art} ${f.text}`).join('\n')
    assert.match(je, /ohne Wirkung button „Stumm“/)
    assert.match(je, /ohne Wirkung a „Tot“/)
    assert.match(je, /nicht klickbar button „Unten“/)
    assert.doesNotMatch(je, /Wirkt|Aus|„An“|Außen|Haken|input|„k“|Oben/)
    await kalender(browser, dist)
  } finally {
    await browser.close()
    rmSync(dist, { recursive: true, force: true })
  }
}

reine()
titelGruppen()
berichtOhneDoppel()
await rotation()
await kulisse()
console.log('ok seiten-bedienung')
