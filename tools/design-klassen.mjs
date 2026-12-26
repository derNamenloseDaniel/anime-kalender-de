#!/usr/bin/env node
/**
 * Wächter für den Abbau der alten Farbklassen (docs/wissen/design-regeln.md, Abschnitte 1, 6 und 7):
 * Die Zahl der Vorkommen je Muster in `web/src` darf nur sinken. Neuer Code nimmt die `ak-*`-Tokens.
 * Vorbild: tools/umfang-pruefen.mjs mit tools/umfang-grenzen.json.
 *
 * Aufruf:
 *   node tools/design-klassen.mjs                  prüfen (Exit 1, wenn ein Muster über seiner Grenze liegt)
 *   node tools/design-klassen.mjs --liste          Datei:Zeile je Muster
 *   node tools/design-klassen.mjs --festschreiben  gesunkene Werte übernehmen (erhöht nie); nur der Bestandsbau
 *                                                  (tools/commit-data.sh), nie ein PR — sonst kollidieren die PRs in der Datei
 *   --quelle <ordner> --grenzen <datei>            andere Wurzel (für den Test)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ratscheExit, wirksamOderNull } from './ratsche-main.mjs'

const WURZEL = resolve(import.meta.dirname, '..')

/** Farbnamen, die das Token-System ersetzt hat (Abschnitt 1). */
const FARBEN = ['slate', 'sky', 'amber', 'emerald', 'rose', 'red', 'blue', 'indigo', 'violet', 'teal', 'orange', 'yellow']

// Hex-Werte sind in diesen Dateien gewollt (Anbieter- und Flaggenfarben); styles.css hält die Tokenwerte.
const HINWEIS =
  'Wird nur von tools/design-klassen.mjs --festschreiben gesenkt (Bestandsbau, tools/commit-data.sh), nie von Hand erhöht. Ausgangswerte 14.10.2026.'

const HEX_AUSNAHMEN = /(^|\/)(detail\/pillen\.tsx|filter\/Flagge\.tsx|de-flagge\.tsx|styles\.css)$/

/**
 * Hex-Werte, die als Ausnahme gelten: nur genau diese Werte in genau dieser Datei (Pfad relativ zu `web/src`).
 * Jeder andere Hex, auch in derselben Datei, zählt weiter. Neue Einträge nur mit Grund.
 */
export const HEX_AUSNAHMEN_LISTE = [
  {
    datei: 'components/detail/land-flagge.tsx',
    hex: [
      '#000', '#000080', '#002395', '#002776', '#003580', '#0038a8', '#0039a6', '#0055a4', '#0057b7', '#006847', '#006a4e', '#006aa7', '#006c35', '#007a4d',
      '#009246', '#009c3b', '#00a1de', '#012169', '#138808', '#169b62', '#171796', '#21468b', '#2d2a4a', '#74acdf', '#8c6a3a', '#a51931', '#aa151b', '#ae1c28',
      '#c09300', '#c8102e', '#ce1126', '#ce2b37', '#d52b1e', '#d80621', '#da291c', '#dc143c', '#dd0000', '#de3831', '#e30a17', '#ed2939', '#ef4135', '#f1bf00',
      '#f42a41', '#f4f5f8', '#f6b40e', '#fae042', '#fcd116', '#fecc00', '#ff0000', '#ff883e', '#ff9933', '#ffce00', '#ffd700', '#ffdf00', '#fff',
    ],
    grund: 'Farben der vereinfachten Landesflaggen: Sie gelten hell wie dunkel und gehören zu keinem Token der Seite.',
  },
  {
    datei: 'components/kalender/PosterKarte.tsx',
    hex: ['#888'],
    grund: 'Fallback für eine Anbieterfarbe ohne Eintrag; die Farbe läuft in anbieterVerlauf und bekommt dort Hex-Alpha, ein Token ginge nicht.',
  },
  {
    datei: 'components/ui.tsx',
    hex: ['#111', '#fff'],
    grund: 'Schrift auf der dynamischen Anbieterfarbe (je nach Helligkeit); der Hintergrund ist zur Laufzeit gesetzt, daher kein festes Token.',
  },
  {
    datei: 'lib/anbieter-kachel.ts',
    hex: ['#888'],
    grund: 'Fallback der Mischfarbe, wenn keine Anbieterfarbe vorliegt; die Farbe wird weiter mit Hex-Alpha (`${farbe}55`) verlängert.',
  },
  {
    datei: 'lib/kontrast.ts',
    hex: ['#111', '#fff'],
    grund: 'Rückgabe der Kontrastrechnung gegen Weiß (255) und fast Schwarz (17); die Werte müssen zu den Zahlen der Rechnung passen, kein Token.',
  },
]

/** Je Muster: Name, Regex, optional ein Filter auf den Pfad relativ zu `web/src`. */
export const MUSTER = [
  ...FARBEN.map((f) => ({ name: `${f}-`, regex: farbklasse(f) })),
  { name: 'white/', regex: /\bwhite\//g },
  { name: 'black/', regex: /\bblack\//g },
  { name: 'dark:', regex: /\bdark:/g },
  { name: 'focus-visible:ring', regex: /focus-visible:ring/g },
  { name: 'ring-sky', regex: /ring-sky/g },
  { name: 'opacity-30/40/50/60', regex: /\bopacity-(30|40|50|60)\b/g },
  ...['tsx', 'ts', 'css'].map(hexMuster),
]

/** Nur eine Tailwind-Farbklasse (`text-sky-400`), kein Bezeichner wie der Anbieter-Slug `sky-store` oder `--color-sky-50`. */
export function farbklasse(farbe) {
  const NUTZEN = 'bg|text|border(?:-[trblxyse])?|ring(?:-offset)?|from|to|via|fill|stroke|divide|outline|decoration|shadow|accent|caret|placeholder'
  return new RegExp(`(?<![\\w-])(?:${NUTZEN})-${farbe}-`, 'g')
}

/** Hex-Farben je Dateiart mit eigener Grenze, damit eine .ts oder .css nicht unter dem .tsx-Bestand durchrutscht. */
function hexMuster(endung) {
  return {
    name: `Hex in .${endung}`,
    // Nur gültige CSS-Längen (3, 4, 6, 8 Stellen): „#12369“ in einer Anschrift ist keine Farbe.
    regex: /(?<![\w&])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi,
    gilt: (pfad) => pfad.endsWith(`.${endung}`) && !HEX_AUSNAHMEN.test(pfad),
  }
}

/** Text ohne Zeilen- und Blockkommentare (auch die im JSX); Zeilenumbrüche bleiben, damit die Zeilennummern stimmen. Strings bleiben stehen. */
function ohneKommentare(text, endung) {
  const zeilenkommentar = endung !== 'css'
  const ende = (marke, ab) => {
    const j = text.indexOf(marke, ab)
    return j < 0 ? text.length : j + marke.length
  }
  let aus = ''
  for (let i = 0; i < text.length; ) {
    const z = text[i]
    if (z === '/' && text[i + 1] === '*') {
      const j = ende('*/', i + 2)
      aus += text.slice(i, j).replace(/[^\n]/g, ' ')
      i = j
    } else if (zeilenkommentar && z === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i)
      const e = nl < 0 ? text.length : nl
      aus += ' '.repeat(e - i)
      i = e
    } else if (z === '"' || z === "'" || z === '`') {
      // ' und " enden spätestens am Zeilenende (Apostroph in JSX-Text), ` darf über Zeilen gehen.
      let j = i + 1
      while (j < text.length && text[j] !== z && (z === '`' || text[j] !== '\n')) j += text[j] === '\\' ? 2 : 1
      aus += text.slice(i, j + 1)
      i = j + 1
    } else {
      aus += z
      i++
    }
  }
  return aus
}

/** Ist dieser Hex-Wert in dieser Datei eine begründete Ausnahme (HEX_AUSNAHMEN_LISTE)? */
function hexAusnahme(pfad, wert) {
  return HEX_AUSNAHMEN_LISTE.some((e) => e.datei === pfad && e.hex.includes(wert.toLowerCase()))
}

function dateien(ordner) {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) => {
    const pfad = join(ordner, e.name)
    if (e.isDirectory()) return dateien(pfad)
    return /\.(tsx?|css)$/.test(e.name) ? [pfad] : []
  })
}

/** Alle Fundstellen je Muster: `{ [name]: ['pfad:zeile', …] }`, Pfade relativ zu `quelle`. */
export function fundstellen(quelle) {
  const funde = Object.fromEntries(MUSTER.map((m) => [m.name, []]))
  for (const datei of dateien(quelle)) {
    const pfad = relative(quelle, datei).replaceAll('\\', '/')
    const text = readFileSync(datei, 'utf8')
    const code = ohneKommentare(text, pfad.split('.').pop())
    for (const m of MUSTER) {
      if (m.gilt && !m.gilt(pfad)) continue
      // Nur der Code zählt: „#842“ im Kommentar ist eine Issue-Nummer, „text-slate-900“ im Kommentar keine Klasse.
      const quelltext = code
      for (const treffer of quelltext.matchAll(m.regex)) {
        if (m.gilt && hexAusnahme(pfad, treffer[0])) continue
        funde[m.name].push(`${pfad}:${quelltext.slice(0, treffer.index).split('\n').length}`)
      }
    }
  }
  return funde
}

/** Zahlen je Muster, die über der Grenze liegen (ein fehlendes Muster in der Grenzdatei erlaubt 0). */
export function zuViel(zahlen, erlaubt) {
  return Object.entries(zahlen)
    .filter(([name, n]) => n > (erlaubt[name] ?? 0))
    .map(([name, n]) => `${name}: ${n} statt höchstens ${erlaubt[name] ?? 0}`)
}

/** Neue Grenzen: nur gesunkene Werte, nie ein höherer. */
export function gesenkt(zahlen, erlaubt) {
  const neu = { ...erlaubt }
  for (const [name, n] of Object.entries(zahlen)) {
    if (n < (erlaubt[name] ?? Infinity)) neu[name] = n
  }
  return neu
}

function argument(name, vorgabe) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? resolve(process.argv[i + 1]) : vorgabe
}

/** Grenzdatei lesen: `null`, wenn es sie nicht gibt; Fehler, wenn sie da, aber unlesbar ist (kein stilles Neuschreiben ohne Sperre). */
function lesen(datei) {
  let text
  try {
    text = readFileSync(datei, 'utf8')
  } catch (e) {
    if (e.code === 'ENOENT') return null
    throw e
  }
  const inhalt = JSON.parse(text)
  if (typeof inhalt?.vorkommen !== 'object' || inhalt.vorkommen === null) throw new Error('Feld „vorkommen“ fehlt')
  return inhalt
}

function grenzen(grenzDatei) {
  try {
    return { datei: lesen(grenzDatei) }
  } catch (e) {
    console.error(`✖ Grenzdatei ${grenzDatei} ist unlesbar (${e.message}). Nichts geschrieben; aus git wiederherstellen.`)
    return null
  }
}

function main() {
  const quelle = argument('--quelle', join(WURZEL, 'web/src'))
  const grenzDatei = argument('--grenzen', join(WURZEL, 'tools/design-klassen-grenzen.json'))
  const funde = fundstellen(quelle)
  const zahlen = Object.fromEntries(Object.entries(funde).map(([name, liste]) => [name, liste.length]))

  if (process.argv.includes('--liste')) {
    for (const [name, liste] of Object.entries(funde)) console.log(`${String(liste.length).padStart(5)}  ${name}\n${liste.map((f) => `         ${f}`).join('\n')}`)
    return 0
  }

  const gelesen = grenzen(grenzDatei)
  if (!gelesen) return 1
  const datei = gelesen.datei
  const erlaubt = datei?.vorkommen ?? {}
  if (process.argv.includes('--festschreiben')) {
    const zuhoch = zuViel(zahlen, erlaubt)
    if (datei && zuhoch.length) {
      console.error('Festschreiben erhöht nie. Erst die Klassen abbauen:\n  ' + zuhoch.join('\n  '))
      return 1
    }
    const neu = { _hinweis: HINWEIS, vorkommen: gesenkt(zahlen, erlaubt) }
    writeFileSync(grenzDatei, JSON.stringify(neu, null, 2) + '\n')
    console.log('Gesunkene Werte übernommen.')
    return 0
  }

  // Bei Basis zug gilt je Klasse das Minimum mit der Datei auf origin/main (tools/ratsche-main.mjs); main nicht lesbar → rot.
  const wirksam = wirksamOderNull({ vorkommen: erlaubt }, grenzDatei, { cwd: WURZEL })
  if (!wirksam) return ratscheExit()
  const zuhoch = zuViel(zahlen, wirksam.vorkommen)
  if (zuhoch.length) {
    console.error(
      `✖ Alte Farbklassen in web/src sind mehr geworden:\n  ${zuhoch.join('\n  ')}\n\n` +
        'Neuer Code nimmt die ak-*-Tokens (docs/wissen/design-regeln.md), kein slate/sky, kein dark:-Paar, keinen Hex-Wert.\n' +
        'Fundstellen: node tools/design-klassen.mjs --liste. Die Grenzen werden nicht angehoben.',
    )
    return 1
  }
  const gesunken = JSON.stringify(gesenkt(zahlen, erlaubt)) !== JSON.stringify(erlaubt)
  console.log(`Farbklassen in Ordnung.${gesunken ? ' Gesunken — der nächste Bestandsbau auf main übernimmt das; im PR nicht festschreiben.' : ''}`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main())
