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
import { VERSUCHE, ersterGelungenerAsync, schlafeAsync } from './zeit-wiederholung.mjs'
import { VERGLEICHS_WORKER, bereinigteDauer, messeVorschau, hoverCoverAbweichungen } from './ansicht-hover-cover.mjs'

const FRIST = 150
// Pause zwischen den Versuchen wie in filter-tempo und handy-tempo (N-324, 3000 ms): eine Lastspitze der Kette dauert Sekunden und
// träfe sonst alle Versuche; im Normalfall (erster Versuch gut) kostet die Pause nichts, bei Rot höchstens 2 x 3 s je Fall.
const PAUSE_MS = 3000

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

/**
 * Zeitbedingungen aller Messfälle (Lehre N-330): Jede Messung läuft im echten Browser einer ausgelasteten Kette; eine Lastspitze streckt Dauer
 * und Verspätung und kippt eine Grenze (Lauf 48857487247). Deshalb gilt je Fall der erste Versuch, in dem ALLE Zeitbedingungen
 * halten (bis zu VERSUCHE Versuche, `ersterGelungenerAsync` aus zeit-wiederholung.mjs); Grenzen unverändert. Eine echte
 * Verschlechterung reißt die Grenze in jedem Versuch: die Zusicherung danach meldet die Fehlerliste des letzten Versuchs und bleibt rot.
 */
/** Fehlerliste aus Paaren [Bedingung gilt, Text]. */
const verletzt = (...paare) => paare.filter(([gilt]) => !gilt).map(([, text]) => text)
const AUSFALL = 'Messausfall: keine Vorschau binnen 3 s (Messwert null)'
/**
 * Misst bis zu VERSUCHE-mal und verlangt am Ende, dass der gewählte Versuch keine Bedingung verletzt.
 * Ein fehlender Messwert (`messeVorschau` liefert null, wenn die Seite unter Last die Vorschau nicht binnen 3 s zeigt) ist standardmäßig ROT
 * (Befund statt TypeError, ein kaputtes Messwerkzeug darf nicht still grün werden). Nur mit `ausfallOk` (belegt allein für Fall (b2), Lauf 50288676884)
 * zählt null als Fehlversuch mit Wiederholung; fehlt er dort in JEDEM Versuch: `::warning::` mit Fallname und Rückgabe null („nicht messbar“).
 * Ein vorhandener, aber falscher Messwert (z. B. Last-Meldung fehlt) bleibt in jedem Versuch rot.
 */
async function gemessen(messe, fehler, { name = '', ausfallOk = false, schlafe = schlafeAsync } = {}) {
  const urteilt = (m) => (m ? fehler(m) : [AUSFALL])
  const { ergebnis, alle } = await ersterGelungenerAsync(messe, urteilt, VERSUCHE, PAUSE_MS, schlafe)
  if (ausfallOk && alle.every((m) => !m)) {
    console.log(`::warning::ansicht-hover-cover.test: nicht messbar (${name}), kein Messwert in ${alle.length} Versuchen (Last des Runners, kein Befund über die Seite)`)
    return null
  }
  const bericht = ergebnis ?? alle.findLast(Boolean)
  assert.deepEqual(ergebnis ? urteilt(ergebnis) : [AUSFALL], [], `${name} ${alle.length} Versuche, letzter: ${JSON.stringify(bericht)}`)
  return ergebnis
}

// Pause des echten Aufrufers (Attrappe als Schläfer): nach einem Fehlversuch genau eine Pause von PAUSE_MS, bei gutem ersten Versuch keine.
{
  const pausen = []
  const attrappe = async (ms) => { pausen.push(ms) }
  const folge = [{ nach: 700 }, { nach: 150 }]
  await gemessen(async (nr) => folge[nr], (m) => verletzt([m.nach <= 600, 'zu spät']), { schlafe: attrappe })
  assert.deepEqual(pausen, [3000], 'eine Pause von 3000 ms zwischen Fehlversuch und Wiederholung')
  pausen.length = 0
  await gemessen(async () => ({ nach: 150 }), (m) => verletzt([m.nach <= 600, 'zu spät']), { schlafe: attrappe })
  assert.deepEqual(pausen, [], 'keine Pause im Normalfall')
}

// Fehlender Messwert (null): ein Fehlversuch mit Wiederholung, nie ein TypeError; in allen Versuchen „nicht messbar“ (null), echte Verletzung bleibt rot.
{
  const still = async () => {}
  const bed = (m) => verletzt([m.nach <= 600, 'zu spät'])
  assert.deepEqual(await gemessen(async (nr) => [null, { nach: 150 }][nr], bed, { schlafe: still }), { nach: 150 }, 'null, dann gut: der gute Versuch gilt')
  assert.equal(await gemessen(async () => null, bed, { schlafe: still, ausfallOk: true }), null, 'nur null in b2: nicht messbar')
  await assert.rejects(gemessen(async () => null, bed, { schlafe: still }), /Messausfall/, 'nur null außerhalb von b2: rot')
  assert.deepEqual(await gemessen(async (nr) => [null, { nach: 150 }][nr], bed, { schlafe: still }), { nach: 150 }, 'null, dann gut, auch ohne ausfallOk')
  await assert.rejects(gemessen(async (nr) => [null, { nach: 700 }, null][nr], bed, { schlafe: still, ausfallOk: true }), /3 Versuche, letzter: \{"nach":700\}/, 'null neben echter Verletzung: rot')
  await assert.rejects(gemessen(async () => ({ nach: 700 }), bed, { schlafe: still, ausfallOk: true }), /3 Versuche, letzter: \{"nach":700\}/, 'echte Verletzung in jedem Versuch: rot')
}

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
async function miss(seite, verzoegerung, last, workerQuelle = VERGLEICHS_WORKER, beschaeftigt = 0) {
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
  return messeVorschau(seite, { fristMs: FRIST, workerQuelle }, () => seite.mouse.move(50, 50))
}

if (browserDa('ansicht-hover-cover.test', chromium)) {
  const browser = await chromium.launch()
  try {
    const seite = await browser.newPage({ viewport: { width: 400, height: 300 } })
    await sperreNetz(seite)

    // Alle Zeitbedingungen eines Falls stehen in der Fehlerliste: der erste Versuch ohne Verletzung gilt (ersterGelungenerAsync, Lehre N-330).
    await gemessen(() => miss(seite, FRIST, 0), (m) => verletzt(
      [m.nach >= 100 && m.nach < 600, `normal ${m.nach}`],
      [zuSpaet(urteil(m)).length === 0, 'normaler Fall grün'],
    ))

    // (a) App blockiert den Seitenfaden 800 ms nach dem Zeigerereignis: der Worker bleibt pünktlich, nichts wird abgezogen.
    await gemessen(() => miss(seite, FRIST, 800), (m) => verletzt(
      [m.nach > 600, `Blockade hebt die Dauer über die Frist: ${m.nach}`],
      [Number.isFinite(m.verspaetung) && m.verspaetung < 100, `Worker pünktlich: ${m.verspaetung}`],
      [zuSpaet(urteil(m)).length === 1, 'Blockade des Seitenfadens rot'],
    ))

    // (b) Gleichmäßige Läuferlast: Timer der Seite (Blockade bis Frist + 500 ms) und des Workers kommen beide 500 ms zu spät;
    // abgezogen bleibt die Vorschau in der Frist.
    await gemessen(() => miss(seite, FRIST, FRIST + 500, workerMitLast(500)), (m) => verletzt(
      [m.nach > 600, `Last hebt die rohe Dauer über die Frist: ${m.nach}`],
      [m.verspaetung > 400, `Worker meldet die Last: ${m.verspaetung}`],
      [zuSpaet(urteil(m)).length === 0, 'gleichmäßige Läuferlast grün'],
    ))

    // (b2) Beschäftigte Seite beim Messstart (300 ms): die Maus darf den Messstart nicht überholen, der Worker meldet die Last.
    // Ohne Bereitschaftsmarke blieb `verspaetung` hier meist leer (Kette 48161688854); je vier Wiederholungen, weil der Mutant ohne Warten nur in etwa jedem zweiten Versuch trifft.
    // Die Untergrenze der gemeldeten Last prüft jeder einzelne Versuch (Last verlängert sie nur): sonst verdünnte die Wiederholung die Trefferquote des Mutanten.
    // Wiederholt wird nur wegen der Obergrenze, ob die Vorschau nach Abzug der Last in der Frist bleibt.
    for (let i = 0; i < 4; i++) {
      await gemessen(async () => {
        const m = await miss(seite, FRIST, FRIST + 500, workerMitLast(500), 600)
        if (m) assert.ok(m.verspaetung > 400, `beschäftigte Seite, Worker meldet die Last: ${m.verspaetung}`)
        return m
      }, (m) => verletzt([zuSpaet(urteil(m)).length === 0, 'beschäftigte Seite, gleichmäßige Läuferlast grün']), { name: '(b2) Läuferlast', ausfallOk: true })
      await gemessen(async () => {
        const m = await miss(seite, 2000, 300, workerMitLast(300), 600)
        if (m) assert.ok(m.verspaetung > 200, `beschäftigte Seite, späte Vorschau: Worker meldet die Last: ${m.verspaetung}`)
        return m
      }, (m) => verletzt([zuSpaet(urteil(m)).length === 1, `beschäftigte Seite, zu späte Vorschau rot`]), { name: '(b2) späte Vorschau', ausfallOk: true })
    }

    // (c) Absichtlich späte Vorschau ohne Last bleibt rot.
    await gemessen(() => miss(seite, 900, 0), (m) => verletzt(
      [Number.isFinite(m.verspaetung) && m.verspaetung < 100, `Worker pünktlich: ${m.verspaetung}`],
      [zuSpaet(urteil(m)).length === 1, 'zu späte Vorschau rot'],
    ))

    // (c) Späte Vorschau trotz Läuferlast: die Last wird abgezogen, der Rest bleibt über der Frist.
    // 2000 ms (Abbruchgrenze 3000 ms): 1100 ms Spielraum für echte Läuferlast, die der Worker zusätzlich misst. Bei 1000 ms (Kette 6320)
    // und 1250 ms (Kette 48184416757, 08.12.2026) lag die Last der Kette darüber, bereinigt unter 600 ms: der rote Fall wurde grün.
    await gemessen(() => miss(seite, 2000, 300, workerMitLast(300)), (m) => verletzt(
      [m.verspaetung > 200, `Worker meldet die Last: ${m.verspaetung}`],
      [zuSpaet(urteil(m)).length === 1, 'zu späte Vorschau unter Last rot'],
    ))

    // Worker fällt aus (Skriptfehler): keine Verspätung, kein Abzug, die Blockade bleibt rot.
    // Der Fehler beendet das Warten sofort, nicht erst nach der Ausweichfrist von 1500 ms.
    // Einzelmessung der Wanduhr gegen eine feste Grenze: unter CI-Last bis zu VERSUCHE Versuche (Lehre N-150). Ein Fehler, der das Warten
    // wirklich nicht beendet, dauert in jedem Versuch über 1800 ms (Ausweichfrist 1500 ms) und bleibt rot.
    let ohneWorker
    const dauern = []
    for (let nr = 0; nr < VERSUCHE; nr++) {
      const start = Date.now() // uhr-echt: misst, dass ein Worker-Fehler das Warten sofort beendet (Wanduhr, keine feste Zeit möglich)
      ohneWorker = await miss(seite, FRIST, 800, '}{')
      dauern.push(Date.now() - start) // uhr-echt: Dauer des Wartens im echten Browser
      if (dauern[nr] < 1800) break
    }
    assert.ok(dauern[dauern.length - 1] < 1800, `Worker-Fehler beendet das Warten: ${dauern.join(', ')} ms`)
    assert.ok(ohneWorker, 'Messung ohne Worker (Messwert fehlt)')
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
