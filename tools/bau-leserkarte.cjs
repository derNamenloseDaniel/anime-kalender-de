/**
 * Laufzeit-Sonde für die Leserkarte des Vorstands (`node tools/bau-leserkarte.mjs`): Als `--require` in einen Prozess geladen, schreibt sie
 * jeden Zugriff (readFileSync, existsSync, readdirSync, writeFileSync, renameSync) auf eine Datei unter `BAU_LESERKARTE_ORDNER` als JSON-Zeile
 * an `BAU_LESERKARTE_LOG`: Art, Pfad relativ zur Wurzel (`BAU_LESERKARTE_WURZEL`, Vorgabe cwd), ob die Datei zuvor im Prozess schon geschrieben
 * wurde, und die erste Stelle des Aufrufers unter `pipeline/`. Fehlt eine der beiden Variablen, tut sie nichts.
 */
const fs = require('node:fs')
const path = require('node:path')
const { fileURLToPath } = require('node:url')

const log = process.env.BAU_LESERKARTE_LOG
const ordner = process.env.BAU_LESERKARTE_ORDNER
if (log && ordner) {
  const wurzel = path.resolve(process.env.BAU_LESERKARTE_WURZEL || process.cwd())
  const sicher = { append: fs.appendFileSync.bind(fs) }
  const geschrieben = new Set()
  const gesehen = new Set()
  const relativ = (p) => path.relative(wurzel, path.resolve(wurzel, String(p))).split(path.sep).join('/')
  const aufrufer = () => {
    const zeilen = (new Error().stack || '').split('\n').map((z) => z.split('\\').join('/'))
    const zeile = zeilen.find((z) => z.includes('/pipeline/') && !z.includes('bau-leserkarte'))
    const m = zeile && /(pipeline\/[^:)]+:\d+)/.exec(zeile)
    return m ? m[1] : '?'
  }
  const melde = (art, p, schreibt) => {
    if (typeof p !== 'string' && !(p instanceof URL && p.protocol === 'file:')) return
    const rel = relativ(p instanceof URL ? fileURLToPath(p) : p)
    if (rel !== ordner && !rel.startsWith(`${ordner}/`)) return
    const vorGeschrieben = geschrieben.has(rel)
    if (schreibt) geschrieben.add(rel)
    const wo = aufrufer()
    const schluessel = `${art}|${rel}|${vorGeschrieben}|${wo}`
    if (gesehen.has(schluessel)) return
    gesehen.add(schluessel)
    sicher.append(log, `${JSON.stringify({ art, pfad: rel, vorGeschrieben, wo })}\n`)
  }
  const haenge = (name, art, schreibt) => {
    const alt = fs[name]
    fs[name] = function (...args) {
      melde(art, args[0], schreibt)
      if (name === 'renameSync') melde(art, args[1], true)
      return alt.apply(this, args)
    }
  }
  haenge('readFileSync', 'lesen', false)
  haenge('existsSync', 'existiert', false)
  haenge('readdirSync', 'verzeichnis', false)
  haenge('writeFileSync', 'schreiben', true)
  haenge('renameSync', 'umbenennen', true)
}
