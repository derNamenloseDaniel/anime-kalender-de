/**
 * `tools/fund-paket.mjs` und sein Aufruf in `tools/quellen-pr.sh` (Schalter QUELLEN_R2, Standard aus; Plan weniger GitHub-Aktivität, Schritt 6).
 * Erwartete Werte stehen als Zahl/Text im Test; das Archiv wird mit dem System-`tar` gelesen, nicht mit dem Schreiber.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { ohneCiToken } from './bau-umgebung.mjs'
import { argumente, manifestBauen, paketSchreiben } from './fund-paket.mjs'

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const sha = (t) => createHash('sha256').update(t).digest('hex')

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const sh = (cwd, befehl, env = {}) => {
  const r = spawnSync('bash', ['-c', befehl], { cwd, encoding: 'utf8', timeout: 120000, env: { ...ohneCiToken(), ...env } })
  return { status: r.status, out: `${r.stdout}${r.stderr}` }
}
const tar = (cwd, ...args) => {
  const r = spawnSync('tar', args, { cwd, encoding: 'utf8', timeout: 30000 })
  return { status: r.status, out: r.stdout, err: r.stderr }
}
const git = 'git -c user.name=t -c user.email=t@t'
const posix = (p) => p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, l) => `/${l.toLowerCase()}`)

const dir = mkdtempSync(join(tmpdir(), 'fund-paket-'))
try {
  // 1. Reine Funktion: Manifest sortiert, Hash und Größe je Datei.
  const m = manifestBauen({
    dateien: [{ pfad: 'data/b.json', inhalt: Buffer.from('bb') }, { pfad: 'data/a.json', inhalt: Buffer.from('äöü') }],
    geloescht: ['data/z.json', 'data/y.json'],
    lauf: 77,
    workflow: 'W',
    job: 'J',
    nachricht: 'N',
    basis: 'abc123',
    zeit: '2026-11-29T10:00:00Z',
  })
  pruefe('Manifest: Format, Lauf als Text, Kopfzeilen', m.format === 1 && m.lauf === '77' && m.workflow === 'W' && m.job === 'J' && m.nachricht === 'N' && m.basis === 'abc123' && m.zeit === '2026-11-29T10:00:00Z', m)
  pruefe('Manifest: Dateien sortiert, mit Hash und Bytes', JSON.stringify(m.dateien) === JSON.stringify([{ pfad: 'data/a.json', sha256: sha('äöü'), bytes: 6 }, { pfad: 'data/b.json', sha256: sha('bb'), bytes: 2 }]), m.dateien)
  pruefe('Manifest: Löschungen sortiert', m.geloescht.join(',') === 'data/y.json,data/z.json', m.geloescht)
  let wirft = ''
  try { argumente(['--fund', 'x']) } catch (e) { wirft = e.message }
  pruefe('Argumente: fehlende Pflichtangabe wirft', wirft === '--ziel fehlt', wirft)

  // 2. Paket aus einem Fund-Ordner im Format von quellen_aufsetzen (files/…, geloescht.txt), mit langem Pfad (> 100 Zeichen) und leerer Datei.
  const fund = join(dir, 'fund')
  const lang = `data/ordner-lang/${'x'.repeat(90)}.json`
  for (const [p, t] of [['data/anisearch.json', '{"v":2}'], ['data/cinestar.json', ''], [lang, 'lang'], ['data/ordner-lang/1.json', 'x'.repeat(600)]]) {
    mkdirSync(dirname(join(fund, 'files', p)), { recursive: true })
    writeFileSync(join(fund, 'files', p), t)
  }
  writeFileSync(join(fund, 'geloescht.txt'), 'data/weg.json\ndata/auch-weg.json\ndata/dritte-weg.json\n')
  const ziel = join(dir, 'ziel')
  const manifest = paketSchreiben({ fundDir: fund, ziel, lauf: 5, workflow: 'refresh-weekly', job: 'anilist', nachricht: 'chore(data): X', basis: 'deadbeef', zeit: '2026-11-29T10:00:00Z' })
  const liste = tar(ziel, '-tzf', 'fund.tar.gz')
  pruefe('tar liest das Archiv', liste.status === 0, liste.err)
  const namen = liste.out.split('\n').map((z) => z.trim().replace(/\/$/, '')).filter((z) => z && !z.endsWith('/')).sort()
  const soll = ['manifest.json', ...['data/anisearch.json', 'data/cinestar.json', lang, 'data/ordner-lang/1.json'].map((p) => `files/${p}`)].sort()
  pruefe('Archiv enthält genau Manifest und die Fund-Dateien', JSON.stringify(namen) === JSON.stringify(soll), namen)
  const imArchiv = JSON.parse(tar(ziel, '-xzOf', 'fund.tar.gz', 'manifest.json').out)
  pruefe('Manifest im Archiv = zurückgegebenes Manifest', JSON.stringify(imArchiv) === JSON.stringify(manifest))
  pruefe('Manifest: vier Dateien, drei Löschungen (alle, sortiert), Basis', imArchiv.dateien.length === 4 && imArchiv.geloescht.join() === 'data/auch-weg.json,data/dritte-weg.json,data/weg.json' && imArchiv.basis === 'deadbeef', imArchiv)
  let hashOk = true
  for (const d of imArchiv.dateien) {
    const inhalt = tar(ziel, '-xzOf', 'fund.tar.gz', `files/${d.pfad}`).out
    if (sha(inhalt) !== d.sha256 || Buffer.byteLength(inhalt) !== d.bytes) hashOk = false
  }
  pruefe('Hash und Größe jeder Datei stimmen mit dem Inhalt im Archiv', hashOk)
  pruefe('Datei über 512 Byte kommt vollständig an', tar(ziel, '-xzOf', 'fund.tar.gz', 'files/data/ordner-lang/1.json').out === 'x'.repeat(600))

  // 2b. Archivzusagen: `manifest.json` zuerst, danach `files/…` sortiert, Zeitstempel 0, gleicher Fund = gleiche Bytes. Die Dateien entstehen in einer Reihenfolge, die weder
  // aufsteigend noch absteigend ist. `readdir` liefert je Ordner Namen sortiert, den Abstieg in `a/` vor `a.json`; nur das Sortieren der ganzen Pfade stellt `a.json` (`.` < `/`) davor.
  const ordnung = join(dir, 'ordnung')
  const nummern = ['07', '03', '12', '01', '09', '15', '05', '11', '02', '14', '08', '04', '13', '06', '10', '00']
  const ordnungPfade = [...nummern.map((n) => `data/f${n}.json`), 'data/a.json', 'data/a/x.json']
  for (const p of ordnungPfade) {
    mkdirSync(dirname(join(ordnung, 'files', p)), { recursive: true })
    writeFileSync(join(ordnung, 'files', p), p)
  }
  const kopfOrdnung = { lauf: 6, workflow: 'W', job: 'J', nachricht: 'N', basis: 'b', zeit: 'z' }
  paketSchreiben({ fundDir: ordnung, ziel: join(dir, 'zielO1'), ...kopfOrdnung })
  paketSchreiben({ fundDir: ordnung, ziel: join(dir, 'zielO2'), ...kopfOrdnung })
  const reihenfolge = tar(join(dir, 'zielO1'), '-tzf', 'fund.tar.gz').out.split('\n').filter(Boolean)
  const sollReihenfolge = ['manifest.json', 'files/data/a.json', 'files/data/a/x.json', ...[...nummern].sort().map((n) => `files/data/f${n}.json`)]
  pruefe('Archiv: Manifest zuerst, dann files/… sortiert (Reihenfolge von tar, nicht nachsortiert)', JSON.stringify(reihenfolge) === JSON.stringify(sollReihenfolge), reihenfolge)
  const roh = gunzipSync(readFileSync(join(dir, 'zielO1/fund.tar.gz')))
  const mtimes = []
  for (let off = 0; roh[off] !== 0 && off < roh.length; ) {
    mtimes.push(roh.subarray(off + 136, off + 148).toString('latin1'))
    off += 512 + Math.ceil(parseInt(roh.subarray(off + 124, off + 135).toString('latin1'), 8) / 512) * 512
  }
  pruefe('Archiv: jeder Kopf trägt den Zeitstempel 0', mtimes.length === 19 && mtimes.every((t) => t === '00000000000\0'), mtimes)
  pruefe('Archiv: gleicher Fund, gleiche Bytes', readFileSync(join(dir, 'zielO1/fund.tar.gz')).equals(readFileSync(join(dir, 'zielO2/fund.tar.gz'))))

  // 3. Leerer Fund (kein files/): leeres Paket, kein Absturz.
  const leer = join(dir, 'leer')
  mkdirSync(leer)
  const m0 = paketSchreiben({ fundDir: leer, ziel: join(dir, 'ziel0'), lauf: 1, workflow: 'W', job: 'J', nachricht: 'N', basis: 'b', zeit: 'z' })
  pruefe('Leerer Fund: null Dateien, Paket vorhanden', m0.dateien.length === 0 && existsSync(join(dir, 'ziel0/fund.tar.gz')))

  // 4. Aufruf in quellen-pr.sh: Schalter aus = nichts Neues, Schalter an = Paket mit genau den Listendateien; der Pull-Request-Zweig ist in beiden Fällen gleich.
  const ursprung = join(dir, 'ursprung.git')
  const lauf = join(dir, 'lauf')
  const bin = join(dir, 'bin')
  mkdirSync(bin)
  sh(dir, 'git init -q --bare -b main ursprung.git && git clone -q ursprung.git lauf 2>/dev/null')
  writeFileSync(join(bin, 'gh'), '#!/bin/sh\ncase "$1 $2" in\n  "pr create") echo "https://github.com/x/y/pull/99" ;;\n  "pr view") echo "MERGEABLE" ;;\nesac\nexit 0\n')
  chmodSync(join(bin, 'gh'), 0o755)
  mkdirSync(join(lauf, 'data'), { recursive: true })
  mkdirSync(join(lauf, 'tools'), { recursive: true })
  for (const datei of ['quellen-liste.sh', 'quellen-aufsetzen.sh', 'quellen-pr.sh', 'quellen-pruefen.sh', 'quellen-bauprobe.sh', 'quellen-zurueckhalten.sh', 'sammel-zurueckhalten.mjs', 'sammel-eintraege.mjs', 'sammler-herkunft.mjs', 'quarantaene.mjs', 'health-vereinen.mjs', 'dub-belege-vereinen.mjs', 'fund-paket.mjs'])
    copyFileSync(join(wurzel, 'tools', datei), join(lauf, 'tools', datei))
  // Kein Warten zwischen den Push-Versuchen (Rebase-Weg).
  writeFileSync(join(bin, 'sleep'), '#!/bin/sh\nexit 0\n')
  chmodSync(join(bin, 'sleep'), 0o755)
  writeFileSync(join(lauf, 'data/anisearch.json'), '{"v":1}')
  writeFileSync(join(lauf, 'data/anisearch-titel.json'), '{"t":1}')
  writeFileSync(join(lauf, 'data/anisearch-folgen.json'), '{"f":1}')
  sh(lauf, `git add -A && ${git} commit -q -m start && git push -q origin HEAD:main`)
  const start = sh(lauf, 'git rev-parse HEAD').out.trim()

  // `ort` = Arbeitsklon des Laufs; `vorher` verändert ihn zusätzlich zu den Standarddateien (Löschungen u. a.).
  const einreichen = (nr, extra, { ort = lauf, vorher = () => {} } = {}) => {
    writeFileSync(join(ort, 'data/anisearch.json'), `{"v":${nr}}`)
    writeFileSync(join(ort, 'data/cinestar.json'), `{"n":${nr}}`)
    writeFileSync(join(ort, 'data/nicht-in-der-liste.json'), '{"x":1}')
    vorher()
    const r = sh(ort, `PATH="${posix(bin)}:$PATH" GITHUB_RUN_ID=${nr} GITHUB_WORKFLOW=Sammler GITHUB_JOB=jobx FUND_DIR="${posix(join(dir, `fundlauf${nr}`))}" QUELLEN_PRUEFBEFEHL=true ${extra} bash tools/quellen-pr.sh "chore(data): T${nr}"`)
    const zweig = sh(ursprung, `git branch --list "daten/${nr}-*"`).out.trim()
    const geaendert = sh(ursprung, `git diff --name-only main ${zweig}`).out.trim().split('\n').sort().join(',')
    return { r, geaendert }
  }
  // Schalter aus (nicht gesetzt, leer, 0, true): selbst mit Zielordner entsteht kein Paket und keine Meldung; nur der Wert 1 schaltet an.
  const aus = einreichen(10, `QUELLEN_R2_ZIEL="${posix(join(dir, 'paket10'))}"`)
  pruefe('Schalter aus: Lauf endet mit Erfolg', aus.r.status === 0, aus.r.out.slice(-500))
  pruefe('Schalter aus: kein Paket-Ordner, keine Paket-Meldung', !existsSync(join(dir, 'paket10')) && !aus.r.out.includes('Fund-Paket'), aus.r.out.slice(-300))
  for (const [nr, wert] of [[13, ''], [14, '0'], [16, 'true']]) {
    const r = einreichen(nr, `QUELLEN_R2=${wert} QUELLEN_R2_ZIEL="${posix(join(dir, `paket${nr}`))}"`)
    pruefe(`Schalter „${wert}“: kein Paket`, r.r.status === 0 && !existsSync(join(dir, `paket${nr}`)), r.r.out.slice(-300))
  }
  // Der Lauf hat seine Dateien auf diesem Stand geholt; main bewegt sich danach (anderer Klon) und darf die Basis nicht verschieben.
  const laufStand = sh(lauf, 'git rev-parse HEAD').out.trim()
  const anderer = join(dir, 'anderer')
  sh(dir, 'git clone -q ursprung.git anderer 2>/dev/null')
  writeFileSync(join(anderer, 'fremd.txt'), 'fremd')
  sh(anderer, `git add -A && ${git} commit -q -m fremd && git push -q origin HEAD:main`)
  const mainStand = sh(ursprung, 'git rev-parse main').out.trim()
  const paket = join(dir, 'paket11')
  const an = einreichen(11, `QUELLEN_R2=1 QUELLEN_R2_ZIEL="${posix(paket)}"`)
  pruefe('Schalter an: Lauf endet mit Erfolg', an.r.status === 0, an.r.out.slice(-500))
  pruefe('Zweig mit Schalter = Zweig ohne Schalter (gleiche Dateien)', an.geaendert === aus.geaendert && an.geaendert === 'data/anisearch.json,data/cinestar.json', [an.geaendert, aus.geaendert])
  const mAn = JSON.parse(tar(paket, '-xzOf', 'fund.tar.gz', 'manifest.json').out)
  pruefe('Paket: genau die Listendateien, nicht die fremde', mAn.dateien.map((d) => d.pfad).join() === 'data/anisearch.json,data/cinestar.json', mAn.dateien)
  pruefe('Paket: Hash der Datei stimmt', mAn.dateien[0].sha256 === sha('{"v":11}'), mAn.dateien[0])
  pruefe('Paket: Lauf, Sammler, Nachricht', mAn.lauf === '11' && mAn.workflow === 'Sammler' && mAn.job === 'jobx' && mAn.nachricht === 'chore(data): T11', mAn)
  pruefe('Paket: Basis = Stand, auf dem der Lauf startete, nicht der bewegte main', mAn.basis === laufStand && mAn.basis !== mainStand && laufStand !== start, [mAn.basis, laufStand, mainStand])
  pruefe('Paket: Zeit als UTC-Stempel', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(mAn.zeit), mAn.zeit)
  // Ohne QUELLEN_R2_ZIEL landet das Paket unter RUNNER_TEMP/fund-paket.
  const rt = join(dir, 'rt')
  mkdirSync(rt)
  const standard = einreichen(15, `QUELLEN_R2=1 RUNNER_TEMP="${posix(rt)}"`)
  pruefe('Standardziel: <RUNNER_TEMP>/fund-paket/fund.tar.gz', standard.r.status === 0 && existsSync(join(rt, 'fund-paket/fund.tar.gz')), standard.r.out.slice(-300))

  // Löschungen: zwei gelöschte Listendateien kommen beide ins Manifest und fehlen im Zweig.
  const mitLoeschung = einreichen(17, `QUELLEN_R2=1 QUELLEN_R2_ZIEL="${posix(join(dir, 'paket17'))}"`, {
    vorher: () => { for (const d of ['anisearch-titel', 'anisearch-folgen']) rmSync(join(lauf, `data/${d}.json`)) },
  })
  const mLoesch = JSON.parse(tar(join(dir, 'paket17'), '-xzOf', 'fund.tar.gz', 'manifest.json').out)
  pruefe('Paket: beide gelöschten Listendateien im Manifest', mitLoeschung.r.status === 0 && mLoesch.geloescht.join() === 'data/anisearch-folgen.json,data/anisearch-titel.json', mLoesch.geloescht)
  pruefe('Paket: Löschungen stehen auch im Zweig', mitLoeschung.geaendert === 'data/anisearch-folgen.json,data/anisearch-titel.json,data/anisearch.json,data/cinestar.json', mitLoeschung.geaendert)

  // Rebase-Weg: main bewegt sich vor dem Start (anderer Klon), dann lehnt der Server den ersten Push ab und setzt main noch einmal weiter. Die Basis bleibt der Laufstand.
  const laufStand18 = sh(lauf, 'git rev-parse HEAD').out.trim()
  sh(anderer, 'git pull -q origin main')
  writeFileSync(join(anderer, 'fremd2.txt'), 'fremd2')
  sh(anderer, `git add -A && ${git} commit -q -m fremd2 && git push -q origin HEAD:main`)
  const mainVorStart18 = sh(ursprung, 'git rev-parse main').out.trim()
  const marke = posix(join(dir, 'abgelehnt'))
  const hook = join(ursprung, 'hooks/pre-receive')
  writeFileSync(hook, `#!/bin/sh\n[ -e "${marke}" ] && exit 0\n: > "${marke}"\nunset GIT_QUARANTINE_PATH GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES\nbaum=$(git rev-parse 'main^{tree}')\nneu=$(${git} commit-tree "$baum" -p main -m bewegt)\ngit update-ref refs/heads/main "$neu"\nexit 1\n`)
  chmodSync(hook, 0o755)
  const rebase = einreichen(18, `QUELLEN_R2=1 QUELLEN_R2_ZIEL="${posix(join(dir, 'paket18'))}"`)
  rmSync(hook)
  const mainNach18 = sh(ursprung, 'git rev-parse main').out.trim()
  const mRebase = JSON.parse(tar(join(dir, 'paket18'), '-xzOf', 'fund.tar.gz', 'manifest.json').out)
  pruefe('Rebase-Weg: der Push wurde abgelehnt und main bewegt', rebase.r.out.includes('Push abgelehnt (Versuch 1 von 3)') && mainNach18 !== mainVorStart18, [rebase.r.out.slice(-400), mainNach18, mainVorStart18])
  pruefe('Rebase-Weg: Lauf erfolgreich, Zweig gleich', rebase.r.status === 0 && rebase.geaendert === 'data/anisearch.json,data/cinestar.json', [rebase.r.out.slice(-300), rebase.geaendert])
  pruefe('Rebase-Weg: Basis = Laufstand, nicht der bewegte main', mRebase.basis === laufStand18 && mRebase.basis !== mainVorStart18 && mRebase.basis !== mainNach18 && laufStand18 !== mainVorStart18, [mRebase.basis, laufStand18, mainVorStart18, mainNach18])

  // Ungeborener HEAD (Klon ohne Commit): kein Abbruch mit Exit 128. Schalter aus: Pull Request wie immer; Schalter an: Warnung, kein Paket (leere Basis).
  const ungeboren = (name) => {
    const ort = join(dir, name)
    sh(dir, `git clone -q ursprung.git ${name} 2>/dev/null`)
    sh(ort, 'git checkout -q --orphan leer && git rm -rfq --cached .')
    return ort
  }
  const ohneKopfAus = einreichen(19, `QUELLEN_R2_ZIEL="${posix(join(dir, 'paket19'))}"`, { ort: ungeboren('lauf19') })
  pruefe('Ungeborener HEAD, Schalter aus: Exit 0 und Pull Request', ohneKopfAus.r.status === 0 && ohneKopfAus.r.out.includes('Pull Request: https://github.com/x/y/pull/99') && !existsSync(join(dir, 'paket19')), ohneKopfAus.r.out.slice(-400))
  const ohneKopfAn = einreichen(20, `QUELLEN_R2=1 QUELLEN_R2_ZIEL="${posix(join(dir, 'paket20'))}"`, { ort: ungeboren('lauf20') })
  pruefe('Ungeborener HEAD, Schalter an: Warnung, kein Paket, Pull Request trotzdem', ohneKopfAn.r.status === 0 && ohneKopfAn.r.out.includes('::warning title=Fund-Paket') && ohneKopfAn.r.out.includes('Pull Request: https://github.com/x/y/pull/99') && !existsSync(join(dir, 'paket20')), ohneKopfAn.r.out.slice(-400))

  // 5. Paket scheitert (Fund-Ordner fehlt): Warnung, Pull Request trotzdem eingereicht.
  writeFileSync(join(lauf, 'data/cinestar.json'), '{"n":12}')
  const r5 = sh(lauf, `PATH="${posix(bin)}:$PATH" GITHUB_RUN_ID=12 QUELLEN_R2=1 QUELLEN_R2_ZIEL="${posix(join(dir, 'paket12'))}" QUELLEN_PRUEFBEFEHL=true bash tools/quellen-pr.sh "chore(data): T12"`)
  pruefe('Paket scheitert: Warnung, Lauf trotzdem erfolgreich, PR angelegt', r5.status === 0 && r5.out.includes('::warning title=Fund-Paket') && r5.out.includes('Pull Request: https://github.com/x/y/pull/99'), r5.out.slice(-400))
} finally {
  rmSync(dir, { recursive: true, force: true })
}
if (fehler.length) {
  console.error(`\n${fehler.length} Prüfung(en) rot`)
  process.exit(1)
}
console.log('\nfund-paket: alle Prüfungen grün')
