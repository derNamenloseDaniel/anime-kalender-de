/**
 * Tests für tools/mutantenname-korrigieren.mjs (`node tools/mutantenname-zeile.mjs --korrigieren`, N-563, 18.12.2026): Die Zahl in `datei:zeile` eines Mutantennamens wird auf die
 * Ankerzeile gesetzt; der Rest des Namens und der Datei bleibt byte-gleich. Fixtures mit zwei Gliedern je Rolle (falsch / richtig / andere Datei / Bereich / anderswo genannt / Schreibweise).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { git } from './ratsche-basis.mjs'
import { abweichendeNamen, main } from './mutantenname-zeile.mjs'
import { fundorteJeName, korrigierbareNamen, korrigiereListen, schreibeNamen, suchmuster } from './mutantenname-korrigieren.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const anker = (datei, zeile) => `{ "datei": "${datei}", "suche": "x", "ersetze": "Q", "zeile": ${zeile} }`
const flach = (name, datei, zeile, sp = ' ') => `{ "name":${sp}"${name}", "datei": "${datei}", "suche": "x", "ersetze": "Q", "zeile": ${zeile} }`
const mit = (name, ...aenderungen) => `{ "name": "${name}", "aenderungen": [${aenderungen.join(', ')}] }`
const liste = (...zeilen) => `[\n${zeilen.map((z) => ` ${z}`).join(',\n')}\n]\n`
const korr = (text) => schreibeNamen(text, korrigierbareNamen(text))

// Name falsch: korrigiert (zwei Mutanten, beide Formate), Rest des Textes byte-gleich.
const falsch = liste(flach('q.mjs:25 Bedingung gedreht', 'tools/q.mjs', 31), mit('q.mjs:7 Aufruf entfernt', anker('tools/q.mjs', 6)))
const falschNeu = liste(flach('q.mjs:31 Bedingung gedreht', 'tools/q.mjs', 31), mit('q.mjs:6 Aufruf entfernt', anker('tools/q.mjs', 6)))
pruefe('Name falsch (flach und aenderungen): Zahl auf die Ankerzeile, sonst byte-gleich', korr(falsch) === falschNeu)
pruefe('danach meldet abweichendeNamen nichts mehr', abweichendeNamen(korr(falsch)).length === 0 && abweichendeNamen(falsch).length === 2)
// Name richtig: unberührt.
const richtig = liste(flach('q.mjs:31 a', 'tools/q.mjs', 31), mit('q.mjs:6 b', anker('tools/q.mjs', 6)))
pruefe('Name richtig (zwei Mutanten): unberührt, keine Änderung gemeldet', korr(richtig) === richtig && korrigierbareNamen(richtig).length === 0)
// Name mit anderer Datei: unberührt.
const andere = liste(flach('anders.ts:25 a', 'tools/q.mjs', 31), mit('test.mjs:7 b', anker('tools/q.mjs', 6)))
pruefe('Name nennt andere Datei als die Anker (zwei Mutanten): unberührt', korr(andere) === andere)
const ohne = liste(flach('Bedingung gedreht', 'tools/q.mjs', 31), flach('Aufruf in q.mjs: entfernt', 'tools/q.mjs', 6))
pruefe('Name ohne datei:zeile (zwei Mutanten): unberührt', korr(ohne) === ohne)
// Bereich: Spanne der Anker.
const bereich = liste(mit('q.mjs:10-20 Block', anker('tools/q.mjs', 30), anker('tools/q.mjs', 34)), mit('q.mjs:1-3 Rumpf', anker('tools/q.mjs', 9), anker('tools/q.mjs', 12)))
const bereichNeu = liste(mit('q.mjs:30-34 Block', anker('tools/q.mjs', 30), anker('tools/q.mjs', 34)), mit('q.mjs:9-12 Rumpf', anker('tools/q.mjs', 9), anker('tools/q.mjs', 12)))
pruefe('Bereich: von-bis wird die Spanne der Anker (zwei Mutanten)', korr(bereich) === bereichNeu)
const einzeln = liste(mit('q.mjs:10-20 Block', anker('tools/q.mjs', 30)), mit('q.mjs:4 Aufruf', anker('tools/q.mjs', 12), anker('tools/q.mjs', 8)))
pruefe('ein Anker im Bereich-Namen: einzelne Zahl; mehrere Anker bei Einzelzahl: kleinste Zeile', korr(einzeln) === liste(mit('q.mjs:30 Block', anker('tools/q.mjs', 30)), mit('q.mjs:8 Aufruf', anker('tools/q.mjs', 12), anker('tools/q.mjs', 8))))
const trifft = liste(mit('q.mjs:10-20 Block', anker('tools/q.mjs', 15), anker('tools/q.mjs', 40)), mit('q.mjs:8 Aufruf', anker('tools/q.mjs', 3), anker('tools/q.mjs', 8)))
pruefe('ein Anker trifft den Namen (zwei Mutanten): unberührt', korr(trifft) === trifft)
// Zwei Nennungen in einem Namen: nur die falsche, nur mit ihrer Datei.
const zwei = liste(mit('q.mjs:10 und r.mjs:20 Paar', anker('tools/q.mjs', 10), anker('tools/r.mjs', 22)), mit('q.mjs:1 und r.mjs:2 Paar', anker('tools/q.mjs', 5), anker('tools/r.mjs', 2)))
pruefe('zwei Nennungen: nur die falsche wird geändert, andere Datei bleibt (zwei Mutanten)', korr(zwei) === liste(mit('q.mjs:10 und r.mjs:22 Paar', anker('tools/q.mjs', 10), anker('tools/r.mjs', 22)), mit('q.mjs:5 und r.mjs:2 Paar', anker('tools/q.mjs', 5), anker('tools/r.mjs', 2))))
// Beide JSON-Schreibweisen von "name": (N-556).
const schreib = liste(flach('q.mjs:25 a', 'tools/q.mjs', 31, ''), flach('q.mjs:25 a', 'tools/q.mjs', 31, '   '))
pruefe('"name":"…" ohne und mit mehreren Leerzeichen: beide korrigiert, Leerraum bleibt', korr(schreib) === liste(flach('q.mjs:31 a', 'tools/q.mjs', 31, ''), flach('q.mjs:31 a', 'tools/q.mjs', 31, '   ')))
pruefe('Paar-Liste und Kontrollmutant (zwei Fälle): nichts zu tun', korrigierbareNamen('[["a","b"],["c","d"]]').length === 0 && korrigierbareNamen('[{ "name": "Kontrolle q.mjs:3", "aenderungen": [] }]').length === 0)
// Anker ohne zeile und Anker ohne Namensträger (zwei Fälle): nie gezählt, nie NaN im Namen.
const ohneZeile = liste(mit('q.mjs:7 a', anker('tools/q.mjs', 9), '{ "datei": "tools/q.mjs", "suche": "x", "ersetze": "Q" }'), mit('q.mjs:3 b', '{ "datei": "tools/q.mjs", "suche": "x", "ersetze": "Q" }', anker('tools/q.mjs', 5)))
pruefe('Anker ohne zeile (zwei Mutanten): wird ignoriert, Name bekommt die Zeile des anderen Ankers', korr(ohneZeile) === liste(mit('q.mjs:9 a', anker('tools/q.mjs', 9), '{ "datei": "tools/q.mjs", "suche": "x", "ersetze": "Q" }'), mit('q.mjs:5 b', '{ "datei": "tools/q.mjs", "suche": "x", "ersetze": "Q" }', anker('tools/q.mjs', 5))))
const unbenannt = liste(anker('tools/q.mjs', 9), anker('tools/q.mjs', 5))
pruefe('Anker ohne Mutantennamen (zwei Anker): unberührt, kein Wurf', korr(unbenannt) === unbenannt)
const fund = korrigierbareNamen(falsch)
pruefe('Fund nennt alten und neuen Namen', fund.length === 2 && fund[0].name === 'q.mjs:25 Bedingung gedreht' && fund[0].neu === 'q.mjs:31 Bedingung gedreht' && fund[1].neu === 'q.mjs:6 Aufruf entfernt')

// Namen „Regel:Zeile“ (N-574): nur mit Ankern in tools/daten-detektiv/regeln-*.ts; Kennung bleibt, Bereich wird die Spanne.
const RA = 'tools/daten-detektiv/regeln-a.ts'
const RB = 'tools/daten-detektiv/regeln-b.ts'
const regelFalsch = liste(mit('DD-15:88 Grenze > 1 -> > 0', anker(RA, 56)), flach('DD-08:75 Fixture Ort', RB, 43))
pruefe('Regel:Zeile falsch (zwei Mutanten, beide Formate): Zahl auf die Ankerzeile, Kennung und Rest bleiben', korr(regelFalsch) === liste(mit('DD-15:56 Grenze > 1 -> > 0', anker(RA, 56)), flach('DD-08:43 Fixture Ort', RB, 43)))
const regelRichtig = liste(mit('DD-15:56 a', anker(RA, 56)), flach('DD-08:43 b', RB, 43))
pruefe('Regel:Zeile richtig (zwei Mutanten): unberührt', korr(regelRichtig) === regelRichtig)
const regelBereich = liste(mit('DD-25:10-20 Block', anker(RA, 30), anker(RA, 34)), mit('DD-25:15-20 Block', anker(RA, 18), anker(RA, 40)))
pruefe('Regel:Zeile mit Bereich: falscher wird die Spanne (30-34), treffender (18 im Bereich) bleibt', korr(regelBereich) === liste(mit('DD-25:30-34 Block', anker(RA, 30), anker(RA, 34)), mit('DD-25:15-20 Block', anker(RA, 18), anker(RA, 40))))
const regelFremd = liste(mit('DD-15:88 a', anker('tools/q.mjs', 56)), flach('DD-08:75 b', 'tools/daten-detektiv/wache-a.ts', 43))
pruefe('Regel:Zeile bei Ankern außerhalb von regeln-*.ts (zwei Mutanten): unberührt', korr(regelFremd) === regelFremd)
const regelMix = liste(mit('DD-15:88 Regel und q.mjs:9 Werkzeug', anker(RA, 56), anker('tools/q.mjs', 12)))
pruefe('Regel:Zeile und datei:zeile in einem Namen: jede Nennung folgt dem Anker ihrer Art', korr(regelMix) === liste(mit('DD-15:56 Regel und q.mjs:12 Werkzeug', anker(RA, 56), anker('tools/q.mjs', 12))))
pruefe('Regel:Zeile: abweichendeNamen von mutantenname-zeile meldet danach weiter nichts, Fund nennt alten Namen', korrigierbareNamen(regelFalsch)[0].name === 'DD-15:88 Grenze > 1 -> > 0' && korrigierbareNamen(korr(regelFalsch)).length === 0)
const regelGrenzen = liste(mit('DD-25:56-60 Rand unten', anker(RA, 56), anker(RA, 80)), mit('DD-25:50-56 Rand oben', anker(RA, 56), anker(RA, 80)))
pruefe('Regel:Zeile: Anker genau auf der Bereichsgrenze (zwei Mutanten): unberührt', korr(regelGrenzen) === regelGrenzen)
const regelKlein = liste(mit('DD-15:4 Aufruf', anker(RA, 12), anker(RA, 8)), mit('DD-25:10-20 Block', anker(RA, 30)), mit('DD-25:10–20 Block', anker(RA, 30), anker(RA, 34)))
pruefe('Regel:Zeile: kleinste Ankerzeile; ein Anker im Bereich-Namen: einzelne Zahl; Gedankenstrich bleibt', korr(regelKlein) === liste(mit('DD-15:8 Aufruf', anker(RA, 12), anker(RA, 8)), mit('DD-25:30 Block', anker(RA, 30)), mit('DD-25:30–34 Block', anker(RA, 30), anker(RA, 34))))

// Wegwerf-Repo mit echtem git: Listen, Fremdnennung, Hauptlauf über main().
const wurzelOrdner = mkdtempSync(join(tmpdir(), 'namen-korr-'))
const gitT = (args, cwd) => git(['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], cwd)
const lies = (w, n) => readFileSync(join(w, 'tools', 'mutationen', n), 'utf8')
const aufnehmen = (w, dateien) => {
  mkdirSync(join(w, 'tools', 'mutationen'), { recursive: true })
  for (const [n, t] of Object.entries(dateien)) writeFileSync(join(w, n), t)
  gitT(['add', '.'], w)
  gitT(['commit', '-q', '-m', 'x'], w)
}
/** `main` mit gefangener Ausgabe: `{ code, aus, fehl }`. */
function lauf(wurzel, argv) {
  const [alt, altFehl, aus, fehl] = [console.log, console.error, [], []]
  console.log = (z) => aus.push(String(z))
  console.error = (z) => fehl.push(String(z))
  try {
    return { code: main(argv, wurzel), aus, fehl }
  } finally {
    console.log = alt
    console.error = altFehl
  }
}
try {
  const w = join(wurzelOrdner, 'w')
  mkdirSync(w)
  git(['init', '-q', '-b', 'main'], w)
  const a = liste(flach('q.mjs:25 a', 'tools/q.mjs', 31), flach('q.mjs:26 b', 'tools/q.mjs', 40), flach('q.mjs:2 gut', 'tools/q.mjs', 2))
  const b = liste(mit('r.mjs:5 c', anker('tools/r.mjs', 9)), mit('r.mjs:6 d', anker('tools/r.mjs', 12)))
  const c = liste(flach('s.mjs:1 e', 'tools/s.mjs', 4), flach('s.mjs:1 gut', 'tools/s.mjs', 1))
  aufnehmen(w, { 'tools/mutationen/a.json': a, 'tools/mutationen/b.json': b, 'tools/mutationen/c.json': c, 'tools/mutantenname-zeile-grenze.json': '{"a.json":2,"b.json":2,"c.json":1}', 'doku.txt': 'Der Name „q.mjs:26 b“ steht im Wissen.\n' })
  const r = korrigiereListen(w, ['tools/mutationen/a.json', 'tools/mutationen/b.json', 'tools/mutationen/c.json'])
  pruefe('Fremdnennung (ein Name in doku.txt, einer frei): „q.mjs:26 b“ übersprungen, „q.mjs:25 a“ geändert', r.find((x) => x.liste === 'a.json').geaendert === 1 && r.find((x) => x.liste === 'a.json').uebersprungen[0].name === 'q.mjs:26 b' && r.find((x) => x.liste === 'a.json').uebersprungen[0].orte.join() === 'doku.txt')
  pruefe('b.json: beide Namen korrigiert, keine Übersprungenen', r.find((x) => x.liste === 'b.json').geaendert === 2 && r.find((x) => x.liste === 'b.json').uebersprungen.length === 0)
  const ergA = lies(w, 'a.json')
  pruefe('a.json auf der Platte: nur der nicht fremd genannte Name geändert', ergA === liste(flach('q.mjs:31 a', 'tools/q.mjs', 31), flach('q.mjs:26 b', 'tools/q.mjs', 40), flach('q.mjs:2 gut', 'tools/q.mjs', 2)))
  pruefe('c.json: ein falscher Name, korrigiert; der richtige unberührt', lies(w, 'c.json') === liste(flach('s.mjs:4 e', 'tools/s.mjs', 4), flach('s.mjs:1 gut', 'tools/s.mjs', 1)))
  // Der alte Name steht in einer zweiten Liste: übersprungen, auch dort nicht geändert.
  gitT(['checkout', '-q', '--', '.'], w)
  aufnehmen(w, { 'tools/mutationen/d.json': liste(flach('s.mjs:1 e', 'tools/s.mjs', 3), flach('q.mjs:25 a', 'tools/q.mjs', 1)), 'doku2.txt': 'Auch hier: q.mjs:26 b\n' })
  const r2 = korrigiereListen(w, ['tools/mutationen/c.json'])
  pruefe('alter Name steht in einer anderen Liste (d.json): übersprungen mit neuem Namen, c.json unverändert', r2[0].geaendert === 0 && r2[0].uebersprungen.length === 1 && r2[0].uebersprungen[0].orte.join() === 'tools/mutationen/d.json' && r2[0].uebersprungen[0].neu === 's.mjs:4 e' && lies(w, 'c.json') === c)
  const geschrieben = []
  korrigiereListen(w, ['tools/mutationen/b.json', 'tools/mutationen/c.json'], (pfad) => geschrieben.push(pfad))
  pruefe('Schreiber wird nur für Listen mit Änderung gerufen (b.json ja, c.json nein)', geschrieben.join() === 'tools/mutationen/b.json' && lies(w, 'b.json') === b)
  // Hauptlauf: ohne Argument alle Listen, mit Argument nur diese; Exit 0; Grenzdatei unberührt, Hinweis auf --festschreiben.
  const grenzeVorher = readFileSync(join(w, 'tools', 'mutantenname-zeile-grenze.json'), 'utf8')
  const nur = lauf(w, ['--korrigieren', 'b.json'])
  pruefe('--korrigieren b.json: Exit 0, nur b.json geändert (a.json, c.json bleiben)', nur.code === 0 && lies(w, 'b.json').includes('r.mjs:9 c') && lies(w, 'a.json') === a && lies(w, 'c.json') === c)
  pruefe('Ausgabe nennt je Liste geändert/übersprungen und --festschreiben', nur.aus.some((z) => z.includes('b.json') && z.includes('2 geändert')) && nur.aus.some((z) => z.includes('--festschreiben')))
  pruefe('Zusammenfassung nach --korrigieren b.json: 2 Namen in 1 Liste, 0 übersprungen', nur.aus.some((z) => z.startsWith('Korrigiert: 2 Namen in 1 Listen, übersprungen 0.')) && nur.aus.includes('b.json: 2 geändert, 0 übersprungen'))
  const alle = lauf(w, ['--korrigieren'])
  pruefe('Ausgabe je Liste: Zahlen und Fundorte der übersprungenen Namen (a.json, d.json), Summe', alle.aus.includes('a.json: 0 geändert, 2 übersprungen') && alle.aus.includes('d.json: 0 geändert, 2 übersprungen') && alle.aus.some((z) => z.includes('„q.mjs:26 b“') && z.includes('steht auch in: doku.txt, doku2.txt')) && alle.aus.some((z) => z.startsWith('Korrigiert: 0 Namen in 0 Listen, übersprungen 5.')))
  pruefe('--korrigieren ohne Liste: alle Listen (je eine Zeile), Exit 0; Grenzdatei nicht selbst gesenkt', alle.code === 0 && ['a.json', 'b.json', 'c.json', 'd.json'].every((l) => alle.aus.some((z) => z.startsWith(l))) && readFileSync(join(w, 'tools', 'mutantenname-zeile-grenze.json'), 'utf8') === grenzeVorher)
  const vorZweitem = lies(w, 'b.json')
  pruefe('zweiter Lauf: nichts mehr zu ändern (idempotent), Exit 0', lauf(w, ['--korrigieren', 'b.json']).code === 0 && lies(w, 'b.json') === vorZweitem)
  pruefe('Pfad statt Dateiname als Listenargument (zwei Listen): beide bekannt, Exit 0', lauf(w, ['--korrigieren', 'tools/mutationen/b.json', 'tools/mutationen/c.json']).code === 0)
  const unbekannt = lauf(w, ['--korrigieren', 'gibtsnicht.json'])
  pruefe('unbekannte Liste: Meldung, Exit 1', unbekannt.code === 1 && unbekannt.fehl.some((z) => z.includes('gibtsnicht.json') && z.includes('keine Liste in tools/mutationen')))
  // Namen mit Anführungszeichen (Rohtext mit Escapes in der anderen Liste) und eine Liste, die git noch nicht kennt (die Suche ohne Treffer, Exit 1).
  const w2 = join(wurzelOrdner, 'w2')
  mkdirSync(w2)
  git(['init', '-q', '-b', 'main'], w2)
  const zitat = (n, zeile) => flach(`q.mjs:${n} hat \\"Zitat ${n}\\"`, 'tools/q.mjs', zeile)
  const gross = `${`${'x'.repeat(240)} q.mjs:77 gross\n`.repeat(5000)}`
  aufnehmen(w2, { 'tools/mutationen/g.json': liste(zitat(25, 25)), 'doku.txt': 'Doku: q.mjs:26 hat \\"Zitat 26\\" im Text.\n', 'tools/mutationen/e.json': liste(zitat(25, 31), zitat(26, 40)), 'q.mjs': '25 a und q.mjs:99 zz\n', 'gross.txt': gross })
  const rz = korrigiereListen(w2, ['tools/mutationen/e.json'])
  pruefe('Namen mit Anführungszeichen stehen escaped in g.json und doku.txt (zwei Namen): beide übersprungen, e.json unverändert', rz[0].geaendert === 0 && rz[0].uebersprungen.map((u) => u.orte.join()).join('|') === 'tools/mutationen/g.json|doku.txt' && lies(w2, 'e.json') === liste(zitat(25, 31), zitat(26, 40)))
  const orteStrich = fundorteJeName(w2, ['q.mjs:25 a', 'q.mjs:99 zz', ':25 a'])
  pruefe('Pfad und Inhalt werden nicht zusammengelesen (Datei q.mjs, Zeile „25 a …“): „q.mjs:25 a“ nirgends, „q.mjs:99 zz“ in q.mjs', orteStrich.get('q.mjs:25 a').size === 0 && orteStrich.get(':25 a').size === 0 && [...orteStrich.get('q.mjs:99 zz')].join() === 'q.mjs')
  pruefe('über 1 MB Treffer-Ausgabe der Suche (5000 Zeilen in gross.txt): kein Abbruch, Fundort gross.txt', [...fundorteJeName(w2, ['q.mjs:77 gross']).get('q.mjs:77 gross')].join() === 'gross.txt')
  pruefe('Suchmuster: Name und Rohtext (zwei Fälle), ohne Zeilenumbruch, ohne Doppelte', JSON.stringify(suchmuster('x"y')) === '["x\\"y","x\\\\\\"y"]' && JSON.stringify(suchmuster('a\nb')) === '["a\\\\nb"]' && JSON.stringify(suchmuster('x')) === '["x"]')
  const leer = join(wurzelOrdner, 'leer')
  mkdirSync(join(leer, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(leer, 'tools', 'mutationen', 'x.json'), liste(flach('q.mjs:1 a', 'tools/q.mjs', 4)))
  let meldung = ''
  try {
    korrigiereListen(leer, ['tools/mutationen/x.json'])
  } catch (e) {
    meldung = e.message
  }
  pruefe('Suche scheitert (kein Repo): wirft mit Status und Fehlertext des Werkzeugs', /^FEHLER: git .* fehlgeschlagen \(128\): \S/.test(meldung) && lies(leer, 'x.json').includes('q.mjs:1 a'))
  writeFileSync(join(w2, 'tools', 'mutationen', 'neu.json'), liste(flach('q.mjs:1 neu a', 'tools/q.mjs', 4), flach('q.mjs:2 neu b', 'tools/q.mjs', 5)))
  const rn = korrigiereListen(w2, ['tools/mutationen/neu.json'])
  pruefe('Liste ohne Treffer im git (nicht aufgenommen, zwei Namen): beide korrigiert', rn[0].geaendert === 2 && lies(w2, 'neu.json') === liste(flach('q.mjs:4 neu a', 'tools/q.mjs', 4), flach('q.mjs:5 neu b', 'tools/q.mjs', 5)))
  writeFileSync(join(w2, 'tools', 'mutationen', 'neu.json'), liste(flach('q.mjs:1 neu a', 'tools/q.mjs', 4), flach('q.mjs:5 neu b', 'tools/q.mjs', 5)))
  pruefe('Zusammenfassung bei genau einem geänderten Namen: „1 Namen in 1 Listen“', lauf(w2, ['--korrigieren', 'neu.json']).aus.some((z) => z.startsWith('Korrigiert: 1 Namen in 1 Listen, übersprungen 0.')))
} finally {
  rmSync(wurzelOrdner, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`✗ mutantenname-korrigieren: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutantenname-korrigieren: alle Fälle grün')
