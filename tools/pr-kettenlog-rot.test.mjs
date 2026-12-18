/** Tests für tools/pr-kettenlog-rot.mjs (N-180): als rot zählt nur, was der Sammelwächter so nennt, nie eine ✖-Zeile einer Datei mit Exit 0. */
import { baueDateien } from './pr-kettenlog.mjs'
import { roteDateien, rotEintraege, rotKopfzeilen } from './pr-kettenlog-rot.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}

// Fixture nach dem Muster aus PR 6582/6578: zwei bestandene Dateien mit erwarteten ✖-Zeilen (Exit 0), eine rote Datei (Exit 1).
const LOG_LOGIK = [
  '[check:logic 1/3] tools/negativ-a.test.mjs',
  '  ✖ Kennung doppelt unter den Einstiegen',
  '  ✓ Negativfall erkannt',
  '[check:logic 2/3] tools/negativ-b.test.mjs',
  '  ✖ Shop-Wege: 1 Titel tragen noch einen Weg der Handliste: 137612',
  '  ✖ Handliste data/shop-wege-falsches-ziel.yaml ist leer',
  '[check:logic 3/3] tools/echt-rot.test.mjs',
  '--- tools/echt-rot.test.mjs (Exit 1), letzte Zeilen:',
  '    ✖ echter Fehler',
  'check:logic: tools/echt-rot.test.mjs ist rot (2 von 3 Prüfungen grün gelaufen).',
  'Weitere Fehler dahinter bleiben verdeckt.',
]
const LOG_TESTS = [
  '  ✖ erwarteter Negativfall im grünen Test',
  'tests-alle: tools/zwei.test.mjs ist rot.',
]
const LOG_ALLE = [
  '--- tools/eins.test.mjs (Exit 2), letzte Zeilen:',
  '--- tools/eins.test.mjs (Exit 2), letzte Zeilen:',
  'check:logic: 2 von 5 Prüfungen rot:',
  '  - tools/eins.test.mjs',
]
const LOG_GRUEN = ['  ✖ Kennung doppelt unter den Einstiegen', 'check:logic: 5 von 5 Prüfungen grün.']

const gleich = (name, ist, soll) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

gleich('Datei mit ✖ und Exit 0 zählt nicht, Datei mit Exit 1 und die Schlusszeile zählen',
  rotEintraege(LOG_LOGIK), ['tools/echt-rot.test.mjs (Exit 1)', 'check:logic: tools/echt-rot.test.mjs ist rot (2 von 3 Prüfungen grün gelaufen).'])
gleich('tests-alle-Schlusszeile zählt, die ✖-Zeile davor nicht', rotEintraege(LOG_TESTS), ['tests-alle: tools/zwei.test.mjs ist rot.'])
gleich('Exit 2, Doppelung entfällt, „N von M Prüfungen rot“ zählt, Listenzeile „  - datei“ nicht',
  rotEintraege(LOG_ALLE), ['tools/eins.test.mjs (Exit 2)', 'check:logic: 2 von 5 Prüfungen rot:'])
gleich('nur ✖-Zeilen und grüne Schlusszeile: nichts rot', rotEintraege(LOG_GRUEN), [])
gleich('„(Exit 0)“ in der Datei-Zeile zählt nicht', rotEintraege(['--- tools/x.mjs (Exit 0), letzte Zeilen:']), [])
gleich('fremde Zeile mit „ist rot“ ohne Wächter-Präfix zählt nicht', rotEintraege(['Der Himmel ist rot.', 'meinwaechter: a ist rot.']), [])

const sauber = (t) => t
const jobs = [
  { name: 'Kette – Logik', status: 'completed', log: LOG_LOGIK.join('\n') },
  { name: 'Kette – Tests', status: 'completed', log: LOG_TESTS.join('\n') },
  { name: 'Kette – Grün', status: 'completed', log: LOG_GRUEN.join('\n') },
  { name: 'Kette – Offen', status: 'in_progress', log: LOG_ALLE.join('\n') },
]
const zeilenVon = (j) => String(j.log).split('\n')
const kopf = rotKopfzeilen(jobs, zeilenVon, sauber)
pruefe('Kopfzeilen: je roter Job eine Zeile, grüner und offener Job ohne', kopf.filter((z) => z.startsWith('Rot (Exit≠0) im Job')).length === 2
  && kopf[0].includes('„Kette – Logik“') && kopf[1].includes('„Kette – Tests“'), kopf)
pruefe('Kopfzeilen: erwarteter Negativfall (Kennung doppelt) steht nirgends als rot', !kopf.some((z) => z.includes('Kennung doppelt') || z.includes('137612')), kopf)
pruefe('Kopfzeilen: Regel steht dabei', kopf.at(-1).includes('Exit 0') && kopf.at(-1).includes('erwartete Negativfälle'), kopf)
const keine = rotKopfzeilen([jobs[2]], zeilenVon, sauber)
pruefe('ohne Treffer: eine Zeile „keine …“ mit der Regel', keine.length === 1 && keine[0].startsWith('Rot (Exit≠0): keine'), keine)

// Verdrahtung über den echten Aufrufer: kettenlog.txt trägt die Zeile, mit Lauf und ohne Lauf.
const lauf = { id: 9, status: 'completed', conclusion: 'failure' }
const text = baueDateien({ kopf: 'a'.repeat(40), lauf, jobs: jobs.slice(0, 2) }).uebersicht
pruefe('baueDateien: Übersicht nennt die rote Datei und liegt vor den Job-Abschnitten', text.includes('Rot (Exit≠0) im Job „Kette – Logik“: tools/echt-rot.test.mjs (Exit 1)')
  && text.indexOf('Rot (Exit≠0)') < text.indexOf('=== Kette – Logik'), text.split('\n').slice(0, 12))
pruefe('baueDateien: Zeilen 1 bis 3 bleiben HINWEIS und Lauf-Satz (kettenOffen liest sie)', text.split('\n')[1].startsWith('Lauf 9 der PR-Prüfkette'), text.split('\n').slice(0, 3))
const ohneLauf = baueDateien({ kopf: 'a'.repeat(40), lauf: null, jobs: [] }).uebersicht
pruefe('baueDateien: ohne Lauf keine Rot-Zeile', !ohneLauf.includes('Rot (Exit≠0)'), ohneLauf)

// roteDateien (N-439, Zug-Halt 17.12.2026): nur die Dateinamen derselben Formen, für Halt-Text und Fahrt-Log (tools/zug.mjs rotePruefungen).
gleich('roteDateien: Datei mit Exit 1, nicht die mit ✖ und Exit 0; Schlusszeile derselben Datei einmal', roteDateien(LOG_LOGIK), ['tools/echt-rot.test.mjs'])
gleich('roteDateien: tests-alle „<datei> ist rot.“ ohne Exit-Block', roteDateien(LOG_TESTS), ['tools/zwei.test.mjs'])
gleich('roteDateien: zwei Exit-Blöcke vor der Schlusszeile, die die erste nennt', roteDateien(['--- tools/a.test.mjs (Exit 1), letzte Zeilen:', '--- pipeline/check-b.ts (Exit 3), letzte Zeilen:', 'check:logic-2: tools/a.test.mjs ist rot (5 von 7 Prüfungen grün gelaufen).']),
  ['tools/a.test.mjs', 'pipeline/check-b.ts'])
const LISTE = ['tests-alle: 2 von 646 Tests rot:', '  - tools/eins.test.mjs', '  - tools/zwei.test.mjs', 'danach', '  - tools/fremd.test.mjs']
gleich('roteDateien: --alle-Liste „N von M Tests rot:“ mit „  - datei“, endet an der ersten anderen Zeile', roteDateien(LISTE), ['tools/eins.test.mjs', 'tools/zwei.test.mjs'])
gleich('roteDateien: „  - datei“ ohne Kopfzeile davor zählt nicht', roteDateien(['  - tools/fremd.test.mjs', 'check:logic: 5 von 5 Prüfungen grün.', '  - tools/auch-fremd.test.mjs']), [])
gleich('roteDateien: Exit 0, fremdes „ist rot“, nur ✖ → nichts', roteDateien([...LOG_GRUEN, '--- tools/x.mjs (Exit 0), letzte Zeilen:', 'meinwaechter: tools/y.mjs ist rot.']), [])

if (fehler.length) {
  console.error(`pr-kettenlog-rot.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('pr-kettenlog-rot.test: grün')
