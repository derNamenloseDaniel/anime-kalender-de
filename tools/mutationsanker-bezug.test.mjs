/**
 * Tests für tools/mutationsanker-bezug.mjs (N73): `--ankern` folgt dem Text, auch wenn die alte Zeilennummer zufällig noch passt. Die Prozessfälle fahren die
 * echte Kommandozeile in Wegwerf-Repos; die Quellzeilen stammen aus den zwei echten Fällen (AB-18 aus PR 8166, `akVon` aus dem Titelseiten-Zweig).
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CLI = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
const fehler = []
const pruefe = (name, ok, mehr = '') => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${mehr ? `\n      ${mehr}` : ''}`)
}
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))

const wurzeln = []
/** Wegwerf-Repo mit `schreibe`, `commit`, `git`, `ankern` (echte Kommandozeile) und `zeilen` (zeile je Anker der Liste). */
function repo() {
  const w = mkdtempSync(join(tmpdir(), 'anker-bezug-test-'))
  wurzeln.push(w)
  const git = (...a) => execFileSync('git', a, { cwd: w, env, encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] })
  git('init', '-q', '-b', 'main')
  for (const [k, v] of [['user.email', 't@example.org'], ['user.name', 't'], ['core.autocrlf', 'false'], ['commit.gpgsign', 'false']]) git('config', k, v)
  const schreibe = (pfad, text) => {
    mkdirSync(dirname(join(w, pfad)), { recursive: true })
    writeFileSync(join(w, pfad), text)
  }
  const commit = (botschaft) => {
    git('add', '-A')
    git('commit', '-q', '-m', botschaft)
  }
  const ankern = () => spawnSync(process.execPath, [CLI, '--ankern'], { cwd: w, env, encoding: 'utf8', timeout: 60_000 })
  const zeilen = () => JSON.parse(readFileSync(join(w, 'tools/mutationen/l.json'), 'utf8')).map((m) => m.zeile)
  return { w, git, schreibe, commit, ankern, zeilen }
}
const liste = (...anker) => `[\n${anker.map(([suche, zeile, nr], i) => ` ${JSON.stringify({ name: `m${i}`, datei: 'q.ts', suche, ersetze: 'X', zeile, ...(nr ? { nr } : {}) })}`).join(',\n')}\n]\n`
const quelle = (...zeilen) => `${zeilen.join('\n')}\n`
/** Repo mit Quelle und Liste im ersten Commit, danach die neue Quelle. */
function verschoben(vorher, nachher, ...anker) {
  const r = repo()
  r.schreibe('q.ts', quelle(...vorher))
  r.schreibe('tools/mutationen/l.json', liste(...anker))
  r.commit('Liste passt zur Quelle')
  r.schreibe('q.ts', quelle(...nachher))
  return r
}
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const zeige = (r, e) => `Zeilen ${JSON.stringify(r.zeilen())}, Exit ${e.status}: ${e.stdout}${e.stderr}`.slice(0, 600)

try {
  // Echter Fall 1 (PR 8166): „18“ steht zweimal im Kommentar, der nach der Einfügung auf der alten Zeile liegt; String(r.id) steht auf der Zeile darüber auch.
  const DOKU = '/** „Keine Jugendfreigabe" bzw. 18er-Kennzeichen am Cover: das Bild wird erst angesehen (`lib/ab18-bild.ts`). */'
  const AB18 = "export const istAb18AniSearch = (r) => r.cover?.nsfw === 18 || (r.genres?.tags ?? []).includes('Keine Jugendfreigabe')"
  const GRUND = '    else if (grund) ausgelassen[String(r.id)] = { g: grund }'
  const EINTRAG = '    else eintraege[String(r.id)] = { ...kompakt(r) }'
  const f1 = verschoben([DOKU, AB18, GRUND, EINTRAG], ['import x from "y"', DOKU, AB18, GRUND, EINTRAG], ['18', 2, 2], ['String(r.id)', 4])
  const e1 = f1.ankern()
  pruefe('AB-18: „18“ (nr 2) und String(r.id) folgen ihrem Text, obwohl die alten Zeilen den Suchtext auch tragen', e1.status === 0 && gleich(f1.zeilen(), [3, 5]), zeige(f1, e1))
  const e1b = f1.ankern()
  pruefe('zweiter Lauf ohne Commit dazwischen ändert nichts (neue Nummern gelten als gesetzt)', e1b.status === 0 && gleich(f1.zeilen(), [3, 5]), zeige(f1, e1b))

  // Echter Fall 2: kurzer Suchtext „akVon“ an zwei benachbarten Stellen, 16 Zeilen davor eingefügt: die Nachbarschaft allein kann nicht wählen.
  const KOPF = 'const akVon = new Map()'
  const EMPF = '  empfehlungen(akVon)'
  const UMZUG = '    akVon,'
  const block = [KOPF, EMPF, 'schreibe({', UMZUG, '})']
  const f2 = verschoben(block, [...Array.from({ length: 16 }, (_, i) => `import m${i} from 'm'`), ...block], ['akVon', 4])
  const e2 = f2.ankern()
  pruefe('akVon: der Anker steht danach auf der Zeile von damals (20), nicht „mehrdeutig“', e2.status === 0 && gleich(f2.zeilen(), [20]), zeige(f2, e2))

  // Zeile von damals geändert, der Suchtext steht auf der alten Nummer nur noch zufällig: laut statt still.
  const g = verschoben(['a()', 'eins(x, 1)', 'b()', 'c()'], ['a()', 'drei(1)', 'b()', 'c()', 'd(1)', 'e(1)'], ['1', 2])
  const eg = g.ankern()
  pruefe('geänderte Zeile mit genau einem Nachfolger im Ersatzblock: Anker bleibt darauf, Exit 0', eg.status === 0 && gleich(g.zeilen(), [2]), zeige(g, eg))
  const h = verschoben(['a()', 'b()', 'c()', 'eins(x, 1)'], ['a()', 'b()', 'c()', 'q(1)', 'r(1)'], ['1', 4])
  const eh = h.ankern()
  pruefe('Nachfolger nicht eindeutig (zwei Zeilen im Ersatzblock): Anker bleibt, Meldung mit Kandidaten, Exit 1', eh.status === 1 && gleich(h.zeilen(), [4]) && /mehrdeutig: tools\/mutationen\/l\.json#m0 Kandidaten Zeile 4, 5 .*passt nur noch zufällig/.test(eh.stderr), zeige(h, eh))
  const weg = verschoben(['a(1)', 'b()', 'eins(x, 1)', 'c()', 'd()'], ['a(1)', 'kopf()', 'b()', 'c()', 'd(1)'], ['1', 3])
  const ew = weg.ankern()
  pruefe('Zeile von damals gelöscht, alte Nummer passt nicht mehr: es gilt die übliche Regel (mehrdeutig, Exit 1)', ew.status === 1 && gleich(weg.zeilen(), [3]) && ew.stderr.includes('mehrdeutig:'), zeige(weg, ew))
  const fort = verschoben(['a()', 'b()', 'eins(x, 1)', 'c(1)', 'd()', 'e(1)'], ['a()', 'b()', 'c(1)', 'd()', 'e(1)'], ['1', 3])
  const ef = fort.ankern()
  pruefe('Zeile von damals gelöscht, Suchtext zufällig noch auf der alten Nummer: Meldung statt stillem Stehenlassen', ef.status === 1 && gleich(fort.zeilen(), [3]) && ef.stderr.includes('passt nur noch zufällig'), zeige(fort, ef))

  // Kein Bezug: der Anker ist noch nicht committet (gerade gesetzt) und bleibt, wo der Mensch ihn hingesetzt hat.
  const hand = verschoben(['k(1)', 'm(1)'], ['neu()', 'k(1)', 'm(1)'], ['1', 2])
  hand.schreibe('tools/mutationen/l.json', liste(['1', 3]))
  hand.schreibe('q.ts', quelle('neu()', 'k(1)', 'm(1)'))
  const ehand = hand.ankern()
  pruefe('nicht committeter Anker bleibt und wird als ohne Bezugsstand gezählt', ehand.status === 0 && gleich(hand.zeilen(), [3]) && ehand.stdout.includes('1 mehrfach vorkommende Anker ohne Bezugsstand'), zeige(hand, ehand))

  // Herkunft über einen Zweig: Liste kommt von der Seite, die Einfügung von main; während des offenen Merges und danach gilt die Zeile der Seite.
  for (const offen of [true, false]) {
    const m = repo()
    m.schreibe('q.ts', quelle('x()', 'ja(1)', 'nein(1)'))
    m.commit('Basis')
    m.git('switch', '-q', '-c', 'seite')
    m.schreibe('tools/mutationen/l.json', liste(['1', 3]))
    m.commit('Liste')
    m.git('switch', '-q', 'main')
    m.schreibe('q.ts', quelle('vorn()', 'x()', 'ja(1)', 'nein(1)'))
    m.commit('Einfügung')
    if (offen) m.git('merge', '-q', '--no-ff', '--no-commit', 'seite')
    else {
      m.git('switch', '-q', 'seite')
      m.git('merge', '-q', '--no-ff', '-m', 'Merge', 'main')
    }
    const em = m.ankern()
    pruefe(`Liste aus dem anderen Zweig (${offen ? 'offener Merge, MERGE_HEAD' : 'fertiger Merge'}): Anker folgt von 3 auf 4`, em.status === 0 && gleich(m.zeilen(), [4]), zeige(m, em))
  }

  // Windows: Arbeitsbaum mit CRLF, Verlauf mit LF.
  const crlf = verschoben(['ja(1)', 'nein(1)'], ['v()', 'ja(1)', 'nein(1)'], ['1', 2])
  crlf.schreibe('q.ts', 'v()\r\nja(1)\r\nnein(1)\r\n')
  const ec = crlf.ankern()
  pruefe('CRLF im Arbeitsbaum: Anker folgt von 2 auf 3', ec.status === 0 && gleich(crlf.zeilen(), [3]), zeige(crlf, ec))

  // `--ankern <datei>`: nur die genannte Datei.
  const nur = verschoben(['ja(1)', 'nein(1)'], ['v()', 'ja(1)', 'nein(1)'], ['1', 2])
  const enur = spawnSync(process.execPath, [CLI, '--ankern', 'andere.ts'], { cwd: nur.w, env, encoding: 'utf8', timeout: 60_000 })
  pruefe('--ankern mit anderer Datei lässt den Anker stehen', enur.status === 0 && gleich(nur.zeilen(), [2]), zeige(nur, enur))

  // Teilklon (blob:none): die alten Fassungen kommen gesammelt, nicht je eine einzeln vom Server.
  const server = repo()
  server.git('config', 'uploadpack.allowFilter', 'true')
  server.schreibe('q.ts', quelle('ja(1)', 'nein(1)'))
  server.schreibe('tools/mutationen/l.json', liste(['1', 2]))
  server.commit('Stand 1')
  for (const n of [3, 4, 5]) {
    server.schreibe('tools/mutationen/l.json', liste(['1', 2]).replace('"m0"', `"m0-${n}"`))
    server.commit(`Umbenennung ${n}`)
  }
  server.schreibe('q.ts', quelle('v()', 'ja(1)', 'nein(1)'))
  server.commit('Einfügung')
  const t = repo()
  execFileSync('git', ['clone', '-q', '--filter=blob:none', `file://${server.w}`, join(t.w, 'klon')], { env, timeout: 30_000, stdio: 'ignore' })
  const spur = join(t.w, 'spur.txt')
  const et = spawnSync(process.execPath, [CLI, '--ankern'], { cwd: join(t.w, 'klon'), env: { ...env, GIT_TRACE: spur }, encoding: 'utf8', timeout: 60_000 })
  const abrufe = (readFileSync(spur, 'utf8').match(/built-in: git fetch /g) ?? []).length
  const nachher = JSON.parse(readFileSync(join(t.w, 'klon/tools/mutationen/l.json'), 'utf8'))[0].zeile
  pruefe('Teilklon: Anker folgt von 2 auf 3, höchstens zwei Abrufe (Listenfassungen, alte Quelle)', et.status === 0 && nachher === 3 && abrufe >= 1 && abrufe <= 2, `zeile ${nachher}, ${abrufe} Abrufe, ${et.stdout}${et.stderr}`.slice(0, 600))

  // Windows mit zwei wortgleichen Zeilen: nur ohne CR auf beiden Seiten bleibt die zweite die zweite.
  const zwei = verschoben(['ja(1)', 'b()', 'ja(1)'], ['ja(1)', 'b()', 'ja(1)'], ['1', 3])
  zwei.schreibe('q.ts', 'v()\r\nja(1)\r\nb()\r\nja(1)\r\n')
  const ez = zwei.ankern()
  pruefe('CRLF, wortgleiche Zeilen: Anker folgt von 3 auf 4', ez.status === 0 && gleich(zwei.zeilen(), [4]), zeige(zwei, ez))

  // Schon beim Eintragen falsch: der Verlauf taugt dann nicht als Bezug.
  const alt = verschoben(['a()', 'ja(1)', 'x(1)'], ['k(1)', 'a()', 'ja(1)', 'x(1)'], ['1', 1])
  const ea = alt.ankern()
  pruefe('Quelle von damals trug den Suchtext nicht auf `zeile`: ohne Bezugsstand, Anker bleibt', ea.status === 0 && gleich(alt.zeilen(), [1]) && ea.stdout.includes('ohne Bezugsstand'), zeige(alt, ea))

  // Zeile gelöscht, alte Nummer passt nicht mehr, die übliche Regel findet genau einen Treffer in der Nähe.
  const nah = verschoben(['a()', 'eins(x, 1)', 'b()'], ['a()', 'b()', 'c(1)', ...Array.from({ length: 40 }, () => 'f()'), 'd(1)'], ['1', 2])
  const en = nah.ankern()
  pruefe('Zeile von damals gelöscht, ein Treffer in der Nähe: die übliche Regel verankert (3), keine Meldung', en.status === 0 && gleich(nah.zeilen(), [3]), zeige(nah, en))

  // Echter Fall 3 (shared/logic.ts nach dem Zug-Merge): die Bedingung wurde umgeschrieben, die Zeile darunter trägt den Suchtext auch.
  const BEDINGUNG = "  else if (release.releaseType === 'movie' && !release.erstausgabe && !KEIN_STREAMING_FILM.has(release.platform)) for (const e of termine) e.imAngebot = true"
  const NEU = "  else if (release.releaseType === 'movie' && (release.erstausgabe || !release.exklusivBeleg) && !KEIN_STREAMING_FILM.has(release.platform)) for (const e of termine) e[release.erstausgabe ? 'erstausgabe' : 'imAngebot'] = true"
  const RUECK = '  if (release.rueckkehr && termine[0] && !KEIN_STREAMING_FILM.has(release.platform)) Object.assign(termine[0], { rueckkehr: true })'
  const f3 = verschoben(['a()', BEDINGUNG, 'b()'], ['neu()', 'a()', NEU, RUECK, 'b()'], ['!KEIN_STREAMING_FILM.has', 2])
  const e3 = f3.ankern()
  pruefe('umgeschriebene Bedingung: der Anker folgt der klar ähnlichsten Zeile (3), nicht der Nachbarin und ohne Meldung', e3.status === 0 && gleich(f3.zeilen(), [3]), zeige(f3, e3))

  // Reine Funktionen.
  const { kartiere, leseHunks, leseVerlauf, herkunft, zielZeile } = await import('./mutationsanker-bezug.mjs')
  const hunks = leseHunks('@@ -2,0 +3,2 @@\n+a\n+b\n@@ -5 +7 @@\n-c\n+d\n@@ -8,2 +9,0 @@\n-e\n-f\n')
  pruefe('leseHunks liest Anzahl 1 ohne Komma und Anzahl 0', gleich(hunks, [{ alt: 2, altZahl: 0, neu: 3, neuZahl: 2 }, { alt: 5, altZahl: 1, neu: 7, neuZahl: 1 }, { alt: 8, altZahl: 2, neu: 9, neuZahl: 0 }]))
  const k = [1, 2, 3, 4, 5, 6, 8, 9, 10].map((z) => kartiere(hunks, z))
  pruefe('kartiere: vor, an und nach Einfügung, geänderte Zeile, gelöschter Block, dahinter', gleich(k, [{ zeile: 1 }, { zeile: 2 }, { zeile: 5 }, { zeile: 6 }, { bereich: [7], nahe: 7 }, { zeile: 8 }, { bereich: [], nahe: 9 }, { bereich: [], nahe: 9 }, { zeile: 10 }]), JSON.stringify(k))
  const a = { suche: '1', ersetze: 'X', zeile: 2 }
  pruefe('zielZeile: wortgleiche Zeile (anders eingerückt) schlägt den Ersatzblock', gleich(zielZeile('a\n  ja(1)\n', 'neu(1)\nb\n    ja(1)\n', [{ alt: 2, altZahl: 1, neu: 1, neuZahl: 1 }], a), { zeile: 3 }))
  pruefe('zielZeile: unveränderte Zeile, auf deren Nachfolger der Suchtext fehlt, ist unklar', gleich(zielZeile('a\nja(1)\n', 'a\nnein\n', [], a), { unklar: [], nahe: 2 }))
  pruefe('zielZeile: Suchtext nur noch woanders (eindeutig, andere Zeile) ist unklar', gleich(zielZeile('a\nja(1)\n', 'a\nnein\nja(1)\n', [], a), { unklar: [], nahe: 2 }))
  const eins = { suche: 'eins', ersetze: 'X', zeile: 1 }
  const imBlockZiel = (neu) => zielZeile('foo(bar, baz, eins)\n', neu, [{ alt: 1, altZahl: 1, neu: 1, neuZahl: 2 }], eins)
  pruefe('ähnlichste Zeile unter der Hälfte gemeinsam: unklar, auch mit Abstand zur zweiten', gleich(imBlockZiel('eins(bar) + q + r + s + t\neins\n'), { unklar: [1, 2], nahe: 1 }))
  pruefe('zwei gleich ähnliche Zeilen: unklar', gleich(imBlockZiel('foo(bar, baz, eins, x)\nfoo(bar, baz, eins, y)\n'), { unklar: [1, 2], nahe: 1 }))
  const verlauf = leseVerlauf(`C ${'3'.repeat(40)}\n:100644 100644 b1 b2 M\ttools/mutationen/l.json\nC ${'2'.repeat(40)}\n:100644 100644 b2 b1 M\ttools/mutationen/l.json\nC ${'1'.repeat(40)}\n:000000 100644 b0 b2 A\ttools/mutationen/l.json\n`).get('tools/mutationen/l.json')
  const traegt = (blob) => blob !== 'b0'
  pruefe('herkunft: Hin-und-zurück im Verlauf endet (kein Kreislauf) beim ältesten Eintrag', herkunft(verlauf, 'b2', 'k', traegt) === '1'.repeat(40))
  pruefe('herkunft: heutige Fassung ohne den Eintrag (nicht committet) ergibt null', herkunft(verlauf, 'b0', 'k', traegt) === null)
  pruefe('herkunft: Fassung, die den Eintrag nicht trägt, hat keine Herkunft, auch mit Vorfassungen', herkunft(verlauf, 'b2', 'k', () => false) === null)
} finally {
  for (const w of wurzeln) rmSync(w, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`✗ mutationsanker-bezug: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-bezug: alle Fälle grün')
