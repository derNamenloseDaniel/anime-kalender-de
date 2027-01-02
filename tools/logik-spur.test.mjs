/**
 * Lesespur von `check:logic` (tools/logik-spur.mjs): Auswertung der strace-Zeilen, Auswahl, Kommandozeile, `--ohne` und `--spur` im Läufer.
 * Was hier ausgelassen wird, prüft der Bestandsbau nicht; jeder Zweifel muss „läuft“ heißen. Mit `strace` (Linux, in der CI Pflicht) auch an echten Zugriffen.
 * Aufruf: node tools/logik-spur.test.mjs
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import yaml from 'js-yaml'
import { unterSpur } from './lauf-tempo.mjs'
import { BOT_DATEIEN_OHNE_LESER } from './pr-nachrechnen-bot-pfade.mjs'
import { BEWEGLICH, GUELTIG_STUNDEN, auswerten, geaendert, main, spurBauen, waehlen } from './logik-spur.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const wegwerf = realpathSync(mkdtempSync(join(tmpdir(), 'logik-spur-')))
let faelle = 0
const gleich = (ist, soll, name) => {
  assert.deepEqual(ist, soll, name)
  faelle += 1
}

// Datenpfad-Namen zusammengesetzt: der Schreibziel-Scanner liest data/-Literale als Ziele.
const D = 'data'
const W = '/repo'
const PRUEF = 'pipeline/check-x.ts'
const oeffne = (pfad, flags = 'O_RDONLY|O_CLOEXEC') => `7 openat(AT_FDCWD<${W}>, "${pfad}", ${flags}) = 3<${W}/${pfad}>`
const selbst = oeffne(PRUEF)
const spur = (...zeilen) => auswerten([selbst, ...zeilen].join('\n'), W, PRUEF)

try {
  // 1. Auswertung: was zählt als gelesen, was als „immer“.
  gleich(spur(oeffne(`${D}/tv.json`)), { liest: [`${D}/tv.json`], ordner: [], immer: null }, 'gelesene Datendatei')
  gleich(spur(`7 statx(AT_FDCWD<${W}>, "${D}/fehlt.json", 0, STATX_ALL, 0x1) = -1 ENOENT (x)`).liest, [`${D}/fehlt.json`], 'auch eine vergebliche Nachfrage zählt')
  gleich(spur(`7 access("${W}/${D}/a.json", F_OK) = 0`).liest, [`${D}/a.json`], 'absoluter Pfad ohne Ordnerbezug')
  gleich(spur(`7 access("${D}/b.json", F_OK) = 0`).liest, [`${D}/b.json`], 'relativer Pfad ohne Ordnerbezug gilt ab der Wurzel')
  gleich(spur(`7 openat(AT_FDCWD<${W}/tools>, "../${D}/c.json", O_RDONLY) = 3<${W}/${D}/c.json>`).liest, [`${D}/c.json`], 'relativ zum Arbeitsordner des Prozesses')
  gleich(spur(`7 openat(AT_FDCWD<${W}>, "/tmp/x/verweis", O_RDONLY) = 3<${W}/${D}/d.json>`).liest, [`${D}/d.json`], 'über einen Verweis geöffnet: der Vermerk nennt das Ziel')
  gleich(spur(`7 statx(AT_FDCWD<${W}/tools>, "../${D}/e.json", 0, 0, 0x1) = -1 ENOENT (x)`).liest, [`${D}/e.json`], 'vergeblich und relativ: ohne Vermerk zählt der Arbeitsordner')
  gleich(spur(`7 symlinkat("${W}/${D}", AT_FDCWD<${W}>, "/tmp/x/daten") = 0`).liest, [], 'Verweis auf den Datenordner selbst ist keine Datei')
  gleich(spur(oeffne(`${D}/proposals`, 'O_RDONLY|O_DIRECTORY')), { liest: [], ordner: [`${D}/proposals`], immer: null }, 'Ordnerauflistung')
  gleich(spur(oeffne(D, 'O_RDONLY|O_DIRECTORY')).ordner, [D], 'Auflistung des Datenordners')
  gleich(spur(oeffne('tools/x.mjs'), oeffne('package.json'), `7 openat(AT_FDCWD<${W}>, "/usr/lib/x", O_RDONLY) = 3`), { liest: [], ordner: [], immer: null }, 'Code und Fremdes stehen nicht in der Spur')
  gleich(spur(oeffne('.git/index')).immer, 'liest git', 'git-Leser läuft immer')
  gleich(spur(`7 statx(AT_FDCWD<${W}>, ".git", 0, STATX_ALL, 0x1) = 0`).immer, null, 'nur nach .git gefragt: kein git-Leser')
  gleich(spur(oeffne(`${D}/cache/roh.json`)).immer, `fasst ${D}/cache an`, 'unversionierter Cache: immer')
  gleich(spur(`7 statx(AT_FDCWD<${W}>, "public/data/titles.json", 0, 0, 0x1) = -1 ENOENT (x)`).immer, 'fasst public/data an', 'gebauter Bestand: immer')
  gleich(spur(`7 chdir("${W}/${D}") = 0`).immer, `wechselt nach ${D}`, 'Wechsel in den Datenordner: relative Pfade wären falsch zugeordnet')
  gleich(spur(`7 chdir("${W}/tools") = 0`).immer, null, 'Wechsel in einen Code-Ordner ist harmlos')
  gleich(auswerten(oeffne(`${D}/tv.json`), W, PRUEF).immer, 'Spur ohne die Prüfdatei', 'ohne die Prüfdatei selbst ist die Spur wertlos')
  gleich(auswerten('', W, PRUEF).immer, 'Spur ohne die Prüfdatei', 'leere Spur: immer')
  gleich(auswerten(`7 statx(AT_FDCWD<${W}>, "${PRUEF}", 0, 0, 0x1) = 0`, W, PRUEF).immer, 'Spur ohne die Prüfdatei', 'die Prüfdatei nur angefragt, nie geöffnet: immer')
  for (const [pfad, soll] of [[`${D}/x.json`, true], [`${D}/cache/x`, false], ['daniel-zum-abarbeiten/x.md', true], ['public/og/k.txt', true], ['extension/offene-a.js', true], ['extension/amazon.js', false], ['public/data/x.json', false], ['tools/data/x.json', false]]) {
    gleich(BEWEGLICH.test(pfad), soll, `beweglich ${pfad}`)
  }

  // Eingaben ohne Dateistand und Netz: beides sieht die Auswahl nicht, also immer.
  const ohneLeser = BOT_DATEIEN_OHNE_LESER.filter((p) => p.startsWith(`${D}/`))
  const ordnerOhne = ohneLeser.find((p) => p.endsWith('-raw'))
  assert.ok(ohneLeser.length > 2 && ordnerOhne, 'die Liste der Bot-Dateien ohne Leser ist gelesen')
  for (const pfad of ohneLeser) gleich(spur(oeffne(pfad)).immer, `fasst ${pfad} ohne Dateistand an`, `ohne Stand: ${pfad}`)
  gleich(spur(oeffne(ordnerOhne, 'O_RDONLY|O_DIRECTORY')).immer, `fasst ${ordnerOhne} ohne Dateistand an`, 'Auflistung eines Ordners ohne Dateistände')
  gleich(spur(oeffne('public/og', 'O_RDONLY|O_DIRECTORY')).immer, 'fasst public/og ohne Dateistand an', 'dort liegen Bot-Bilder ohne Dateistand')
  const muster = readFileSync(join(WURZEL, '.gitignore'), 'utf8').split(/\r?\n/).filter((z) => /^(data|daniel-zum-abarbeiten|public\/og|extension\/offene-)/.test(z))
  assert.ok(muster.length >= 5, 'die Regeln der .gitignore sind gelesen')
  for (const m of muster) {
    const pfad = m.replace(/\/$/, '/x').replaceAll('*', 'x')
    assert.notEqual(spur(oeffne(pfad)).immer, null, `ignorierter Ort ohne Dateistand: ${m}`)
  }
  const verbinde = (adresse, port, familie = 'AF_INET') => spur(`7 connect(21<socket:[5]>, {sa_family=${familie}, sin_port=htons(${port}), sin_addr=inet_addr("${adresse}")}, 16) = -1 EINPROGRESS (x)`).immer
  gleich(verbinde('140.82.121.6', 443), 'spricht mit dem Netz', 'fremde Adresse')
  gleich(verbinde('127.0.0.53', 53), 'spricht mit dem Netz', 'Namensauflösung über den Rechner selbst')
  gleich([verbinde('127.0.0.1', 8080), verbinde('::1', 8080, 'AF_INET6')], [null, null], 'eigener Rechner')
  gleich(spur('7 connect(3<socket:[6]>, {sa_family=AF_UNIX, sun_path="/run/x"}, 110) = 0').immer, null, 'Unix-Socket ist kein Netz')

  // 2. Spur bauen: ein Rot zählt nie als auslassbar.
  const text = (p) => [`7 openat(AT_FDCWD<${W}>, "${p}", O_RDONLY) = 3`, oeffne(`${D}/tv.json`)].join('\n')
  const gebaut = spurBauen([{ datei: 'a.ts', status: 0, text: text('a.ts') }, { datei: 'b.ts', status: 2, text: text('b.ts') }], W, [['a.ts', 'h1']], Date.parse('2027-01-01T10:00:00Z'))
  gleich(gebaut.zeit, '2027-01-01T10:00:00.000Z', 'Zeitpunkt')
  gleich(gebaut.dateien, { 'a.ts': 'h1' }, 'Dateistände')
  gleich([gebaut.pruefungen['a.ts'].immer, gebaut.pruefungen['b.ts'].immer], [null, 'im Spur-Lauf rot (Exit 2)'], 'rote Prüfung läuft immer')

  // 3. Auswahl.
  const jetzt = Date.parse('2027-01-01T12:00:00Z')
  const basis = {
    zeit: '2027-01-01T10:00:00Z',
    dateien: { 'tools/a.mjs': '1', [`${D}/tv.json`]: '1', [`${D}/news.json`]: '1', [`${D}/proposals/p.json`]: '1' },
    pruefungen: {
      tv: { liest: [`${D}/tv.json`], ordner: [], immer: null },
      news: { liest: [`${D}/news.json`], ordner: [], immer: null },
      ordner: { liest: [], ordner: [`${D}/proposals`], immer: null },
      neu: { liest: [`${D}/neu.json`], ordner: [], immer: null },
      nie: { liest: [], ordner: [], immer: null },
      git: { liest: [], ordner: [], immer: 'liest git' },
    },
  }
  const stand = (aenderung = {}) => Object.entries({ ...basis.dateien, ...aenderung }).filter(([, h]) => h !== null)
  const aus = (aenderung) => waehlen(basis, stand(aenderung), jetzt).aus
  gleich(aus(), ['tv', 'news', 'ordner', 'neu', 'nie'], 'nichts geändert: alles außer „immer“ darf weg')
  gleich(aus({ [`${D}/tv.json`]: '2' }), ['news', 'ordner', 'neu', 'nie'], 'geänderte Datei: ihr Leser läuft')
  gleich(aus({ [`${D}/news.json`]: null }), ['tv', 'ordner', 'neu', 'nie'], 'gelöschte Datei: ihr Leser läuft')
  gleich(aus({ [`${D}/neu.json`]: '1' }), ['tv', 'news', 'ordner', 'nie'], 'neue Datei, vorher vergeblich gesucht: läuft')
  gleich(aus({ [`${D}/neu.json/tief.json`]: '1' }), ['tv', 'news', 'ordner', 'nie'], 'ein angefragter Pfad wird zum Ordner: läuft')
  gleich(aus({ [`${D}/proposals/q.json`]: '1' }), ['tv', 'news', 'neu', 'nie'], 'neue Datei in aufgelistetem Ordner: läuft')
  gleich(aus({ [`${D}/proposals/tief/q.json`]: '1' }), ['tv', 'news', 'neu', 'nie'], 'auch tiefer unter dem Ordner')
  gleich(aus({ [`${D}/proposals-alt.json`]: '1' }), ['tv', 'news', 'ordner', 'neu', 'nie'], 'gleicher Namensanfang ist nicht der Ordner')
  gleich(waehlen(basis, stand({ 'tools/a.mjs': '2', [`${D}/tv.json`]: '2' }), jetzt), { voll: 'seit der Spur geändert: tools/a.mjs' }, 'Code geändert: voll')
  gleich(waehlen(basis, stand({ 'tools/neu.mjs': '1' }), jetzt).voll, 'seit der Spur geändert: tools/neu.mjs', 'neue Code-Datei: voll')
  gleich(waehlen(basis, stand({ 'tools/a.mjs': null }), jetzt).voll, 'seit der Spur geändert: tools/a.mjs', 'gelöschte Code-Datei: voll')
  gleich(waehlen(basis, stand({ a: '1', b: '1', c: '1', e: '1' }), jetzt).voll, 'seit der Spur geändert: a, b, c und 1 weitere', 'Grund nennt drei Pfade')
  const um = (ms) => waehlen(basis, stand(), Date.parse(basis.zeit) + ms)
  gleich([Boolean(um(GUELTIG_STUNDEN * 3_600_000).aus), Boolean(um(GUELTIG_STUNDEN * 3_600_000 + 1).voll), Boolean(um(-1).voll)], [true, true, true], 'Spur gilt 24 h, nie aus der Zukunft')
  gleich([Boolean(um(24 * 3_600_000).aus), Boolean(um(24 * 3_600_000 + 1).voll)], [true, true], 'die Frist ist genau ein Tag')
  gleich(Boolean(waehlen({ ...basis, zeit: undefined }, stand(), jetzt).voll), true, 'Spur ohne Zeit: voll')
  gleich(geaendert({ a: '1', b: '1' }, [['b', '2'], ['c', '1']]), ['a', 'b', 'c'], 'geändert, neu, gelöscht')

  // 4. Kommandozeile in einem Wegwerf-Repo.
  const repo = join(wegwerf, 'repo')
  mkdirSync(join(repo, D), { recursive: true })
  writeFileSync(join(repo, D, 'tv.json'), '1')
  execFileSync('git', ['init', '-q'], { cwd: repo, windowsHide: true, timeout: 60_000 })
  const echt = join(wegwerf, 'spur.json')
  const ausDatei = join(wegwerf, 'aus.txt')
  const ruf = (inhalt) => {
    const zeilen = []
    rmSync(ausDatei, { force: true })
    if (inhalt === undefined) rmSync(echt, { force: true })
    else writeFileSync(echt, inhalt)
    const code = main(['waehlen', echt, ausDatei], repo, (z) => zeilen.push(z), jetzt)
    return { code, text: zeilen.join('\n'), aus: existsSync(ausDatei) ? readFileSync(ausDatei, 'utf8') : null }
  }
  const nichts = { liest: [], ordner: [], immer: null }
  const leser = { liest: [`${D}/tv.json`], ordner: [], immer: null }
  const datei = (pruefungen, dateien = { [`${D}/tv.json`]: 'alt' }) => JSON.stringify({ zeit: basis.zeit, dateien, pruefungen })
  const gut = ruf(datei({ 'p/nie.ts': nichts, 'p/tv.ts': leser }))
  gleich([gut.code, gut.aus], [0, 'p/nie.ts\n'], 'Auswahl geschrieben')
  assert.match(gut.text, /^check:logic lässt 1 von 2 Prüfungen aus: Code gleich, 1 Datendatei\(en\)/)
  gleich([ruf(undefined).code, ruf('{').code, ruf('{"zeit":"x"}').code], [1, 1, 1], 'fehlende oder kaputte Spur: voll')
  gleich(ruf(undefined).text, 'check:logic voll: keine Lesespur vorhanden', 'Grund steht im Log')
  const leer = ruf(datei({ 'p/tv.ts': leser }))
  gleich([leer.code, leer.aus, leer.text], [1, null, 'check:logic voll: nichts auslassbar'], 'nichts auslassbar: voll')
  gleich(ruf(datei({ 'p/nie.ts': nichts }, { 'tools/weg.mjs': '1' })).code, 1, 'Code-Unterschied: Exit 1')
  gleich([main(['waehlen', echt], repo, () => {}), main(['anders', echt, ausDatei], repo, () => {})], [2, 2], 'falscher Aufruf: Exit 2')

  // 4b. bauen: Rohspuren samt Exit-Codes zur Spur.
  const roh = join(wegwerf, 'roh')
  mkdirSync(roh)
  writeFileSync(join(roh, 's0'), [`7 openat(AT_FDCWD<${repo.replace(/\\/g, '/')}>, "p.ts", O_RDONLY) = 3`].join('\n'))
  writeFileSync(join(roh, 'ergebnisse.json'), JSON.stringify([{ datei: 'p.ts', status: 0, spur: 's0' }, { datei: 'q.ts', status: 1, spur: 's0' }]))
  const gebautDatei = join(wegwerf, 'gebaut.json')
  const meldung = []
  gleich(main(['bauen', roh, gebautDatei], repo, (z) => meldung.push(z), jetzt), 0, 'bauen: Exit 0')
  const inhalt = JSON.parse(readFileSync(gebautDatei, 'utf8'))
  gleich([Object.keys(inhalt.dateien), inhalt.zeit, inhalt.pruefungen['q.ts'].immer], [[`${D}/tv.json`], new Date(jetzt).toISOString(), 'im Spur-Lauf rot (Exit 1)'], 'bauen: Dateistände, Zeit, Rot')
  assert.match(meldung[0], /^Lesespur für 2 Prüfungen/)

  // 5. Läufer: `--ohne` lässt genau die genannten aus.
  const marke = (n) => join(wegwerf, `lief-${n}`).replace(/\\/g, '/')
  const pruefungen = ['a', 'b'].map((n) => {
    const p = join(wegwerf, `${n}.mjs`).replace(/\\/g, '/')
    writeFileSync(p, `import { writeFileSync } from 'node:fs'\nwriteFileSync('${marke(n)}', 'ja')\n`)
    return p
  })
  const liste = join(wegwerf, 'liste.txt')
  writeFileSync(liste, `${pruefungen.join('\n')}\n`)
  const ohne = join(wegwerf, 'ohne.txt')
  writeFileSync(ohne, `${pruefungen[0]}\n`)
  const laeufer = (...extra) => spawnSync(process.execPath, [join(WURZEL, 'tools/check-logic-alle.mjs'), liste, 'wegwerf', ...extra], { cwd: WURZEL, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
  const gekuerzt = laeufer('--ohne', ohne)
  gleich([gekuerzt.status, existsSync(marke('a')), existsSync(marke('b'))], [0, false, true], `--ohne: a ausgelassen, b lief ${gekuerzt.stderr}`)

  // 6. Echtes strace: nur unter Linux. In der CI muss es da sein, sonst wäre der Auswerter nie an echten Zeilen geprüft.
  const strace = process.platform === 'linux' && spawnSync('strace', ['-V'], { timeout: 60_000 }).status === 0
  if (process.platform === 'linux' && process.env.CI === 'true') gleich(strace, true, 'CI: strace ist vorhanden')
  if (strace) {
    mkdirSync(join(repo, D, 'ordner'), { recursive: true })
    writeFileSync(join(repo, 'probe.mjs'), `import { spawnSync } from 'node:child_process'\nimport { existsSync, readdirSync, readFileSync } from 'node:fs'\nreadFileSync('${D}/tv.json')\nexistsSync('${D}/fehlt.json')\nreaddirSync('${D}/ordner')\nspawnSync(process.execPath, ['-e', "require('fs').existsSync('${D}/vom-kind.json')"])\n`)
    const ziel = join(wegwerf, 'echt.strace')
    const a = unterSpur({ befehl: process.execPath, args: ['probe.mjs'] }, ziel)
    gleich(spawnSync(a.befehl, a.args, { cwd: repo, timeout: 60_000 }).status, 0, 'Probe unter strace läuft')
    const s = auswerten(readFileSync(ziel, 'utf8'), repo, 'probe.mjs')
    gleich(s, { liest: [`${D}/tv.json`, `${D}/fehlt.json`, `${D}/vom-kind.json`], ordner: [`${D}/ordner`], immer: null }, 'echte strace-Zeilen')
    for (const [adresse, soll] of [['192.0.2.1', 'spricht mit dem Netz'], ['127.0.0.1', null]]) {
      writeFileSync(join(repo, 'netz.mjs'), `import { connect } from 'node:net'\nconst s = connect(9, '${adresse}')\ns.on('error', () => {})\nsetTimeout(() => s.destroy(), 200)\n`)
      const n = unterSpur({ befehl: process.execPath, args: ['netz.mjs'] }, ziel)
      gleich(spawnSync(n.befehl, n.args, { cwd: repo, timeout: 60_000 }).status, 0, 'Netzprobe läuft')
      gleich(auswerten(readFileSync(ziel, 'utf8'), repo, 'netz.mjs').immer, soll, `echter connect nach ${adresse}`)
    }
    const spurZiel = join(wegwerf, 'rohspuren')
    writeFileSync(pruefungen[1], 'process.exit(3)\n')
    const lauf = laeufer('--spur', spurZiel)
    gleich(lauf.status, 0, `--spur endet mit 0, auch bei roter Prüfung ${lauf.stderr}`)
    const datei = join(wegwerf, 'lauf-spur.json')
    gleich(main(['bauen', spurZiel, datei], WURZEL, () => {}), 0, 'bauen')
    const geschrieben = JSON.parse(readFileSync(datei, 'utf8'))
    gleich(geschrieben.pruefungen[pruefungen[1]].immer, 'im Spur-Lauf rot (Exit 3)', 'rote Prüfung läuft immer')
    gleich(Object.keys(geschrieben.pruefungen).length, 2, 'jede gelaufene Prüfung steht in der Spur')
    assert.ok(geschrieben.dateien['package.json'], 'die Spur trägt die Dateistände des Repos')
  } else console.log('logik-spur: ohne strace, die Fälle mit echten Zugriffen laufen nur unter Linux.')

  // 7. Verdrahtung.
  const wf = (n) => yaml.load(readFileSync(join(WURZEL, '.github/workflows', n), 'utf8'))
  const nachlauf = wf('nachlauf.yml').jobs.spur.steps
  const pfad = '/tmp/logik-spur.json'
  gleich(nachlauf.map((s) => s.run).filter((r) => r?.includes('spur')), ['node tools/check-logic-alle.mjs --spur /tmp/logik-spuren', `node tools/logik-spur.mjs bauen /tmp/logik-spuren ${pfad}`], 'nachlauf.yml schreibt die Spur')
  gleich(nachlauf.find((s) => s.uses?.startsWith('actions/cache/save')).with.path, pfad, 'nachlauf.yml legt sie ab')
  const bau = Object.values(wf('bestand-bauen.yml').jobs).flatMap((j) => j.steps ?? [])
  const holen = bau.findIndex((s) => s.name === 'Logik-Spur holen')
  const commit = bau.findIndex((s) => s.name === 'Änderungen committen')
  gleich([bau[holen].with.path, bau[holen].with['restore-keys'], holen < commit], [pfad, 'logik-spur-', true], 'bestand-bauen.yml holt sie vor dem Commit')
  gleich(bau[commit].env.LOGIK_SPUR_DATEI, pfad, 'bestand-bauen.yml reicht sie an commit-data.sh')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log(`logik-spur: ${faelle} Fälle grün.`)
