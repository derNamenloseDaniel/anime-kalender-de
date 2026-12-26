/**
 * Test des Aufrufs `tools/daten-detektiv.ts` (Schalter und Dateien; die Regeln selbst prüfen `tools/daten-detektiv/*.test.*`):
 * eigener Prozess auf einer Wegwerf-Wurzel (`AK_ROOT`) mit festen Dateien und fester Uhr (01.12.2026, Vorlader). Geprüft:
 * Reihenfolge nach Hebel und Kürzung auf drei Treffer je Regel, `--nur` (alle Treffer, keine Dateien), `--aus` und der Vorgabeordner,
 * Bericht und Delta gegenüber dem vorigen Lauf, `--heute` und sein Vorgabewert, `--wache`, `--bekannt-schreiben` mit Ablauf und Pflicht-Grund.
 * Aufruf: node tools/daten-detektiv.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'daten-detektiv-'))
mkdirSync(join(wurzel, 'public/data'), { recursive: true })
mkdirSync(join(wurzel, 'data'))
writeFileSync(join(wurzel, 'uhr.mjs'), `import { festeUhr } from ${JSON.stringify(pathToFileURL(resolve(hier, 'feste-uhr.ts')).href)}\nfesteUhr('2026-12-01T10:00:00Z')\n`)

const schreibe = (pfad, inhalt) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
}
const lies = (pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null)
const lauf = (...args) => {
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(wurzel, 'uhr.mjs')).href, resolve(hier, 'daten-detektiv.ts'), ...args], {
    cwd: wurzel,
    encoding: 'utf8',
    timeout: 60000,
    env: { ...process.env, AK_ROOT: wurzel },
  })
  return { exit: r.status, aus: r.stdout, zeilen: r.stdout.split('\n'), fehlerAus: r.stderr }
}
const ev = (id, episode) => ({ id, releaseSlug: 'x', date: '2000-01-01', episode })
// Vier doppelte Kennungen (DD-21), eine Disc ohne Kaufweg (DD-16, weiche Regel).
const doppelt4 = ['e1', 'e1', 'e2', 'e2', 'e3', 'e3', 'e4', 'e4'].map((id, i) => ev(id, i + 1))
schreibe('public/data/events.json', doppelt4)
schreibe('public/data/releases.json', [
  { slug: 'disc-1', name: 'Disc Eins', titleId: 1, releaseType: 'disc', schedule: { observed: {}, firstEpisodeDate: '2000-01-01' }, sources: [] },
  { slug: 'disc-2', name: 'Disc Zwei', titleId: 1, releaseType: 'disc', schedule: { observed: {}, firstEpisodeDate: '2000-01-01' }, sources: [], buyUrl: 'https://www.amazon.de/dp/B000000001' },
])

// ── --nur: alle Treffer, keine Dateien ───────────────────────────────────────────────────────────────────
const nur = lauf('--nur', 'DD-21')
pruefe('--nur DD-21: Kopfzeile mit Zähler 4 / 8 und Hebel, alle vier Treffer (nicht nur drei), nichts sonst außer der Datenstand-Zeile', JSON.stringify(nur.zeilen.filter((z) => z && !z.startsWith('Datenstand: '))) === JSON.stringify(['DD-21 Event-Kennung doppelt: 4 / 8 (Hebel 1.0)', '    e1 2×', '    e2 2×', '    e3 2×', '    e4 2×']))
pruefe('--nur schreibt keinen Bericht', lies('daniel-zum-abarbeiten/listen/daten-detektiv.md') === null)
const zwei = lauf('--nur', 'DD-21,DD-16')
pruefe('--nur mit Liste: beide Regeln erscheinen, andere nicht', zwei.aus.includes('DD-16 Disc ohne Produktseite als Kaufweg: 1 / 2') && zwei.aus.includes('DD-21 ') && !zwei.aus.includes('DD-01'))

// ── Standardlauf: Reihenfolge, Kürzung, Bericht ──────────────────────────────────────────────────────────
const voll = lauf('--aus', 'bericht')
const regelZeilen = voll.zeilen.filter((z) => /^DD-\d+ /.test(z))
pruefe('Standard: Exit 0 und 28 Regeln gelistet, die mit dem höchsten Hebel zuerst (DD-01, Hebel 3.0)', voll.exit === 0 && regelZeilen.length === 28 && regelZeilen[0].startsWith('DD-01 ') && regelZeilen[0].endsWith('(Hebel 3.0)'))
const hebel = regelZeilen.map((z) => Number(/\(Hebel ([\d.]+)\)$/.exec(z)[1]))
pruefe('Standard: Hebel nie aufsteigend', hebel.every((h, i) => i === 0 || hebel[i - 1] >= h))
const nach21 = voll.zeilen.slice(voll.zeilen.findIndex((z) => z.startsWith('DD-21 ')) + 1)
pruefe('Standard: von vier Treffern der Regel DD-21 nur drei als Zeile', JSON.stringify(nach21.slice(0, 3)) === JSON.stringify(['    e1 2×', '    e2 2×', '    e3 2×']) && !voll.aus.includes('e4 2×'))
// Die Schlusszeile nennt den Pfad in der Schreibweise des Systems: unter Windows mit Gegenschrägstrich (Issue 7896).
const BERICHT_ZEILE = /Bericht: .*bericht[\\/]daten-detektiv\.md/
pruefe('Schlusszeile: Schreibweise mit Schrägstrich', BERICHT_ZEILE.test('Bericht: /tmp/w/bericht/daten-detektiv.md'))
pruefe('Schlusszeile: Schreibweise von Windows', BERICHT_ZEILE.test('Bericht: C:\\Temp\\w\\bericht\\daten-detektiv.md'))
pruefe('Schlusszeile: ohne Trenner kein Treffer', !BERICHT_ZEILE.test('Bericht: /tmp/w/bericht-daten-detektiv.md'))
const bericht = JSON.parse(lies('bericht/daten-detektiv.json'))
pruefe('Standard: JSON-Bericht in --aus mit Stichtag der festen Uhr und allen vier Treffern', bericht.heute === '2026-12-01' && bericht.regeln.find((r) => r.id === 'DD-21').treffer.length === 4)
pruefe('Standard: Markdown-Bericht in --aus, Schlusszeile nennt ihn, kein Delta im ersten Lauf', BERICHT_ZEILE.test(voll.aus) && lies('bericht/daten-detektiv.md').includes('DD-21') && !voll.aus.includes('Delta:') && !lies('bericht/daten-detektiv.md').includes('Gegenüber dem vorigen Lauf'))
pruefe('Standard ohne --heute: Stichtag ist der heutige Tag der Uhr', bericht.heute === '2026-12-01')
const heute = lauf('--aus', 'bericht-heute', '--heute', '2026-10-08')
pruefe('--heute legt den Stichtag fest', JSON.parse(lies('bericht-heute/daten-detektiv.json')).heute === '2026-10-08' && heute.exit === 0)
lauf()
pruefe('ohne --aus: Bericht im Vorgabeordner daniel-zum-abarbeiten/listen unter der Wurzel', lies('daniel-zum-abarbeiten/listen/daten-detektiv.md') !== null && lies('daniel-zum-abarbeiten/listen/daten-detektiv.json') !== null)

// ── Delta gegenüber dem vorigen Lauf ─────────────────────────────────────────────────────────────────────
schreibe('public/data/events.json', doppelt4.slice(0, 4)) // e3 und e4 entfallen
const delta = lauf('--aus', 'bericht')
pruefe('zweiter Lauf: Delta nennt DD-21 mit +0 −2 und die Schlusszeile trägt es', delta.aus.includes('Delta: DD-21: +0 −2') && lies('bericht/daten-detektiv.md').includes('## Gegenüber dem vorigen Lauf\n\n- DD-21: +0 −2'))
schreibe('public/data/events.json', doppelt4)

// ── Wache und Bekannt-Liste ──────────────────────────────────────────────────────────────────────────────
// Die Wache-Zeile trägt seit N-576 zusätzlich das Feld datenstand (Wegwerf-Wurzel ohne Git: unbekannt); neu und liste bleiben, wie wache-woechentlich sie liest.
const ohneDatenstand = (aus) => { const { datenstand, ...rest } = JSON.parse(aus); return datenstand?.urteil === 'unbekannt' ? JSON.stringify(rest) + '\n' : 'Datenstand fehlt: ' + aus }
const wache = lauf('--wache')
pruefe('--wache: eine JSON-Zeile mit dem neuen Fund der weichen Regel DD-16, keine harte Regel, keine Dateien', ohneDatenstand(wache.aus) === `${JSON.stringify({ neu: [{ id: 'DD-16', schluessel: 'disc-1', text: 'Disc Eins: kein Kaufweg' }], liste: [] })}\n`)

const ohneGrund = lauf('--bekannt-schreiben', '--neue-aufnehmen')
pruefe('--neue-aufnehmen ohne --grund: Fehler, nichts geschrieben', ohneGrund.exit !== 0 && ohneGrund.fehlerAus.includes('--neue-aufnehmen braucht --grund') && lies('data/detektiv-bekannt.json') === null)

const schreibt = lauf('--bekannt-schreiben', '--neue-aufnehmen', '--grund', 'Handprobe', '--ablauf', '2027-03-03')
pruefe('--bekannt-schreiben: Meldung und Eintrag mit Grund, Stichtag und gesetztem Ablauf', schreibt.aus.includes('Bekannt: 1 Schlüssel in 1 Regeln geschrieben') && JSON.stringify(JSON.parse(lies('data/detektiv-bekannt.json'))) === JSON.stringify({ 'DD-16': { 'disc-1': { grund: 'Handprobe', geprueft: '2026-12-01', ablauf: '2027-03-03' } } }))
pruefe('--wache danach: Fund ist bekannt, keine Mängel', ohneDatenstand(lauf('--wache').aus) === '{"neu":[],"liste":[]}\n')
rmSync(join(wurzel, 'data/detektiv-bekannt.json'))
lauf('--bekannt-schreiben', '--neue-aufnehmen', '--grund', 'Handprobe')
pruefe('ohne --ablauf gilt Stichtag + 90 Tage (01.12.2026 → 01.03.2027)', JSON.parse(lies('data/detektiv-bekannt.json'))['DD-16']['disc-1'].ablauf === '2027-03-01')
rmSync(join(wurzel, 'data/detektiv-bekannt.json'))
lauf('--bekannt-schreiben')
pruefe('--bekannt-schreiben ohne --neue-aufnehmen schreibt nur Bestehendes fest: leere Liste', lies('data/detektiv-bekannt.json') === '{}\n' || lies('data/detektiv-bekannt.json')?.trim() === '{}')

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('daten-detektiv: ok')
