/**
 * Test für die Zeitmessung in tools/ansicht-hover-cover.mjs: die Frist (600 ms) bleibt, aber Läuferlast verfälscht sie nicht.
 * Echter Browser auf einer Kleinseite (kein Netz): ein Zeigerereignis löst nach `verzoegerung` ms eine Vorschau aus,
 * optional blockiert danach der Seitenfaden `last` ms (Läuferlast). Normal: grün. Unter Last: grün. Absichtlich späte Vorschau: rot.
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { sperreNetz } from './netz-sperre.mjs'
import { beobachteVorschau, bereinigteDauer, hoverCoverAbweichungen } from './ansicht-hover-cover.mjs'

const FRIST = 150

// Reine Funktion mit festen Werten.
assert.equal(bereinigteDauer(700, 550), 150)
assert.equal(bereinigteDauer(700, undefined), 700)
assert.equal(bereinigteDauer(700, -50), 700)
assert.equal(bereinigteDauer(700, NaN), 700)

/** Auswertung mit sonst fehlerfreien Messungen. */
function urteil(maus) {
  const ok = { karten: 0, bilder: 0 }
  const abbruch = { Rollen: ok, Fensterwechsel: ok, Verdecken: ok }
  return hoverCoverAbweichungen(
    { bildAngefordert: true, sprung: false, bleibt: 0, ...maus },
    { vorschauen: 0, neueBilder: 0 },
    abbruch,
    [],
    { offen: 1, nachWechsel: 0 },
    [],
  )
}

const zuSpaet = (a) => a.filter((t) => t.startsWith('Vorschau erst nach'))
assert.equal(zuSpaet(urteil({ nach: 150, verspaetung: 0 })).length, 0, 'normal')
assert.equal(zuSpaet(urteil({ nach: 650, verspaetung: 0 })).length, 1, 'ohne Last zu spät: rot')
assert.equal(zuSpaet(urteil({ nach: 650, verspaetung: 500 })).length, 0, 'Last erklärt die Verspätung: grün')
assert.equal(zuSpaet(urteil({ nach: 601, verspaetung: 0 })).length, 1, 'knapp über der Frist: rot')
assert.equal(zuSpaet(urteil({ nach: 600, verspaetung: 0 })).length, 0, 'genau an der Frist: grün')
assert.equal(urteil({ nach: 90, verspaetung: 0 }).length, 1, 'zu früh bleibt rot')

/** Misst auf einer Kleinseite: Zeigerereignis, Vorschau nach `verzoegerung` ms, danach `last` ms Blockade. */
async function miss(seite, verzoegerung, last) {
  await seite.setContent(`<body><div id="z" style="width:200px;height:100px">Zeile</div><script>
    document.getElementById('z').addEventListener('pointerover', () => {
      setTimeout(() => {
        const k = document.createElement('div'); k.setAttribute('data-hover-cover', ''); k.innerHTML = '<img alt="">'; document.body.append(k)
      }, ${verzoegerung})
      const bis = performance.now() + ${last}
      while (performance.now() < bis) {}
    })
  </script></body>`)
  await seite.mouse.move(2, 2)
  const messung = seite.evaluate(beobachteVorschau, FRIST)
  await seite.mouse.move(50, 50)
  return messung
}

if (browserDa('ansicht-hover-cover.test', chromium)) {
  const browser = await chromium.launch()
  try {
    const seite = await browser.newPage({ viewport: { width: 400, height: 300 } })
    await sperreNetz(seite)

    const normal = await miss(seite, FRIST, 0)
    assert.ok(normal.nach >= 100 && normal.nach < 600, `normal ${normal.nach}`)
    assert.equal(zuSpaet(urteil(normal)).length, 0, 'normaler Fall grün')

    // Läuferlast: der Seitenfaden steht 800 ms still, Timer der Vorschau und Vergleichstimer kommen gleich spät.
    const last = await miss(seite, FRIST, 800)
    assert.ok(last.nach > 600, `Last hebt die rohe Dauer über die Frist: ${last.nach}`)
    assert.ok(last.verspaetung > 500, `Vergleichstimer meldet die Last: ${last.verspaetung}`)
    assert.equal(zuSpaet(urteil(last)).length, 0, 'Last allein macht nicht rot')

    // Absichtlich späte Vorschau ohne Last bleibt rot.
    const spaet = await miss(seite, 900, 0)
    assert.ok(spaet.verspaetung < 100, `Vergleichstimer pünktlich: ${spaet.verspaetung}`)
    assert.equal(zuSpaet(urteil(spaet)).length, 1, 'zu späte Vorschau rot')

    // Späte Vorschau trotz Last: Last wird abgezogen, der Rest bleibt über der Frist.
    const beides = await miss(seite, 1000, 300)
    assert.equal(zuSpaet(urteil(beides)).length, 1, 'zu späte Vorschau unter Last rot')
  } finally {
    await browser.close()
  }
  console.log('ansicht-hover-cover.test: ok')
}
