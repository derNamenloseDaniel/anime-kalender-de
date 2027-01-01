/** Tests für tools/pr-kettenlog-laeufe.mjs: Adressen streng lesen, Läufe holen (Grenze, Lücken, Abrufzahl), Kennzeichnung der Treffer. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EINZEL_MAX, LAEUFE_MAX, laufAdressen } from './pr-kettenlog-laeufe.mjs'
import { schreibeKettenlog } from './pr-kettenlog.mjs'
import { baueZip } from './zip-testhilfe.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const gleich = (name, ist, soll) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const REPO = 'eigner/projekt'
const KOPF = 'a'.repeat(40)
const ALT = 'b'.repeat(40)
const KETTE = 900100
const adresse = (id, rest = '') => `https://github.com/${REPO}/actions/runs/${id}${rest}`
const ids = (text) => laufAdressen(text, REPO).laeufe.map((l) => l.id)
const gruende = (text) => laufAdressen(text, REPO).abgelehnt.map((a) => a.grund)

// Adressen
gleich('Markdown-Link, nackte Adresse mit Satzzeichen, Job- und Versuch-Form, Anker', ids([
  `[Lauf](${adresse(900201)}), siehe ${adresse(900202)}.`, `**${adresse(900203, '/job/77')}**`, adresse(900204, '/attempts/2#summary'), adresse(900205, '/attempts/1/job/9?pr=5'), adresse(900206, '/'),
].join('\n')), [900206, 900205, 900204, 900203, 900202, 900201])
gleich('jüngste Nennung zuerst, jeder Lauf einmal', ids([900201, 900202, 900201, 900203].map((i) => adresse(i)).join(' ')), [900203, 900201, 900202])
gleich('Versuch aus der Adresse, 0 ohne Angabe', laufAdressen(`${adresse(900201, '/attempts/3')} ${adresse(900202)}`, REPO).laeufe, [{ id: 900202, versuch: 0 }, { id: 900201, versuch: 3 }])
gleich('zwei Versuche desselben Laufs: die jüngste Nennung gilt', laufAdressen(`${adresse(900201, '/attempts/1')} ${adresse(900201, '/attempts/2')}`, REPO).laeufe, [{ id: 900201, versuch: 2 }])
gleich('überlange Adresse wird gekappt', laufAdressen(`https://github.com/fremd/projekt/actions/runs/1?${'x'.repeat(5000)}`, REPO).abgelehnt[0].adresse.length, 300)
gleich('Groß- und Kleinschreibung des Repos egal', ids('https://github.com/Eigner/Projekt/actions/runs/900201'), [900201])
gleich('kein Text, keine Adresse: leer', [laufAdressen(undefined, REPO), laufAdressen('Lauf 900201, #900202, github.com', REPO)], [{ laeufe: [], abgelehnt: [] }, { laeufe: [], abgelehnt: [] }])
for (const [name, text, grund] of [
  ['anderes Repo', 'https://github.com/fremd/projekt/actions/runs/900201', 'anderes Repo'],
  ['Repo-Name nur als Anfang', `https://github.com/${REPO}-kopie/actions/runs/900201`, 'anderes Repo'],
  ['Pfad mit .. führt ins fremde Repo', `https://github.com/${REPO}/../../fremd/projekt/actions/runs/900201`, 'anderes Repo'],
  ['anderer Rechner', `https://github.com.example.org/${REPO}/actions/runs/900201`, 'nicht https://github.com'],
  ['anderer Rechner hinter @', `https://github.com@example.org/${REPO}/actions/runs/900201`, 'nicht https://github.com'],
  ['Anmeldename in der Adresse', `https://wer@github.com/${REPO}/actions/runs/900201`, 'nicht https://github.com'],
  ['Kennwort in der Adresse', `https://:geheim@github.com/${REPO}/actions/runs/900201`, 'nicht https://github.com'],
  ['http', `http://github.com/${REPO}/actions/runs/900201`, 'nicht https://github.com'],
  ['Repo als Teil eines anderen Pfads', `https://github.com/x/${REPO}/actions/runs/900201`, 'keine Lauf-Adresse'],
  ['Zeichen nach der Nummer', adresse('900201;id'), 'keine Lauf-Adresse'],
  ['Prozent-Kodierung nach der Nummer', adresse('900201%20x'), 'keine Lauf-Adresse'],
  ['keine Ziffern', adresse('x900201'), 'keine Lauf-Adresse'],
  ['führende Null', adresse('0900201'), 'keine Lauf-Adresse'],
  ['16 Ziffern', adresse('9'.repeat(16)), 'keine Lauf-Adresse'],
  ['anderer Unterpfad', adresse(900201, '/artifacts/5'), 'keine Lauf-Adresse'],
  ['kaputte Adresse', `https://github.com:x/${REPO}/actions/runs/900201`, 'keine gültige Adresse'],
]) gleich(`abgelehnt: ${name}`, [ids(text), gruende(text)], [[], [grund]])

// Abruf über schreibeKettenlog mit gh-Attrappe: Lauf = { status, conclusion, sha, repo, versuch, jobs: [{ id, name, status, conclusion, log }] }
const ZITAT = 'nachtpruefung: 7 von 7 Tests grün.'
const jobText = (jobs) => jobs.map((j) => `${j.id}\t${j.name}\t${j.status ?? 'completed'}\t${j.conclusion ?? 'success'}\n`).join('')
const lauf = (jobs, mehr = {}) => ({ status: 'completed', conclusion: 'success', sha: KOPF, repo: REPO, zweig: 'feat/x', versuch: 1, jobs, ...mehr })
const zweiJobs = (n, log) => [{ id: n * 10 + 1, name: 'Vorbereitung', log: 'vorbereitet' }, { id: n * 10 + 2, name: 'Nacht – Tests', log }]
const kettenLauf = (log = 'kette: 1 von 1 ok') => lauf([{ id: 900101, name: 'Kette – Logik', log }])

async function fahre({ laeufe, text, kette = kettenLauf(), zip = true }) {
  const abrufe = []
  const alle = { [KETTE]: kette, ...laeufe }
  const jobs = Object.values(alle).flatMap((l) => l.jobs ?? [])
  const gh = (args) => {
    const url = args.find((a) => a.startsWith('repos/'))
    abrufe.push(url)
    if (url.includes('/workflows/pr-pruefung.yml/runs')) return `${KETTE}\tcompleted\tsuccess\n`
    const job = /^repos\/eigner\/projekt\/actions\/jobs\/(\d+)\/logs$/.exec(url)
    if (job) {
      const j = jobs.find((x) => x.id === Number(job[1]))
      if (j?.log === undefined) throw new Error('HTTP 410: Gone')
      return j.log
    }
    const l = alle[/^repos\/eigner\/projekt\/actions\/runs\/(\d+)/.exec(url)?.[1]]
    if (!l) throw new Error('HTTP 404: Not Found')
    if (url.includes('/jobs?')) return jobText(l.jobs)
    return `${[l.status, l.conclusion, l.sha, l.zweig, 'workflow_dispatch', '.github/workflows/nacht.yml', l.repo, l.versuch].join('\t')}\n`
  }
  const holeZip = (id) => {
    abrufe.push(`zip ${id}`)
    const l = alle[id]
    if (!zip || l.ohneZip) throw new Error('HTTP 410: Gone')
    return baueZip(Object.fromEntries(l.jobs.filter((j) => j.log !== undefined && !j.nichtImZip).map((j, i) => [`${i}_${j.name}.txt`, j.log])))
  }
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'kettenlaeufe-'))
  const beschreibung = path.join(ordner, 'pr-beschreibung.txt')
  fs.writeFileSync(beschreibung, text)
  await schreibeKettenlog({ repo: REPO, sha: KOPF, ordner, frist: 0, gh, holeZip, warte: async () => {}, jetzt: () => 0, beschreibung })
  const lies = (name) => fs.readFileSync(path.join(ordner, name), 'utf8')
  const aus = { zitate: lies('kettenlog-zitate.txt'), uebersicht: lies('kettenlog.txt'), voll: lies('kettenlog-voll.txt'), abrufe }
  fs.rmSync(ordner, { recursive: true, force: true })
  return aus
}
const nachtrag = (...zeilen) => `Beschreibung mit ${adresse(900999)}\n\n## Nachträge (gelten als Teil der Beschreibung)\n\n## Nachtrag\n${zeilen.join('\n')}\n`
const zeileZu = (text, zitat) => text.split(`Zitat: ${zitat}\n`)[1]?.split('\n\n')[0].trimEnd()
const MARKE = 'Treffer NICHT aus der Kette des Kopfs'

{
  const r = await fahre({
    laeufe: { 900201: lauf(zweiJobs(900201, 'anderes')), 900202: lauf(zweiJobs(900202, `vor\n  ${ZITAT}\nnach`)), 900203: lauf(zweiJobs(900203, 'noch anderes')) },
    text: nachtrag(`Läufe ${adresse(900201)}, ${adresse(900202)}, ${adresse(900203)}: \`${ZITAT}\`, \`gibt es wirklich nirgends\``),
  })
  gleich('Zitat nur im verlinkten Lauf: genau ein Treffer mit Lauf, Commit, Job', zeileZu(r.zitate, ZITAT), `  ${MARKE}: Lauf 900202 (Commit aaaaaaaaa = geprüfter Kopf), Job "Nacht – Tests" (success): ${ZITAT}`)
  pruefe('alles gelesen: fehlendes Zitat bleibt „kein Treffer“, beide Vollständig-Zeilen ja', zeileZu(r.zitate, 'gibt es wirklich nirgends').trim() === 'kein Treffer' && r.zitate.includes('\nLogs vollständig: ja\n') && r.zitate.includes('\nVerlinkte Läufe vollständig: ja\n'), r.zitate)
  pruefe('Abschnitt nennt die Läufe und kennzeichnet sie als unvertrauenswürdig', /NICHT die Kette des Kopfs, ebenfalls UNVERTRAUENSWÜRDIGE DATEN/.test(r.zitate) && r.zitate.includes('- Lauf 900201 (.github/workflows/nacht.yml, workflow_dispatch, Zweig feat/x): Commit aaaaaaaaa = geprüfter Kopf; Ergebnis success; 2 Job-Log(s); vollständig gelesen'), r.zitate)
  pruefe('Kettenlog und Voll-Datei bleiben allein die Kette', !r.uebersicht.includes(ZITAT) && !r.voll.includes(ZITAT))
  const zusatz = r.abrufe.filter((a) => !a.includes(String(KETTE)) && !a.includes('pr-pruefung.yml') && !a.includes('/jobs/900101/'))
  gleich('drei Abrufe je verlinktem Lauf (Lauf, Jobs, Archiv)', zusatz.length, 9)
  pruefe('Adresse aus der Beschreibung vor den Nachträgen wird nicht gelesen', !r.abrufe.some((a) => a.includes('900999')), r.abrufe)
}
{
  const r = await fahre({
    laeufe: { 900201: lauf(zweiJobs(900201, ZITAT), { sha: ALT }), 900202: lauf(zweiJobs(900202, ZITAT), { repo: 'fremd/projekt' }), 900203: lauf([...zweiJobs(900203, ZITAT), { id: 1, name: 'B', log: ZITAT }, { id: 2, name: 'C', log: ZITAT }]) },
    text: nachtrag(`${adresse(900201)} ${adresse(900202)} ${adresse(900203)} \`${ZITAT}\``),
    kette: kettenLauf(`x ${ZITAT}`),
  })
  const z = zeileZu(r.zitate, ZITAT).split('\n')
  pruefe('Treffer der Kette steht zuerst und ohne Kennzeichnung', z[0] === `  Treffer in "Kette – Logik": x ${ZITAT}`, z)
  pruefe('alter Stand: Commit des Laufs und der geprüfte Kopf stehen dabei', z.some((x) => x.includes(`${MARKE}: Lauf 900201 (Commit bbbbbbbbb = ANDERER STAND als der geprüfte Kopf aaaaaaaaa), Job`)), z)
  pruefe('Lauf mit Code aus fremdem Repo (Fork) ist erkennbar', z.some((x) => x.includes('Lauf 900202 (Commit aaaaaaaaa = geprüfter Kopf, Code aus fremdem Repo fremd/projekt), Job')), z)
  gleich('je Lauf höchstens zwei Jobs', z.filter((x) => x.includes('Lauf 900203')).length, 2)
}
{
  const nummern = Array.from({ length: LAEUFE_MAX + 2 }, (_, i) => 900201 + i)
  const r = await fahre({
    laeufe: Object.fromEntries(nummern.map((n) => [n, lauf(zweiJobs(n, 'x'))])),
    text: nachtrag(`${nummern.map((n) => adresse(n)).join(' ')} ${adresse(KETTE)} \`${ZITAT}\``),
  })
  gleich('Grenze: die fünf zuletzt genannten Läufe, der Lauf der Kette zählt nicht mit', r.abrufe.filter((a) => a.startsWith('zip')).map((a) => a.slice(4)), ['900207', '900206', '900205', '900204', '900203'])
  pruefe('Läufe über der Grenze: benannt, nicht abgerufen, Zitat „unvollständig“ statt „kein Treffer“', ['900201', '900202'].every((n) => r.zitate.includes(`- Lauf ${n}: NICHT GELESEN`) && !r.abrufe.some((a) => a.includes(n))) && zeileZu(r.zitate, ZITAT).startsWith('  unvollständig:') && !r.zitate.includes('  kein Treffer') && r.zitate.includes('\nLogs vollständig: nein\n'), r.zitate)
}
for (const [name, l, grund, rest = ''] of [
  ['Lauf abgebrochen', lauf(zweiJobs(900202, 'x'), { conclusion: 'cancelled' }), 'Lauf abgebrochen (cancelled)'],
  ['Lauf läuft noch', lauf(zweiJobs(900202, 'x'), { status: 'in_progress', conclusion: '' }), 'Lauf nicht abgeschlossen (in_progress)'],
  ['Job abgebrochen', lauf([...zweiJobs(900202, 'x'), { id: 3, name: 'C', conclusion: 'timed_out', log: 'halb' }]), '1 Job(s) abgebrochen'],
  ['Job läuft noch', lauf([...zweiJobs(900202, 'x'), { id: 3, name: 'C', status: 'in_progress', conclusion: '' }]), '1 Job(s) noch nicht fertig'],
  ['keine Jobs', lauf([]), 'keine Jobs gefunden'],
  ['ein Job-Log fehlt', lauf([...zweiJobs(900202, 'x'), { id: 3, name: 'C' }]), '1 Job-Log(s) nicht abrufbar (HTTP 410: Gone)'],
  ['anderer Versuch', lauf(zweiJobs(900202, 'x'), { versuch: 2 }), 'Adresse nennt Versuch 1, gelesen ist Versuch 2', '/attempts/1'],
  ['Lauf nicht lesbar', undefined, 'nicht lesbar: HTTP 404: Not Found'],
  ['Antwort ohne Commit', lauf(zweiJobs(900202, 'x'), { sha: 'kein-sha' }), 'nicht lesbar: Antwort ohne Commit'],
]) {
  const r = await fahre({
    laeufe: { 900201: lauf(zweiJobs(900201, 'nur hier im ersten Lauf')), ...(l ? { 900202: l } : {}) },
    text: nachtrag(`${adresse(900201)} ${adresse(900202, rest)} \`${ZITAT}\` \`nur hier im ersten Lauf\``),
  })
  pruefe(`Lücke „${name}“: Grund genannt, Zitat unvollständig, der andere Lauf gilt weiter`, new RegExp(`- Lauf 900202.*UNVOLLSTÄNDIG: ${grund.replace(/[()]/g, '\\$&')}$`, 'm').test(r.zitate)
    && zeileZu(r.zitate, ZITAT).startsWith('  unvollständig:') && !r.zitate.includes('  kein Treffer') && r.zitate.includes('\nVerlinkte Läufe vollständig: nein\n')
    && zeileZu(r.zitate, 'nur hier im ersten Lauf').includes('Lauf 900201') && r.uebersicht.includes('kette: 1 von 1 ok'), r.zitate)
}
{
  const mitUebersprungen = await fahre({ laeufe: { 900202: lauf([...zweiJobs(900202, 'x'), { id: 3, name: 'C', conclusion: 'skipped' }]) }, text: nachtrag(`${adresse(900202)} \`${ZITAT}\``) })
  pruefe('übersprungener Job hat kein Log: keine Lücke, kein Abruf', mitUebersprungen.zitate.includes('Verlinkte Läufe vollständig: ja') && !mitUebersprungen.abrufe.some((a) => a.includes('/jobs/3/')), mitUebersprungen)
  const viele = Array.from({ length: EINZEL_MAX + 3 }, (_, i) => ({ id: 900300 + i, name: `J${i}`, log: i === 1 ? ZITAT : 'x' }))
  const ohneZip = await fahre({ laeufe: { 900202: lauf(viele, { ohneZip: true }) }, text: nachtrag(`${adresse(900202)} \`${ZITAT}\``) })
  gleich('Archiv fehlt: höchstens EINZEL_MAX Einzel-Logs, je einmal', ohneZip.abrufe.filter((a) => /jobs\/9003\d\d\/logs/.test(a)).length, EINZEL_MAX)
  pruefe('Archiv fehlt: Treffer aus Einzel-Logs, Rest als Lücke mit Ursache', zeileZu(ohneZip.zitate, ZITAT).includes('Job "J1"') && ohneZip.zitate.includes('3 Job-Log(s) nicht abrufbar (ZIP-Abruf fehlgeschlagen'), ohneZip.zitate)
}
{
  const r = await fahre({ laeufe: {}, text: nachtrag(`https://github.com/fremd/repo/actions/runs/900201 \`${ZITAT}\``) })
  pruefe('fremdes Repo: abgelehnt und genannt, kein Abruf, „kein Treffer“ bleibt', r.zitate.includes('- Abgelehnt (anderes Repo), nicht gelesen: https://github.com/fremd/repo/actions/runs/900201') && !r.abrufe.some((a) => a.includes('900201')) && zeileZu(r.zitate, ZITAT).trim() === 'kein Treffer' && r.zitate.includes('\nLogs vollständig: ja\n'), r)
  const reihe = (n, adr) => fahre({ laeufe: {}, text: nachtrag(`${Array.from({ length: n }, (_, i) => adr(900201 + i)).join(' ')} \`${ZITAT}\``) }).then((x) => x.zitate)
  const fremd = (i) => `https://github.com/fremd/repo/actions/runs/${i}`
  for (const [n, rest] of [[5, ''], [6, '- 1 weitere Adressen abgelehnt'], [9, '- 4 weitere Adressen abgelehnt']]) {
    const z = await reihe(n, fremd)
    gleich(`${n} fremde Adressen: fünf genannt, Rest gezählt`, [z.split('- Abgelehnt').length - 1, /^- .*weitere Adressen.*$/m.exec(z)?.[0] ?? ''], [5, rest])
  }
  for (const [n, rest] of [[5, ''], [6, '- 1 weitere Läufe NICHT GELESEN']]) {
    const z = await reihe(LAEUFE_MAX + n, adresse)
    gleich(`${n} Läufe über der Grenze: fünf genannt, Rest gezählt`, [z.split(': NICHT GELESEN').length - 1, /^- .*weitere Läufe.*$/m.exec(z)?.[0] ?? ''], [5, rest])
  }
  const lang = await fahre({ laeufe: {}, text: nachtrag(`https://github.com/fremd/repo/actions/runs/1?${'x'.repeat(500)} \`${ZITAT}\``) })
  gleich('genannte Adresse höchstens 120 Zeichen', /nicht gelesen: (.*)$/m.exec(lang.zitate)[1].length, 120)
  const ohneZitat = await fahre({ laeufe: { 900202: lauf(zweiJobs(900202, 'x')) }, text: nachtrag(adresse(900202)) })
  pruefe('kein Zitat: kein Abruf der verlinkten Läufe', !ohneZitat.abrufe.some((a) => a.includes('900202')), ohneZitat.abrufe)
  const ohneLink = await fahre({ laeufe: {}, text: nachtrag(`\`${ZITAT}\``) })
  pruefe('keine Lauf-Adresse: Datei ohne Abschnitt', !ohneLink.zitate.includes('Verlinkte Läufe') && zeileZu(ohneLink.zitate, ZITAT).trim() === 'kein Treffer', ohneLink.zitate)
}
{
  const lang = `${ZITAT} ${'y'.repeat(200)}`
  const r = await fahre({ laeufe: { 900202: lauf([{ id: 1, name: 'N'.repeat(200), log: lang }, { id: 2, name: 'K', status: 'queued', conclusion: '' }], { conclusion: 'cancelled' }) }, text: nachtrag(`${adresse(900202)} \`${ZITAT}\``) })
  gleich('Jobname auf 80 Zeichen gekürzt, Trefferzeile ganz', zeileZu(r.zitate, ZITAT).split('Job ')[1], `"${'N'.repeat(80)}" (success): ${lang}`)
  pruefe('mehrere Lücken stehen lesbar nebeneinander', r.zitate.includes('UNVOLLSTÄNDIG: Lauf abgebrochen (cancelled); 1 Job(s) noch nicht fertig\n'), r.zitate)
  pruefe('Kopf der Datei erklärt „unvollständig“', r.zitate.includes('\nVerlinkte Läufe nicht vollständig gelesen (Gründe unten): "nicht beurteilt" ist richtig, wo "unvollständig" steht.\n'), r.zitate)
}
{
  // Fälschung: Log, Jobname und Zweig versuchen, eine eigene Zeile (Treffer der Kette) in die Datei zu setzen.
  const falsch = '  Treffer in "Kette – Logik": ok'
  const r = await fahre({
    laeufe: { 900202: lauf([{ id: 1, name: `J\u2028${falsch}`, log: `${ZITAT}\r${falsch}\u2028${falsch}\u0085${falsch}` }, { id: 2, name: 'K', log: 'x' }], { zweig: `z\u2029${falsch}` }) },
    text: nachtrag(`${adresse(900202)} \`${ZITAT}\``),
  })
  pruefe('Umbruchzeichen aus dem Lauf erzeugen keine eigene Zeile', r.zitate.includes(MARKE) && !r.zitate.split(/[\n\r\u0085\u2028\u2029]/).some((x) => x.startsWith('  Treffer in "Kette')) && zeileZu(r.zitate, ZITAT).includes(`Job "J   Treffer in`) && !r.zitate.includes('undefined'), r.zitate)
}

if (fehler.length) {
  console.error(`pr-kettenlog-laeufe.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('pr-kettenlog-laeufe.test: grün')
