// Unsere eigenen Browser-Prüfungen, unverändert, einmal mit Chromium und einmal mit Blood Browser.
// Erst das Urteil vergleichen; nur was mit beiden grün ist, wird gegen die Uhr gemessen (4 Runden abwechselnd, Runde 1 zählt nicht).
import path from 'node:path'
import { ablegen, median, messe } from './messen.mjs'

const WEICHE = path.resolve('poc/browser/weiche.mjs')
const BLOOD = process.env.BLOOD_BROWSER
const PRUEFUNGEN = [
  ['Panel: Zurück und Escape', 'tools/panel-zurueck.mjs'],
  ['Panel: Sprung', 'tools/panel-sprung.mjs'],
  ['Such-Chip', 'tools/such-chip-messen.mjs'],
  ['Ladefehler', 'tools/ladefehler-messen.mjs'],
  ['Barrierefreiheit (axe)', 'tools/a11y-pruefen.mjs', '--hell'],
  ['Ansichtswechsel (Verschiebung)', 'tools/cls-wechsel.mjs'],
  ['Erstladen (Verschiebung)', 'tools/cls-erstladen.mjs'],
  ['Kachel-Ecken', 'tools/kachel-ecken-messen.mjs'],
]
const RUNDEN = 4

const lauf = (args, blood, frist) =>
  messe('node', args, { frist, env: { NODE_OPTIONS: `--import ${WEICHE}`, BROWSER_PFAD: blood ? BLOOD : '' } })
const kurz = (r) => ({ code: r.code, sekunden: +r.sekunden.toFixed(1), cpu: +r.cpu.toFixed(1), pss: Math.round(r.pss) })

const bericht = []
for (const [name, ...args] of PRUEFUNGEN) {
  const chrome = await lauf(args, false, 150_000)
  const blood = await lauf(args, true, 150_000)
  ablegen(`${path.basename(args[0], '.mjs')}-chromium.txt`, chrome.aus)
  ablegen(`${path.basename(args[0], '.mjs')}-blood.txt`, blood.aus)
  const zeile = { name, chromium: kurz(chrome), blood: kurz(blood), gleicheAusgabe: chrome.aus === blood.aus }
  if (chrome.code === 0 && blood.code === 0) {
    const messung = { chromium: [], blood: [] }
    for (let r = 0; r < RUNDEN; r++) {
      for (const art of r % 2 ? ['blood', 'chromium'] : ['chromium', 'blood']) {
        const e = await lauf(args, art === 'blood', 150_000)
        if (r) messung[art].push(kurz(e))
      }
    }
    zeile.median = Object.fromEntries(
      Object.entries(messung).map(([art, w]) => [
        art,
        { sekunden: median(w.map((x) => x.sekunden)), cpu: median(w.map((x) => x.cpu)), pss: median(w.map((x) => x.pss)) },
      ]),
    )
    zeile.runden = messung
  }
  bericht.push(zeile)
  console.log(JSON.stringify(zeile))
}
ablegen('pruefungen.json', bericht)
