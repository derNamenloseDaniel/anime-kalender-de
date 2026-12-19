/**
 * Test „Erstausgabe nur aus Ankündigung“ (N-246, 12.12.2026) mit erfundener Kulisse; kein Lesen des echten Bestands.
 * Anlass: Kubo, „von“ 10.12.2026 belegt nur durch eine Vorankündigung vom 09.12. Regel: `lib/erstausgabe-ankuendigung.ts`.
 * Der Bestandsaufruf (`check-erstausgabe-ankuendigung-bestand.ts`) läuft als Prozess gegen eine Kulissendatei, damit Exit-Code und Marke belegt sind.
 * Aufruf: `npm run check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { abrufGrenzeNeu, abrufRatsche, abrufTag, bewerteAnkuendigung } from './lib/erstausgabe-ankuendigung.ts'

let verletzt = 0
let faelle = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  faelle++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const eintrag = (id: number, von: string, kopf: string[]): string =>
  `${kopf.map((z) => `# ${z}`).join('\n')}${kopf.length ? '\n' : ''}- anilistId: ${id}\n  title: 'Kulisse ${id}'\n  von: '${von}'\n  publisher: 'X'\n  sources:\n    - https://x.invalid/${id}\n`

/* Abruftag aus dem Kommentar: spätester hinter Abruf/abgerufen/gelesen. */
pruefe('abrufTag: „(Abruf 09.12.2026)“', abrufTag('Vorankündigung (Abruf 09.12.2026)') === '2026-12-09')
pruefe('abrufTag: „abgerufen am 22.11.2026“', abrufTag('fernsehserien.de abgerufen am 22.11.2026') === '2026-11-22')
pruefe('abrufTag: der spätere von zwei', abrufTag('Abruf 01.11.2026 und Abruf 12.12.2026') === '2026-12-12')
pruefe('abrufTag: ein Datum ohne Stichwort zählt nicht', abrufTag('Anime2You 29.11.2026 nennt den Termin') === undefined)
pruefe('abrufTag: „abgerufen“ ohne Datum', abrufTag('fernsehserien.de (abgerufen) „German premiere“') === undefined)

/* Je Rolle zwei Glieder: Quelle vor dem Tag (rot), am Tag und danach (grün), ohne Abruftag (nicht prüfbar). */
const text = [
  eintrag(900001, '2026-12-10', ['Vorankündigung „Morgen“ (Abruf 09.12.2026)']),
  eintrag(900002, '2026-12-20', ['Seite gelesen 12.12.2026']),
  eintrag(900003, '2026-12-10', ['Meldung vom Tag (Abruf 10.12.2026)']),
  eintrag(900004, '2026-12-10', ['Meldung danach (Abruf 11.12.2026)']),
  eintrag(900005, '2026-12-10', ['Quelle gelesen, aber ohne Tag']),
  eintrag(900006, '2026-12-10', []),
].join('\n')
const b = bewerteAnkuendigung(text)
pruefe('Kulisse: sechs Einträge', b.eintraege === 6, b.eintraege)
pruefe('rot: Quelle einen Tag vor „von“ und Quelle Wochen vor „von“', b.rot.map((z) => z.split(':')[0]).join() === '900001,900002', b.rot)
pruefe('grün: Quelle am Tag und nach dem Tag sind nicht rot', !b.rot.some((z) => /^90000[34]/.test(z)), b.rot)
pruefe('geprüft: vier mit Abruftag', b.geprueft === 4, b.geprueft)
pruefe('nicht prüfbar: Kommentar ohne Abruftag und ohne Kommentar', b.nichtPruefbar.join() === '900005,900006', b.nichtPruefbar)
pruefe('Hinweis „morgen“ nennt den Eintrag', b.hinweise.length === 1 && b.hinweise[0]!.startsWith('900001'), b.hinweise)
pruefe('Hinweis: „ab dem“, „erscheint“, „vorbestell“ je einzeln', ['Ab dem 05.01. (Abruf 01.01.2026)', 'erscheint am 05.01. (Abruf 01.01.2026)', 'Vorbestellung (Abruf 01.01.2026)'].every((k) => bewerteAnkuendigung(eintrag(900007, '2026-01-05', [k])).hinweise.length === 1))
pruefe('Hinweis auch aus dem Zitat von deFolgen (Feld im Eintrag, nicht im Kommentar)', bewerteAnkuendigung(`${eintrag(900013, '2026-01-05', ['Abruf 01.01.2026'])}  deFolgen:\n    zitat: „Folge 2 erscheint nächste Woche“\n`).hinweise.length === 1)
pruefe('Kommentar eines anderen Eintrags zählt nicht (Leerzeile trennt)', bewerteAnkuendigung(`# Abruf 12.12.2026\n\n${eintrag(900008, '2026-12-20', [])}`).nichtPruefbar.join() === '900008')
pruefe('Kommentar des Vorgängers zählt nicht', bewerteAnkuendigung(`${eintrag(900009, '2026-01-01', ['Abruf 12.12.2026'])}${eintrag(900010, '2026-12-20', [])}`).nichtPruefbar.join() === '900010')
pruefe('Grenze: „von“ gleich Abruftag ist nicht rot', bewerteAnkuendigung(eintrag(900011, '2026-12-09', ['Abruf 09.12.2026'])).rot.length === 0)
pruefe('Grenze: „von“ einen Tag nach dem Abruf ist rot', bewerteAnkuendigung(eintrag(900012, '2026-12-10', ['Abruf 09.12.2026'])).rot.length === 1)

/* Prüfauflage B1 (PR 6641): geparstes Dokument statt Regex. Doppelquote und unquotiertes Datum zählen wie Einfachquote; Flow-Syntax bleibt nicht unsichtbar. */
const mitVon = (id: number, vonText: string, kopf: string): string => `# ${kopf}\n- anilistId: ${id}\n  title: 'Kulisse ${id}'\n  von: ${vonText}\n  sources:\n    - https://x.invalid/${id}\n`
const dq = bewerteAnkuendigung(`${mitVon(900021, '"2026-12-10"', 'Abruf 09.12.2026')}\n${mitVon(900022, '"2026-12-10"', 'Abruf 10.12.2026')}`)
pruefe('Doppelquote: „von“ nach dem Abruf ist rot, am Tag nicht', dq.rot.length === 1 && dq.rot[0]!.startsWith('900021') && dq.nichtPruefbar.length === 0 && dq.geprueft === 2, dq)
const ohneQuote = bewerteAnkuendigung(`${mitVon(900023, '2026-12-10', 'Abruf 09.12.2026')}\n${mitVon(900024, '2026-12-10', 'Abruf 10.12.2026')}`)
pruefe('unquotiertes Datum (Date im Dokument): „von“ nach dem Abruf ist rot, am Tag nicht', ohneQuote.rot.length === 1 && ohneQuote.rot[0]!.startsWith('900023') && ohneQuote.geprueft === 2, ohneQuote)
const flow = bewerteAnkuendigung(`${eintrag(900025, '2026-12-10', ['Abruf 10.12.2026'])}\n# Abruf 09.12.2026\n- {anilistId: 900026, title: 'Fluss', von: '2026-12-20', sources: ['https://x.invalid/900026']}\n`)
pruefe('Flow-Syntax: Rohtext zählt 1, Dokument 2 → Abweichung (rot)', flow.abweichung.length === 1 && flow.geprueft === 0 && flow.rot.length === 0 && /Rohtext zählt 1 .*Dokument 2/.test(flow.abweichung[0]!) && flow.eintraege === 2, flow)
pruefe('Flow-Syntax: allein in der Datei ebenfalls Abweichung (0 gegen 1)', /Rohtext zählt 0 .*Dokument 1/.test(bewerteAnkuendigung("- {anilistId: 900027, von: '2026-12-20'}\n").abweichung[0] ?? ''))
const idAbw = bewerteAnkuendigung(`${eintrag(900028, '2026-12-10', ['Abruf 10.12.2026'])}- anilistId: 900029abc\n  von: '2026-12-10'\n`)
pruefe('Kennung im Rohtext ≠ Dokument bei gleicher Zahl → Abweichung mit Eintragsnummer', idAbw.abweichung.length === 1 && /Eintrag 2: Rohtext nennt 900029, das Dokument 900029abc/.test(idAbw.abweichung[0]!), idAbw)
pruefe('kaputtes YAML → Abweichung statt Absturz', /kein lesbares YAML/.test(bewerteAnkuendigung('- anilistId: 900030\n  von: [offen\n').abweichung[0] ?? ''))
pruefe('keine Liste → Abweichung', bewerteAnkuendigung('anilistId: 900031\n').abweichung[0] === 'Datei ist keine Liste von Einträgen')
pruefe('leere Datei: keine Einträge, keine Abweichung', JSON.stringify(bewerteAnkuendigung('# nur Kommentar\n')) === '{"rot":[],"nichtPruefbar":[],"hinweise":[],"geprueft":0,"eintraege":0,"abweichung":[]}')

/* Zeitraum ohne Tag („Februar 2024“, N-720): kein „von“, also nichts gegen den Abruftag; ohne Abruftag im Kommentar rot, nie „nicht prüfbar“. */
const zr = (id: number, zeitraum: string, kopf: string[]): string =>
  `${kopf.map((z) => `# ${z}`).join('\n')}${kopf.length ? '\n' : ''}- anilistId: ${id}\n  title: 'Kulisse ${id}'\n  zeitraum: '${zeitraum}'\n  sources:\n    - https://x.invalid/${id}\n`
const zrMit = bewerteAnkuendigung(`${zr(900041, 'Februar 2024', ['Abruf 19.12.2026'])}\n${zr(900042, '2027', ['abgerufen am 01.01.2026'])}`)
pruefe('Zeitraum mit Abruftag: weder rot noch nicht prüfbar noch geprüft (zwei Einträge)', zrMit.rot.length === 0 && zrMit.nichtPruefbar.length === 0 && zrMit.geprueft === 0 && zrMit.eintraege === 2, zrMit)
const zrOhne = bewerteAnkuendigung(`${zr(900043, 'Februar 2024', [])}\n${zr(900044, '2027', ['Quelle ohne Tag'])}`)
pruefe('Zeitraum ohne Abruftag: rot mit Kennung (zwei Einträge), nicht „nicht prüfbar“', zrOhne.rot.map((z) => z.split(':')[0]).join() === '900043,900044' && zrOhne.nichtPruefbar.length === 0 && /Abruf TT\.MM\.JJJJ/.test(zrOhne.rot[0] ?? ''), zrOhne)
const zrGemischt = bewerteAnkuendigung(`${zr(900045, 'Februar 2024', ['Abruf 19.12.2026'])}\n${eintrag(900046, '2026-12-10', ['Abruf 09.12.2026'])}\n${eintrag(900047, '2026-12-10', [])}`)
pruefe('Zeitraum neben Tagesdatum: nur der Tag wird geprüft, nur der ohne Abruf bleibt „nicht prüfbar“', zrGemischt.rot.length === 1 && zrGemischt.rot[0]!.startsWith('900046') && zrGemischt.nichtPruefbar.join() === '900047' && zrGemischt.geprueft === 1, zrGemischt)
pruefe('Leerer Zeitraum zählt wie keiner (nicht prüfbar, nicht rot)', bewerteAnkuendigung(zr(900048, '', ['Abruf 19.12.2026'])).nichtPruefbar.join() === '900048')

/* Ratsche N-250: Zahl der Einträge ohne Abruftag. Steigt → rot, gleich → grün, sinkt → Hinweis „Grenze kann sinken“. */
pruefe('Ratsche: Zahl über der Grenze ist rot und zählt die Mehrzahl', abrufRatsche(82, 81).ueber === 1 && /82 Einträge ohne Abruftag.*höchstens 81/.test(abrufRatsche(82, 81).fehler ?? ''), abrufRatsche(82, 81))
pruefe('Ratsche: gleiche Zahl ist grün und still', JSON.stringify(abrufRatsche(81, 81)) === '{"ueber":0}', abrufRatsche(81, 81))
pruefe('Ratsche: Zahl darunter ist grün mit Hinweis „Grenze kann sinken“', abrufRatsche(80, 81).ueber === 0 && !abrufRatsche(80, 81).fehler && /Grenze kann sinken: 80 .* erlaubt 81/.test(abrufRatsche(80, 81).hinweis ?? ''), abrufRatsche(80, 81))
pruefe('Ratsche: von 0 auf 1 ist rot (Grenze 0 gilt)', abrufRatsche(1, 0).ueber === 1)
pruefe('Festschreiben: Anstieg wird abgelehnt', abrufGrenzeNeu(82, 81) === null)
pruefe('Festschreiben: Senkung schreibt die neue Zahl', JSON.parse(abrufGrenzeNeu(80, 81) ?? '{}').erlaubt === 80, abrufGrenzeNeu(80, 81))
pruefe('Festschreiben: gleiche Zahl bleibt', JSON.parse(abrufGrenzeNeu(81, 81) ?? '{}').erlaubt === 81)

/* Prozess: Exit-Code, Schlusszeile und Titelmarke gegen eine Kulissendatei im Temp-Ordner. */
const wo = mkdtempSync(join(tmpdir(), 'erst-ankuendigung-'))
const grenze = (erlaubt: number) => {
  const datei = join(wo, 'grenze.json')
  writeFileSync(datei, JSON.stringify({ _hinweis: 'x', erlaubt }))
  return datei
}
const lauf = (inhalt: string, erlaubt = 2, ...mehr: string[]) => {
  const datei = join(wo, 'von-hand.yaml')
  writeFileSync(datei, inhalt)
  return spawnSync(process.execPath, ['--import', 'tsx', 'pipeline/check-erstausgabe-ankuendigung-bestand.ts', datei, '--grenze', grenze(erlaubt), ...mehr], { encoding: 'utf8', timeout: 60000, cwd: join(import.meta.dirname, '..') })
}
try {
  const rot = lauf(text)
  pruefe('Prozess rot: Exit 1', rot.status === 1, rot.status)
  pruefe('Prozess rot: Schlusszeile „VERSTÖSSE: 2“', /VERSTÖSSE: 2\s*$/.test(rot.stdout), rot.stdout.slice(-200))
  pruefe('Prozess rot: Warnzeile nennt den Eintrag mit „Morgen“', rot.stdout.includes('⚠ WARNUNG Erstausgabe von Hand: 1 ') && rot.stdout.includes(': 900001'), rot.stdout.slice(0, 300))
  const marken = rot.stdout.split('\n').filter((z) => z.includes('"pruefung":"erstausgabe-ankuendigung"'))
  pruefe('Prozess rot: genau eine Titelmarke je Fund (900001, 900002)', marken.length === 2 && marken[0]!.includes('"titleId":900001') && marken[1]!.includes('"titleId":900002'), marken)
  const mehr = lauf(text, 1)
  pruefe('Prozess Ratsche: 2 ohne Abruftag bei Grenze 1 ist rot (Exit 1, „VERSTÖSSE: 3“ = 2 rot + 1 darüber)', mehr.status === 1 && /VERSTÖSSE: 3\s*$/.test(mehr.stdout) && /2 Einträge ohne Abruftag im Kommentar statt höchstens 1/.test(mehr.stderr), [mehr.status, mehr.stdout.slice(-80), mehr.stderr.slice(-300)])
  const ohneRot = [eintrag(900003, '2026-12-10', ['Abruf 10.12.2026']), eintrag(900005, '2026-12-10', []), eintrag(900006, '2026-12-10', [])].join('\n')
  const ratscheRot = lauf(ohneRot, 1)
  pruefe('Prozess Ratsche allein: nur die Zahl ist rot (Exit 1, „VERSTÖSSE: 1“)', ratscheRot.status === 1 && /VERSTÖSSE: 1\s*$/.test(ratscheRot.stdout), [ratscheRot.status, ratscheRot.stdout.slice(-120)])
  const gleich = lauf(ohneRot, 2)
  pruefe('Prozess Ratsche: gleiche Zahl grün, ohne Hinweis', gleich.status === 0 && /VERSTÖSSE: 0/.test(gleich.stdout) && !/Grenze kann sinken/.test(gleich.stdout), [gleich.status, gleich.stdout.slice(-200)])
  const sinkt = lauf(ohneRot, 5)
  pruefe('Prozess Ratsche: Zahl sinkt → grün mit Hinweis „Grenze kann sinken“', sinkt.status === 0 && /Grenze kann sinken: 2 /.test(sinkt.stdout), [sinkt.status, sinkt.stdout.slice(-300)])
  const fest = lauf(ohneRot, 5, '--festschreiben')
  pruefe('Prozess --festschreiben: Grenze 5 → 2 geschrieben', fest.status === 0 && JSON.parse(readFileSync(join(wo, 'grenze.json'), 'utf8')).erlaubt === 2, [fest.status, fest.stdout, fest.stderr])
  const festHoch = lauf(ohneRot, 1, '--festschreiben')
  pruefe('Prozess --festschreiben bei Anstieg: Exit 1, Datei unverändert', festHoch.status === 1 && /nicht festgeschrieben/.test(festHoch.stderr) && JSON.parse(readFileSync(join(wo, 'grenze.json'), 'utf8')).erlaubt === 1, [festHoch.status, festHoch.stderr])
  /* Basis zug: das Minimum aus eigener Grenze (81) und origin/main (1) gilt; ohne PR-Ereignis gilt die eigene. */
  const repo = join(wo, 'repo')
  mkdirSync(repo)
  const git = (...a: string[]) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { encoding: 'utf8', timeout: 30000 })
  const gdatei = join(repo, 'g.json')
  git('init', '-q', '-b', 'main')
  writeFileSync(gdatei, JSON.stringify({ erlaubt: 1 }))
  git('add', 'g.json')
  git('commit', '-q', '-m', 'main')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  writeFileSync(gdatei, JSON.stringify({ erlaubt: 81 }))
  const yaml = join(wo, 'zug.yaml')
  writeFileSync(yaml, ohneRot)
  const gegenMain = (env: Record<string, string>) => spawnSync(process.execPath, ['--import', 'tsx', 'pipeline/check-erstausgabe-ankuendigung-bestand.ts', yaml, '--grenze', gdatei], { encoding: 'utf8', timeout: 60000, cwd: join(import.meta.dirname, '..'), env: { ...process.env, ...env } })
  const zug = gegenMain({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' })
  pruefe('Prozess Basis zug: main erlaubt 1, eigene Datei 81, 2 gefunden → rot', zug.status === 1 && /VERSTÖSSE: 1\s*$/.test(zug.stdout), [zug.status, zug.stdout.slice(-200)])
  const ohneZug = gegenMain({ GITHUB_EVENT_NAME: '', GITHUB_BASE_REF: '' })
  pruefe('Prozess ohne Basis zug: die eigene Grenze 81 gilt → grün', ohneZug.status === 0, [ohneZug.status, ohneZug.stdout.slice(-200)])
  const kaputt = lauf(ohneRot, Number.NaN)
  pruefe('Prozess: Grenzdatei ohne Zahl ist rot (Exit 1, „VERSTÖSSE: 1“)', kaputt.status === 1 && /VERSTÖSSE: 1\s*$/.test(kaputt.stdout) && /keine Zahl/.test(kaputt.stderr), [kaputt.status, kaputt.stdout.slice(-100), kaputt.stderr.slice(-200)])
  const ohneMain = join(wo, 'ohne-main')
  mkdirSync(ohneMain)
  spawnSync('git', ['-C', ohneMain, 'init', '-q', '-b', 'zug'], { timeout: 30000 })
  writeFileSync(join(ohneMain, 'g.json'), JSON.stringify({ erlaubt: 81 }))
  const keinMain = spawnSync(process.execPath, ['--import', 'tsx', 'pipeline/check-erstausgabe-ankuendigung-bestand.ts', yaml, '--grenze', join(ohneMain, 'g.json')], { encoding: 'utf8', timeout: 60000, cwd: join(import.meta.dirname, '..'), env: { ...process.env, GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' } })
  // Ohne Remote `origin` scheitert der Abruf von main wie ohne Netz: nicht prüfbar (Exit 3, tools/ratsche-main.mjs), weder grün (0) noch Verstoß (1), nie „VERSTÖSSE: 0“.
  pruefe('Prozess Basis zug ohne lesbares origin/main: nicht prüfbar (Exit 3), nie still grün (fail closed)', keinMain.status === 3 && !/VERSTÖSSE/.test(keinMain.stdout) && /nicht prüfbar, kein Urteil möglich \(Exit 3/.test(keinMain.stderr), [keinMain.status, keinMain.stdout.slice(-100), keinMain.stderr.slice(-200)])
  const fluss = lauf(`${eintrag(900003, '2026-12-10', ['Abruf 10.12.2026'])}- {anilistId: 900026, von: '2026-12-20'}\n`, 5)
  pruefe('Prozess Flow-Syntax: Exit 1, „VERSTÖSSE: 1“, Fehlerzeile nennt die Zählung', fluss.status === 1 && /VERSTÖSSE: 1\s*$/.test(fluss.stdout) && /Rohtext zählt 1 .*Dokument 2/.test(fluss.stderr), [fluss.status, fluss.stdout.slice(-80), fluss.stderr.slice(-200)])
  const doppel = lauf(mitVon(900021, '"2026-12-10"', 'Abruf 09.12.2026'), 5)
  pruefe('Prozess Doppelquote: Exit 1, „VERSTÖSSE: 1“, Titelmarke 900021', doppel.status === 1 && /VERSTÖSSE: 1\s*$/.test(doppel.stdout) && doppel.stdout.includes('"titleId":900021'), [doppel.status, doppel.stdout.slice(-200)])
  const gruen = lauf([eintrag(900003, '2026-12-10', ['Abruf 10.12.2026']), eintrag(900004, '2026-12-10', ['Abruf 11.12.2026']), eintrag(900005, '2026-12-10', [])].join('\n'))
  pruefe('Prozess grün: Exit 0, „VERSTÖSSE: 0“, 1 nicht prüfbar', gruen.status === 0 && /VERSTÖSSE: 0/.test(gruen.stdout) && /1 nicht prüfbar/.test(gruen.stdout), gruen.stdout)
} finally {
  rmSync(wo, { recursive: true, force: true })
}

if (verletzt) process.exit(1)
console.log(`check-erstausgabe-ankuendigung: ${faelle} Fälle grün`)
