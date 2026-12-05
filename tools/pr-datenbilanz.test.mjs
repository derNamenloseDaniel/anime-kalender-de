/**
 * Test für die Datenbilanz des PR (tools/pr-datenbilanz*.mjs): Messung je Art, Erklärung (Text, Handdatei, Sammelzeile), Bericht,
 * und der Prozess mit echtem git im Wegwerf-Repo (Exit 1 bei unerklärtem Rest, 0 sonst). Erwartete Werte stehen als Zahl im Test (K37).
 * Aufruf: node tools/pr-datenbilanz.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { berichtText, KOMMENTAR_MARKE, MAX_ZEILEN } from './pr-datenbilanz-bericht.mjs'
import { erklaere, genannteKennungen, handNennt, sammelzeilen, textNennt } from './pr-datenbilanz-erklaeren.mjs'
import { messeBilanz, momentaufnahme } from './pr-datenbilanz-messen.mjs'
import { hinzugefuegteHandzeilen, sammleText } from './pr-datenbilanz.mjs'

const titel = (id, extra = {}) => ({
  id,
  slug: `titel-${id}`,
  titleRomaji: `Romaji ${id}`,
  streams: [{ platform: 'netflix', url: `https://n/${id}`, dub: true, dubRanges: [{ from: 1, to: 2, dub: true }] }],
  watchLinks: [{ name: 'Amazon', url: `https://a/${id}`, kind: 'buy' }],
  dubConfidence: 'high',
  hasVoices: true,
  deErstausgabe: { von: '2003-01-08', bis: '2003-04-02', synchro: true },
  ...extra,
})
const stand = (titles, events = [], releases = []) => momentaufnahme({ titles, events, releases })
const ev = (titleId, date) => ({ titleId, id: `r${titleId}@${date}`, date })
const arten = (rec) => Object.fromEntries(Object.entries(rec.arten).map(([a, v]) => [a, v.richtung]))

// ── Messung ──────────────────────────────────────────────────────────────────
{
  const basis = stand([titel(1), titel(2), titel(3), titel(4), titel(5), titel(6)], [ev(3, '2026-12-01')])
  const pr = stand(
    [
      titel(1, { watchLinks: [] }), // Händler-Weg verloren
      titel(2, { streams: [{ platform: 'netflix', url: 'https://n/2', dub: false, dubRanges: [] }] }), // Synchro geändert
      titel(3), // Termin verschoben
      titel(4, { streams: [] }), // Stream weg: Weg-Verlust, kein Sprachwechsel
      titel(6), // unverändert
      titel(7), // neu
    ],
    [ev(3, '2026-12-08'), ev(7, '2026-12-20')],
  )
  const bilanz = messeBilanz(basis, pr)
  assert.deepEqual(bilanz.map((r) => r.id), [1, 2, 3, 4, 5, 7], 'Titel 6 unverändert, 5 weg, 7 neu')
  const je = Object.fromEntries(bilanz.map((r) => [r.id, arten(r)]))
  assert.deepEqual(je[1], { weg: '-' })
  assert.deepEqual(je[2], { sprache: '~' })
  assert.deepEqual(je[3], { termin: '~' })
  assert.deepEqual(je[4], { weg: '-' }, 'weggefallener Stream zählt nur als Weg')
  assert.deepEqual(je[5], { titel: '-' })
  assert.deepEqual(je[7], { titel: '+' }, 'Termine eines neuen Titels zählen nicht zusätzlich')
  assert.equal(messeBilanz(basis, basis).length, 0, 'gleicher Stand: keine Bilanz')
  // Richtung: nur dazugekommen = +, beide = ~
  const mehr = stand([titel(1, { watchLinks: [{ name: 'Amazon', url: 'https://a/1', kind: 'buy' }, { name: 'Neu', url: 'https://x/1', kind: 'buy' }] })])
  assert.deepEqual(arten(messeBilanz(stand([titel(1)]), mehr)[0]), { weg: '+' })
  // Sprache der Links (dubRanges) zählt als Sprache, nicht als Weg
  const dub = stand([titel(1, { watchLinks: [{ name: 'Amazon', url: 'https://a/1', kind: 'buy', dubRanges: [{ from: 1, to: 1, dub: true }] }] })])
  assert.deepEqual(arten(messeBilanz(stand([titel(1)]), dub)[0]), { sprache: '~' }, 'Link neu mit dub: nur der gemeinsame Schlüssel zählt; Weg + ist die Änderung')
}

// ── Erklärung ────────────────────────────────────────────────────────────────
{
  const rec = (id, slug, namen = [], a = { weg: { richtung: '-' } }) => ({ id, slug, namen, arten: a })
  assert.deepEqual([...genannteKennungen('Kennungen: 12, 13 und 14. Außerdem titleId 7, ID #9')].sort((x, y) => x - y), [7, 9, 12, 13, 14])
  assert.equal(genannteKennungen('PR 5388 und 120 Titel').size, 0, 'bloße Zahl nennt keine Kennung')
  assert.ok(textNennt('Kennung 12 geändert', rec(12, 'a')))
  assert.ok(!textNennt('Kennung 120 geändert', rec(12, 'a')), '12 ist nicht 120')
  assert.ok(textNennt('Slug cowboy-bebop-1 neu', rec(1, 'cowboy-bebop-1')))
  assert.ok(!textNennt('Slug cowboy-bebop-12 neu', rec(1, 'cowboy-bebop-1')), 'Slug als ganzes Wort')
  assert.ok(textNennt('Der Titel Cowboy Bebop erhält', rec(1, 'x', ['Cowboy Bebop'])))
  assert.ok(!textNennt('Ni no Kuni', rec(1, 'x', ['Ni'])), 'Namen unter vier Zeichen zählen nicht')
  assert.ok(handNennt(['  titleId: 55', 'x'], rec(55, 's')))
  assert.ok(!handNennt(['  titleId: 555'], rec(55, 's')))
  assert.ok(!handNennt(['  malId: 55'], rec(55, 's')), 'malId ist keine Kennung des Titels')
  assert.ok(handNennt(['- slug: abc-1'], rec(1, 'abc-1')))

  // Sammelzeilen
  assert.deepEqual(sammelzeilen('Bilanz: 60 Titel verlieren Händler-Weg').map((s) => [s.n, s.art, s.richtung]), [[60, 'weg', '-']])
  assert.deepEqual(sammelzeilen('Bilanz: 96 Titel verlieren die Synchro-Marke').map((s) => [s.n, s.art, s.richtung]), [[96, 'sprache', '-']])
  assert.deepEqual(sammelzeilen('Bilanz: 5 Titel ändern Termin').map((s) => [s.n, s.art, s.richtung]), [[5, 'termin', null]], '„ändern“ meint jede Richtung')
  const gemischtTermine = [{ id: 1, slug: 'a', namen: [], arten: { termin: { richtung: '+' } } }, { id: 2, slug: 'b', namen: [], arten: { termin: { richtung: '-' } } }, { id: 3, slug: 'c', namen: [], arten: { termin: { richtung: '~' } } }]
  assert.equal(erklaere(gemischtTermine, { text: 'Bilanz: 3 Titel ändern Termin' }).rest, 0, 'ändern erklärt +, - und ~')
  assert.equal(erklaere(gemischtTermine, { text: 'Bilanz: 3 Titel verlieren Termin' }).rest, 3, 'verlieren trifft nur -')
  assert.equal(sammelzeilen('Bilanz: 5 Titel sind schöner').length, 0, 'ohne erkennbare Art keine Sammelzeile')

  const viele = Array.from({ length: 60 }, (_, i) => rec(1000 + i, `t-${1000 + i}`, [], { weg: { richtung: '-' } }))
  const passend = erklaere(viele, { text: 'Bilanz: 60 Titel verlieren Händler-Weg' })
  assert.equal(passend.rest, 0)
  assert.ok(passend.sammel[0].passt)
  assert.equal(passend.zeilen[0].grund.weg, 'Sammelzeile')
  const knapp = erklaere(viele, { text: 'Bilanz: 59 Titel verlieren Händler-Weg' })
  assert.equal(knapp.rest, 60, 'Zahl 59 gegen gemessen 60 erklärt nichts')
  assert.ok(!knapp.sammel[0].passt)
  const falschArt = erklaere(viele, { text: 'Bilanz: 60 Titel ändern Termin' })
  assert.equal(falschArt.rest, 60, 'Art passt nicht zur Messung')
  const falschRichtung = erklaere(viele, { text: 'Bilanz: 60 Titel gewinnen Händler-Weg' })
  assert.equal(falschRichtung.rest, 60, 'Richtung passt nicht')
  const ohneText = erklaere(viele, { text: '' })
  assert.equal(ohneText.rest, 60)
  // Zwei genannt, 58 über die Sammelzeile (Zahl = noch offene)
  const gemischt = erklaere(viele, { text: 'Kennungen: 1000, 1001. Bilanz: 58 Titel verlieren Händler-Weg' })
  assert.equal(gemischt.rest, 0)
  // Eine Art erklärt, die andere nicht: Rest
  const zwei = erklaere([rec(1, 's', [], { weg: { richtung: '-' }, sprache: { richtung: '~' } })], { text: 'Bilanz: 1 Titel verlieren Händler-Weg' })
  assert.equal(zwei.rest, 1)
  assert.deepEqual(zwei.zeilen[0].offen, ['sprache'])
  // Handdatei erklärt alle Arten des Titels
  const hand = erklaere([rec(5, 's5', [], { weg: { richtung: '-' }, termin: { richtung: '~' } })], { text: '', handzeilen: ['+ titleId: 5'] })
  assert.equal(hand.rest, 0)
  assert.equal(hand.zeilen[0].grund.weg, 'Handdatei')
}

// ── Bericht ──────────────────────────────────────────────────────────────────
{
  const leer = berichtText({ zeilen: [], sammel: [], rest: 0 })
  assert.ok(leer.startsWith(KOMMENTAR_MARKE))
  assert.ok(leer.includes('nichts zu erklären'))
  const recs = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, slug: `t${i + 1}`, namen: [], arten: { weg: { richtung: '-' } } }))
  const text = berichtText(erklaere(recs, { text: '' }))
  const tabellenzeilen = text.split('\n').filter((z) => /^\| \d+ /.test(z))
  assert.equal(tabellenzeilen.length, MAX_ZEILEN, 'höchstens 30 Zeilen')
  assert.equal(MAX_ZEILEN, 30)
  assert.ok(text.includes('**Summe:** 45 geänderte Titel (termin 0, weg 45, sprache 0, titel 0); erklärt 0, **unerklärt 45**'))
  assert.ok(text.includes('Gezeigt: die ersten 30'))
  assert.ok(text.includes('🔴'))
  const gruen = berichtText(erklaere(recs.slice(0, 2), { text: 'Kennungen: 1, 2' }))
  assert.ok(gruen.includes('🟢') && !gruen.includes('🔴'))
  const passt = berichtText(erklaere(recs, { text: 'Bilanz: 44 Titel verlieren Händler-Weg' }))
  assert.ok(passt.includes('passt NICHT (gemessen 45, davon offen 45)'))
}

// ── Textquellen ──────────────────────────────────────────────────────────────
{
  const kommentare = [
    { body: 'Nachtrag: Bilanz: 3 Titel verlieren Händler-Weg', user: { login: 'autor' } },
    { body: 'Fremd: Kennungen: 99', user: { login: 'fremd' }, author_association: 'NONE' },
    { body: `${KOMMENTAR_MARKE} Kennungen: 77`, user: { login: 'autor' } },
    { body: 'Kennungen: 55', user: { login: 'fremd' }, author_association: 'MEMBER' },
  ]
  const t = sammleText('Beschreibung', kommentare, 'autor')
  assert.ok(t.includes('Beschreibung') && t.includes('Bilanz: 3 Titel') && t.includes('Kennungen: 55'))
  assert.ok(!t.includes('99'), 'Fremde ohne Berechtigung zählen nicht')
  assert.ok(!t.includes('77'), 'der Bilanz-Kommentar erklärt sich nie selbst')
  assert.deepEqual(hinzugefuegteHandzeilen('+++ b/x\n+a\n-b\n c\n+d'), ['a', 'd'])
}

// ── Prozess: echtes git, Wegwerf-Repo ────────────────────────────────────────
{
  const skript = join(dirname(fileURLToPath(import.meta.url)), 'pr-datenbilanz.mjs')
  const wurzel = mkdtempSync(join(tmpdir(), 'datenbilanz-test-'))
  const git = (...a) => {
    const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
  }
  const schreibe = (pfad, inhalt) => {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  }
  const daten = (titles, events = []) => {
    schreibe('public/data/titles.json', titles)
    schreibe('public/data/events.json', events)
    schreibe('public/data/releases.json', [])
  }
  const lauf = (text) => {
    schreibe('pr-text.md', text)
    const r = spawnSync(process.execPath, [skript, '--basis-ref', 'HEAD^1', '--text', join(wurzel, 'pr-text.md')], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
    return { status: r.status, aus: r.stdout + r.stderr }
  }
  try {
    git('init', '-q')
    daten([titel(900001), titel(900002)])
    schreibe('data/hand.yaml', 'a: 1\n')
    git('add', '-A')
    git('commit', '-m', 'basis')
    daten([titel(900001, { watchLinks: [] }), titel(900002)])
    schreibe('data/hand.yaml', 'a: 1\ntitleId: 900002\n')
    git('add', '-A')
    git('commit', '-m', 'pr')
    const rot = lauf('Keine Angaben')
    assert.equal(rot.status, 1, rot.aus)
    assert.ok(rot.aus.includes('unerklärt 1') && rot.aus.includes('::error::Datenbilanz: 1 Titel'), rot.aus)
    const text = lauf('Kennungen: 900001')
    assert.equal(text.status, 0, text.aus)
    assert.ok(text.aus.includes('PR-Text'))
    const sammel = lauf('Bilanz: 1 Titel verlieren Händler-Weg')
    assert.equal(sammel.status, 0, sammel.aus)
    const fehlt = spawnSync(process.execPath, [skript], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
    assert.notEqual(fehlt.status, 0, 'ohne --basis-ref kein stilles Grün')
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

console.log('pr-datenbilanz.test.mjs: ok')
