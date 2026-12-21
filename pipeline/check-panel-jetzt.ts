/**
 * Die Uhr des Detail-Panels (`usePanelJetzt`, 20.12.2026): Karte und Staffel-/Reihen-Reiter rechnen mit einer Uhr, die zu jeder
 * vollen Minute neu gelesen wird, damit sie um 17:00 zugleich umspringen. Prüft den Takt (Fake-Uhr, 16:59:30 → 17:00:00, Aufräumen
 * beim Schließen) und die Verdrahtung im Quelltext: Panel liest die Uhr einmal, reicht sie an Karte (`usePanelAntwort`), Folgenbereich
 * und Reihen-Reiter-Kontext; keine zweite `new Date()` in diesen Leitungen.
 * Aufruf: npx tsx pipeline/check-panel-jetzt.ts
 */
import { readFileSync } from 'node:fs'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
ignoriereCss()
const { usePanelJetzt } = await import('../web/src/components/detail/panel-jetzt.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Takt: Start 16:59:30, nach 30 s (Fake-Zeitgeber) zeigt das Probestück 17:00. */
const uhr = attrappeUhr()
const g = globalThis as Record<string, unknown>
const echteTimer = [g.setTimeout, g.clearTimeout]
g.setTimeout = uhr.setTimeout
g.clearTimeout = uhr.clearTimeout
let stelleUhr = festeUhr('2026-12-20T15:59:30.000Z')
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
const wurzel = createRoot(dom.wurzel as unknown as Element)
const Probe = () => h('p', null, usePanelJetzt().toISOString().slice(11, 16))
await act(async () => wurzel.render(h(Probe)))
pruefe('Start: die Uhr zeigt 15:59 UTC (16:59 Berlin)', dom.wurzel.textContent === '15:59', dom.wurzel.textContent)
pruefe('ein Takt ist geplant', uhr.offen() === 1, uhr.offen())
await uhr.schiebe(30_000, async (f) => {
  stelleUhr()
  stelleUhr = festeUhr('2026-12-20T16:00:00.000Z')
  await act(async () => f())
})
pruefe('nach 30 s: die Uhr zeigt 16:00 UTC (17:00 Berlin)', dom.wurzel.textContent === '16:00', dom.wurzel.textContent)
pruefe('der Takt plant sich neu', uhr.offen() === 1, uhr.offen())
await act(async () => wurzel.unmount())
pruefe('Schließen räumt den Takt auf', uhr.offen() === 0, uhr.offen())
stelleUhr()
dom.entferne()
g.setTimeout = echteTimer[0]
g.clearTimeout = echteTimer[1]

/* Verdrahtung: eine Uhr, nirgends eine zweite. */
const quelle = (datei: string) => readFileSync(`web/src/components/${datei}`, 'utf8')
const panel = quelle('DetailPanel.tsx')
pruefe('Panel liest die Uhr einmal über usePanelJetzt()', (panel.match(/usePanelJetzt\(\)/g) ?? []).length === 1 && !/const jetzt = new Date\(\)/.test(panel))
pruefe('Panel reicht jetzt an die Karte (usePanelAntwort)', /usePanelAntwort\(\{[^}]*\btoday, jetzt,/.test(panel))
pruefe('Panel reicht jetzt in den Reihen-Reiter-Kontext', /ReihenReiterKontext\.Provider value=\{\{[^\n]*, jetzt \}\}/.test(panel))
pruefe('Panel reicht jetzt an den Körper (Folgenbereich)', /<PanelKoerper\s+\{\.\.\.\{[^}]*\bjetzt\b/.test(panel))
const antwort = quelle('detail/panel-antwort.ts')
pruefe('Karte: berechneAntwortMitDeFolgen mit der Panel-Uhr', /berechneAntwortMitDeFolgen\(\{ title, releases, today, jetzt, /.test(antwort) && /\[title, releases, today, jetzt, /.test(antwort))
pruefe('Karte: Folgenangabe mit der Panel-Uhr', /folgenAuskunft\(\{[^}]*today, jetzt \}\)/.test(antwort))
pruefe('keine eigene Uhr in der Karten-Leitung', !/new Date\(\)/.test(antwort) && !/new Date\(\)/.test(quelle('detail/antwort-de-folgen.ts')))
pruefe('Antwortbereich reicht jetzt an die Folgenliste', /<FolgenMitNachlegern [^>]*jetzt=\{jetzt\}/.test(quelle('detail/antwort-bereich.tsx')))
pruefe('Nachleger-Zeilen reichen jetzt an den Folgenbereich', /<FolgenBereich [^>]*jetzt=\{jetzt\}/.test(quelle('detail/nachleger-zeilen.tsx')))
pruefe('Folgenbereich: reiterVon mit der Panel-Uhr', /reiterVon\(staffeln, releases, jetzt,/.test(quelle('detail/folgen-bereich.tsx')))
const reihen = quelle('detail/reihen-reiter.tsx')
pruefe('Reihen-Reiter: Uhr aus dem Kontext, ohne Rückfall', /const \{ data, jetzt \} = quelle/.test(reihen) && /\n {2}jetzt: Date\n/.test(reihen) && !/new Date\(\)/.test(reihen))
pruefe('Reihen-Reiter: reihenLageMitGrund mit der Panel-Uhr', /reihenLageMitGrund\([^\n]*, today, jetzt\)/.test(reihen))

console.log(verletzt ? `✖ ${verletzt} Verstöße` : '✔ Panel-Uhr: Takt und Verdrahtung')
process.exit(verletzt ? 1 : 0)
