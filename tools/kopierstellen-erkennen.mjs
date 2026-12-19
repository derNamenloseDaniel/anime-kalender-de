/**
 * Kopierstellen in Tests erkennen, die ihre Werkzeuge NICHT als `const KOPIEN|DATEIEN = [...]` oder `KOPIE_MUSTER` führen
 * (N-782: tests-alle-* und anker-wache hatten die Konvention, aber viele Tests kopieren Werkzeuge einzeln oder in einer
 * `for (const f of ['a.mjs', …]) copyFileSync(…)`-Schleife; ein neuer Import im kopierten Werkzeug fehlte dort erst in der Kette).
 * Gelesen wird nur der Text: jede Zeile mit `copyFileSync(`/`cpSync(`/`linkSync(`/`symlinkSync(` gilt samt den drei Zeilen davor
 * (Schleifenkopf) als Kopierstelle; dort genannte Werkzeugnamen und Namen aus benannten Konstanten (`const X = [...]` bzw. `const X = …'a.mjs'`)
 * zählen als kopiert. Als vorhanden gelten zusätzlich Werkzeugnamen in `writeFileSync(`-Zeilen (Attrappen).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { direkteNachbarn } from './importgraph.mjs'

const WERKZEUG_ENDUNG = /\.(mjs|cjs|js|sh)$/
const KOPIE_AUFRUF = /\b(?:copyFileSync|cpSync|linkSync|symlinkSync)\s*\(/
const ATTRAPPE_AUFRUF = /\b(?:writeFileSync|datei|schreibe|schreib\w*)\s*\(/
const NAMEN_LITERAL = /['"`](?:\.{0,2}\/)?(?:tools\/)?([\w.-]+\.(?:mjs|cjs|js|sh))['"`]/g

/** Die Konvention von kopierlisten-importgraph.test.mjs (benannte Liste oder Muster): solche Tests prüft dieser Test dort, nicht hier. */
const inKonvention = (text) => (/^(?:export )?const (?:KOPIEN|DATEIEN|KOPIE_MUSTER)\b/m.test(text) ? [] : null)

/** Text ohne `//`- und Blockkommentare (Zeilenzahl bleibt: Blockkommentare werden durch Leerzeilen ersetzt). */
export const ohneKommentar = (t) =>
  t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, '')).replace(/(^|[^:\w'"`\\])\/\/.*$/gm, '$1')

const namenIn = (text, werkzeuge) => [...text.matchAll(NAMEN_LITERAL)].map((m) => m[1]).filter((n) => werkzeuge.has(n))

/** Benannte Konstanten: Name → Werkzeugnamen in der Anweisung (bis die Klammern der Zeile ausgeglichen sind, höchstens 40 Zeilen). */
export function konstanten(zeilen, werkzeuge) {
  const karte = new Map()
  for (let i = 0; i < zeilen.length; i++) {
    const kopf = zeilen[i].match(/^\s*(?:export\s+)?(?:const|let|var)\s+(\w+)\s*=/)
    if (!kopf) continue
    let tiefe = 0
    let text = ''
    for (let j = i; j < Math.min(zeilen.length, i + 40); j++) {
      text += zeilen[j] + '\n'
      for (const c of zeilen[j]) tiefe += '([{'.includes(c) ? 1 : ')]}'.includes(c) ? -1 : 0
      if (tiefe <= 0) break
    }
    const namen = namenIn(text, werkzeuge)
    if (namen.length) karte.set(kopf[1], namen)
  }
  return karte
}

/** Kopierstellen eines Tests: `{ kopiert: Set, vorhanden: Set, zeile }` oder `null`, wenn der Test keine Werkzeuge einzeln kopiert. */
export function kopierstellen(text, werkzeuge) {
  const zeilen = ohneKommentar(text).split('\n')
  const karte = konstanten(zeilen, werkzeuge)
  const kopiert = new Set()
  const vorhanden = new Set()
  let zeile = 0
  zeilen.forEach((z, i) => {
    if (ATTRAPPE_AUFRUF.test(z)) {
      for (const n of namenIn(z, werkzeuge)) vorhanden.add(n)
      for (const bezeichner of z.match(/\b[A-Za-z_]\w*\b/g) ?? []) for (const n of karte.get(bezeichner) ?? []) vorhanden.add(n)
    }
    if (!KOPIE_AUFRUF.test(z)) return
    const kontext = [...zeilen.slice(Math.max(0, i - 3), i).filter((k) => /\bfor\s*\(/.test(k)), z].join('\n')
    const gefunden = namenIn(kontext, werkzeuge)
    for (const bezeichner of kontext.match(/\b[A-Za-z_]\w*\b/g) ?? []) if (karte.has(bezeichner)) gefunden.push(...karte.get(bezeichner))
    if (!gefunden.length) return
    if (!zeile) zeile = i + 1
    for (const n of gefunden) kopiert.add(n)
  })
  return kopiert.size ? { kopiert, vorhanden, zeile } : null
}

/** Fehlende Importe: von den kopierten Werkzeugen aus transitiv; Attrappen (`da` ohne Kopie) werden nicht betreten, fehlende Dateien schon. `[{ datei, von }]`. */
export function fehlendeImporte(kopiert, da, wurzel) {
  const fehlt = []
  const gesehen = new Set()
  const offen = [...kopiert]
  while (offen.length) {
    const von = offen.pop()
    if (gesehen.has(von)) continue
    gesehen.add(von)
    for (const datei of direkteNachbarn(von, readFileSync(join(wurzel, 'tools', von), 'utf8'))) {
      if (!existsSync(join(wurzel, 'tools', datei))) continue
      if (!da.has(datei) && !fehlt.some((f) => f.datei === datei)) fehlt.push({ datei, von })
      if (!da.has(datei) || kopiert.has(datei)) offen.push(datei)
    }
  }
  return fehlt
}

/** Je Test mit Einzelkopien: `{ test, zeile, fehlt: [{ datei, von }] }`, nur Tests mit Lücke; Tests in der Konvention (`konvention(text)` ≠ null) und `ganzAusgenommen` werden übersprungen. */
export function kopierstellenLuecken(wurzel, { konvention = inKonvention, ausnahmen = {}, ganzAusgenommen = [] } = {}) {
  const werkzeuge = new Set(readdirSync(join(wurzel, 'tools')).filter((n) => WERKZEUG_ENDUNG.test(n) && !n.includes('.test.')))
  const tests = readdirSync(join(wurzel, 'tools')).filter((n) => n.endsWith('.test.mjs')).map((n) => `tools/${n}`)
  if (existsSync(join(wurzel, 'pipeline'))) tests.push(...readdirSync(join(wurzel, 'pipeline')).filter((n) => /^check-.*\.ts$/.test(n)).map((n) => `pipeline/${n}`))
  const ergebnis = []
  for (const test of tests.filter((t) => !ganzAusgenommen.includes(t))) {
    const text = readFileSync(join(wurzel, test), 'utf8')
    if (konvention(text) !== null) continue
    const stellen = kopierstellen(text, werkzeuge)
    if (!stellen) continue
    const da = new Set([...stellen.kopiert, ...stellen.vorhanden, ...(ausnahmen[test] ?? [])])
    const fehlt = fehlendeImporte(stellen.kopiert, da, wurzel)
    if (fehlt.length) ergebnis.push({ test, zeile: stellen.zeile, fehlt })
  }
  return ergebnis
}
