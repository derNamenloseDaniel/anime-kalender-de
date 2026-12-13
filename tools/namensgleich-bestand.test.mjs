/**
 * Test zu tools/namensgleich-bestand.mjs (N-334): Gruppen gleicher normalisierter Namen und ihre Treffer in Vorschlägen und Meldungen.
 * Erster Teil: reine Funktionen mit festen Werten. Zweiter Teil: das CLI als Prozess an einer Kulisse (`AK_ROOT` im Temp-Ordner, kein echter
 * Bestand). Kennungen ab 900000, je Rolle (Reihe, Format, Jahr, Vorschlag, Meldung) mindestens zwei Glieder.
 * Aufruf: node tools/namensgleich-bestand.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { alsText, namensGruppen, trefferJeQuelle, vorschlagsArtikel, zaehlen } from './namensgleich-bestand.mjs'

const t = (id, titleEn, format, jpYear, franchiseId) => ({ id, titleEn, format, jpYear, franchiseId })

const HAUPT = [
  t(900001, 'Alpha Saga', 'TV', 2000, 900100), // Reihe, Format verschieden, Jahr gleich
  t(900002, 'Alpha Saga', 'MOVIE', 2000, 900100),
  t(900003, 'Beta Tale', 'TV', 2001, 900200), // andere Reihe, gleiches Format, Jahr verschieden
  t(900004, 'Beta Tale!', 'TV', 2005, 900201),
  t(900005, 'Gamma', 'TV', 2010), // ohne franchiseId: eigene Kennung ist die Reihe
  t(900007, 'Delta Solo', 'TV', 2012), // einzeln: keine Gruppe
  { id: 900008, titleDe: 'Echo', titleEn: 'ECHO', titleRomaji: 'echo', format: 'TV' }, // drei Namen, eine Kennung: keine Gruppe
  t(900009, '!!!', 'TV', 2013), // Name ohne Buchstaben: normalisiert leer, keine Gruppe ""
  t(900010, '???', 'TV', 2013),
  { id: 900015, titleDe: 'Iota', titleEn: 'Theta', format: 'TV', jpYear: 2014 }, // zwei Namen in zwei Gruppen
  t(900016, 'Theta', 'TV', 2014),
  t(900017, 'Iota', 'TV', 2014),
  t(900018, 'Kappa', 'TV', 2015, 900400), // Reihe, gleiches Format, Jahr gleich
  t(900019, 'Kappa', 'TV', 2015, 900400),
]
const KATALOG = [t(900006, 'Gamma', 'TV', 2010), t(900005, 'Gamma', 'TV', 2010)] // 900005 doppelt: zählt einmal

// ---- namensGruppen / zaehlen ----
{
  const g = namensGruppen([...HAUPT, ...KATALOG])
  assert.deepEqual(g.map((x) => x.name), ['alphasaga', 'betatale', 'gamma', 'iota', 'kappa', 'theta'])
  assert.deepEqual(g.map((x) => x.ids), [[900001, 900002], [900003, 900004], [900005, 900006], [900015, 900017], [900018, 900019], [900015, 900016]])
  assert.deepEqual(g.map((x) => [x.gleicheReihe, x.formatVerschieden, x.jahrGleich]), [
    [true, true, true],
    [false, false, false],
    [false, false, true],
    [false, false, true],
    [true, false, true],
    [false, false, true],
  ])
  assert.deepEqual(g.map((x) => x.jahre), [[2000, 2000], [2001, 2005], [2010, 2010], [2014, 2014], [2015, 2015], [2014, 2014]])
  assert.deepEqual(zaehlen(g), { gruppen: 6, titel: 11, gleicheReihe: 2, formatVerschieden: 1, jahrGleich: 5 })
  assert.deepEqual(namensGruppen([...KATALOG, ...HAUPT].reverse()), g, 'Reihenfolge der Eingabe ändert nichts')
  assert.deepEqual(namensGruppen(HAUPT).map((x) => x.name), ['alphasaga', 'betatale', 'iota', 'kappa', 'theta'], 'ohne Katalog: Gamma steht nur einmal da')
  assert.deepEqual(namensGruppen([t(900013, 'Eta', 'TV'), t(900014, 'Eta', 'TV', 2000)])[0].jahre, ['?', 2000], 'fehlendes Jahr steht als ?')
  const fehlend = namensGruppen([t(900011, 'Zeta', undefined, undefined, 900300), t(900012, 'Zeta', undefined, undefined, 900300)])
  assert.deepEqual(fehlend[0].formate, ['?', '?'])
  assert.equal(fehlend[0].formatVerschieden, false, 'zwei fehlende Formate sind keine Abweichung')
  assert.equal(fehlend[0].jahrGleich, true)
  const gemischt = namensGruppen([t(900013, 'Eta', 'TV', 2000), t(900014, 'Eta', 'TV')])
  assert.equal(gemischt[0].jahrGleich, false, 'ein Jahr und ein fehlendes Jahr unterscheiden sich')
}

// ---- trefferJeQuelle / vorschlagsArtikel ----
{
  const g = namensGruppen([...HAUPT, ...KATALOG])
  const r = trefferJeQuelle(g, [
    { quelle: 'b', text: '»Alpha Saga« und »Gamma« starten', titleId: 900007 },
    { quelle: 'b', text: 'Ohne Guillemets: Alpha Saga' },
    { quelle: 'a', text: 'Neu: »BETA-TALE«', titleId: 900001 },
    { quelle: 'a', text: '»Delta Solo«', titleId: 900007 },
    { quelle: 'c', text: '»Alpha Saga« oder »Alpha Saga!«' },
  ])
  assert.deepEqual(r.map((q) => [q.quelle, q.gesamt, q.treffer.length, q.ueberKennung.length]), [['a', 2, 1, 1], ['b', 2, 1, 0], ['c', 1, 1, 0]])
  assert.deepEqual(r[1].treffer[0].gruppen, ['alphasaga', 'gamma'], 'ein Artikel mit zwei Gruppen zählt einmal')
  assert.deepEqual(r[2].treffer[0].gruppen, ['alphasaga'], 'derselbe Name zweimal zählt einmal')
  assert.deepEqual(r[0].ueberKennung, [{ text: 'Neu: »BETA-TALE«', titleId: 900001 }])
  assert.deepEqual(vorschlagsArtikel({ x: [{ articleTitle: '»A«', titleId: 900001 }, { titel: 'B' }], y: 'kein Array', w: { articleTitle: '»D«' }, z: [{ articleTitle: '»C«' }] }, 'd').map((a) => a.text), ['»A«', '»C«'])
  assert.deepEqual(vorschlagsArtikel([{ articleTitle: 'X' }, null, { articleTitle: 5 }], 'd').map((a) => a.text), ['X'], 'Liste auf oberster Ebene, Unfug ignoriert')
  assert.match(alsText({ zaehlen: zaehlen(g), quellen: r }), /^6 normalisierte Namen mit mehreren Kennungen \(11 Titel\)\n {2}davon innerhalb einer Reihe: 2\n/)
}

// ---- das CLI als Prozess an einer Kulisse ----
{
  const wurzel = mkdtempSync(join(tmpdir(), 'namensgleich-'))
  try {
    const schreibe = (p, inhalt) => {
      mkdirSync(dirname(join(wurzel, p)), { recursive: true })
      writeFileSync(join(wurzel, p), JSON.stringify(inhalt))
    }
    schreibe('public/data/titles.json', HAUPT)
    schreibe('public/data/ohne-synchro.json', KATALOG)
    schreibe('data/proposals/anime2you.json', {
      proposals: [
        { articleTitle: '»Alpha Saga« kommt', titleId: 900002 },
        { articleTitle: '»Beta Tale« und »Delta Solo«', titleId: 900001 },
        { articleTitle: '»Delta Solo« startet', titleId: 900007 },
        { articleTitle: 'Ohne Namen', titleId: 900003 },
      ],
      verworfen: { x: 1 },
    })
    writeFileSync(join(wurzel, 'data/proposals/notiz.txt'), 'kein JSON {')
    schreibe('data/proposals/andere.json', { eintraege: [{ titel: '»Gamma«' }] })
    schreibe('public/data/meldungen.json', [{ titleId: 900005, titel: '»Gamma« kommt' }, { titleId: 900007, titel: '»Delta Solo« kommt' }])
    const lauf = (...args) => spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'namensgleich-bestand.mjs'), ...args], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000, windowsHide: true })
    const json = lauf('--json')
    assert.equal(json.status, 0, json.stderr)
    const e = JSON.parse(json.stdout)
    assert.deepEqual(e.zaehlen, { gruppen: 6, titel: 11, gleicheReihe: 2, formatVerschieden: 1, jahrGleich: 5 })
    assert.deepEqual(e.quellen.map((q) => [q.quelle, q.gesamt, q.treffer.length, q.ueberKennung.length]), [
      ['data/proposals/anime2you.json', 4, 2, 3],
      ['public/data/meldungen.json', 2, 1, 1],
    ])
    const text = lauf()
    assert.equal(text.status, 0, text.stderr)
    assert.equal(
      text.stdout,
      [
        '6 normalisierte Namen mit mehreren Kennungen (11 Titel)',
        '  davon innerhalb einer Reihe: 2',
        '  davon mit verschiedenem Format: 1',
        '  davon ohne Jahresunterschied: 5',
        'Treffer in Artikelnamen (Namen in Guillemets):',
        '  data/proposals/anime2you.json: 2 von 4 über den Namen, 3 von 4 über die gesetzte Kennung',
        '  public/data/meldungen.json: 1 von 2 über den Namen, 1 von 2 über die gesetzte Kennung',
        '',
      ].join('\n'),
    )
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}
console.log('namensgleich-bestand.test.mjs: ok')
