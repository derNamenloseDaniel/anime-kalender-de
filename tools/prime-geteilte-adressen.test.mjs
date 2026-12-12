/**
 * Test von `tools/prime-geteilte-adressen.mjs`: Das Werkzeug liest `data/dub-confirmed.yaml`, sucht Prime-Belege an Adressen, die mehrere Titel tragen und
 * eine abweichende „Seitenadresse“ in der Notiz haben, und holt beide Kandidaten von amazon.de. Der Test legt eine Kopie in eine Wegwerf-Wurzel
 * (`js-yaml` über verknüpftes `node_modules`) und setzt dem Kind eine Attrappe für `fetch` und `setTimeout` vor (`--import`): kein Netz, keine 1,5 s
 * Wartezeit. Geprüft: die Auswahl der Belege (nur Prime, nur geteilte Adresse mit mindestens zwei Titeln, nur abweichende Seitenadresse, nur mit Notiz;
 * beide Adressformen `/dp/` und `/detail/`), Zählzeile, je Adresse genau ein Abruf, Kopfzeile aus dem Block `headerDetail` (nicht der erste „title“ der
 * Seite), Platzhalter bei fehlender Staffel und fehlendem Jahr, „kein Kopfblock“ bei leerer Seite und bei Netzfehler, und der Abbruch nach fünf Seiten in Folge
 * ohne Kopfblock (Amazon-Sperre).
 * Aufruf: node tools/prime-geteilte-adressen.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const ATTRAPPE = `import { appendFileSync, readFileSync } from 'node:fs'
const seiten = JSON.parse(readFileSync(process.env.STUB_SEITEN, 'utf8'))
const echt = globalThis.setTimeout
globalThis.setTimeout = (f, _ms, ...a) => echt(f, 0, ...a)
globalThis.fetch = async (url, optionen) => {
  appendFileSync(process.env.STUB_LOG, JSON.stringify({ url: String(url), sprache: optionen?.headers?.['Accept-Language'] }) + '\\n')
  const seite = seiten[String(url).split('/').pop()]
  if (seite === 'FEHLER') throw new Error('Netz weg')
  return { text: async () => seite ?? '' }
}
`
const kopf = (titel, staffel, jahr) =>
  `<html>"title":"Falscher Treffer davor" ... "headerDetail":{"title":"${titel}"${staffel ? `,"seasonNumber":${staffel}` : ''}${jahr ? `,"releaseYear":${jahr}` : ''},"weiter":1}</html>`
const beleg = (id, titel, url, note, platform = 'primevideo') => `- platform: ${platform}\n  anilistId: ${id}\n  title: ${titel}\n  url: ${url}\n${note ? `  note: "${note}"\n` : ''}`

const wurzel = mkdtempSync(join(tmpdir(), 'prime-geteilt-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  mkdirSync(join(wurzel, 'data'))
  copyFileSync(join(hier, 'prime-geteilte-adressen.mjs'), join(wurzel, 'tools/prime-geteilte-adressen.mjs'))
  symlinkSync(resolve(hier, '../node_modules'), join(wurzel, 'node_modules'), 'dir')
  writeFileSync(join(wurzel, 'attrappe.mjs'), ATTRAPPE)
  const lauf = (yaml, seiten) => {
    writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), yaml)
    writeFileSync(join(wurzel, 'seiten.json'), JSON.stringify(seiten))
    writeFileSync(join(wurzel, 'aufrufe.log'), '')
    const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(wurzel, 'attrappe.mjs')).href, join(wurzel, 'tools/prime-geteilte-adressen.mjs')], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 60000,
      windowsHide: true,
      env: { ...process.env, STUB_SEITEN: join(wurzel, 'seiten.json'), STUB_LOG: join(wurzel, 'aufrufe.log') },
    })
    const aufrufe = readFileSync(join(wurzel, 'aufrufe.log'), 'utf8').split('\n').filter(Boolean).map((z) => JSON.parse(z))
    return { r, aufrufe, zeilen: r.stdout.split('\n') }
  }

  // ---- Auswahl und Anzeige ----
  const yaml = [
    // A: zwei Titel an /dp/…, Beleg 1 mit abweichender Seitenadresse, Beleg 2 mit gleicher (fällt weg).
    beleg(1, 'Alpha Serie', 'https://www.amazon.de/dp/B0AAAAAAAA', 'Seitenadresse: B0BBBBBBBB'),
    beleg(2, 'Beta Serie', 'https://www.amazon.de/dp/B0AAAAAAAA', 'Seitenadresse: B0AAAAAAAA'),
    // C: Form /detail/, zwei Titel, beide mit abweichender Seitenadresse; der Abruf der gemeinsamen Adresse kommt aus dem Cache.
    beleg(3, 'Gamma Serie mit einem sehr langen Namen, der über zweiundvierzig Zeichen geht', 'https://www.amazon.de/gp/video/detail/B0CCCCCCCC', 'Seitenadresse: B0DDDDDDDD'),
    beleg(4, 'Delta Serie', 'https://www.amazon.de/gp/video/detail/B0CCCCCCCC', 'Seitenadresse: B0EEEEEEEE'),
    // Einzeltitel an eigener Adresse: nicht geteilt.
    beleg(5, 'Epsilon Einzeln', 'https://www.amazon.de/dp/B0FFFFFFFF', 'Seitenadresse: B0GGGGGGGG'),
    // Geteilt, aber ohne Notiz: kein Kandidat.
    beleg(6, 'Zeta Ohne Notiz', 'https://www.amazon.de/dp/B0HHHHHHHH', ''),
    beleg(7, 'Eta Ohne Notiz', 'https://www.amazon.de/dp/B0HHHHHHHH', 'ohne Seitenadresse'),
    // Anderer Anbieter an derselben Adresse zählt nicht als zweiter Titel.
    beleg(8, 'Theta Netflix', 'https://www.amazon.de/dp/B0IIIIIIII', 'Seitenadresse: B0JJJJJJJJ', 'netflix'),
    beleg(9, 'Iota Prime', 'https://www.amazon.de/dp/B0IIIIIIII', 'Seitenadresse: B0JJJJJJJJ'),
    // Zweimal derselbe Titel an einer Adresse: ein Titel, nicht geteilt.
    beleg(10, 'Kappa Doppelt', 'https://www.amazon.de/dp/B0KKKKKKKK', 'Seitenadresse: B0LLLLLLLL'),
    beleg(10, 'Kappa Doppelt', 'https://www.amazon.de/dp/B0KKKKKKKK', 'Seitenadresse: B0LLLLLLLL'),
    // Adresse ohne Kennung: kein Prime-Beleg im Sinn des Werkzeugs.
    beleg(11, 'Lambda Ohne Kennung', 'https://www.amazon.de/gp/video/storefront', 'Seitenadresse: B0MMMMMMMM'),
  ].join('')
  const seiten = {
    B0AAAAAAAA: kopf('Seite A', 1, 2020),
    B0BBBBBBBB: kopf('Seite B', 2, 2021),
    B0CCCCCCCC: kopf('Seite C', undefined, 2019),
    B0DDDDDDDD: kopf('Seite D', 3, undefined),
    B0EEEEEEEE: 'FEHLER',
  }
  const a = lauf(yaml, seiten)
  pruefe('Lauf endet mit Exit 0', a.r.status === 0, [a.r.status, a.r.stderr])
  pruefe('Zählzeile: 2 geteilte Adressen, 3 Belege', a.zeilen[0] === '2 geteilte Adressen, 3 Belege.', a.zeilen[0])
  pruefe('Abrufe: je Adresse genau einer (A, B, C, D, E), in dieser Reihenfolge', JSON.stringify(a.aufrufe.map((x) => x.url.split('/').pop())) === JSON.stringify(['B0AAAAAAAA', 'B0BBBBBBBB', 'B0CCCCCCCC', 'B0DDDDDDDD', 'B0EEEEEEEE']), a.aufrufe)
  pruefe('Abruf geht an amazon.de/gp/video/detail mit deutscher Sprache', a.aufrufe.every((x) => x.url.startsWith('https://www.amazon.de/gp/video/detail/') && x.sprache === 'de-DE'), a.aufrufe)
  const ausgabe = a.zeilen.slice(2).join('\n')
  /** Zeilen „url“ und „seite“ eines Belegs: Kennung auf 26 Zeichen aufgefüllt, ein Leerzeichen, dann die Kopfzeile. */
  const url = (k, text) => `         url   ${k.padEnd(26)} ${text}`
  const seite = (k, text) => `         seite ${k.padEnd(26)} ${text}`
  const langerName = 'Gamma Serie mit einem sehr langen Namen, der über zweiundvierzig Zeichen geht'
  pruefe('Beleg 1: Titel mit Staffel und Jahr aus dem Block headerDetail (nicht der erste „title“)', ausgabe.includes(['     1 Alpha Serie', url('B0AAAAAAAA', 'Seite A · S1 · 2020'), seite('B0BBBBBBBB', 'Seite B · S2 · 2021')].join('\n')), a.zeilen)
  pruefe('Beleg 3: Titel auf 42 Zeichen gekürzt, fehlende Staffel „S?“, fehlendes Jahr „?“', ausgabe.includes([`     3 ${langerName.slice(0, 42)}`, url('B0CCCCCCCC', 'Seite C · S? · 2019'), seite('B0DDDDDDDD', 'Seite D · S3 · ?')].join('\n')), a.zeilen)
  pruefe('Beleg 4: Netzfehler gibt „kein Kopfblock“, der Cache liefert die gemeinsame Adresse noch einmal', ausgabe.includes(['     4 Delta Serie', url('B0CCCCCCCC', 'Seite C · S? · 2019'), seite('B0EEEEEEEE', '— kein Kopfblock —')].join('\n')), a.zeilen)
  pruefe('Nicht ausgewählte Belege (Einzeltitel, ohne Notiz, Netflix, doppelter Titel, ohne Kennung) tauchen nicht auf', !/Epsilon|Zeta|Eta |Theta|Iota|Kappa|Lambda/.test(r2s(a)), a.zeilen)
  pruefe('Beleg 2 (Seitenadresse gleich der Adresse) fehlt', !ausgabe.includes('Beta Serie'), a.zeilen)
  pruefe('kein Abbruchhinweis bei zwei leeren Seiten', !a.r.stdout.includes('Amazon sperrt'), a.r.stdout)

  // ---- Sperre: fünf Seiten in Folge ohne Kopfblock ----
  const sperr = [1, 2, 3, 4, 5, 6].map((n) => beleg(n, `Titel ${n}`, `https://www.amazon.de/dp/B0X${Math.ceil(n / 2)}XXXXXXX`.replace(/X+$/, (x) => x.padEnd(7, 'X')), `Seitenadresse: B0S${n}SSSSSSS`)).join('')
  const s = lauf(sperr, { B0S2SSSSSSS: 'FEHLER' })
  pruefe('Sperre: Lauf endet mit Exit 0', s.r.status === 0, [s.r.status, s.r.stderr])
  pruefe('Sperre: Zählzeile nennt 3 Adressen, 6 Belege', s.zeilen[0] === '3 geteilte Adressen, 6 Belege.', s.zeilen[0])
  pruefe('Sperre: Beleg 1 und 2 werden mit „kein Kopfblock“ gezeigt, Beleg 3 nicht mehr', s.r.stdout.includes('     1 Titel 1') && s.r.stdout.includes('     2 Titel 2') && !s.r.stdout.includes('     3 Titel 3'), s.zeilen)
  pruefe('Sperre: Hinweis auf Abbruch, der Rest bleibt offen', s.r.stdout.includes('⚠  Fünf Seiten in Folge ohne Kopfblock — Amazon sperrt. Abbruch, der Rest bleibt offen.'), s.zeilen)
  pruefe('Sperre: nach dem Abbruch kein weiterer Abruf (Adressen X1, X2 und vier Seiten, ohne Cache-Treffer)', s.aufrufe.length === 5, s.aufrufe.map((x) => x.url.split('/').pop()))

  // ---- Kopfblock vorhanden setzt den Zähler zurück: vier leere, eine gute, vier leere laufen durch ----
  const gemischt = [1, 2, 3, 4].map((n) => beleg(n, `Mix ${n}`, `https://www.amazon.de/dp/B0Y${Math.ceil(n / 2)}YYYYYYY`, `Seitenadresse: B0T${n}TTTTTTT`)).join('')
  const m = lauf(gemischt, { B0T2TTTTTTT: kopf('Gut', 1, 2022) })
  pruefe('Zähler: eine Seite mit Kopfblock setzt die Folge zurück, kein Abbruch bei vier Belegen', !m.r.stdout.includes('Amazon sperrt') && m.r.stdout.includes('     4 Mix 4'), m.zeilen)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

function r2s(l) {
  return l.zeilen.join('\n')
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('prime-geteilte-adressen: ok')
