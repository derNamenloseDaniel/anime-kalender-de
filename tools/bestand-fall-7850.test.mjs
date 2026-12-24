/**
 * Der Fall PR 7850 als Ganzes (24.12.2026): Am 23.12.2026 blieb der Tagesfund mit 893 geänderten Cartoons und 135 neuen Aussagen liegen, weil eine
 * Bestandsprüfung an einem Cartoon rot war (TMDB zählte bei Om Nom Stories, -57480, eine Folge weniger) und ihn nicht in der Form der Quarantäne nannte.
 *
 * Gefahren wird die echte Kette: `tools/quellen-pr.sh` → `npm run data:bauprobe` → `tools/pr-bestand-vergleich.mjs` samt Gegenprobe auf der Basis → die echte
 * Prüfung `pipeline/check-cartoon-wege-falten-bestand.ts` → `tools/quellen-zurueckhalten.sh` → zweiter Probebau. Attrappe sind nur `gh`, der Datensatzbau
 * (legt `data/cartoons.json` als Liste nach `public/data`) und `check:logic`. Beurteilt wird, was auf dem gepushten Zweig steht.
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const tools = dirname(fileURLToPath(import.meta.url))
const wurzel = join(tools, '..')
const FRIST = 180_000
const DATEI = 'data/cartoons.json'
const PRUEFUNG = 'pruef/falten.mjs'

const KOPIEN = ['quellen-liste.sh', 'quellen-aufsetzen.sh', 'quellen-pr.sh', 'quellen-pruefen.sh', 'quellen-bauprobe.sh', 'quellen-zurueckhalten.sh', 'sammel-zurueckhalten.mjs', 'health-vereinen.mjs', 'dub-belege-vereinen.mjs', 'rote-sammler-prs.mjs', 'fund-paket.mjs', 'stempel-nur.mjs', 'pr-bestand-vergleich.mjs', 'check-logic-alle.mjs', 'netz-wiederholen.mjs', 'quarantaene.mjs', 'sammel-eintraege.mjs', 'kind-mit-limit.mjs', 'arbeiterpool.mjs', 'netz-exit.mjs', 'quarantaene-kennzeichen.mjs', 'pr-quarantaene-probe.mjs', 'pr-bestand-zaehlen.mjs', 'bau-umgebung.mjs', 'check-logic-historie.mjs', 'lauf-tempo.mjs', 'check-logic-vollstaendig.mjs', 'liste-pruefen.mjs', 'pr-basis.mjs', 'ratsche-main.mjs', 'pruefung-ort.mjs', 'sperre-umgebung.mjs', 'temp-lauf.mjs', 'tests-teil.mjs', 'sammler-herkunft.mjs', 'ergebnis-muster.mjs', 'git-stand-wache.mjs']

const GH = (dir) => `#!/bin/sh
echo "$1 $2" >> "${dir}/aufrufe.txt"
case "$1 $2" in
  "pr create") printf '%s\\0' "$@" > "${dir}/create.bin"; echo "https://github.com/x/y/pull/99" ;;
  "pr view") echo "MERGEABLE" ;;
  "pr list") echo "[]" ;;
esac
`
const BAU = `import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
mkdirSync('public/data', { recursive: true })
writeFileSync('public/data/cartoons.json', JSON.stringify(Object.values(JSON.parse(readFileSync('${DATEI}', 'utf8')))))
`
/* Die echte Prüfung aus dem Repo (Arbeitsordner dort, tsx liest die Pfad-Kürzel aus dessen tsconfig.json), nur mit dem Bestand der Kulisse (`AK_ROOT`). */
const ECHT = `import { spawnSync } from 'node:child_process'
const args = ['--import', ${JSON.stringify(pathToFileURL(createRequire(join(wurzel, 'package.json')).resolve('tsx')).href)}, 'pipeline/check-cartoon-wege-falten-bestand.ts']
process.exit(spawnSync(process.execPath, args, { cwd: ${JSON.stringify(wurzel)}, env: { ...process.env, AK_ROOT: process.cwd() }, stdio: 'inherit', windowsHide: true }).status ?? 1)
`
const SKRIPTE = {
  'data:build': 'node bau.mjs',
  'data:arbeitslisten': 'node -v',
  'data:bauprobe-basis': 'npm run data:build && npm run data:arbeitslisten',
  'data:bauprobe': 'npm run data:bauprobe-basis && node tools/pr-bestand-vergleich.mjs HEAD^1',
  'check:bestand': 'npm run check:bestand-liste',
  'check:bestand-liste': 'node tools/check-logic-alle.mjs tools/check-bestand-liste.txt check:bestand',
}

/** Ein Cartoon mit geteiltem Weg; `kaputt`: eine Zugangsart, die das Panel nicht kennt, so gehen seine Folgen beim Falten verloren. */
const cartoon = (id, stand, kaputt = false) => ({
  id,
  stand,
  episodes: 21,
  staffeln: [{ nr: 1, folgen: 11 }, { nr: 2, folgen: 10 }],
  staffelnQuelle: 'justwatch',
  streams: [{ platform: 'disneyplus', url: 'https://disneyplus.invalid/serie', teilBereich: { von: 1, bis: 11 }, ...(kaputt ? { zugang: 'unbekannte-art' } : {}) }],
})
const alsDatei = (liste) => JSON.stringify(Object.fromEntries(liste.map((c) => [c.id, c])))
const IDS = [-900001, -900002, -900003, -900004, -900005]

function lauf(cwd, befehl, env) {
  return new Promise((fertig) => {
    const kind = spawn('bash', ['-c', befehl], { cwd, env: { ...process.env, ...env }, timeout: FRIST, windowsHide: true })
    let out = ''
    kind.stdout.on('data', (d) => (out += d))
    kind.stderr.on('data', (d) => (out += d))
    kind.on('close', (status) => fertig({ status, out }))
  })
}

/** Der Fund ändert alle fünf Cartoons; `kaputt` nennt die fehlerhaften. */
async function fall(kaputt) {
  const dir = mkdtempSync(join(tmpdir(), 'bestand-fall-7850-'))
  const repo = join(dir, 'lauf')
  try {
    const git = (cwd, ...args) => {
      const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', timeout: FRIST, windowsHide: true })
      return r.status === 0 ? r.stdout : null
    }
    const schreibe = (pfad, text) => {
      mkdirSync(dirname(join(dir, pfad)), { recursive: true })
      writeFileSync(join(dir, pfad), text)
    }
    schreibe('bin/gh', GH(dir))
    chmodSync(join(dir, 'bin/gh'), 0o755)
    git(dir, 'init', '-q', '--bare', '-b', 'main', 'ursprung.git')
    git(dir, 'clone', '-q', 'ursprung.git', 'lauf')
    for (const [pfad, text] of [
      ['package.json', JSON.stringify({ type: 'module', scripts: SKRIPTE })],
      ['.gitignore', 'node_modules\npublic\n'],
      ['bau.mjs', BAU],
      [PRUEFUNG, ECHT],
      ['tools/check-bestand-liste.txt', `${PRUEFUNG}\n`],
      [DATEI, alsDatei(IDS.map((id) => cartoon(id, 0)))],
    ]) schreibe(join('lauf', pfad), text)
    for (const d of KOPIEN) copyFileSync(join(tools, d), join(repo, 'tools', d))
    mkdirSync(join(repo, 'shared'))
    copyFileSync(join(wurzel, 'shared/time.ts'), join(repo, 'shared/time.ts'))
    symlinkSync(join(wurzel, 'node_modules'), join(repo, 'node_modules'), 'junction')
    git(repo, 'checkout', '-q', '-b', 'main')
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', 'start')
    git(repo, 'push', '-q', 'origin', 'main')
    schreibe(join('lauf', DATEI), alsDatei(IDS.map((id) => cartoon(id, 1, kaputt.includes(id)))))
    const r = await lauf(repo, 'bash tools/quellen-pr.sh "chore(data): Tagesquellen gesammelt"', {
      PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
      GITHUB_OUTPUT: join(dir, 'ausgabe.txt'),
      GITHUB_STEP_SUMMARY: join(dir, 'summary.md'),
      GITHUB_RUN_ID: '77',
      GITHUB_ACTIONS: '',
      GITHUB_WORKFLOW: 'Täglich — alle Quellen',
      GITHUB_JOB: 'sammeln',
      GH_TOKEN: 'app-token-attrappe',
      QUELLEN_BAUPROBE: '1',
      QUELLEN_PRUEFBEFEHL: 'true',
    })
    const create = readFileSync(join(dir, 'create.bin'), 'utf8').split('\0')
    const bare = join(dir, 'ursprung.git')
    const zweig = git(bare, 'branch', '--list', 'daten/*').trim()
    return {
      out: r.out.split('\n').filter((z) => !z.includes('übersprungen (nicht vorhanden)')).join('\n'),
      titel: create[create.indexOf('--title') + 1],
      text: create[create.indexOf('--body') + 1],
      gemergt: readFileSync(join(dir, 'aufrufe.txt'), 'utf8').includes('pr merge'),
      stand: Object.values(JSON.parse(git(bare, 'show', `${zweig}:${DATEI}`))).map((c) => [c.id, c.stand]),
    }
  } finally {
    /* Erst den Verweis lösen, sonst löscht das Aufräumen den Inhalt von node_modules. */
    unlinkSync(join(repo, 'node_modules'))
    rmSync(dir, { recursive: true, force: true })
  }
}

const [einer, vier] = await Promise.all([fall([-900003]), fall([-900001, -900002, -900004, -900005])])

// Der Rot-Grund ist der aus PR 7850: die echte Prüfung, neu gegenüber der Basis, an einem Cartoon.
assert.match(einer.out, /^FEHLER: -900003 disneyplus\|unbekannte-art: Folgen 11 im Datensatz, 0 in den Pillen$/m, einer.out)
assert.match(einer.out, /keine Quarantäne: zurückgestellt werden nur Anime-Titel, nicht -900003/)
// Nur der fehlerhafte Cartoon behält seinen alten Stand, die vier guten gehen durch, und der PR wird gemergt.
assert.equal(einer.titel, 'chore(data): Tagesquellen gesammelt', einer.out)
assert.equal(einer.gemergt, true)
assert.deepEqual(einer.stand, [[-900001, 1], [-900002, 1], [-900003, 0], [-900004, 1], [-900005, 1]])
assert.match(einer.text, /\*\*Zurückgehalten: 1 Titel\.\*\*/)
assert.match(einer.text, /- -900003 \(cartoon-wege-falten\), erster Lauf: .* — alter Stand in data\/cartoons\.json$/m)

// Die Grenze bleibt: Vier fehlerhafte Titel sind eher ein Fehler im Bau, der Fund liegt unverändert und rot.
assert.equal(vier.titel, '[Prüfung rot] chore(data): Tagesquellen gesammelt', vier.out)
assert.equal(vier.gemergt, false)
assert.deepEqual(vier.stand, IDS.map((id) => [id, 1]))
assert.doesNotMatch(vier.text, /Zurückgehalten/)

console.log('bestand-fall-7850: alle Zusicherungen gehalten.')
