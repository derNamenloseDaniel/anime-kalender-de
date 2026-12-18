#!/usr/bin/env node
/**
 * **Was kostet die Erweiterung im Leerlauf?** (16.12.2026, Skill `performance-zuerst`, Abbau des Bestands der Takt-Wache)
 *
 * Lädt die echte Erweiterung (headless, unsichtbar) in Chromium und lässt sie auf nachgebauten Seiten von Netflix, Disney+, ADN und Prime
 * ruhen: Alle Anfragen werden aus einem festen Aufbau (4 000 Knoten) beantwortet, die Erweiterung findet nichts zu tun — genau der Zustand
 * „Takt ohne Fortschritt“. Gemessen wird dieselbe Seite einmal ohne und einmal mit Erweiterung über `Performance.getMetrics`
 * (Aufgabenzeit, Skriptzeit, Layouts, Stil-Neuberechnungen); der Unterschied ist die Last der Erweiterung.
 *
 * Aufruf: `node tools/erweiterung-leerlauf-messen.mjs [netflix|disney|adn|prime …] [--dauer 20] [--anlauf s] [--profil [--top 8]] [--sturm]`
 * Ausgabe je Seite: Aufgabenzeit in ms je Sekunde (CPU-Anteil in %), Skriptzeit, Layouts und Stil-Neuberechnungen je Sekunde.
 * Exit 1, wenn die Erweiterung im Leerlauf mehr als `GRENZE_PROZENT` der Zeit des Hauptstrangs braucht. Lokal und einzeln, nie in CI.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const { chromium } = createRequire(import.meta.url)('playwright')

/** Mehr als so viel Hauptstrang-Zeit der Erweiterung allein im Leerlauf gilt als zu viel (Budget wie `prime-last-messen.mjs`: kein Dauerrechnen). */
const GRENZE_PROZENT = 2

const arg = (name, vorgabe) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : vorgabe)
const DAUER_S = Number(arg('dauer', 20))
/** `--sturm`: die Seite baut wie ein Player 500 Knoten je Sekunde um (Beobachter und Takte sehen Änderungen). */
const STURM = process.argv.includes('--sturm')
/** `--profil`: zeigt, in welchen Funktionen der Erweiterung die Zeit steckt (Stichproben alle 0,2 ms, nur Eigenzeit). */
const PROFIL = process.argv.includes('--profil')
/** Wartezeit vor der Messung (s): lang genug, dass Sparmodi greifen (Prime: Leerlauf-Bremse nach 30 s, daher 35 s). */
const ANLAUF_S = (name) => Number(arg('anlauf', name === 'prime' ? 35 : 8))

/** Aufbau der Seite: viele Knoten, damit Abfragen über das Dokument Gewicht haben. */
const knoten = (n) => Array.from({ length: n }, (_, i) => `<div class="k${i % 7}" data-i="${i}"><span>Zeile ${i}</span><a href="/x/${i}">Link ${i}</a></div>`).join('')
const STURM_SKRIPT = `<script>setInterval(() => { const m = document.querySelector('main'); for (let i = 0; i < 50; i++) { const s = document.createElement('span'); s.textContent = 'x'; m.appendChild(s) } for (let i = 0; i < 50; i++) m.lastElementChild?.remove() }, 100)</script>`
const seite = (titel, innen = '') =>
  `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${titel}</title></head><body><main><h1>${titel}</h1>${innen}${knoten(4000)}</main>${STURM ? STURM_SKRIPT : ''}</body></html>`

const SEITEN = {
  netflix: { adresse: 'https://www.netflix.com/watch/81234567', html: seite('Beispielserie - Netflix', '<div class="watch-video"><video></video></div>') },
  disney: { adresse: 'https://www.disneyplus.com/de-de/browse/entity-00000000-0000-0000-0000-000000000000', html: seite('Beispielserie | Disney+') },
  adn: { adresse: 'https://animationdigitalnetwork.com/video/1234-beispielserie', html: seite('Beispielserie - ADN') },
  prime: { adresse: 'https://www.amazon.de/gp/video/detail/B0TESTTEST', html: seite('Amazon.de: Beispielserie ansehen | Prime Video', '<div id="a-page"></div>') },
}

async function messe(name, mitErweiterung) {
  const { adresse, html } = SEITEN[name]
  const profil = mkdtempSync(join(tmpdir(), 'ak-leerlauf-'))
  const ext = resolve(import.meta.dirname, '..', 'extension')
  const ctx = await chromium.launchPersistentContext(profil, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1280, height: 900 },
    args: mitErweiterung ? [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] : [],
  })
  try {
    await ctx.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (route.request().resourceType() === 'document' && url.href.split('#')[0] === adresse) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })
      return route.abort()
    })
    const page = ctx.pages()[0] ?? (await ctx.newPage())
    const cdp = await ctx.newCDPSession(page)
    /* Beleg, dass die Erweiterung wirklich auf der Seite läuft: ihre Inhaltsskripte leben in eigenen („isolated“) Welten. */
    const welten = []
    cdp.on('Runtime.executionContextCreated', (e) => e.context.auxData?.type === 'isolated' && welten.push(e.context.origin))
    await cdp.send('Runtime.enable')
    await cdp.send('Performance.enable')
    await page.goto(adresse, { waitUntil: 'load', timeout: 30000 })
    await page.waitForTimeout(ANLAUF_S(name) * 1000) // Anlauf der Erweiterung (document_idle, schnelle Anfangstakte) abwarten
    const lies = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
    const a = await lies()
    if (PROFIL && mitErweiterung) {
      await cdp.send('Profiler.enable')
      await cdp.send('Profiler.setSamplingInterval', { interval: 200 })
      await cdp.send('Profiler.start')
    }
    await page.waitForTimeout(DAUER_S * 1000)
    const b = await lies()
    let spitzen = null
    if (PROFIL && mitErweiterung) {
      const { profile } = await cdp.send('Profiler.stop')
      const eigen = new Map()
      const knotenNr = new Map(profile.nodes.map((n) => [n.id, n]))
      profile.samples.forEach((id, i) => {
        const f = knotenNr.get(id).callFrame
        if (!f.url.startsWith('chrome-extension://')) return
        const k = `${f.url.split('/').pop()}:${f.lineNumber + 1} ${f.functionName || '(anonym)'}`
        eigen.set(k, (eigen.get(k) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000)
      })
      spitzen = [...eigen].sort((x, y) => y[1] - x[1]).slice(0, Number(arg('top', 8))).map(([k, ms]) => `${(ms / DAUER_S).toFixed(2)} ms/s  ${k}`)
    }
    const je = (k) => (b[k] - a[k]) / DAUER_S
    return { spitzen, welten: welten.length, aufgabeMs: je('TaskDuration') * 1000, skriptMs: je('ScriptDuration') * 1000, layouts: je('LayoutCount'), stil: je('RecalcStyleCount') }
  } finally {
    await ctx.close()
    rmSync(profil, { recursive: true, force: true })
  }
}

const namen = process.argv.slice(2).filter((a, i, l) => !a.startsWith('--') && !(i > 0 && /^--(?:dauer|anlauf|top)$/.test(l[i - 1])))
let gerissen = 0
console.log(`Leerlauf der Erweiterung, ${DAUER_S} s je Messung, Werte je Sekunde (Hauptstrang des Tabs)`)
for (const name of namen.length ? namen : Object.keys(SEITEN)) {
  const ohne = await messe(name, false)
  const mit = await messe(name, true)
  const d = (k) => mit[k] - ohne[k]
  if (!mit.welten) {
    gerissen++
    console.log(`ROT ${name}: Erweiterung hat auf der Seite nicht geladen (keine Inhaltsskript-Welt)`)
    continue
  }
  const prozent = d('aufgabeMs') / 10
  const ok = prozent <= GRENZE_PROZENT
  if (!ok) gerissen++
  for (const z of mit.spitzen ?? []) console.log(`      ${z}`)
  console.log(
    `${ok ? 'ok ' : 'ROT'} ${name.padEnd(8)} Erweiterung allein: Aufgabenzeit ${d('aufgabeMs').toFixed(1)} ms/s (${prozent.toFixed(2)} %), Skript ${d('skriptMs').toFixed(1)} ms/s, Layouts ${d('layouts').toFixed(2)}/s, Stil ${d('stil').toFixed(2)}/s  [Inhaltsskript-Welten ${mit.welten}; ohne: ${ohne.aufgabeMs.toFixed(1)} ms/s, mit: ${mit.aufgabeMs.toFixed(1)} ms/s]`,
  )
}
if (gerissen) {
  console.error(`\n${gerissen} Seite(n) über ${GRENZE_PROZENT} % Leerlauflast.`)
  process.exit(1)
}
