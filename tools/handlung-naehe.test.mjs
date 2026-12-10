/**
 * Test für `tools/handlung-naehe.ts` (prüft einen eigenen Handlungstext gegen die Faktenkarte seines Titels: Wortnähe zu den Quelltexten,
 * Zahlen ohne Beleg, Folgenzahl gegen den Widerspruch der Quelle, Wertungswörter). Das Werkzeug läuft als echter Kindprozess (tsx) in einer
 * Wegwerf-Wurzel unter tmpdir, in der `data/cache/handlung-fakten/karten/` die Karten trägt (die Ablage liest relativ zum Arbeitsordner);
 * Kennungen ab 900001, kein Netz, kein Repo-Bestand. Soll-Zeilen von Hand aus den Fixture-Texten gezählt.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ordnerTools = dirname(fileURLToPath(import.meta.url))
const TSX = createRequire(join(ordnerTools, '..', 'package.json')).resolve('tsx/cli')
const SKRIPT = join(ordnerTools, 'handlung-naehe.ts')

const wurzel = mkdtempSync(join(tmpdir(), 'handlung-naehe-'))
try {
  const karten = join(wurzel, 'data', 'cache', 'handlung-fakten', 'karten')
  mkdirSync(karten, { recursive: true })
  mkdirSync(join(wurzel, 'texte'))
  const karte = (id, { md = 'Karte ohne Zahlen', quellen, widerspruch } = {}) => {
    writeFileSync(join(karten, `${id}.json`), JSON.stringify({ id, name: `T${id}`, folgenWiderspruch: widerspruch }))
    writeFileSync(join(karten, `${id}.md`), md)
    writeFileSync(join(karten, `${id}.quellen.json`), JSON.stringify(quellen))
  }
  const text = (name, inhalt) => {
    writeFileSync(join(wurzel, 'texte', name), inhalt)
    return join(wurzel, 'texte', name)
  }
  const lauf = (...args) => spawnSync(process.execPath, [TSX, SKRIPT, ...args], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })

  const QUELLE_FERN = { name: 'Quelle A', text: 'Der junge Held zieht in die weite Welt hinaus und sucht dort sein Glück.' }
  const TEXT_GUT = 'Ein junger Held zieht in eine ferne Stadt und trifft dort neue Freunde.'

  // 1. Sauberer Text: eine gemeinsame Dreierfolge („held zieht in“), nichts Auffälliges; Exit 0, ENDE 0.
  karte(900001, { quellen: [QUELLE_FERN] })
  let r = lauf('900001', text('a.txt', TEXT_GUT))
  assert.equal(r.status, 0, r.stderr)
  assert.equal(
    r.stdout,
    ['OK   900001 (13 Wörter, 1 Quelltexte)', '    Quelle A: 5er=0 4er=0 3er=1 längste=3 „held zieht in“', '1 von 1 bestanden', 'ENDE 0', ''].join('\n'),
  )

  // 2. Fünf gemeinsame Wörter in Folge: FEHL; ohne --streng bleibt der Exit-Code 0 (Messlauf), mit --streng ist er 1.
  const KOPIE = 'Ein junger Held zieht in die weite Welt hinaus.'
  r = lauf('900001', text('b.txt', KOPIE))
  assert.equal(r.status, 0, 'Messlauf ohne --streng')
  assert.equal(
    r.stdout,
    ['FEHL 900001 (9 Wörter, 1 Quelltexte)', '    Quelle A: 5er=3 4er=4 3er=5 längste=7 „held zieht in die weite welt hinaus“', '0 von 1 bestanden', 'ENDE 0', ''].join('\n'),
  )
  r = lauf('900001', join(wurzel, 'texte', 'b.txt'), '--streng')
  assert.equal(r.status, 1, '--streng: Exit 1 bei Durchfall')
  assert.ok(r.stdout.endsWith('0 von 1 bestanden\nENDE 1\n'))
  r = lauf('900001', join(wurzel, 'texte', 'a.txt'), '--streng')
  assert.equal(r.status, 0, '--streng: Exit 0, wenn alles besteht')

  // 3. Genau vier gemeinsame Wörter bestehen noch (Grenze 5).
  r = lauf('900001', text('c.txt', 'Ein alter Held zieht in die grosse Stadt und rastet dort lange.'))
  assert.match(r.stdout, /^OK   900001 /)
  assert.match(r.stdout, /längste=4 „held zieht in die“/)

  // 4. Zahl ohne Beleg: „zwölf“ steht weder in der Karte noch im Quelltext; mit Beleg in der Karte entfällt die Meldung.
  r = lauf('900001', text('d.txt', 'Zwölf Freunde ziehen gemeinsam durch ein weites Land.'))
  assert.match(r.stdout, /^FEHL 900001 /)
  assert.ok(r.stdout.includes('    PRÜFEN Zahl ohne Beleg in Karte oder Quellen: 12\n'), r.stdout)
  karte(900002, { md: 'Die Serie hat 12 Folgen.', quellen: [QUELLE_FERN] })
  r = lauf('900002', join(wurzel, 'texte', 'd.txt'))
  assert.match(r.stdout, /^OK   900002 /)
  assert.ok(!r.stdout.includes('PRÜFEN'))

  // 4b. Eine Zahl, die nur im Quelltext steht (nicht in der Karte), ist belegt.
  karte(900005, { quellen: [{ name: 'Quelle Z', text: 'Es gibt 13 Folgen und viele Wege.' }] })
  r = lauf('900005', text('h.txt', 'Die Serie umfasst 13 Folgen auf ihrem Weg durch das Land.'))
  assert.match(r.stdout, /^OK   900005 /, r.stdout)
  assert.ok(!r.stdout.includes('PRÜFEN'))

  // 5. Folgenzahl, der eine Quelle widerspricht: die Zahl darf nicht stehen, auch wenn die Karte sie nennt.
  karte(900003, { md: 'Katalog: 24 Folgen.', quellen: [QUELLE_FERN], widerspruch: { katalog: 24, quellen: [{ name: 'AniList', wert: 26 }, { name: 'Wikipedia', wert: 25 }] } })
  r = lauf('900003', text('e.txt', 'Die Serie umfasst 24 Folgen voller Abenteuer in der Ferne.'))
  assert.match(r.stdout, /^FEHL 900003 /)
  assert.ok(r.stdout.includes('    PRÜFEN Zahl 24 widerspricht AniList (26), Wikipedia (25): weglassen oder die belegende Quelle nennen\n'), r.stdout)
  r = lauf('900003', join(wurzel, 'texte', 'a.txt'))
  assert.match(r.stdout, /^OK   900003 /, 'ohne die Zahl keine Meldung')

  // 6. Wertung: jeder Satz mit Wertungswort wird gemeldet, auf 70 Zeichen gekürzt.
  r = lauf('900001', text('f.txt', 'Der Anfang ist ruhig und führt in ein kleines Dorf. Kritiker lobten die Serie sehr für ihre feinen Figuren und ihre Bilder.'))
  assert.match(r.stdout, /^FEHL 900001 /)
  assert.ok(r.stdout.includes('    PRÜFEN Wertung im Text: „Kritiker lobten die Serie sehr für ihre feinen Figuren und ihre Bilder“\n'), r.stdout)
  assert.equal((r.stdout.match(/PRÜFEN Wertung/g) ?? []).length, 1, 'nur der Satz mit Wertungswort')
  r = lauf('900001', text('g.txt', 'Der Anfang ist ruhig. Kritiker lobten die Serie sehr für ihre Figuren und ihre Bilder, die wunderschön gezeichnet sind und lange nachwirken.'))
  assert.ok(r.stdout.includes(`    PRÜFEN Wertung im Text: „${'Kritiker lobten die Serie sehr für ihre Figuren und ihre Bilder, die wunderschön gezeichnet sind und lange nachwirken.'.slice(0, 70)}“\n`), r.stdout)

  // 7. Zwei Quelltexte: eine Zeile je Quelle, die Zahl in der Kopfzeile.
  karte(900004, { quellen: [QUELLE_FERN, { name: 'Quelle B', text: 'Eine ganz andere Geschichte über Schiffe.' }] })
  r = lauf('900004', join(wurzel, 'texte', 'a.txt'))
  assert.equal(r.stdout.split('\n')[0], 'OK   900004 (13 Wörter, 2 Quelltexte)')
  assert.equal(r.stdout.split('\n')[2], '    Quelle B: 5er=0 4er=0 3er=0 längste=1 „eine“')

  // 8. `--ordner`: jede Datei `<Kennung>.txt`, andere Dateien bleiben liegen; die Schlusszeile zählt alle.
  const ordner = join(wurzel, 'ordner')
  mkdirSync(ordner)
  writeFileSync(join(ordner, '900001.txt'), TEXT_GUT)
  writeFileSync(join(ordner, '900002.txt'), 'Zwölf Freunde ziehen gemeinsam durch ein weites Land.\nUnd noch eine zweite Zeile über das Land.')
  karte(900002, { quellen: [QUELLE_FERN] })
  writeFileSync(join(ordner, 'notiz.txt'), 'kein Titel')
  writeFileSync(join(ordner, '900003.md'), 'keine Textdatei')
  writeFileSync(join(ordner, 'x900001.txt'), 'Kennung mit Vorsatz')
  r = lauf('--ordner', ordner)
  assert.equal(r.status, 0, r.stderr)
  const zeilen = r.stdout.trimEnd().split('\n')
  assert.deepEqual(zeilen.filter((z) => /^(OK|FEHL)/.test(z)).map((z) => z.slice(0, 11)), ['OK   900001', 'FEHL 900002'])
  assert.ok(zeilen.includes('1 von 2 bestanden'), r.stdout)
  assert.equal(zeilen.at(-1), 'ENDE 0')
  r = lauf('--ordner', ordner, '--streng')
  assert.equal(r.status, 1, '--streng im Ordnerlauf')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('handlung-naehe.test: ok (Wortnähe, Grenze 5, Zahlen, Folgenwiderspruch, Wertung, --ordner, --streng)')
