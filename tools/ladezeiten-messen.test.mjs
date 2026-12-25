/**
 * Test für tools/ladezeiten-messen.mjs (Ladezeiten-Überwachung am Handy, Bericht und Urteil): Das Werkzeug läuft als Kopie samt seiner
 * Bausteine in einer Wegwerf-Wurzel gegen eine Fixture-Kalenderseite in `dist/` (headless, ohne Netz, ohne Server), mit `--drossel 1`.
 * Soll: ohne frisches `dist/` Exit 1 mit Hinweis; ein schneller Lauf = Exit 0, Tabelle mit den Grenzen (Median × 1,5 gerundet) und
 * Ergebnisdatei; ein Termin, der erst nach 1500 ms erscheint (Grenze 1344 ms), = Exit 1 und „ZU LANGSAM“ nur in dieser Zeile;
 * `--nur-messen` meldet dasselbe, endet aber mit Exit 0. Zuletzt mit Attrappe statt Messlauf: `--drossel`, `--ladungen` und `--n` kommen mit ihrem Wert
 * (bzw. der Vorgabe 4, 3, 5) beim Messlauf an; das hängt nicht am Tempo des Rechners. Ohne Playwright-Browser „übersprungen“ (browser-weiche).
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, readFileSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import { browserDa } from './browser-weiche.mjs'
import { ersterGelungener } from './zeit-wiederholung.mjs'
import { langsameNamen, nurDieseLangsam } from './leistung-messen-urteil.mjs'
import { kalenderSeite, kopiere, laufe, raeumeAuf, schreibe, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'

if (!browserDa('ladezeiten-messen.test', chromium)) process.exit()

const GRENZEN = { 'Kalender sichtbar': '1344', 'Woche → Monat': '126', 'Monat → Woche': '204', 'Woche vor': '135', 'Woche zurück': '204', 'Filter auf': '152', 'Filter zu': '–', 'Panel auf': '191', 'Panel zu': '–' }

/** Zeilen der Tabelle: Name → { median, grenze, min, max, langsam }. */
function tabelle(aus) {
  const karte = {}
  for (const z of aus.split('\n')) {
    const m = /^(\S.*?)\s+(\d+)\s+(\d+|–)\s+(\d+)–(\d+)( {2}ZU LANGSAM)?$/.exec(z)
    if (m && m[1] in GRENZEN) karte[m[1]] = { median: Number(m[2]), grenze: m[3], min: Number(m[4]), max: Number(m[5]), langsam: Boolean(m[6]) }
  }
  return karte
}

const wurzel = wegwerfWurzel('ladezeiten-messen-test')
try {
  const BAUSTEINE = ['ladezeiten-messen', 'dist-frisch', 'tempo-kern', 'ladezeiten-lauf', 'ladezeiten-grenzen', 'ladezeiten-ausgabe']
  for (const b of BAUSTEINE) kopiere(wurzel, `tools/${b}.mjs`)
  const skript = join(wurzel, 'tools/ladezeiten-messen.mjs')
  const ARGS = ['--drossel', '1', '--ladungen', '1', '--n', '1']
  const lauf = (extra = []) => laufe(skript, [...ARGS, ...extra], { cwd: wurzel, env: { GITHUB_STEP_SUMMARY: '', GITHUB_SHA: '' } })

  // Ohne dist/: Hinweis, Exit 1, keine Messung.
  const ohne = lauf()
  assert.equal(ohne.code, 1, ohne.aus)
  assert.equal(ohne.stderr.trim(), 'dist/ fehlt. Zuerst bauen: `npm run build`.')
  assert.equal(ohne.stdout, '')

  // `--bauen` ruft `npm run build:schlank` in der Wurzel (Attrappe schreibt eine Marke); ohne dist/ danach derselbe Hinweis.
  schreibe(wurzel, 'package.json', JSON.stringify({ name: 'kulisse', private: true, scripts: { 'build:schlank': 'node gebaut.cjs' } }))
  schreibe(wurzel, 'gebaut.cjs', "require('node:fs').writeFileSync('gebaut.txt', 'ja')")
  const gebaut = lauf(['--bauen'])
  assert.equal(readFileSync(join(wurzel, 'gebaut.txt'), 'utf8'), 'ja')
  assert.equal(gebaut.code, 1, gebaut.aus)
  assert.ok(gebaut.stderr.includes('dist/ fehlt'), gebaut.aus)

  // Scheitert der Bau, endet das Werkzeug mit Exit 1 und der Fehlermeldung (kein stiller Abbruch).
  schreibe(wurzel, 'package.json', JSON.stringify({ name: 'kulisse', private: true, scripts: { 'build:schlank': 'node scheitert.cjs' } }))
  schreibe(wurzel, 'scheitert.cjs', 'process.exit(3)')
  const scheitert = lauf(['--bauen'])
  assert.equal(scheitert.code, 1, scheitert.aus)
  assert.ok(scheitert.stderr.includes('Command failed'), scheitert.aus)

  // dist/ älter als web/src: Hinweis, Exit 1.
  // Feste Rechenarbeit (4,5e7 Schritte, gemessen ~0,5 s), mit `--drossel 1` unter der Grenze.
  const SCHNELL = { arbeit: 4.5e7 }
  schreibe(wurzel, 'dist/index.html', kalenderSeite(SCHNELL))
  schreibe(wurzel, 'web/src/a.txt', 'neuer')
  utimesSync(join(wurzel, 'dist/index.html'), new Date('2026-01-01T00:00:00Z'), new Date('2026-01-01T00:00:00Z'))
  const alt = lauf()
  assert.equal(alt.code, 1, alt.aus)
  assert.ok(alt.stderr.includes('dist/ ist älter als web/src'), alt.aus)
  assert.equal(alt.stdout, '')

  // Schneller Lauf: Exit 0, alle neun Zeilen mit ihrer Grenze, keine „ZU LANGSAM“, Ergebnisdatei.
  utimesSync(join(wurzel, 'dist/index.html'), new Date('2026-12-31T00:00:00Z'), new Date('2026-12-31T00:00:00Z'))
  const ausgabe = join(wurzel, 'erg/messung.json')
  // Zeitgrenze, Einzelmessung: auf einem ausgelasteten CI-Rechner lag „Kalender sichtbar“ einmal bei 1360 ms gegen 1344 ms (Lauf 48857487247,
  // PR 6562), bei 1613 ms im Nachlauf 48878227070. Last verlängert nur: bis zu dreimal messen, der erste Lauf unter den Grenzen genügt;
  // eine echte Verlangsamung reißt sie in jedem Versuch (Fall unten).
  const gutLaeufe = ersterGelungener(() => lauf(['--ausgabe', ausgabe]), (l) => l.code === 0)
  const gut = gutLaeufe.ergebnis
  assert.equal(gut.code, 0, `${gutLaeufe.alle.length} Versuche, letzter: ${gut.aus}`)
  assert.ok(gut.stdout.startsWith('Messgröße'), gut.stdout)
  assert.ok(gut.stdout.split('\n')[0].includes('Median') && gut.stdout.split('\n')[0].includes('Grenze') && gut.stdout.split('\n')[0].includes('min–max (ms)'))
  const zeilen = tabelle(gut.stdout)
  assert.deepEqual(Object.keys(zeilen), Object.keys(GRENZEN))
  for (const [name, z] of Object.entries(zeilen)) {
    assert.equal(z.grenze, GRENZEN[name], name)
    assert.equal(z.langsam, false, `${name}: ${JSON.stringify(z)}`)
    assert.ok(z.min <= z.median && z.median <= z.max, name)
  }
  assert.match(gut.stdout, /Laufzeit \d+ s · Grenzen vom 12\.10\.2026 \(Median × 1,5\)\n$/)
  assert.ok(existsSync(ausgabe), 'Ergebnisdatei fehlt')
  const stand = JSON.parse(readFileSync(ausgabe, 'utf8'))
  assert.equal(stand.nurMessen, false)
  assert.deepEqual(stand.messgroessen.map((z) => z.name), Object.keys(GRENZEN))
  assert.ok(stand.messgroessen.every((z) => z.werte.length === 1), 'ein Wert je Messgröße (--ladungen 1 --n 1)')

  // Termin erst nach 1500 ms: nur „Kalender sichtbar“ reißt die Grenze, Exit 1.
  schreibe(wurzel, 'dist/index.html', kalenderSeite({ verzoegerungMs: 1500 }))
  utimesSync(join(wurzel, 'dist/index.html'), new Date('2026-12-31T00:00:00Z'), new Date('2026-12-31T00:00:00Z'))
  // Auch hier kann Last eine andere Zeile über ihre Grenze schieben; erwartet wird der Lauf, in dem es allein „Kalender sichtbar“ ist.
  const nurSichtbar = (l) => nurDieseLangsam(l, tabelle(l.stdout), 1, 'Kalender sichtbar')
  const langsam = ersterGelungener(() => lauf(), nurSichtbar).ergebnis
  assert.equal(langsam.code, 1, langsam.aus)
  const lz = tabelle(langsam.stdout)
  assert.deepEqual(langsameNamen(lz), ['Kalender sichtbar'])
  assert.ok(lz['Kalender sichtbar'].median >= 1500, JSON.stringify(lz['Kalender sichtbar']))

  // Dasselbe mit `--nur-messen`: Bericht gleich, Exit 0, Vermerk in der Ergebnisdatei.
  // Auch dieser Lauf war eine Einzelmessung (Last kann eine zweite Zeile über ihre Grenze schieben, Lehre N-251): gleiches Gelingen-Prädikat
  // wie oben, nur mit Exit 0; die Zusicherungen bleiben unverändert und werden nur rot, wenn kein Versuch passt.
  const nurGelungen = (l) => nurDieseLangsam(l, tabelle(l.stdout), 0, 'Kalender sichtbar')
  const nur = ersterGelungener(() => lauf(['--nur-messen', '--ausgabe', ausgabe]), nurGelungen).ergebnis
  assert.equal(nur.code, 0, nur.aus)
  assert.deepEqual(langsameNamen(tabelle(nur.stdout)), ['Kalender sichtbar'])
  assert.equal(JSON.parse(readFileSync(ausgabe, 'utf8')).nurMessen, true)

  // Welche Werte den Messlauf erreichen (die Drosselung selbst belegt ladezeiten-lauf.test.mjs). Ein schneller Rechner bliebe auch
  // vierfach gedrosselt unter den Grenzen (Lauf 51705232970), deshalb kein Zeitvergleich. Attrappe ersetzt den Baustein, also zuletzt.
  schreibe(wurzel, 'tools/ladezeiten-lauf.mjs', `import { writeFileSync } from 'node:fs'
export async function messlauf({ dist, ...werte }) {
  writeFileSync(new URL('../aufruf.json', import.meta.url), JSON.stringify(werte))
  return new Map()
}
`)
  const aufruf = (args) => {
    const l = laufe(skript, ['--nur-messen', ...args], { cwd: wurzel, env: { GITHUB_STEP_SUMMARY: '', GITHUB_SHA: '' } })
    assert.equal(l.code, 0, l.aus)
    return JSON.parse(readFileSync(join(wurzel, 'aufruf.json'), 'utf8'))
  }
  assert.deepEqual(aufruf([]), { drossel: 4, ladungen: 3, wiederholungen: 5 })
  assert.deepEqual(aufruf(['--drossel', '1', '--ladungen', '1', '--n', '2']), { drossel: 1, ladungen: 1, wiederholungen: 2 })
  assert.deepEqual(aufruf(['--drossel', '6', '--ladungen', '2', '--n', '7']), { drossel: 6, ladungen: 2, wiederholungen: 7 })
} finally {
  raeumeAuf(wurzel)
}
console.log('ladezeiten-messen.test: ok')
