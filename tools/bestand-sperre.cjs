/**
 * Sperre für `check:logic` (Wächter, 12.10.2026): Eine Prüfung aus `tools/check-logic-liste.txt` darf den gebauten Bestand
 * (`public/data`) nicht lesen. Der Bestand liegt oft hinter neueren Rohdaten zurück; eine solche Prüfung machte am 12.10. fünf freigegebene
 * PRs rot, ohne dass ein PR etwas dafür konnte. Solche Prüfungen gehören in `tools/check-bestand-liste.txt` (`check:bestand`).
 *
 * `tools/check-logic-alle.mjs` lädt diese Datei per `NODE_OPTIONS=--require` in jede Prüfung (auch in deren Unterprozesse).
 * `BESTAND_ERLAUBT` (kommagetrennt) nennt die Pfade einer Ausnahme (`tools/check-logic-bestand-ausnahmen.json`); jeder erlaubte Lesezugriff
 * wird in `BESTAND_SPUR` vermerkt, damit der Aufrufer eine überflüssige Ausnahme erkennt.
 *
 * `SPERRE_ZUSATZ` (kommagetrennt, ab Repo-Wurzel, 22.12.2026) sperrt weitere Dateien und Ordner: `tests-alle` gibt so die Bot-Dateien weiter, deren
 * Bewegung den Beleg „check:workflows grün“ nicht entwertet (`OHNE_LESER_WORKFLOWS`). Ein Test, der eine davon liest, ist rot statt still ungeprüft.
 */
const fs = require('node:fs')
const { fileURLToPath } = require('node:url')
const os = require('node:os')
const path = require('node:path')

const erlaubt = (process.env.BESTAND_ERLAUBT ?? '').split(',').filter(Boolean)
const spur = process.env.BESTAND_SPUR
const zusatz = (process.env.SPERRE_ZUSATZ ?? '').split(',').filter(Boolean)

function pfadVon(p) {
  if (p instanceof URL) return fileURLToPath(p).replace(/\\/g, '/')
  return typeof p === 'string' ? p.replace(/\\/g, '/') : ''
}

const normal = (p) => p.replace(/\\/g, '/').toLowerCase()
const WURZEL = normal(path.resolve(__dirname, '..'))
// AK_TEMP_BASIS: das Temp, in dem der Läufer seinen Lauf-Ordner anlegte (tools/temp-lauf.mjs); dort liegen die Attrappen der Tests, die den Läufer selbst starten.
const TEMP_ORDNER = [os.tmpdir(), process.env.AK_TEMP_BASIS || '', fs.existsSync(os.tmpdir()) ? fs.realpathSync(os.tmpdir()) : ''].filter(Boolean).map(normal)

/** Unter dem Temp-Ordner liegen Attrappen der Tests (`…/public/data` einer Kopie), nie der echte Bestand; was unter der Repo-Wurzel liegt, zählt nie als Temp. */
function imTemp(pfad) {
  const abs = normal(path.resolve(pfad))
  if (abs.startsWith(`${WURZEL}/`)) return false
  return TEMP_ORDNER.some((t) => abs.startsWith(`${t}/`))
}

function bestandPfad(p) {
  const voll = pfadVon(p)
  const m = /(?:^|\/)(public\/data(?:\/[^?#]*)?)$/.exec(voll)
  return m && !imTemp(voll) ? m[1] : null
}

/** Eintrag aus `SPERRE_ZUSATZ`, unter den der Pfad fällt (Datei oder Ordnerinhalt im echten Repo), sonst undefined. */
function zusatzEintrag(p) {
  if (zusatz.length === 0) return undefined
  const voll = pfadVon(p)
  if (!voll) return undefined
  const abs = normal(path.resolve(voll))
  return zusatz.find((z) => abs === `${WURZEL}/${z.toLowerCase()}` || abs.startsWith(`${WURZEL}/${z.toLowerCase()}/`))
}

function pruefe(funktion, p) {
  const gesperrt = zusatzEintrag(p)
  if (gesperrt) throw new Error(`${funktion}(${gesperrt}): Diese Bot-Datei gilt für check:workflows als ungelesen (OHNE_LESER_WORKFLOWS, tools/sperre-umgebung.mjs). Liest ein Test sie wirklich, den Eintrag dort streichen.`)
  const pfad = bestandPfad(p)
  if (!pfad) return
  if (erlaubt.includes(pfad)) {
    if (spur) fs.appendFileSync(spur, `${pfad}\n`)
    return
  }
  throw new Error(`${funktion}(${pfad}): check:logic darf den gebauten Bestand nicht lesen. Die Prüfung gehört in tools/check-bestand-liste.txt (check:bestand), siehe tools/bestand-sperre.cjs.`)
}

const LESER = ['readFileSync', 'readFile', 'readdirSync', 'readdir', 'openSync', 'open', 'createReadStream', 'opendirSync']
for (const name of LESER) {
  const original = fs[name]
  fs[name] = function (p, ...rest) {
    pruefe(name, p)
    return original.call(this, p, ...rest)
  }
}
for (const name of ['readFile', 'readdir', 'open']) {
  const original = fs.promises[name]
  fs.promises[name] = function (p, ...rest) {
    pruefe(`promises.${name}`, p)
    return original.call(this, p, ...rest)
  }
}
