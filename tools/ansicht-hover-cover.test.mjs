/**
 * Test für die Zeitmessung in tools/ansicht-hover-cover.mjs: die Frist (600 ms) bleibt, aber Läuferlast verfälscht sie nicht.
 * Echter Browser auf einer Kleinseite (kein Netz): ein Zeigerereignis löst nach `verzoegerung` ms eine Vorschau aus,
 * optional blockiert danach der Seitenfaden `last` ms. Die Läuferlast misst ein Vergleichstimer im Worker; simuliert wird sie,
 * indem der Worker vor seinem Timer `workerLast` ms rechnet. Normal: grün. Blockade nur des Seitenfadens (App): rot.
 * Gleichmäßige Läuferlast (Seite und Worker gleich spät): grün. Absichtlich späte Vorschau: rot. Worker fällt aus: kein Abzug.
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { sperreNetz } from './netz-sperre.mjs'
import { VERGLEICHS_WORKER, bereinigteDauer, messeVorschau, hoverCoverAbweichungen } from './ansicht-hover-cover.mjs'

const FRIST = 150
// Abbruchgrenze der Messung: so hoch, dass Läuferlast sie nie reißt (sonst lieferte eine späte Vorschau `null`, PR 6455, Lauf 48566007350).
const ABBRUCH = 60_000
// Verzögerung der absichtlich späten Vorschau: weit über der Frist (600 ms), damit Läuferlast sie nicht unter die Frist abzieht.
const SPAET = 2500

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

/** Worker-Quelle mit simulierter Läuferlast: der Worker rechnet nach dem Eintreffen `ms` ms, bevor er seinen Timer stellt. */
function workerMitLast(ms) {
  const anker = 'const t = performance.now();'
  assert.equal(VERGLEICHS_WORKER.split(anker).length, 2, 'Anker im Worker genau einmal')
  return VERGLEICHS_WORKER.replace(anker, `${anker} const b = t + ${ms}; while (performance.now() < b) {}`)
}

/**
 * Misst auf einer Kleinseite: Zeigerereignis, Vorschau nach `verzoegerung` ms, danach `last` ms Blockade des Seitenfadens.
 * `workerQuelle` ersetzt den Vergleichs-Worker (simulierte Läuferlast oder Ausfall).
 */
async function miss(seite, verzoegerung, last, workerQuelle = VERGLEICHS_WORKER, beschaeftigt = 0, abbruchMs = ABBRUCH) {
  // Zeiger vor dem Neuaufbau aus der Zeile nehmen: sonst löst Chromium nach dem Aufbau ein künstliches Zeigerereignis aus.
  await seite.mouse.move(380, 280)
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
  // Beschäftigte Seite: der Messstart (evaluate) wartet hinter der Blockade, die Mausbewegung käme ohne Bereitschaftsmarke zuvor.
  if (beschaeftigt) {
    seite.evaluate((ms) => {
      const e = performance.now() + ms
      let schritte = 0
      while (performance.now() < e) schritte++
      return schritte
    }, beschaeftigt)
  }
  return messeVorschau(seite, { fristMs: FRIST, workerQuelle, abbruchMs }, () => seite.mouse.move(50, 50))
}

if (browserDa('ansicht-hover-cover.test', chromium)) {
  const browser = await chromium.launch()
  try {
    const seite = await browser.newPage({ viewport: { width: 400, height: 300 } })
    await sperreNetz(seite)

    const normal = await miss(seite, FRIST, 0)
    assert.ok(normal.nach >= 100, `normal ${normal.nach}`) // nur die Untergrenze: die Verzögerung ist ein Mindestwert, die Obergrenze hinge an der Läuferlast
    assert.equal(zuSpaet(urteil(normal)).length, 0, 'normaler Fall grün')

    // (a) App blockiert den Seitenfaden 1500 ms nach dem Zeigerereignis: der Worker bleibt pünktlich, nichts wird abgezogen.
    const blockade = await miss(seite, FRIST, 1500)
    assert.ok(blockade.nach > 600, `Blockade hebt die Dauer über die Frist: ${blockade.nach}`)
    assert.ok(Number.isFinite(blockade.verspaetung) && blockade.verspaetung < 400, `Worker pünktlich: ${blockade.verspaetung}`)
    assert.equal(zuSpaet(urteil(blockade)).length, 1, 'Blockade des Seitenfadens rot')

    // (b) Gleichmäßige Läuferlast: Timer der Seite (Blockade bis Frist + 500 ms) und des Workers kommen beide 500 ms zu spät;
    // abgezogen bleibt die Vorschau in der Frist.
    const last = await miss(seite, FRIST, FRIST + 500, workerMitLast(500))
    assert.ok(last.nach > 600, `Last hebt die rohe Dauer über die Frist: ${last.nach}`)
    assert.ok(last.verspaetung > 400, `Worker meldet die Last: ${last.verspaetung}`)
    assert.equal(zuSpaet(urteil(last)).length, 0, 'gleichmäßige Läuferlast grün')

    // (b2) Beschäftigte Seite beim Messstart (300 ms): die Maus darf den Messstart nicht überholen, der Worker meldet die Last.
    // Ohne Bereitschaftsmarke blieb `verspaetung` hier meist leer (Kette 48161688854); je vier Wiederholungen, weil der Mutant ohne Warten nur in etwa jedem zweiten Versuch trifft.
    for (let i = 0; i < 4; i++) {
      const busy = await miss(seite, FRIST, FRIST + 500, workerMitLast(500), 600)
      assert.ok(busy.verspaetung > 400, `beschäftigte Seite, Worker meldet die Last: ${busy.verspaetung}`)
      assert.equal(zuSpaet(urteil(busy)).length, 0, 'beschäftigte Seite, gleichmäßige Läuferlast grün')
      const busySpaet = await miss(seite, SPAET, 300, workerMitLast(300), 600)
      assert.ok(busySpaet.verspaetung > 200, `beschäftigte Seite, späte Vorschau: Worker meldet die Last: ${busySpaet.verspaetung}`)
      assert.equal(zuSpaet(urteil(busySpaet)).length, 1, `beschäftigte Seite, zu späte Vorschau rot`)
    }

    // (c) Absichtlich späte Vorschau ohne Last bleibt rot.
    const spaet = await miss(seite, SPAET, 0)
    assert.ok(Number.isFinite(spaet.verspaetung) && spaet.verspaetung < 400, `Worker pünktlich: ${spaet.verspaetung}`)
    assert.equal(zuSpaet(urteil(spaet)).length, 1, 'zu späte Vorschau rot')

    // (c) Späte Vorschau trotz Läuferlast: die Last wird abgezogen, der Rest bleibt über der Frist.
    // SPAET (2500 ms): 1900 ms Spielraum für echte Läuferlast, die der Worker zusätzlich misst; die Abbruchgrenze (60 s) reißt sie nicht. Bei 1000 ms (Kette 6320)
    // und 1250 ms (Kette 48184416757, 08.12.2026) lag die Last der Kette darüber, bereinigt unter 600 ms: der rote Fall wurde grün.
    const beides = await miss(seite, SPAET, 300, workerMitLast(300))
    assert.ok(beides.verspaetung > 200, `Worker meldet die Last: ${beides.verspaetung}`)
    assert.equal(zuSpaet(urteil(beides)).length, 1, 'zu späte Vorschau unter Last rot')

    // Ohne Vorschau endet die Messung an der Abbruchgrenze mit null. Reihenfolge statt Wandzeit: die Grenze (200 ms) liegt vor der
    // Vorschau (30 s nach dem ersten Zeigerereignis der Kleinseite), auch unter Last. Mit angehobener Grenze (20 s) kommt eine Vorschau nach 4 s an;
    // die feste Vorgabe von 3 s hätte sie abgebrochen.
    assert.equal(await miss(seite, 30_000, 0, VERGLEICHS_WORKER, 0, 200), null, 'Abbruchgrenze vor der Vorschau: keine Messung')
    const knapp = await miss(seite, 4000, 0, VERGLEICHS_WORKER, 0, 20_000)
    assert.ok(knapp, `Abbruchgrenze hinter der Vorschau: Messung kommt`)

    // Worker fällt aus (Skriptfehler): keine Verspätung, kein Abzug, die Blockade bleibt rot.
    // Der Fehler beendet das Warten sofort, nicht erst nach der Ausweichfrist von 1500 ms.
    const start = Date.now() // uhr-echt: misst, dass ein Worker-Fehler das Warten sofort beendet (Wanduhr, keine feste Zeit möglich)
    const ohneWorker = await miss(seite, FRIST, 800, '}{')
    assert.ok(Date.now() - start < 1800, `Worker-Fehler beendet das Warten: ${Date.now() - start} ms`) // uhr-echt: Dauer des Wartens im echten Browser
    assert.equal(ohneWorker.verspaetung, undefined, 'ohne Worker keine Verspätung')
    assert.equal(zuSpaet(urteil(ohneWorker)).length, 1, 'ohne Worker Blockade rot')

    // Worker antwortet nie: die Ausweichfrist liefert trotzdem eine Messung, ohne Abzug.
    const stumm = await miss(seite, FRIST, 800, 'onmessage = () => {}')
    assert.ok(stumm, 'Messung trotz stummem Worker')
    assert.equal(stumm.verspaetung, undefined, 'stummer Worker: keine Verspätung')
    assert.equal(zuSpaet(urteil(stumm)).length, 1, 'stummer Worker: Blockade rot')
  } finally {
    await browser.close()
  }
  console.log('ansicht-hover-cover.test: ok')
}
