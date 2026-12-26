/**
 * Test der dauerhaften Handlungssätze (26.12.2026): Form und Fälligkeit der Suchliste (`tools/handlung-offen.mjs`), Ratsche des Vorrats und Aufteilung
 * der Titel ohne Satz (`lib/handlung-ohne-satz.ts`), dazu die tägliche Prüfung `check-handlung-offen-bestand.ts` als Prozess in einer Wegwerf-Wurzel
 * und die beiden echten Handdateien.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { faelligeOffene, HANDLUNG_OFFEN_DATEI, offenFehler, ruhendeOffene, WIEDER_NACH_TAGEN, type OffenListe } from '../tools/handlung-offen.mjs'
import { hatEigenenSatz, kennungenMitSatz, ordneOhneSatz, VORRAT_DATEI, vorratDerBasis, vorratFehler, type Vorrat } from './lib/handlung-ohne-satz.ts'
import { HANDLUNG_SATZ_ORDNER } from './lib/handlung-satz.ts'
import { readJson, ROOT } from './lib/util.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}
const gleich = (name: string, ist: unknown, soll: unknown): void => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), ist)

const HEUTE = '2027-01-20'
const gesucht = (gesuchtAm: string, titel = 'T') => ({ titel, gesuchtAm, gesucht: ['TMDB'], grund: 'kein Text' })

/* Form der Suchliste: je Feld ein Fehler, mit Kennung. */
const gut = gesucht('2027-01-10')
gleich('Form: vollständige Einträge (Anime und Cartoon) sind in Ordnung', offenFehler({ 900001: gut, '-900002': gut }), [])
const falsch = (e: unknown, kennung = '900001') => offenFehler({ 900003: gut, [kennung]: e })
for (const [feld, werte] of Object.entries({ titel: ['', ' ', 5], gesuchtAm: ['', '26.12.2026', '2026-13-01', '12/26/2026', 5], gesucht: [[], ['TMDB', ''], 'TMDB'], grund: ['', undefined] })) {
  for (const wert of werte) pruefe(`Form: ${feld} ${JSON.stringify(wert)} ist genau ein Fehler`, falsch({ ...gut, [feld]: wert }).length === 1 && falsch({ ...gut, [feld]: wert })[0]!.startsWith(`900001: ${feld} `), falsch({ ...gut, [feld]: wert }))
}
gleich('Form: Kennung 0 oder Text ist ein Fehler', [falsch(gut, '0'), falsch(gut, 'abc'), falsch(gut, '-0')].map((f) => f.length), [1, 1, 1])
gleich('Form: leerer Eintrag nennt alle vier Felder, ein Feld statt Objekt einen Fehler', [falsch(null).length, offenFehler([]).length, offenFehler(null).length, offenFehler('x').length], [4, 1, 1, 1])

/* Fälligkeit: Grenzen knapp darunter und darüber, je Anlass ein fremder Titel daneben. */
const start = (titleId: number, tag?: string) => ({ titleId, schedule: tag ? { firstEpisodeDate: tag } : undefined })
const wann = (e: OffenListe[string], starts: string[] = [], meldungen: string[] = []) =>
  faelligeOffene({ 900001: gesucht(HEUTE), 900002: e, 900003: gesucht(HEUTE) }, HEUTE, [start(900001), ...starts.map((t) => start(900002, t))], [{ titelId: 900001 }, ...meldungen.map((am) => ({ titelId: 900002, am }))]).get(900002)
gleich(`fällig ab ${WIEDER_NACH_TAGEN} Tagen, nicht nach 29`, [WIEDER_NACH_TAGEN, wann(gesucht('2026-12-21')), wann(gesucht('2026-12-22'))], [30, 'gesucht am 2026-12-21', undefined].map((x) => x ?? null))
const jung = gesucht('2027-01-10')
gleich('Start: heute und seit der Suche fällig; am Suchtag, davor und morgen nicht', [[HEUTE], ['2027-01-11'], ['2027-01-10'], ['2027-01-09'], ['2027-01-21']].map((s) => wann(jung, s) ?? '-'), ['Start am 2027-01-20', 'Start am 2027-01-11', '-', '-', '-'])
gleich('Meldung: heute und seit der Suche fällig; am Suchtag, davor und morgen nicht', [[HEUTE], ['2027-01-11'], ['2027-01-10'], ['2027-01-09'], ['2027-01-21']].map((s) => wann(jung, [], s) ?? '-'), ['Meldung vom 2027-01-20', 'Meldung vom 2027-01-11', '-', '-', '-'])
gleich('mehrere: die jüngste zählt, die Meldung geht dem Start vor', [wann(jung, ['2027-01-12', '2027-01-15', '2027-01-13', '2027-02-01']), wann(jung, ['2027-01-15'], ['2027-01-12', '2027-01-11'])], ['Start am 2027-01-15', 'Meldung vom 2027-01-12'])
gleich('Suchdatum morgen: fällig statt für immer still; heute gesucht ruht', [wann(gesucht('2027-01-21')), wann(gesucht(HEUTE)) ?? '-'], ['Suchdatum 2027-01-21 liegt in der Zukunft', '-'])
gleich('ruhend = nicht fällig, auch bei Cartoons', [...ruhendeOffene({ 900001: gesucht('2026-12-01'), 900002: jung, '-900004': jung, '-900005': jung, '-900006': jung }, HEUTE, [start(-900005, HEUTE)], [{ titelId: -900006, am: HEUTE }])], [900002, -900004])

/* Eigener Satz: der Satz zur Reihe zählt nicht. */
gleich('hatEigenenSatz', [{ satz: 'S' }, { satz: 'S', satzReihe: true }, { satz: '' }, {}, undefined].map(hatEigenenSatz), [true, false, false, false, false])
const eintrag = (id: number, umfang?: 'reihe') => ({ id, satz: 'S', quellen: ['q'], geprueftAm: '2026-12-26', umfang })
gleich('kennungenMitSatz: alle Dateien, ohne Reihensätze', [...kennungenMitSatz([{ datei: 'a', eintraege: [eintrag(900001), eintrag(900002, 'reihe')] }, { datei: 'b', eintraege: [eintrag(-900003)] }])], [900001, -900003])
gleich('Aufteilung: jeder Titel ohne Satz genau einmal, Suchbefund vor Vorrat', ordneOhneSatz([900001, 900002, 900003, 900004, -900005, -900006], new Set([900001, 900009]), [900002, 900003, 900001, -900005], { 900003: gut, 900009: gut, 900010: gut }), { neu: [900004, -900006], vorrat: [900002, -900005], gesucht: [900003], erledigt: [900009] })

/* Ratsche des Vorrats. */
const vorrat = (offen: number[], startZahl = 3): Vorrat => ({ stand: '2026-12-26', start: startZahl, offen })
const basis = vorrat([1, 2, 3])
gleich('Vorrat: gleich oder kürzer ist in Ordnung', [vorratFehler(basis, {}, basis), vorratFehler(vorrat([1, 3], 2), {}, basis), vorratFehler(vorrat([]), {}, null)], [[], [], []])
gleich('Vorrat: neue Kennung, höherer Start, mehr als der Start, doppelt, auch in der Suchliste', [
  vorratFehler(vorrat([1, 4, 5]), {}, basis), vorratFehler(vorrat([1], 4), {}, basis), vorratFehler(vorrat([1, 2, 3, 4]), {}, null), vorratFehler(vorrat([1, 2, 2]), {}, basis), vorratFehler(basis, { 2: gut, 3: gut }, basis),
], [['Vorrat darf nur sinken, neu darin: 4, 5'], ['start 4 statt höchstens 3'], ['4 Kennungen im Vorrat statt höchstens 3'], ['Kennung doppelt im Vorrat'], ['im Vorrat und in der Suchliste: 2, 3']])
const commit = `tree 0\nparent ${'a'.repeat(40)}\nparent ${'b'.repeat(40)}\n`
const gitMit = (da: boolean) => (...args: string[]): string => {
  if (args[0] === 'cat-file') return args[1] === '-p' ? commit : ''
  if (args.join(' ') === `ls-tree --name-only ${'a'.repeat(40)} -- ${VORRAT_DATEI}`) return da ? `${VORRAT_DATEI}\n` : ''
  if (args[0] === 'show' && args[1] === `${'a'.repeat(40)}:${VORRAT_DATEI}`) return JSON.stringify(basis)
  throw new Error(`unerwarteter Aufruf: ${args.join(' ')}`)
}
const imPr = { GITHUB_EVENT_NAME: 'pull_request' }
gleich('Basis des Vorrats: im PR der erste Elternteil, vor der Einführung und außerhalb des PR keine', [vorratDerBasis(gitMit(true), imPr), vorratDerBasis(gitMit(false), imPr), vorratDerBasis(gitMit(true), { GITHUB_EVENT_NAME: 'push' })], [basis, null, null])

/* Die tägliche Prüfung als Prozess: Exit 0, je Fall eine Warnzeile mit Titel und Kennung. */
const wurzel = mkdtempSync(join(tmpdir(), 'handlung-offen-'))
const schreibe = (pfad: string, inhalt: unknown): void => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const bestand = join('public', 'data')
const lauf = (heute = HEUTE) => {
  const r = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('./check-handlung-offen-bestand.ts', import.meta.url)), '--heute', heute], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000, windowsHide: true })
  return { exit: r.status, zeilen: r.stdout.trimEnd().split('\n').map((z) => z.trim()), fehler: r.stderr.slice(-300) }
}
const satz = (id: number, umfang = '') => `- id: ${id}\n  satz: Satz ${id}\n  quellen: [q]\n  geprueftAm: 2026-12-26\n${umfang}`
try {
  const name = (id: number, titleDe?: string) => ({ id, titleDe, titleEn: `En ${id}` })
  schreibe(join(bestand, 'titles.json'), [name(900001, 'Mit Satz'), name(900002, 'Nur Reihe'), name(900003), name(900004, 'Alt'), name(900005, 'Gesucht'), name(900006, 'Mit Meldung'), name(900007, 'Erledigt')])
  schreibe(join(bestand, 'cartoons.json'), [name(-900001, 'Cartoon mit Satz'), name(-900002, 'Cartoon neu'), name(-900003, 'Cartoon alt'), name(-900004, 'Cartoon mit Start')])
  schreibe(join(bestand, 'releases.json'), [start(-900004, '2027-01-19')])
  schreibe(join(bestand, 'news.json'), [{ titelId: 900006, am: '2027-01-18' }])
  schreibe(join(HANDLUNG_SATZ_ORDNER, 'teil-01.yaml'), satz(900001) + satz(900002, '  umfang: reihe\n') + satz(900007) + satz(-900001))
  schreibe(HANDLUNG_OFFEN_DATEI, { 900005: jung, 900006: jung, 900007: jung, '-900004': jung, 900099: gesucht('2026-01-01', 'Nicht im Bestand') })
  schreibe(VORRAT_DATEI, vorrat([900004, -900003, 900001], 5))
  const l = lauf()
  gleich('Prüfung: Exit 0 trotz neuer Titel, genau diese Zeilen', [l.exit, ...l.zeilen], [
    0,
    'Handlungssatz: 8 von 11 Titeln ohne eigenen Satz (3 neu, 2 aus dem Vorrat von 5, 3 vergeblich gesucht)',
    '⚠ WARNUNG Neuer Titel ohne Handlungssatz (Rezept .claude/handgriffe/handlung/): 3: Nur Reihe (900002), En 900003 (900003), Cartoon neu (-900002)',
    '⚠ WARNUNG Handlung erneut suchen: 2: Mit Meldung (900006, Meldung vom 2027-01-18), Cartoon mit Start (-900004, Start am 2027-01-19)',
    `⚠ WARNUNG Handlungssatz vorhanden, Eintrag in ${HANDLUNG_OFFEN_DATEI} streichen: 1: Erledigt (900007)`,
    'VERSTÖSSE: 0',
  ])
  pruefe('Prüfung: keine Quarantäne-Marke, sonst nähme ein anderer roter Befund den Titel aus dem Bestand', !l.zeilen.some((z) => z.startsWith('QUARANTAENE')), l.zeilen)

  schreibe(join(bestand, 'titles.json'), Array.from({ length: 22 }, (_, i) => name(900100 + i, `N${i}`)))
  const viele = lauf().zeilen.find((z) => z.includes('Neuer Titel')) ?? ''
  pruefe('Prüfung: höchstens 20 Titel je Zeile, die Zahl davor zählt alle (22 Anime und ein Cartoon)', viele.includes(': 23: N0 (900100), ') && viele.endsWith('N19 (900119), … +3'), viele)
  schreibe(join(bestand, 'titles.json'), [name(900001, 'Mit Satz')])
  schreibe(join(bestand, 'cartoons.json'), [name(-900001, 'Cartoon mit Satz')])
  const still = lauf()
  gleich('Prüfung: haben alle einen Satz, bleibt nur die Zählzeile (und der erledigte Eintrag)', still.zeilen.filter((z) => !z.includes('streichen')), ['Handlungssatz: 0 von 2 Titeln ohne eigenen Satz (0 neu, 0 aus dem Vorrat von 5, 0 vergeblich gesucht)', 'VERSTÖSSE: 0'])
  schreibe(join(bestand, 'cartoons.json'), [])
  gleich('Prüfung: ein leerer Bestand steht als Warnung da, nicht als „0 ohne Satz“', [lauf().exit, lauf().zeilen[0]], [0, '⚠ WARNUNG Handlungssatz: 1 Anime und 0 Cartoons gelesen, nichts geprüft'])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

/* Die echten Handdateien. */
const echt = readJson<OffenListe>(HANDLUNG_OFFEN_DATEI, {})
const git = (...args: string[]): string => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', timeout: 60_000, maxBuffer: 1 << 26, windowsHide: true })
gleich(`${HANDLUNG_OFFEN_DATEI}: Form`, offenFehler(readJson<unknown>(HANDLUNG_OFFEN_DATEI, null)), [])
gleich(`${VORRAT_DATEI}: Ratsche`, vorratFehler(readJson<Vorrat>(VORRAT_DATEI, { stand: '', start: -1, offen: [] }), echt, vorratDerBasis(git, process.env)), [])

if (verletzt) {
  console.error(`${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('check-handlung-offen: ok')
