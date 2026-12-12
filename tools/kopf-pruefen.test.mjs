/**
 * Test für tools/kopf-pruefen.mjs (Kopfleisten-Messung am Handy): Das Werkzeug läuft als Kopie in einer Wegwerf-Wurzel gegen eine
 * Fixture-Seite in `dist/` (statisches HTML, kein Netz, kein Build). Die Kopie kürzt nur die Routenliste auf eine Route; die
 * Breitenliste bleibt im Grundlauf die echte (sonst fiele eine geänderte Grenzbreite nicht auf). Die Fehlerläufe nehmen eine Breite.
 * Soll-Werte stehen fest im Test: Schrift 14 px unter 360 px, sonst 16 px; Installationsknopf ab 390 px; Kopfhöhe 66–72 px; Tippziel ≥ 44.
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { browserDa } from './browser-weiche.mjs'
import { kopiere, laufe, raeumeAuf, schreibe, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'

if (!browserDa('kopf-pruefen.test', chromium)) process.exit()

/** Fixture-Kopfleiste; `o` schaltet Fehler ein. */
function seite(o = {}) {
  const knopf = o.knopfPx ?? 44
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1">
<style>
body{margin:0;font-family:sans-serif}
header{height:${o.kopfHoehe ?? 69}px;display:flex;align-items:center;gap:0;padding:0 ${o.ohneVorsilbe || o.markeRechts ? 0 : 8}px;box-sizing:border-box}
a.marke{display:flex;align-items:center;color:inherit;text-decoration:none}
.marke span{display:inline-block;white-space:nowrap}
.name{font-size:${o.schrift ? o.schrift + 'px' : '16px'}}
${o.schrift ? '' : '@media (max-width:359.5px){.name{font-size:14px}}'}
${o.abgeschnitten ? '.name{max-width:30px;overflow:hidden}' : ''}
button{width:${o.knopfB ?? knopf}px;height:${o.knopfH ?? knopf}px;padding:0;flex:none}
${o.markeRechts ? "a.marke{order:9;margin-left:auto}" : ""}
${o.ueberlappung ? '#suche{margin-left:-60px}' : ''}
${o.ragtHinaus ? '#abo{margin-left:420px}' : ''}
</style>
<header>
<a class="marke" href="#/" aria-label="Anime-Kalender Startseite">${o.ohneVorsilbe ? '' : '<span>anime·</span>'}<span class="name">kalender</span></a>
${o.ohneSuche ? '' : '<button id="suche" aria-label="Suche öffnen">S</button>'}
<button id="abo" aria-label="Kalender-Abo" ${o.aboOhneTab ? 'tabindex="-1"' : ''}>A</button>
<button id="inst" aria-label="App installieren" hidden>I</button>
</header>
${o.ueberbreit ? '<div style="width:900px;height:10px;background:#ccc"></div>' : ''}
<script>
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); if (${o.ohneInstall ? 'false' : 'innerWidth >= 390'}) document.getElementById('inst').hidden = false })
</script>`
}

const wurzel = wegwerfWurzel('kopf-pruefen-test')
try {
  const ROUTEN = ["const ROUTEN = ['news', 'woche', 'datenbank', 'saison']", "const ROUTEN = ['news']"]
  const voll = kopiere(wurzel, 'tools/kopf-pruefen.mjs', [ROUTEN])
  // Zweite Kopie: nur eine Breite, für die Fehlerläufe.
  const kurzName = kopiere(wurzel, 'tools/kopf-pruefen.mjs', [ROUTEN, ['const BREITEN = [320, 359, 360, 375, 389, 390, 393, 412, 439]', 'const BREITEN = [390]']], 'tools/kopf-kurz.mjs')

  // 0. Ohne dist/: Hinweis und Exit 1, kein Browser.
  const ohne = laufe(voll, [], { cwd: wurzel })
  assert.equal(ohne.code, 1, ohne.aus)
  assert.match(ohne.aus, /dist\/ fehlt — erst `vite build`\./)

  // 1. Gute Kopfleiste, alle neun echten Breiten, beide Themen: Exit 0 und die feste Schlusszeile.
  schreibe(wurzel, 'dist/index.html', seite())
  const gut = laufe(voll, [], { cwd: wurzel })
  assert.equal(gut.code, 0, gut.aus)
  assert.ok(gut.aus.includes('ok  18 Messungen (320, 359, 360, 375, 389, 390, 393, 412, 439 px, hell/dunkel, 1 Routen): Name ganz, keine Überlappung, Tippziele ≥ 44'), gut.aus)
  assert.ok(!gut.aus.includes('✕'), gut.aus)

  // 2. Bilder: mit --bilder je Breite, Thema und Route eine Datei.
  const bilder = join(wurzel, 'bilder')
  const mitBild = laufe(kurzName, [`--bilder=${bilder}`], { cwd: wurzel })
  assert.equal(mitBild.code, 0, mitBild.aus)
  assert.deepEqual(readdirSync(bilder).sort(), ['kopf-news-390-dunkel.png', 'kopf-news-390-hell.png'])

  // 3. Sammelfehler: jede Meldung kommt vor, Exit 1, Zähler „2 von 2“.
  schreibe(wurzel, 'dist/index.html', seite({ knopfPx: 40, kopfHoehe: 80, ohneInstall: true, aboOhneTab: true, schrift: 18 }))
  const sammel = laufe(kurzName, [], { cwd: wurzel })
  assert.equal(sammel.code, 1, sammel.aus)
  for (const teil of ['Tippziel suche 40×40 < 44', 'Tippziel abo 40×40 < 44', 'Installationsknopf fehlt bei 390 px', 'Schrift 18px statt 16px', 'Kopfhöhe 80 px (erwartet ~69)', 'Tab erreicht „Abo" nicht']) {
    assert.ok(sammel.aus.includes(teil), `${teil}\n${sammel.aus}`)
  }
  assert.ok(sammel.aus.includes('✕ 2 von 2 Messungen auffällig'), sammel.aus)
  assert.ok(sammel.aus.includes('✕ 390 px hell #/news:') && sammel.aus.includes('✕ 390 px dunkel #/news:'), sammel.aus)
  // Die Tastaturprobe läuft nur im hellen Thema der ersten Route.
  const [hell, dunkel] = ['hell', 'dunkel'].map((t) => sammel.aus.split('\n').find((z) => z.includes(`✕ 390 px ${t} #/news:`)))
  assert.ok(hell.includes('Tab erreicht „Abo" nicht') && !dunkel.includes('Tab erreicht'), sammel.aus)

  // 4. Breite und Platz: Scrollen, Name abgeschnitten, Name zu nah am Rand.
  schreibe(wurzel, 'dist/index.html', seite({ ueberbreit: true, abgeschnitten: true }))
  const breit = laufe(kurzName, [], { cwd: wurzel })
  assert.equal(breit.code, 1, breit.aus)
  assert.match(breit.aus, /waagerechtes Scrollen \(900 > 390\)/)
  assert.match(breit.aus, /Name abgeschnitten \(scrollWidth > clientWidth\)/)
  schreibe(wurzel, 'dist/index.html', seite({ ohneVorsilbe: true }))
  const rand = laufe(kurzName, [], { cwd: wurzel })
  assert.match(rand.aus, /Name nicht im Bild \(0…\d+\)/)

  // 5. Überlappung, Rand, fehlende Suche.
  schreibe(wurzel, 'dist/index.html', seite({ ueberlappung: true }))
  assert.match(laufe(kurzName, [], { cwd: wurzel }).aus, /Überlappung marke\/suche/)
  schreibe(wurzel, 'dist/index.html', seite({ ragtHinaus: true }))
  const hinaus = laufe(kurzName, [], { cwd: wurzel })
  assert.match(hinaus.aus, /abo ragt über den Rand/)
  assert.match(hinaus.aus, /Fokus außerhalb des Bildes bei 390 px/)
  schreibe(wurzel, 'dist/index.html', seite({ ohneSuche: true }))
  const ohneSuche = laufe(kurzName, [], { cwd: wurzel })
  assert.match(ohneSuche.aus, /Suche oder Abo fehlt/)
  assert.match(ohneSuche.aus, /Tab erreicht „Suche" nicht/)

  // 6. Name am rechten Rand; Tippziel knapp darunter (43 breit) und nur in der Höhe (43).
  schreibe(wurzel, 'dist/index.html', seite({ markeRechts: true }))
  assert.match(laufe(kurzName, [], { cwd: wurzel }).aus, /Name nicht im Bild \(\d+…390\)/)
  schreibe(wurzel, 'dist/index.html', seite({ knopfB: 43 }))
  const schmal = laufe(kurzName, [], { cwd: wurzel })
  assert.ok(schmal.aus.includes('Tippziel suche 43×44 < 44') && schmal.aus.includes('Tippziel abo 43×44 < 44'), schmal.aus)
  schreibe(wurzel, 'dist/index.html', seite({ knopfH: 43 }))
  assert.ok(laufe(kurzName, [], { cwd: wurzel }).aus.includes('Tippziel suche 44×43 < 44'))
  // Kopfhöhe knapp außerhalb von 66–72 nach unten.
  schreibe(wurzel, 'dist/index.html', seite({ kopfHoehe: 60 }))
  assert.match(laufe(kurzName, [], { cwd: wurzel }).aus, /Kopfhöhe 60 px \(erwartet ~69\)/)
} finally {
  raeumeAuf(wurzel)
}
console.log('kopf-pruefen.test: ok')
