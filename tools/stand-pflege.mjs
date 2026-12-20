#!/usr/bin/env node
/**
 * stand.md-Pflege (Ziel 0 Token-Effizienz): zwei Abschnitte leeren sich selbst, nach Ablauf wandern die Zeilen ins Archiv.
 *  - „## Neu und live testbar“: Zeile `- [JJJJ-MM-TT HH:MM] …` älter als 2 Tage.
 *  - „## Titel unterwegs“: nur Zeilen mit Status Live (`- [Live TT.MM. HH:MM] …`), älter als 2 Tage; andere Status bleiben.
 * Das Archiv (`stand-archiv.md`, Einstieg ≤ 5 KB) trägt die neuesten Zeilen oben unter `## Archiv`; läuft es über, wandern die
 * untersten Blöcke nach `stand-archiv/teil-NNN.md` (001 = ältester, je ≤ 5 KB) samt Zeile in `stand-archiv/verzeichnis.md`.
 * Nichts fällig: nichts geschrieben. Zeiten sind Europe/Berlin; „älter als 2 Tage“ heißt strikt mehr als 48 h (genau 48 h bleibt).
 *
 * Aufruf: node tools/stand-pflege.mjs <stand.md> <stand-archiv.md> [--schreiben]   (ohne --schreiben nur Bericht)
 * Einbindung: .claude/hooks/stand-prs.js, höchstens einmal je Stunde.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const TAGE_MS = 2 * 24 * 60 * 60 * 1000
export const EINSTIEG_MAX = 5120
/** Beim Überlauf wird bis hierher geleert, damit nicht jede Pflege ein winziges Teil erzeugt. */
export const EINSTIEG_ZIEL = 4096
export const TEIL_MAX = 5120
export const KOPF_NEU = '## Neu und live testbar'
export const KOPF_TITEL = '## Titel unterwegs'
const ARCHIV_KOPF = '## Archiv'
const TITEL_MAX = 40

const WAND = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Berlin',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

/** Berliner Wandzeit zu einem Zeitpunkt (ms). */
export function berlinTeile(ms) {
  const t = {}
  for (const p of WAND.formatToParts(ms)) t[p.type] = Number(p.value)
  return t
}

function versatz(ms) {
  const t = berlinTeile(ms)
  return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second) - Math.floor(ms / 1000) * 1000
}

/** Zeitpunkt (ms) einer Berliner Wandzeit; nicht existierende Zeiten (Datum 30.02.) ergeben NaN. */
export function berlinZuMs(j, m, t, h, mi) {
  const roh = Date.UTC(j, m - 1, t, h, mi)
  const d = new Date(roh)
  if (d.getUTCFullYear() !== j || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== t) return NaN
  return roh - versatz(roh - versatz(roh))
}

const zwei = (n) => String(n).padStart(2, '0')

/** `TT.MM.JJJJ HH:MM` (Berlin) für den Archiv-Präfix. */
export function stempel(ms) {
  const t = berlinTeile(ms)
  return `${zwei(t.day)}.${zwei(t.month)}.${t.year} ${zwei(t.hour)}:${zwei(t.minute)}`
}

const NEU = /^- \[(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)\]/
const LIVE = /^- \[Live (\d\d)\.(\d\d)\. (\d\d):(\d\d)\]/

/** Zeitpunkt einer Zeile „Neu und live testbar“, sonst NaN. */
export function neuZeit(zeile) {
  const m = NEU.exec(zeile)
  return m ? berlinZuMs(+m[1], +m[2], +m[3], +m[4], +m[5]) : NaN
}

/** Zeitpunkt einer Live-Zeile; das Jahr ist das jüngste, das nicht nach `jetzt` liegt. */
export function liveZeit(zeile, jetzt) {
  const m = LIVE.exec(zeile)
  if (!m) return NaN
  const jahr = berlinTeile(jetzt).year
  const ms = berlinZuMs(jahr, +m[2], +m[1], +m[3], +m[4])
  if (ms <= jetzt) return ms
  return berlinZuMs(jahr - 1, +m[2], +m[1], +m[3], +m[4])
}

const faellig = (ms, jetzt) => jetzt - ms > TAGE_MS

/**
 * Ein Durchlauf über stand.md: { text, entfernt: [{ abschnitt, zeile }] }. Eingerückte Folgezeilen gehen mit ihrer Zeile.
 * `entfernt[i].zeile` enthält Folgezeilen mit `\n` verbunden.
 */
export function standBereinigen(text, jetzt) {
  const zeilen = text.split('\n')
  const bleibt = []
  const entfernt = []
  let abschnitt = ''
  let letzte = null // zuletzt entfernte Zeile: Folgezeilen hängen daran
  for (const zeile of zeilen) {
    if (zeile.startsWith('## ')) {
      abschnitt = zeile.startsWith(KOPF_NEU) ? 'Neu und live testbar' : zeile.startsWith(KOPF_TITEL) ? 'Titel unterwegs' : ''
      letzte = null
      bleibt.push(zeile)
      continue
    }
    if (letzte && (zeile.startsWith(' ') || zeile.startsWith('\t'))) {
      letzte.zeile += `\n${zeile}`
      continue
    }
    letzte = null
    if (abschnitt && zeile.startsWith('- ')) {
      const ms = abschnitt === 'Neu und live testbar' ? neuZeit(zeile) : liveZeit(zeile, jetzt)
      if (ms === ms && faellig(ms, jetzt)) {
        letzte = { abschnitt, zeile }
        entfernt.push(letzte)
        continue
      }
    }
    bleibt.push(zeile)
  }
  return { text: bleibt.join('\n'), entfernt }
}

/** Archivzeile: Präfix ersetzt das „- “ der Originalzeile, der Rest bleibt unverändert. */
export function archivZeile(e, jetzt) {
  const grund = e.abschnitt === 'Neu und live testbar' ? 'Neu und live testbar älter als 2 Tage' : 'Titel unterwegs: Live-Zeile älter als 2 Tage'
  return `- [erledigt: ${grund}, ${stempel(jetzt)}] ${e.zeile.slice(2)}`
}

const bytes = (s) => Buffer.byteLength(s, 'utf8')

/** Zeilen mit Zeilenende; die letzte ohne, wenn der Text nicht auf \n endet. */
function zeilenMitEnde(text) {
  const z = text.split('\n')
  const letzte = z.pop()
  const mit = z.map((l) => `${l}\n`)
  if (letzte !== '') mit.push(letzte)
  return mit
}

const istBlockStart = (z) => z.startsWith('- ') || z.startsWith('### ') || z.startsWith('## ')

/** Blöcke ab dem ersten Blockanfang; Zeilen davor (Leerzeilen) hängen am Kopf. */
function blockeAus(text) {
  const kopf = []
  const bloecke = []
  for (const z of zeilenMitEnde(text)) {
    if (istBlockStart(z)) bloecke.push([z])
    else if (bloecke.length) bloecke.at(-1).push(z)
    else kopf.push(z)
  }
  return { kopf: kopf.join(''), bloecke: bloecke.map((b) => b.join('').replace(/([^\n])$/, '$1\n')) }
}

/** Archiv-Text: Kopf bis einschließlich `## Archiv`, Rest. Fehlt die Überschrift, kommt sie ans Ende. */
function archivTeilen(text) {
  let pos = 0
  for (const z of zeilenMitEnde(text)) {
    pos += z.length
    if (z.trimEnd() === ARCHIV_KOPF) return { kopf: text.slice(0, pos), rest: text.slice(pos) }
  }
  const vorn = text === '' ? '# Stand-Archiv\n\n' : text.endsWith('\n') ? `${text}\n` : `${text}\n\n`
  return { kopf: `${vorn}${ARCHIV_KOPF}\n`, rest: '' }
}

function teilTitel(block) {
  const t = block.split('\n', 1)[0].replace(/^(- |#+ )/, '')
  return t.length <= TITEL_MAX ? t : `${t.slice(0, TITEL_MAX - 1)}…`
}

const teilNr = (n) => String(n).padStart(3, '0')

/**
 * Archiv-Einstieg erweitern und bei Überlauf kürzen: { archiv, teile: [{ name, text, bloecke }] }.
 * `vorhandene`: Dateinamen in stand-archiv/ (nächste Nummer = größte `teil-NNN.md` + 1).
 */
export function archivErweitern(archivText, neueZeilen, vorhandene = []) {
  const { kopf, rest } = archivTeilen(archivText)
  const { kopf: vorspann, bloecke } = blockeAus(rest)
  const alle = [...neueZeilen.map((z) => `${z}\n`), ...bloecke]
  let groesse = bytes(kopf + vorspann) + alle.reduce((s, b) => s + bytes(b), 0)
  const verschoben = []
  if (groesse > EINSTIEG_MAX) {
    while (groesse > EINSTIEG_ZIEL && alle.length > 1) {
      const b = alle.pop()
      groesse -= bytes(b)
      verschoben.unshift(b)
    }
  }
  let nr = vorhandene.reduce((m, n) => Math.max(m, Number(/^teil-(\d{3})\.md$/.exec(n)?.[1] ?? 0)), 0)
  const gruppen = []
  let gruppe = []
  let gGroesse = 0
  for (let i = verschoben.length - 1; i >= 0; i--) { // ältester zuerst: kleinste Nummer
    const g = bytes(verschoben[i])
    if (gruppe.length && gGroesse + g > TEIL_MAX) {
      gruppen.push(gruppe)
      gruppe = []
      gGroesse = 0
    }
    gruppe.unshift(verschoben[i])
    gGroesse += g
  }
  if (gruppe.length) gruppen.push(gruppe)
  const teile = gruppen.map((g) => ({ name: `teil-${teilNr(++nr)}.md`, text: g.join(''), bloecke: g.length, titel: teilTitel(g[0]) }))
  return { archiv: kopf + vorspann + alle.join(''), teile }
}

/** Verzeichnis-Text um die Zeilen der neuen Teile erweitern. */
export function verzeichnisErweitern(text, teile) {
  if (!teile.length) return text
  const zeilen = teile.map((t) => `- [${t.name}](${t.name}) (${t.bloecke}): ${t.titel}\n`).join('')
  const basis = text === '' ? '# Verzeichnis Stand-Archiv\n\n' : text.endsWith('\n') ? text : `${text}\n`
  return basis + zeilen
}

/**
 * Gesamtpflege (rein): `eingabe` = { stand, archiv, vorhandene, verzeichnis, jetzt }.
 * Nichts fällig: { geaendert: false }. Sonst die neuen Texte und der Bericht.
 */
export function pflege({ stand, archiv = '', vorhandene = [], verzeichnis = '', jetzt }) {
  const crlf = stand.includes('\r\n')
  const s = standBereinigen(crlf ? stand.replaceAll('\r\n', '\n') : stand, jetzt)
  if (!s.entfernt.length) return { geaendert: false, entfernt: [] }
  const a = archivErweitern(archiv.replaceAll('\r\n', '\n'), s.entfernt.map((e) => archivZeile(e, jetzt)), vorhandene)
  return {
    geaendert: true,
    stand: crlf ? s.text.replaceAll('\n', '\r\n') : s.text,
    archiv: a.archiv,
    teile: a.teile,
    verzeichnis: verzeichnisErweitern(verzeichnis.replaceAll('\r\n', '\n'), a.teile),
    entfernt: s.entfernt,
  }
}

function atomar(datei, text) {
  const tmp = `${datei}.pflege-neu`
  writeFileSync(tmp, text)
  renameSync(tmp, datei)
}

/** Dateiweg: liest, rechnet, schreibt nur bei `schreiben` und nur, wenn etwas fällig ist. Gibt das Ergebnis von `pflege` zurück. */
export function pflegeDatei(standPfad, archivPfad, { schreiben = false, jetzt = Date.now() } = {}) {
  const ordner = join(dirname(archivPfad), 'stand-archiv')
  const lies = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '')
  const r = pflege({
    stand: readFileSync(standPfad, 'utf8'),
    archiv: lies(archivPfad),
    vorhandene: existsSync(ordner) ? readdirSync(ordner) : [],
    verzeichnis: lies(join(ordner, 'verzeichnis.md')),
    jetzt,
  })
  if (!r.geaendert || !schreiben) return r
  // Reihenfolge: erst Archiv und Teile, zuletzt stand.md; bei einem Abbruch entstehen Doppel, nie Verluste.
  if (r.teile.length) mkdirSync(ordner, { recursive: true })
  for (const t of r.teile) atomar(join(ordner, t.name), t.text)
  if (r.teile.length) atomar(join(ordner, 'verzeichnis.md'), r.verzeichnis)
  atomar(archivPfad, r.archiv)
  const { atime, mtime } = statSync(standPfad) // daniel-dateien.mjs misst an der Änderungszeit, ob die Sitzung stand.md pflegt
  atomar(standPfad, r.stand)
  utimesSync(standPfad, atime, mtime)
  return r
}

export function bericht(r, schreiben) {
  if (!r.geaendert) return 'stand-pflege: nichts fällig'
  const teile = r.teile.map((t) => `${t.name} (${t.bloecke} Blöcke)`).join(', ')
  return `stand-pflege: ${r.entfernt.length} Zeilen ${schreiben ? 'archiviert' : 'wären fällig (Trockenlauf)'}${teile ? `; neue Teile: ${teile}` : ''}`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  if (args.length !== 2) {
    process.stderr.write('Aufruf: node tools/stand-pflege.mjs <stand.md> <stand-archiv.md> [--schreiben]\n')
    process.exit(2)
  }
  const schreiben = process.argv.includes('--schreiben')
  try {
    process.stdout.write(`${bericht(pflegeDatei(args[0], args[1], { schreiben }), schreiben)}\n`)
  } catch (e) {
    process.stderr.write(`stand-pflege: Fehler: ${e.message}\n`)
    process.exit(1)
  }
}
