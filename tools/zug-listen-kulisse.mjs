/**
 * Git-Kulisse für `zug-listen-stand.test.mjs` und `nacht-merger-listen.test.mjs`: ein Wegwerf-Repo mit Mutantenlisten in der Form der echten Fälle vom
 * 28.12.2026 (PR 8480, 8482, 8485) und flache Klone davon wie im Nacht-Merger. Echtes git, kein Netz, nichts unter data/.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const UMGEBUNG = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@b', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@b' }
export const sh = (ordner, args) => execFileSync('git', ['-C', ordner, ...args], { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024, env: UMGEBUNG, stdio: ['ignore', 'pipe', 'pipe'] })

export const LISTE = 'tools/mutationen/animationsfilme-anzeige.json'
export const FILME = 'pipeline/bau/animationsfilme.ts'
export const ANZEIGE = 'web/src/anzeige.ts'
export const GRENZEN = ['tools/mutationsanker-verrutscht-bekannt.json', 'tools/mutantenname-zeile-grenze.json', 'tools/mutantenname-regelzeile-grenze.json', 'tools/mutationen-ohne-tests-bekannt.json']

/** Quelltext mit den Zeilen `<name>-1` bis `<name>-9`; `davor` steht darüber und schiebt alles. */
export const quelltext = (name, davor = []) => `${[...davor, ...Array.from({ length: 9 }, (_, i) => `${name}-${i + 1}`)].join('\n')}\n`
export const mutant = (datei, suche, zeile, o = {}) => ({ name: `${suche} weg`, datei, suche, ersetze: 'x', zeile, tests: ['node t.mjs'], ...o })
/** Eine Liste wie im Repo: ein Mutant je Zeile. */
export const liste = (mutanten) => `[\n${mutanten.map((m) => ` ${JSON.stringify(m)}`).join(',\n')}\n]\n`

/** Oben die Anker der Filme, unten die der Anzeige, dazwischen unberührte Zeilen: Grenzen zwei Änderungen aneinander, ist das für git ein Konflikt. */
export const filmMutanten = (um = 0) => [1, 2, 3, 4].map((i) => mutant(FILME, `film-${i}`, i + um))
export const anzeigeMutanten = (um = 0) => [5, 6, 7, 8].map((i) => mutant(ANZEIGE, `anzeige-${i}`, i + um))
const MITTE = [1, 2, 3].map((i) => mutant('vite.config.ts', `vite-${i}`, i))
/** Die Liste der echten Fälle: `filme` und `anzeige` = um so viele Zeilen sind die Anker verschoben, `oben` und `unten` kommen dazu. */
export const filmListe = ({ filme = 0, anzeige = 0, oben = [], unten = [] } = {}) => liste([...oben, ...filmMutanten(filme), ...MITTE, ...anzeigeMutanten(anzeige), ...unten])

export const STAND = {
  '.gitattributes': '* text=auto\ndocs/wissen/*/verzeichnis-*.md merge=union\n',
  ...Object.fromEntries(GRENZEN.map((g) => [g, '{}\n'])),
  [FILME]: quelltext('film'),
  [ANZEIGE]: quelltext('anzeige'),
  [LISTE]: filmListe(),
  'tools/mutationen/andere.json': liste([mutant(ANZEIGE, 'anzeige-9', 9), mutant(ANZEIGE, 'anzeige-1', 1)]),
  'vite.config.ts': quelltext('vite'),
  'docs/wissen/betrieb/verzeichnis-9.md': '# Verzeichnis\n\n- [Erster](eins.md)\n',
}

/** { commit, klone, wurzel, quelle, ende }: `commit(von, dateien)` -> SHA (Pfad -> Text, null = löschen), `klone(zug)` -> flacher Klon mit `zug` auf diesem Stand. */
export function neueKulisse() {
  const wurzel = mkdtempSync(join(tmpdir(), 'zug-listen-'))
  const quelle = join(wurzel, 'quelle')
  mkdirSync(quelle)
  sh(quelle, ['init', '-q'])
  sh(quelle, ['config', 'uploadpack.allowAnySHA1InWant', 'true'])
  let nummer = 0
  const commit = (von, dateien) => {
    sh(quelle, von === null ? ['checkout', '-q', '--orphan', 'basis'] : ['checkout', '-q', '-B', `z-${++nummer}`, von])
    for (const [pfad, text] of Object.entries(dateien)) {
      if (text === null) rmSync(join(quelle, pfad))
      else {
        mkdirSync(dirname(join(quelle, pfad)), { recursive: true })
        writeFileSync(join(quelle, pfad), text)
      }
    }
    sh(quelle, ['add', '-A'])
    sh(quelle, ['commit', '-q', '-m', 'x'])
    return sh(quelle, ['rev-parse', 'HEAD']).trim()
  }
  const zugAuf = (sha) => sh(quelle, ['branch', '-f', 'zug', sha])
  const klone = (zug) => {
    zugAuf(zug)
    const klon = join(wurzel, `klon-${++nummer}`)
    sh(wurzel, ['clone', '-q', '--no-tags', '--depth=1', '--single-branch', '--branch', 'zug', `file://${quelle}`, klon])
    // `rev-parse --git-path` antwortet relativ zum Klon, die Bühne liest es vom Arbeitsordner aus
    return (args) => (args[1] === '--git-path' ? join(klon, sh(klon, args).trim()) : sh(klon, args))
  }
  return { commit, klone, zugAuf, wurzel, quelle, ende: () => rmSync(wurzel, { recursive: true, force: true }) }
}
