/**
 * `tools/fund-schonen.mjs`: Beim Nachliefern bleibt, was auf main nach dem Start des Fundlaufs geändert wurde (Anlass 14.11.2026, PR 3870: der Fund vom 10.11. hätte
 * aniSearch-Einträge, JustWatch-Audio und eine TMDB-Handkorrektur überlagert). Reine Entscheidung + Prozesslauf gegen ein Wegwerf-Repo mit echtem git.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { entscheide, healthZusammenfuehren, hinweisZeilen, quelleBetroffen } from './fund-schonen.mjs'

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const D = 'data'
const FUND = '2026-11-10T04:00:00Z'

// Entscheidung: Grenzfälle an der Startzeit
const pfade = [`${D}/gleich.json`, `${D}/spaeter.json`, `${D}/frueher.json`, `${D}/nie.json`, `${D}/source-health.json`]
const ent = entscheide(pfade, {
  [`${D}/gleich.json`]: FUND,
  [`${D}/spaeter.json`]: '2026-11-10T04:00:01Z',
  [`${D}/frueher.json`]: '2026-11-10T03:59:59Z',
  [`${D}/nie.json`]: null,
  [`${D}/source-health.json`]: '2026-11-14T00:00:00Z',
}, FUND)
pruefe('genau zur Startzeit: übernehmen', ent.uebernehmen.includes(`${D}/gleich.json`))
pruefe('eine Sekunde danach: verwerfen', ent.verwerfen.length === 1 && ent.verwerfen[0].pfad === `${D}/spaeter.json`, ent.verwerfen)
pruefe('verworfen trägt die Zeit der Änderung auf main', ent.verwerfen[0].aenderung === '2026-11-10T04:00:01Z', ent.verwerfen)
pruefe('eine Millisekunde danach: verwerfen', entscheide([`${D}/ms.json`], { [`${D}/ms.json`]: '2026-11-10T04:00:00.001Z' }, FUND).verwerfen.length === 1)
pruefe('früher und nie geändert: übernehmen', ent.uebernehmen.includes(`${D}/frueher.json`) && ent.uebernehmen.includes(`${D}/nie.json`))
pruefe('Gesundheitsdatei wird nie verworfen', ent.uebernehmen.includes(`${D}/source-health.json`))
pruefe('Fundzeit unlesbar: Fehler', (() => { try { entscheide([], {}, 'kaputt'); return false } catch { return true } })())

// Zuordnung Quelle -> Datei
pruefe('Quelle = Dateiname', quelleBetroffen('tmdb-titles', [`${D}/tmdb-titles.json`]))
pruefe('Quelle als Präfix mit Bindestrich', quelleBetroffen('anisearch', [`${D}/anisearch-eintraege.json`]))
pruefe('kein Teilwort ohne Bindestrich', !quelleBetroffen('anis', [`${D}/anisearch.json`]))
pruefe('Punkt im Dateinamen: nur die letzte Endung fällt weg', !quelleBetroffen('a', [`${D}/a.b.json`]) && quelleBetroffen('a.b', [`${D}/a.b.json`]))
pruefe('fremde Quelle nicht betroffen', !quelleBetroffen('adn', [`${D}/tmdb-titles.json`]))

// Gesundheitsdatei zusammenführen
const eintrag = (t, n) => ({ lastOk: t, lastRun: t, lastCount: n })
const mainH = JSON.stringify({ adn: eintrag('2026-11-14T04:00:00Z', 1), 'tmdb-titles': eintrag('2026-11-09T04:00:00Z', 2), alt: eintrag('2026-11-14T05:00:00Z', 3) }, null, 2)
const fundH = JSON.stringify({ adn: eintrag('2026-11-10T04:30:00Z', 9), 'tmdb-titles': eintrag('2026-11-10T04:30:00Z', 8), alt: eintrag('2026-11-14T06:00:00Z', 7), neu: eintrag('2026-11-10T04:30:00Z', 5) }, null, 2)
const h = JSON.parse(healthZusammenfuehren(mainH, fundH, [`${D}/tmdb-titles.json`]))
pruefe('betroffene Quelle behält main-Eintrag', h['tmdb-titles'].lastCount === 2, h['tmdb-titles'])
pruefe('ältere Fund-Zeile überschreibt main nicht', h.adn.lastCount === 1, h.adn)
pruefe('jüngerer Fund-Eintrag unbetroffener Quelle gewinnt', h.alt.lastCount === 7, h.alt)
pruefe('neue Quelle aus dem Fund kommt dazu', h.neu?.lastCount === 5, h.neu)
pruefe('ohne Verwerfen gewinnt der jüngere Fund-Eintrag je Quelle', JSON.parse(healthZusammenfuehren(mainH, fundH, []))['tmdb-titles'].lastCount === 8)
pruefe('Dateiende ohne Zeilenumbruch bleibt', !healthZusammenfuehren(mainH, fundH, []).endsWith('\n'))
const gleichstand = (a, b) => JSON.parse(healthZusammenfuehren(JSON.stringify({ x: a }), JSON.stringify({ x: b }), []))
pruefe('gleicher lastRun: der Fund-Eintrag gilt', gleichstand({ lastRun: '2026-11-01T00:00:00Z', lastCount: 1 }, { lastRun: '2026-11-01T00:00:00Z', lastCount: 2 }).x.lastCount === 2)
pruefe('Fund-Eintrag ohne lastRun verdrängt main nicht', gleichstand({ lastRun: '2026-11-01T00:00:00Z', lastCount: 1 }, { lastCount: 2 }).x.lastCount === 1)
pruefe('Zwei Einträge ohne lastRun: der Fund gilt', gleichstand({ lastCount: 1 }, { lastCount: 2 }).x.lastCount === 2)
pruefe('Ausgabe mit Einrückung 2 (Rundlauf gleicher Stände)', healthZusammenfuehren(mainH, mainH, []) === mainH)
const wirft = (f) => { try { f(); return false } catch { return true } }
pruefe('unlesbare Fund-Gesundheit: Fehler statt leerem Stand', wirft(() => healthZusammenfuehren(mainH, '{kaputt', [])))
pruefe('unlesbare main-Gesundheit: Fehler statt leerem Stand', wirft(() => healthZusammenfuehren('', fundH, [])))
pruefe('Dateiende mit Zeilenumbruch bleibt', healthZusammenfuehren(`${mainH}\n`, fundH, []).endsWith('\n'))
pruefe('Hinweis leer ohne Verworfene', hinweisZeilen([]).length === 0)
pruefe('Hinweis nennt jede Datei samt Zeit und Zahl', JSON.stringify(hinweisZeilen(ent.verwerfen)) === JSON.stringify(['verworfen (auf main seit Fundlauf geändert, 2026-11-10T04:00:01Z): data/spaeter.json', '1 Datei(en) des Funds verworfen: data/spaeter.json']), hinweisZeilen(ent.verwerfen))

// Prozesslauf im Wegwerf-Repo
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'fund-schonen.mjs')
const dir = mkdtempSync(join(tmpdir(), 'fund-schonen-'))
const sh = (befehl, args, optionen = {}) => spawnSync(befehl, args, { cwd: dir, encoding: 'utf8', timeout: 60000, windowsHide: true, ...optionen })
const git = (...a) => sh('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a])
try {
  git('init', '-q', '-b', 'main')
  mkdirSync(join(dir, D))
  const schreibe = (p, t) => writeFileSync(join(dir, p), t)
  const lies = (p) => readFileSync(join(dir, p), 'utf8')
  schreibe(`${D}/tmdb-titles.json`, 'main-tmdb')
  schreibe(`${D}/adn.json`, 'main-adn')
  schreibe(`${D}/weg.json`, 'main-weg')
  schreibe(`${D}/source-health.json`, mainH)
  schreibe(`${D}/tmdb-von-hand.yaml`, '# keine Einträge\n')
  git('add', '.')
  git('commit', '-q', '-m', 'main')
  // der Fund
  schreibe(`${D}/tmdb-titles.json`, 'fund-tmdb')
  schreibe(`${D}/adn.json`, 'fund-adn')
  schreibe(`${D}/neu-und-spaet.json`, 'fund-neu')
  schreibe(`${D}/zusatz-verworfen.json`, 'fund-zusatz-verworfen')
  rmSync(join(dir, `${D}/weg.json`))
  schreibe(`${D}/source-health.json`, fundH)
  const aend = join(dir, '..', `fund-schonen-aend-${process.pid}.json`)
  writeFileSync(aend, JSON.stringify({ [`${D}/tmdb-titles.json`]: '2026-11-11T10:00:00Z', [`${D}/adn.json`]: null, [`${D}/weg.json`]: '2026-11-13T00:00:00Z', [`${D}/neu-und-spaet.json`]: null, [`${D}/zusatz-verworfen.json`]: '2026-11-12T00:00:00Z' }))
  const hinweis = join(dir, '..', `fund-schonen-hinweis-${process.pid}.txt`)

  // Nichtauskunft: ohne Änderungsliste und ohne Repository-Name bricht es ab und fasst nichts an (die Attrappe fehlt mit Absicht: der Fehler ist der des Namens)
  const ohne = sh('node', [werkzeug, FUND], { env: { ...process.env, GITHUB_REPOSITORY: '', FUND_SCHONEN_GH: join(dir, 'gibt-es-nicht.mjs') } })
  pruefe('Abruf scheitert: Exit 1 mit Fehlertext', ohne.status === 1 && /gescheitert/.test(ohne.stderr), [ohne.status, ohne.stderr])
  pruefe('Abruf scheitert: Grund ist der fehlende Repository-Name', /GITHUB_REPOSITORY fehlt/.test(ohne.stderr), ohne.stderr)
  pruefe('Abruf scheitert: Fund bleibt unberührt', lies(`${D}/tmdb-titles.json`) === 'fund-tmdb' && lies(`${D}/source-health.json`) === fundH)
  const keinZeit = sh('node', [werkzeug])
  pruefe('ohne Startzeit: Exit 2 mit Aufrufhinweis', keinZeit.status === 2 && /Aufruf: node tools\/fund-schonen\.mjs/.test(keinZeit.stderr), [keinZeit.status, keinZeit.stderr])

  const lauf = sh('node', [werkzeug, FUND, '--aenderungen', aend, '--hinweis', hinweis])
  pruefe('Lauf endet mit Exit 0 und Schlusszeile', lauf.status === 0 && /3 verworfen/.test(lauf.stdout), [lauf.status, lauf.stdout, lauf.stderr])
  pruefe('Schlusszeile zählt Übernommene und Verworfene (auch neue Dateien)', /Fund schonen: 3 Datei\(en\) übernommen, 3 verworfen\./.test(lauf.stdout), lauf.stdout)
  pruefe('neue Datei, auf main später angelegt: entfernt', !existsSync(join(dir, `${D}/zusatz-verworfen.json`)))
  pruefe('später geänderte Datei: main-Stand zurück', lies(`${D}/tmdb-titles.json`) === 'main-tmdb')
  pruefe('Fund-Löschung einer später geänderten Datei: Datei wieder da', existsSync(join(dir, `${D}/weg.json`)) && lies(`${D}/weg.json`) === 'main-weg')
  pruefe('unveränderte Datei: Fund bleibt', lies(`${D}/adn.json`) === 'fund-adn')
  pruefe('neue Datei ohne Änderung auf main: bleibt', lies(`${D}/neu-und-spaet.json`) === 'fund-neu')
  const hh = JSON.parse(lies(`${D}/source-health.json`))
  pruefe('Gesundheit: verworfene Quelle bleibt auf main', hh['tmdb-titles'].lastCount === 2 && hh.neu.lastCount === 5, hh)
  pruefe('Gesundheit: Dateiende ohne Zeilenumbruch', !lies(`${D}/source-health.json`).endsWith('\n'))
  pruefe('Protokoll nennt jede verworfene Datei', lauf.stdout.includes(`${D}/tmdb-titles.json`) && lauf.stdout.includes(`${D}/weg.json`), lauf.stdout)
  pruefe('Hinweisdatei für den PR nennt Zahl und Dateien ohne data/', lies('../' + `fund-schonen-hinweis-${process.pid}.txt`) === '3 Datei(en) verworfen, auf main neuer: tmdb-titles.json, weg.json, zusatz-verworfen.json', lies('../' + `fund-schonen-hinweis-${process.pid}.txt`))
  // Zweiter Lauf, nichts mehr später geändert: kein Hinweistext, keine Verworfen-Zeilen
  writeFileSync(aend, '{}')
  const still = sh('node', [werkzeug, FUND, '--aenderungen', aend, '--hinweis', hinweis])
  pruefe('nichts verworfen: Hinweisdatei leer, Protokoll ohne Dateizeilen', still.status === 0 && lies('../' + `fund-schonen-hinweis-${process.pid}.txt`) === '' && !/verworfen \(auf main/.test(still.stdout) && /0 verworfen\./.test(still.stdout), [still.status, still.stdout])
  // Fund löscht die Gesundheitsdatei: der Stand von main kommt zurück statt eines Fehlers
  rmSync(join(dir, `${D}/source-health.json`))
  const ohneH = sh('node', [werkzeug, FUND, '--aenderungen', aend])
  pruefe('Fund ohne Gesundheitsdatei: Stand von main', ohneH.status === 0 && lies(`${D}/source-health.json`) === mainH, [ohneH.status, ohneH.stderr])
  // Handdatei fehlt: Abbruch mit Grund, der Fund wird nicht ungefiltert eingereicht
  rmSync(join(dir, `${D}/tmdb-von-hand.yaml`))
  const ohneHand = sh('node', [werkzeug, FUND, '--aenderungen', aend])
  pruefe('Handdatei fehlt: Exit 1 mit Grund', ohneHand.status === 1 && /tmdb-von-hand\.yaml fehlt: die ohne-Schlüssel/.test(ohneHand.stderr), [ohneHand.status, ohneHand.stderr])
  rmSync(aend, { force: true })
  rmSync(hinweis, { force: true })
} finally {
  rmSync(dir, { recursive: true, force: true })
}

// Verdrahtung im Workflow (geparstes YAML): Schritt zwischen Einspielen und Einreichen, ohne Ausnahme, Hinweis im PR-Titel
function schrittProbleme(doc) {
  const s = doc.jobs.nachliefern.steps
  const lauf = (x) => String(x.run ?? '')
  const iEin = s.findIndex((x) => /cp -r/.test(lauf(x)))
  const iSchonen = s.findIndex((x) => /tools\/fund-schonen\.mjs/.test(lauf(x)))
  const iReichen = s.findIndex((x) => String(x.uses ?? '').endsWith('/einreichen'))
  const p = []
  if (iSchonen < 0) return ['Schritt „Funde schonen“ fehlt']
  if (!(iEin >= 0 && iEin < iSchonen)) p.push('Schonen steht nicht nach dem Einspielen')
  if (!(iReichen > iSchonen)) p.push('Schonen steht nicht vor dem Einreichen')
  const x = s[iSchonen]
  if (x['continue-on-error'] || x.if) p.push('Schonen ist übergehbar (continue-on-error oder if)')
  if (/fund-schonen\.mjs[^\n]*\|/.test(lauf(x))) p.push('Exit-Code von Schonen geht in einer Pipe verloren')
  if (!(x.env?.GH_TOKEN && /createdAt/.test(lauf(x)) && /\$LAUF|inputs\.lauf/.test(JSON.stringify(x)))) p.push('Startzeit des Fundlaufs oder Token fehlt')
  if (!/fund-schonen\.mjs[^\n]*--hinweis "\$RUNNER_TEMP\/([\w.-]+)"/.test(lauf(x)) || !lauf(x).includes(`$(cat "$RUNNER_TEMP/${/--hinweis "\$RUNNER_TEMP\/([\w.-]+)"/.exec(lauf(x))?.[1]}")`)) p.push('Hinweisdatei wird nicht angefordert oder nicht gelesen')
  if (!String(s[iReichen]?.with?.nachricht ?? '').includes(`steps.${x.id}.outputs.hinweis`)) p.push('Hinweis fehlt im PR-Titel')
  return p
}
const wfText = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'workflows', 'fund-nachliefern.yml'), 'utf8')
const wf = parseYaml(wfText)
pruefe('Workflow: Schonen verdrahtet (Reihenfolge, nicht übergehbar, Hinweis)', schrittProbleme(wf).length === 0, schrittProbleme(wf))
const kopie = () => JSON.parse(JSON.stringify(wf))
const ohneS = kopie()
ohneS.jobs.nachliefern.steps = ohneS.jobs.nachliefern.steps.filter((x) => !/fund-schonen/.test(String(x.run ?? '')))
pruefe('Workflow rot: Schritt fehlt', schrittProbleme(ohneS).length === 1)
const nach = kopie()
const st = nach.jobs.nachliefern.steps
st.push(st.splice(st.findIndex((x) => /fund-schonen/.test(String(x.run ?? ''))), 1)[0])
pruefe('Workflow rot: Schritt nach dem Einreichen', schrittProbleme(nach).some((z) => /vor dem Einreichen/.test(z)), schrittProbleme(nach))
const vor = kopie()
const sv = vor.jobs.nachliefern.steps
sv.unshift(sv.splice(sv.findIndex((x) => /fund-schonen/.test(String(x.run ?? ''))), 1)[0])
pruefe('Workflow rot: Schritt vor dem Einspielen', schrittProbleme(vor).some((z) => /nach dem Einspielen/.test(z)), schrittProbleme(vor))
const frei = kopie()
frei.jobs.nachliefern.steps.find((x) => /fund-schonen/.test(String(x.run ?? '')))['continue-on-error'] = true
pruefe('Workflow rot: continue-on-error', schrittProbleme(frei).some((z) => /übergehbar/.test(z)))
const pipe = kopie()
const sp = pipe.jobs.nachliefern.steps.find((x) => /fund-schonen/.test(String(x.run ?? '')))
sp.run = sp.run.replace(/(fund-schonen\.mjs[^\n]*)/, '$1 | tee x.log')
pruefe('Workflow rot: Pipe verschluckt den Exit-Code', schrittProbleme(pipe).some((z) => /Pipe/.test(z)))
const ohneH = kopie()
const sr = ohneH.jobs.nachliefern.steps.find((x) => String(x.uses ?? '').endsWith('/einreichen'))
sr.with.nachricht = 'chore(data): Fund nachgeliefert'
pruefe('Workflow rot: Hinweis nicht im Titel', schrittProbleme(ohneH).some((z) => /Titel/.test(z)))

// Echter gh-Weg mit Attrappe (Antwortform wie `gh api repos/…/commits`): Treffer → verworfen, [] → übernommen, Fehler → 3 Versuche, dann Exit 1
const dir2 = mkdtempSync(join(tmpdir(), 'fund-schonen-gh-'))
try {
  const attrappe = join(dir2, 'gh-attrappe.mjs')
  writeFileSync(attrappe, `import { appendFileSync, readFileSync } from 'node:fs'
const url = process.argv[3]
appendFileSync(${JSON.stringify(join(dir2, 'aufrufe.log'))}, url + '\\n')
const pfad = decodeURIComponent(/path=([^&]*)/.exec(url)[1])
if (!url.includes('sha=main') || !url.includes('since=2026-11-10T04%3A00%3A00Z') || !/per_page=1(&|$)/.test(url)) { console.log('[]'); process.exit(0) }
if (pfad.endsWith('kaputt.json')) { console.error('HTTP 502 Aufruf ' + readFileSync(${JSON.stringify(join(dir2, 'aufrufe.log'))}, 'utf8').trim().split('\\n').length); process.exit(1) }
if (pfad.endsWith('format.json')) { console.log('{"message":"Not Found"}'); process.exit(0) }
if (pfad.endsWith('ohnedatum.json')) { console.log('[{"sha":"abc"}]'); process.exit(0) }
if (pfad.endsWith('sonder b&c.json')) { console.log(JSON.stringify([{ sha: 'abc', commit: { committer: { date: '2026-11-12T08:00:00Z' } } }])); process.exit(0) }
console.log(pfad.endsWith('neuer.json') ? JSON.stringify([{ sha: 'abc', commit: { committer: { date: '2026-11-12T08:00:00Z' } } }]) : '[]')
`)
  const repo = join(dir2, 'repo')
  mkdirSync(join(repo, D), { recursive: true })
  const sh2 = (befehl, args, env = {}) => spawnSync(befehl, args, { cwd: repo, encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, FUND_SCHONEN_GH: attrappe, GITHUB_REPOSITORY: 'o/r', ...env } })
  const g2 = (...a) => sh2('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a])
  g2('init', '-q', '-b', 'main')
  writeFileSync(join(repo, D, 'tmdb-von-hand.yaml'), '# keine Einträge\n')
  for (const n of ['neuer', 'alter', 'kaputt', 'format', 'ohnedatum', 'sonder b&c']) writeFileSync(join(repo, D, `${n}.json`), `main-${n}`)
  const gesundheit = (lastRun) => JSON.stringify({ adn: { lastOk: lastRun, lastRun, lastCount: 1 } })
  writeFileSync(join(repo, D, 'source-health.json'), gesundheit('2026-11-01T00:00:00Z'))
  g2('add', '.')
  g2('commit', '-q', '-m', 'main')
  const aufrufe = () => readFileSync(join(dir2, 'aufrufe.log'), 'utf8').trim().split('\n')
  const zaehle = () => aufrufe().length
  for (const n of ['neuer', 'alter', 'sonder b&c']) writeFileSync(join(repo, D, `${n}.json`), `fund-${n}`)
  writeFileSync(join(repo, D, 'source-health.json'), gesundheit('2026-11-10T05:00:00Z'))
  const ok = sh2('node', [werkzeug, FUND])
  pruefe('gh-Weg: Exit 0, Antwort mit Commit verwirft', ok.status === 0 && readFileSync(join(repo, D, 'neuer.json'), 'utf8') === 'main-neuer', [ok.status, ok.stderr])
  pruefe('gh-Weg: leere Antwort übernimmt', readFileSync(join(repo, D, 'alter.json'), 'utf8') === 'fund-alter')
  pruefe('gh-Weg: Pfad mit Leerzeichen und & wird kodiert abgefragt und verworfen', readFileSync(join(repo, D, 'sonder b&c.json'), 'utf8') === 'main-sonder b&c')
  pruefe('gh-Weg: genau ein Abruf je Fund-Datei, nie für die Gesundheitsdatei', zaehle() === 3 && !aufrufe().some((z) => z.includes('source-health')), aufrufe())
  pruefe('gh-Weg: Gesundheitsdatei des Funds wird übernommen', JSON.parse(readFileSync(join(repo, D, 'source-health.json'), 'utf8')).adn.lastRun === '2026-11-10T05:00:00Z')
  for (const n of ['kaputt', 'format', 'ohnedatum']) {
    writeFileSync(join(repo, D, `${n}.json`), `fund-${n}`)
    const vorher = aufrufe().filter((z) => z.includes(n)).length
    const r = sh2('node', [werkzeug, FUND])
    const fuerDatei = aufrufe().filter((z) => z.includes(n)).length - vorher
    pruefe(`gh-Weg ${n}: Exit 1 mit Fehlertext`, r.status === 1 && /gescheitert/.test(r.stderr), [r.status, r.stderr])
    pruefe(`gh-Weg ${n}: genau 3 Versuche für die Datei`, fuerDatei === 3 && /Versuch 3 von 3/.test(r.stderr) && !/Versuch 0 von 3|Versuch 4 von 3/.test(r.stderr), [fuerDatei, r.stderr])
    if (n === 'kaputt') pruefe('gh-Weg kaputt: die Meldung ist die des letzten Versuchs', [...r.stderr.matchAll(/Aufruf (\d+)/g)].at(-1)?.[1] === String(zaehle()), [zaehle(), r.stderr])
    if (n === 'format') pruefe('gh-Weg format: Grund ist die fehlende Commit-Liste', /keine Commit-Liste/.test(r.stderr.split('gescheitert:').at(-1)), r.stderr)
    if (n === 'ohnedatum') pruefe('gh-Weg ohnedatum: Antwort ohne Datum scheitert', /ohne lesbares Datum/.test(r.stderr.split('gescheitert:').at(-1)), r.stderr)
    pruefe(`gh-Weg ${n}: Fund bleibt unberührt`, readFileSync(join(repo, D, `${n}.json`), 'utf8') === `fund-${n}`)
    g2('checkout', 'HEAD', '--', `${D}/${n}.json`)
  }
} finally {
  rmSync(dir2, { recursive: true, force: true })
}

// `ohne`-Schlüssel der Handdatei fliegen aus den übernommenen TMDB-Dateien; eine der drei Dateien hat der Fund gelöscht (kein Fehler), eine nicht übernommene bleibt unberührt
const dir3 = mkdtempSync(join(tmpdir(), 'fund-schonen-ohne-'))
try {
  const sh3 = (befehl, args) => spawnSync(befehl, args, { cwd: dir3, encoding: 'utf8', timeout: 60000, windowsHide: true })
  const g3 = (...a) => sh3('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a])
  g3('init', '-q', '-b', 'main')
  mkdirSync(join(dir3, D))
  writeFileSync(join(dir3, D, 'tmdb-von-hand.yaml'), '- anilistId: 5\n  ohne: true\n- anilistId: 6\n  tmdbId: 1\n')
  writeFileSync(join(dir3, D, 'tmdb-titles.json'), '{"6":1}')
  writeFileSync(join(dir3, D, 'tmdb-folgen.json'), '{"5":1}')
  writeFileSync(join(dir3, D, 'tmdb-banner.json'), '{"5":1}')
  g3('add', '.')
  g3('commit', '-q', '-m', 'main')
  writeFileSync(join(dir3, D, 'tmdb-titles.json'), '{"5":1,"6":2}')
  writeFileSync(join(dir3, D, 'tmdb-folgen.json'), '{"5":2,"6":3}')
  rmSync(join(dir3, D, 'tmdb-banner.json'))
  const aend3 = join(dir3, 'aend.json')
  writeFileSync(aend3, JSON.stringify({ [`${D}/tmdb-titles.json`]: null, [`${D}/tmdb-banner.json`]: null, [`${D}/tmdb-folgen.json`]: '2026-11-12T00:00:00Z' }))
  const r3 = sh3('node', [werkzeug, FUND, '--aenderungen', aend3])
  pruefe('ohne: Lauf mit fehlender Banner-Datei endet mit Exit 0', r3.status === 0, [r3.status, r3.stderr])
  pruefe('ohne: Schlüssel aus der übernommenen Datei entfernt, Protokollzeile', readFileSync(join(dir3, D, 'tmdb-titles.json'), 'utf8') === '{"6":2}' && r3.stdout.includes('ohne (tmdb-von-hand): 5 aus data/tmdb-titles.json entfernt'), [r3.stdout, r3.stderr])
  pruefe('ohne: verworfene Datei trägt den Stand von main, nicht bearbeitet', readFileSync(join(dir3, D, 'tmdb-folgen.json'), 'utf8') === '{"5":1}' && !r3.stdout.includes('tmdb-folgen.json entfernt'), r3.stdout)
} finally {
  rmSync(dir3, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`fund-schonen: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('fund-schonen: Entscheidung (Grenze Startzeit, Gesundheitsdatei), Quelle→Datei, Gesundheit zusammenführen, Prozesslauf mit echtem git, gh-Attrappe (Treffer, leer, 502, falsches Format, 3 Versuche), Workflow-Verdrahtung (7 Fälle): alles grün')
