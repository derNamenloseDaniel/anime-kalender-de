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
import { gruppen, mitTvTermin, waehle } from './seiten-bedienung/titel.mjs'
import { pruefeScrollStelle, urteile } from './seiten-bedienung/scroll-stelle.mjs'
import { ansichtVon, icsTage, pruefeKalenderZeichen } from './seiten-bedienung/verhalten.mjs'
import { abarbeiten, auftraege, bericht, ergebnisDatei, nenne, reihenfolge, sammler, tagesliste, tvAuftraege, zeitAus } from './seiten-bedienung.mjs'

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
  /* Begründete Kleinmaße: je Art die Grenze, darunter bleibt es ein Fund. */
  const art = (a, w, h) => ausgenommen({ schluessel: 'button „X“', art: a, w, h })
  assert.deepEqual([art('monatscover', 36, 44), art('monatscover', 35, 44), art('monatscover', 36, 43)], [true, false, false])
  assert.deepEqual([art('chip', 44, 32), art('chip', 43, 32), art('chip', 44, 31)], [true, false, false])
  assert.deepEqual([art('spalte', 44, 32), art('spalte', 43, 32), art('spalte', 44, 31)], [true, false, false])
  assert.deepEqual([art('reihe', 22, 44), art('reihe', 21, 44), art('reihe', 22, 43)], [true, false, false])
  assert.deepEqual([art('aktion-eng', 44, 38), art('aktion-eng', 43, 38), art('aktion-eng', 44, 37)], [true, false, false])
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

/* Jeden Tag, vor der Scheibe: Titel mit TV-Termin nach heute, der nächste zuerst, je Titel einmal. */
const tvTitel = () => {
  const e = (titleId, date, platform = 'tv') => ({ titleId, date, platform })
  const termine = [e(7, '2027-01-08'), e(5, '2027-01-15'), e(5, '2027-01-03'), e(8, '2026-12-27'), e(9, '2027-01-02', 'netflix')]
  assert.deepEqual(mitTvTermin(termine, '2026-12-27'), [{ id: 5, gruppe: 'tv' }, { id: 7, gruppe: 'tv' }])
  assert.deepEqual(mitTvTermin(termine, '2026-12-27', 1).map((t) => t.id), [5])
  const liste = tvAuftraege({}, sammler(), [{ id: 5, gruppe: 'tv' }, { id: 7, gruppe: 'tv' }], '')
  assert.deepEqual(liste.map((a) => `${a.ansicht} ${a.breite}`), ['Titelpanel 320', 'Titelpanel 390', 'Titelpanel 1280', 'Titelpanel 320', 'Titelpanel 390', 'Titelpanel 1280'])
  assert.equal(tvAuftraege({}, sammler(), [{ id: 5, gruppe: 'tv' }], 'Titelpanel').length, 3)
  assert.equal(tvAuftraege({}, sammler(), [{ id: 5, gruppe: 'tv' }], 'Woche').length, 0)
  /* Zwei Tage, zwei Scheiben: vorn stehen immer die TV-Karten, dahinter fehlt nichts. */
  for (const heute of ['2026-12-27', '2026-12-28']) {
    const tag = tagesliste({ heute, erledigt: {} }, sammler(), [{ id: 1, gruppe: 'film' }], [{ id: 5, gruppe: 'tv' }], 'Titelpanel')
    assert.deepEqual(tag.map((a) => a.breite).slice(0, 3), [320, 390, 1280])
    assert.equal(tag.length, 3 + 2 + 2)
  }
}

const berichtOhneDoppel = () => {
  const s = sammler()
  s.melde('Woche', 320, [{ art: 'Tippziel', text: 'x' }])
  s.melde('News', 390, [{ art: 'Tippziel', text: 'x' }, { art: 'ohne Wirkung', text: 'y' }])
  assert.deepEqual(bericht(s), ['ohne Wirkung: y — News 390', 'Tippziel: x — Woche 320, News 390'])
}

/* Zeit reicht nur für ein Siebtel: Über eine Woche kommt trotzdem jeder Auftrag dran, und das Ausgelassene wird benannt. */
const rotation = async () => {
  const gelaufen = new Set()
  const liste = Array.from({ length: 10 }, (_, n) => ({ ansicht: 'A', breite: n, lauf: async () => gelaufen.add(n) }))
  const tage = ['24', '25', '26', '27', '28', '29', '30'].map((t) => `2026-12-${t}`)
  for (const tag of tage) {
    const heute = reihenfolge(liste, tag)
    assert.equal(new Set(heute).size, 10)
    for (const a of heute.slice(0, 2)) await a.lauf()
  }
  assert.equal(gelaufen.size, 10)
  assert.deepEqual(reihenfolge(liste, '1970-01-01').map((a) => a.breite), [0, 7, 1, 2, 3, 4, 5, 6, 8, 9])
  assert.deepEqual(reihenfolge(liste, '1970-01-02').map((a) => a.breite), [1, 8, 0, 2, 3, 4, 5, 6, 7, 9])
  /* Tägliches läuft an jedem Tag zuerst und zählt in keiner Scheibe mit. */
  const mitTaeglich = [...liste.slice(0, 5), { breite: 99, taeglich: true }, ...liste.slice(5)]
  assert.deepEqual(reihenfolge(mitTaeglich, '1970-01-02').map((a) => a.breite), [99, 1, 8, 0, 2, 3, 4, 5, 6, 7, 9])
  const echte = reihenfolge(auftraege({ erledigt: {}, offen: [] }, sammler(), [{ id: 1, gruppe: 'laufend' }], ''), '1970-01-03')
  assert.deepEqual(echte.slice(0, 5).map((a) => [a.ansicht, a.breite, Boolean(a.taeglich)]), [['Scroll-Stelle', 390, true], ['Reiter und Zurück', 390, true], ['Scroll-Stelle', 1280, true], ['Reiter und Zurück', 1280, true], ['Saison', 320, false]])
  const offen = [{ ansicht: 'Woche', breite: 1280 }, { ansicht: 'Titelpanel', breite: 390 }, { ansicht: 'Titelpanel', breite: 390 }].map((a) => ({ ...a, lauf: async () => assert.fail('nach dem Ende begonnen') }))
  const ausgelassen = await abarbeiten(offen, 0, sammler())
  assert.equal(nenne(ausgelassen), 'Woche 1280, Titelpanel 390 ×2')
  assert.equal(zeitAus(14, ausgelassen, []), 'Zeit aus: 3 von 14 Aufträgen nicht begonnen (Woche 1280, Titelpanel 390 ×2); offen: –')
  assert.match(zeitAus(3, ausgelassen, ['Abo 390: 2 Elemente']), /offen: Abo 390: 2 Elemente; Tagesscheibe unvollständig$/)
  /* Genau ein Siebtel begonnen reicht. */
  assert.doesNotMatch(zeitAus(4, ausgelassen, []), /unvollständig/)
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

/* Links die TV-Pille vor dem 27.12.2026 (halbe Breite, Knöpfe daneben), rechts dieselbe über die ganze Breite; der Eckknopf hängt mit Absicht über. */
const PILLEN = `<!doctype html><html lang="de"><meta name="viewport" content="width=device-width"><body style="margin:0"><style>a,button{display:inline-block;flex-shrink:0;width:44px;height:44px;padding:0}</style>
<div data-pille style="width:140px"><div style="display:flex"><a href="#a" style="width:120px">Halb live</a><button>Halb Kalender</button></div></div>
<div data-pille style="width:300px"><div style="display:flex"><a href="#b" style="width:120px">Ganz live</a><button>Ganz Kalender</button></div></div>
<div data-pille style="position:relative;width:140px;height:50px">Netflix<span style="position:absolute;right:-6px;bottom:-6px"><button>Eck Kalender</button></span></div>
<div data-pille style="width:140px;height:20px"><button>Unten hinaus</button></div>
</body></html>`

async function pillen(browser, dist) {
  writeFileSync(join(dist, 'pillen.html'), PILLEN)
  const { kontext, seite } = await neueSeite(browser, { dist, breite: 390 })
  await laden(seite, 'pillen.html')
  const funde = (await pruefeLayout(seite, false)).filter((f) => f.art === 'aus der Pille').map((f) => f.text)
  assert.deepEqual(funde, ['button „Halb Kalender“ ragt 24 px aus der Pille „Halb liveHalb Kalender“', 'button „Unten hinaus“ ragt 24 px aus der Pille „Unten hinaus“'])
  await kontext.close()
}

/* Ein Titel mit TV-Termin, dessen Panel keine TV-Karte zeigt, ist ein Fund; mit Karte nicht. */
async function tvKarteFehlt(browser, dist) {
  for (const [karte, erwartet] of [['', 1], ['<div data-tv-karte="vorher">x</div>', 0]]) {
    writeFileSync(join(dist, 'index.html'), `<!doctype html><div data-panel="titel">${karte}</div>`)
    const ergebnis = sammler()
    for (const a of tvAuftraege({ browser, dist }, ergebnis, [{ id: 7, gruppe: 'tv' }], '')) await a.lauf()
    assert.equal([...ergebnis.funde.values()].filter((f) => /Titel 7: TV-Termin steht aus/.test(f.text)).length, erwartet)
  }
}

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

/* Drei Reiter in einem Fenster: `gut.html` merkt sich Stelle und aufgeklappte Karten, `schlecht.html` lässt alles stehen, wie es kommt. */
const REITER = (merkt) => `<!doctype html><html lang="de"><meta name="viewport" content="width=device-width"><body style="margin:0">
<header style="position:sticky;top:0;height:50px;background:#fff"><nav><button>Kalender</button><button>Datenbank</button><button>News</button></nav></header><main></main>
<script>
const main = document.querySelector('main'), stelle = {}; let da = 'Datenbank', karten = 20
const zeichne = () => {
  main.innerHTML = da === 'Datenbank' ? Array.from({ length: karten }, (_, i) => '<div style="height:200px"><button class="ak-oeffnen">Karte ' + i + '</button></div>').join('') + '<button id="mehr">20 weitere</button>' : '<div style="height:9000px">' + da + '</div>'
  document.querySelector('#mehr')?.addEventListener('click', () => { karten += 20; zeichne() })
}
for (const b of document.querySelectorAll('nav button')) b.onclick = () => {
  stelle[da] = scrollY; da = b.textContent
  if (!${merkt}) karten = 20
  zeichne()
  if (${merkt}) scrollTo(0, stelle[da] ?? 0)
}
zeichne()
</script></body></html>`

async function scrollStelle(browser, dist) {
  writeFileSync(join(dist, 'gut.html'), REITER(true))
  writeFileSync(join(dist, 'schlecht.html'), REITER(false))
  for (const breite of [390, 1280]) {
    const { kontext, seite } = await neueSeite(browser, { dist, breite })
    assert.deepEqual(await pruefeScrollStelle(seite, 'gut.html'), [])
    const texte = (await pruefeScrollStelle(seite, 'schlecht.html')).map((f) => `${f.art} ${f.text}`)
    assert.equal(texte.length, 5, texte.join('\n'))
    assert.match(texte[0], /^Scroll-Stelle Datenbank oben, Kalender, zurück: steht bei 700 statt oben$/)
    assert.match(texte[2], /20 statt 60 aufgeklappte Karten/)
    await kontext.close()
  }
}

/* Jede Bedingung für sich: Nur die eine Abweichung wird gemeldet, zwei Pixel Spiel nicht. */
const urteilJeBedingung = () => {
  const gut = { oben: { y: 0 }, news: { y: 0 }, tief: { y: 9000, karten: 300, karte: 'A', abstand: 40 }, zurueck: { y: 9000, karten: 300, karte: 'A', abstand: 40 }, kalender: { vorher: 700, nachher: 700 } }
  const texte = (mehr) => urteile({ ...gut, ...mehr }).map((f) => f.text)
  assert.deepEqual(texte({}), [])
  assert.deepEqual(texte({ oben: { y: 2 }, news: { y: 2 }, zurueck: { ...gut.tief, abstand: 42 }, kalender: { vorher: 700, nachher: 702 } }), [])
  assert.deepEqual(texte({ oben: { y: 3 } }), ['Datenbank oben, Kalender, zurück: steht bei 3 statt oben'])
  assert.deepEqual(texte({ news: { y: 3 } }), ['News beginnt beim ersten Besuch bei 3 statt oben'])
  assert.deepEqual(texte({ zurueck: { ...gut.tief, karten: 299 } }), ['Datenbank nach den News: 299 statt 300 aufgeklappte Karten'])
  assert.deepEqual(texte({ zurueck: { ...gut.tief, karte: 'B', y: 9001 } }), ['Datenbank nach den News an anderer Stelle: 9001 statt 9000'])
  assert.deepEqual(texte({ zurueck: { ...gut.tief, abstand: 37, y: 9003 } }), ['Datenbank nach den News an anderer Stelle: 9003 statt 9000'])
  assert.deepEqual(texte({ kalender: { vorher: 700, nachher: 703 } }), ['Kalender beim zweiten Besuch bei 703 statt 700'])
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
    await scrollStelle(browser, dist)
    await pillen(browser, dist)
    await tvKarteFehlt(browser, dist)
  } finally {
    await browser.close()
    rmSync(dist, { recursive: true, force: true })
  }
}

reine()
titelGruppen()
tvTitel()
berichtOhneDoppel()
urteilJeBedingung()
await rotation()
await kulisse()
console.log('ok seiten-bedienung')
