/**
 * Einzelfälle zur Datenbilanz (Mutationsprobe, 05.12.2026): jedes Feld der Messung allein, Zählungen, Randfälle der Erklärung und die
 * genaue Form des Berichts. Ergänzt tools/pr-datenbilanz.test.mjs; erwartete Werte als Zahl oder Text (K37).
 * Aufruf: node tools/pr-datenbilanz-einzel.test.mjs
 */
import assert from 'node:assert/strict'
import { berichtText } from './pr-datenbilanz-bericht.mjs'
import { erklaere, genannteKennungen, handNennt, sammelzeilen, textNennt } from './pr-datenbilanz-erklaeren.mjs'
import { messeBilanz, momentaufnahme, richtung } from './pr-datenbilanz-messen.mjs'

const titel = (id, extra = {}) => ({
  id,
  slug: `t-${id}`,
  titleRomaji: `Rom ${id}`,
  titleEn: `Eng ${id}`,
  titleDe: `Deu ${id}`,
  streams: [{ platform: 'netflix', url: `https://n/${id}`, dub: true, dubRanges: [{ from: 1, to: 2, dub: true }] }],
  watchLinks: [{ name: 'Amazon', url: `https://a/${id}`, kind: 'buy' }],
  dubConfidence: 'high',
  hasVoices: true,
  deErstausgabe: { von: '2003-01-08', bis: '2003-04-02', synchro: true },
  ...extra,
})
const stand = (titles, events = [], releases = []) => momentaufnahme({ titles, events, releases })
const einzeln = (basisTitel, prTitel) => messeBilanz(stand([basisTitel]), stand([prTitel]))

// ── Messung: jedes Feld allein ───────────────────────────────────────────────
const sprachFelder = {
  dubConfidence: { dubConfidence: 'low' },
  hasVoices: { hasVoices: false },
  synchro: { deErstausgabe: { von: '2003-01-08', bis: '2003-04-02', synchro: false } },
  'Stream dub': { streams: [{ platform: 'netflix', url: 'https://n/1', dub: false, dubRanges: [{ from: 1, to: 2, dub: true }] }] },
  'Stream dubRanges': { streams: [{ platform: 'netflix', url: 'https://n/1', dub: true, dubRanges: [{ from: 1, to: 9, dub: true }] }] },
  'Link dubAbgeleitet': { watchLinks: [{ name: 'Amazon', url: 'https://a/1', kind: 'buy', dubAbgeleitet: true }] },
  'Link dubRanges': { watchLinks: [{ name: 'Amazon', url: 'https://a/1', kind: 'buy', dubRanges: [{ from: 1, to: 1, dub: true }] }] },
}
for (const [name, aenderung] of Object.entries(sprachFelder)) {
  const r = einzeln(titel(1), titel(1, aenderung))
  assert.equal(r.length, 1, `${name}: eine Änderung`)
  assert.deepEqual(Object.keys(r[0].arten), ['sprache'], `${name}: nur Sprache`)
  assert.deepEqual(r[0].arten.sprache, { richtung: '~', plus: 1, minus: 1 }, name)
}
const terminFelder = {
  angebotSeit: { angebotSeit: '2026-12-01' },
  ankuendigung: { ankuendigung: { datum: '2027-01-01' } },
  jpEnd: { jpEnd: '1999-04-24' },
  synchroAnkuendigung: { synchroAnkuendigung: { quelle: 'x' } },
  'deErstausgabe.von': { deErstausgabe: { von: '2004-01-08', bis: '2003-04-02', synchro: true } },
  'deErstausgabe.bis': { deErstausgabe: { von: '2003-01-08', bis: '2004-04-02', synchro: true } },
}
for (const [name, aenderung] of Object.entries(terminFelder)) {
  const r = einzeln(titel(1), titel(1, aenderung))
  assert.deepEqual(r.map((x) => Object.keys(x.arten)), [['termin']], `${name}: nur Termin`)
  assert.deepEqual(r[0].arten.termin, { richtung: '~', plus: 1, minus: 1 }, name)
}
// Weg: Stream und Link je allein, Stream-URL und Link-Art zählen
assert.deepEqual(einzeln(titel(1), titel(1, { streams: [{ ...titel(1).streams[0], url: 'https://n/neu' }] }))[0].arten.weg, { richtung: '~', plus: 1, minus: 1 })
assert.deepEqual(einzeln(titel(1), titel(1, { watchLinks: [{ name: 'Amazon', url: 'https://a/1', kind: 'stream' }] }))[0].arten.weg, { richtung: '~', plus: 1, minus: 1 }, 'Link-Art zählt')
assert.deepEqual(einzeln(titel(1), titel(1, { watchLinks: [{ name: 'Amazon', url: 'https://a/1', kind: 'buy' }, { name: 'Zwei', url: 'u2' }, { name: 'Drei', url: 'u3' }] }))[0].arten.weg, { richtung: '+', plus: 2, minus: 0 })
assert.deepEqual(einzeln(titel(1), titel(1, { watchLinks: [] }))[0].arten.weg, { richtung: '-', plus: 0, minus: 1 })
{
  // 2 weg, 1 neu: ~ mit plus 1, minus 2
  const basis = titel(1, { watchLinks: [{ name: 'A', url: '1' }, { name: 'B', url: '2' }] })
  const pr = titel(1, { watchLinks: [{ name: 'C', url: '3' }] })
  assert.deepEqual(einzeln(basis, pr)[0].arten.weg, { richtung: '~', plus: 1, minus: 2 })
}
// Ein Link ohne URL (Feld fehlt) und mit URL sind verschiedene Einträge
assert.equal(einzeln(titel(1, { watchLinks: [{ name: 'A' }] }), titel(1, { watchLinks: [{ name: 'A', url: 'x' }] })).length, 1)
assert.equal(einzeln(titel(1, { streams: [{ platform: 'p', dub: true }] }), titel(1, { streams: [{ platform: 'p', dub: true }] })).length, 0, 'Stream ohne URL gleich: keine Änderung')

// ── Messung: Termine aus events und releases ─────────────────────────────────
{
  const t = [titel(1)]
  const mit = (events, releases = []) => momentaufnahme({ titles: t, events, releases })
  const leer = mit([])
  // Ereignis mit Kennung, Ereignis ohne Kennung (Ersatz aus Slug und Datum)
  assert.deepEqual(messeBilanz(leer, mit([{ titleId: 1, id: 'a@2026-12-01' }, { titleId: 1, id: 'b@2026-12-02' }]))[0].arten.termin, { richtung: '+', plus: 2, minus: 0 })
  assert.deepEqual(messeBilanz(mit([{ titleId: 1, id: 'a@2026-12-01' }]), leer)[0].arten.termin, { richtung: '-', plus: 0, minus: 1 })
  assert.equal(messeBilanz(mit([{ titleId: 1, releaseSlug: 'x', date: '2026-12-01' }]), mit([{ titleId: 1, releaseSlug: 'x', date: '2026-12-01' }])).length, 0)
  assert.equal(messeBilanz(mit([{ titleId: 1, releaseSlug: 'x', date: '2026-12-01' }]), mit([{ titleId: 1, releaseSlug: 'x', date: '2026-12-02' }])).length, 1, 'Datum im Ersatzschlüssel')
  assert.equal(messeBilanz(mit([{ titleId: 1, releaseSlug: 'x', date: '2026-12-01' }]), mit([{ titleId: 1, releaseSlug: 'y', date: '2026-12-01' }])).length, 1, 'Slug im Ersatzschlüssel')
  const rel = (extra) => ({ titleId: 1, slug: 'r', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-08-01' }, ...extra })
  assert.equal(messeBilanz(mit([], [rel({})]), mit([], [rel({})])).length, 0)
  assert.equal(messeBilanz(mit([], [rel({})]), mit([], [rel({ schedule: { firstEpisodeDate: '2026-08-08' } })])).length, 1, 'Starttermin')
  assert.equal(messeBilanz(mit([], [rel({})]), mit([], [rel({ releaseType: 'weekly' })])).length, 1, 'Art des Termins')
  assert.equal(messeBilanz(mit([], [rel({})]), mit([], [rel({ slug: 's2' })])).length, 1, 'Slug des Termins')
  assert.equal(messeBilanz(mit([], [rel({})]), mit([], [rel({ titleId: 2 })])).length, 2, 'Termin wandert zu anderem Titel: beide Seiten')
  assert.equal(messeBilanz(mit([], [{ titleId: 1, slug: 'r' }]), mit([], [{ titleId: 1, slug: 'r' }])).length, 0, 'Termin ohne Art und Plan')
  // Termin ohne Titel im Bestand (Waise): eigene Kennung, ohne Slug, nur Termin
  const waise = messeBilanz(leer, mit([{ titleId: 77, id: 'w@2026-12-01' }]))
  assert.deepEqual(waise.map((r) => [r.id, r.slug, Object.keys(r.arten)]), [[77, undefined, ['termin']]])
  assert.deepEqual(waise[0].namen, [], 'Waise: leere Namenliste, kein Absturz in der Erklärung')
  assert.equal(erklaere(waise, { text: 'nichts' }).rest, 1)
  assert.equal(momentaufnahme({ titles: [titel(1)] }).size, 1, 'events und releases dürfen fehlen')
  assert.equal(momentaufnahme({}).size, 0)
  // ein weggefallener Titel nimmt seine Termine mit: nur `titel`
  const weg = messeBilanz(mit([{ titleId: 1, id: 'a@2026-12-01' }]), stand([]))
  assert.deepEqual(weg.map((r) => [r.id, r.slug, arten(r)]), [[1, 't-1', { titel: '-' }]])
}
function arten(rec) {
  return Object.fromEntries(Object.entries(rec.arten).map(([a, v]) => [a, v.richtung]))
}

// ── Messung: Titel neu/weg, Namen, Sortierung, Richtung ──────────────────────
{
  const neu = messeBilanz(stand([]), stand([titel(10)]))
  assert.deepEqual(neu[0].arten.titel, { richtung: '+', plus: 1, minus: 0 })
  assert.equal(neu[0].slug, 't-10')
  assert.deepEqual(neu[0].namen, ['Rom 10', 'Eng 10', 'Deu 10'])
  const weg = messeBilanz(stand([titel(10)]), stand([]))
  assert.deepEqual(weg[0].arten.titel, { richtung: '-', plus: 0, minus: 1 })
  assert.equal(weg[0].slug, 't-10', 'weggefallener Titel behält den Slug der Basis')
  assert.deepEqual(weg[0].namen, ['Rom 10', 'Eng 10', 'Deu 10'])
  assert.deepEqual(messeBilanz(stand([titel(1, { titleEn: undefined })]), stand([titel(1, { titleEn: undefined, watchLinks: [] })]))[0].namen, ['Rom 1', 'Deu 1'], 'fehlende Namen fallen weg')
  // neuer Titel: Weg und Sprache zählen nicht zusätzlich (nur `titel`)
  assert.deepEqual(Object.keys(neu[0].arten), ['titel'])
  // numerisch sortiert: 2 vor 10
  assert.deepEqual(messeBilanz(stand([]), stand([titel(10), titel(2), titel(100)])).map((r) => r.id), [2, 10, 100])
  // pr-Seite liefert den Slug, wenn beide da sind
  assert.equal(einzeln(titel(1, { slug: 'alt' }), titel(1, { slug: 'neu', watchLinks: [] }))[0].slug, 'neu')
  // Sprachwechsel nur über gemeinsame Plattformen: Plattform neu zählt nicht als Sprache
  const zwei = titel(1, { streams: [...titel(1).streams, { platform: 'prime', url: 'p', dub: false }] })
  assert.deepEqual(Object.keys(einzeln(titel(1), zwei)[0].arten), ['weg'])
  // Sprachwechsel zählt je geändertem Schlüssel: zwei Felder = plus 2
  const zweiFelder = einzeln(titel(1), titel(1, { hasVoices: false, dubConfidence: 'low' }))[0].arten.sprache
  assert.deepEqual(zweiFelder, { richtung: '~', plus: 2, minus: 2 })
  // Schlüssel nur auf einer Seite (Link neu mit dub) zählt nicht als Sprache
  assert.equal(einzeln(titel(1, { watchLinks: [] }), titel(1, { watchLinks: [{ name: 'N', url: 'u', dubRanges: [{ from: 1, to: 1, dub: true }] }] }))[0].arten.sprache, undefined)
  assert.equal(richtung(0, 0), null)
  assert.equal(richtung(1, 0), '+')
  assert.equal(richtung(0, 3), '-')
  assert.equal(richtung(2, 2), '~')
}

// ── Erklärung: Randfälle ─────────────────────────────────────────────────────
{
  const rec = (id, slug, namen = [], a = { weg: { richtung: '-' } }) => ({ id, slug, namen, arten: a })
  assert.ok(textNennt('Der Titel Ajin läuft', rec(1, 'x', ['Ajin'])), 'genau vier Zeichen zählen')
  assert.ok(!textNennt('Der Titel Aji läuft', rec(1, 'x', ['Aji'])), 'drei Zeichen zählen nicht')
  assert.ok(textNennt('Re:Zero? neu', rec(1, 'x', ['Re:Zero?'])), 'Sonderzeichen im Namen')
  assert.ok(!textNennt('Re:Zer neu', rec(1, 'x', ['Re:Zero?'])), 'Sonderzeichen sind kein Muster')
  assert.ok(!textNennt('ein Foo-Bar-Film', rec(1, 'x', ['Foo Bar'])))
  assert.ok(textNennt('Kennung 3', rec(3, undefined)), 'ohne Slug')
  assert.ok(textNennt('IDs 3, 4', rec(4, undefined)) && textNennt('(ID 3)', rec(3, undefined)), 'ID als eigenes Wort')
  assert.ok(!textNennt('valid 3 und paid 12', rec(3, undefined)) && !textNennt('valid 3 und paid 12', rec(12, undefined)), '„valid 3“ und „paid 12“ nennen keine Kennung (Prüfer-Hinweis PR 6034)')
  assert.ok(handNennt(['KENNUNG: 9'], rec(9, 'zz')), 'Groß-/Kleinschreibung')
  assert.ok(!handNennt(['titleid 9'], rec(19, 'zz')), '9 ist nicht 19')
  assert.ok(!handNennt(['xid: 9'], rec(9, 'zz')), 'id nur als eigenes Wort')
  assert.ok(handNennt(['id: 9'], rec(9, undefined)), 'ohne Slug nur über die Kennung')
  // PR 6582: anilistId ist die Titelkennung der Handdateien (Fall: zwei Schreibweisen, Gegenfall: fremde Zahl, fremdes Feld, Wortteil)
  assert.ok(handNennt(['  anilistId: 169754'], rec(169754, undefined)), 'anilistId nennt die Kennung')
  assert.ok(handNennt(['- anilistId: 7'], rec(7, 'zz')) && handNennt(['anilist_id = 42'], rec(42, undefined)), 'Schreibweisen')
  assert.ok(!handNennt(['  anilistId: 1697540'], rec(169754, undefined)), 'andere Zahl mit gleichem Anfang')
  assert.ok(!handNennt(['  tmdbId: 169754'], rec(169754, undefined)) && !handNennt(['  malId: 169754'], rec(169754, undefined)), 'tmdbId und malId sind keine Titelkennung')
  assert.ok(!handNennt(['  anilistId: 99'], rec(169754, undefined)), 'anderer Titel')
  // PR 6582: „Titel <n>“ im PR-Text (Fall: zwei Titel; Gegenfälle: kurze Zahl, Jahr, Wortteil, Folgezahl)
  assert.ok(genannteKennungen('Der Datensatz: Titel 169754 verliert den Weg').has(169754), 'Titel 169754')
  assert.ok(genannteKennungen('Titel #20954 und Titel 100565').has(20954) && genannteKennungen('Titel #20954 und Titel 100565').has(100565), 'zwei Titel')
  assert.equal(genannteKennungen('Staffel 2, Titel 2 und Titel 120, Titel 2026, Titel 1234').size, 0, 'zu kurze Zahlen nennen nichts')
  assert.equal(genannteKennungen('Untertitel 169754 und Serientitel 20954').size, 0, 'Titel nur als eigenes Wort')
  assert.equal(genannteKennungen('Titel 1697541234').has(169754), false, 'ganze Zahl, kein Anfang')
  // PR 8480: westliche Titel tragen negative Kennungen (Gegenfälle: Bereich mit Bindestrich, falsches Vorzeichen)
  assert.deepEqual([...genannteKennungen('Kennungen: -101619903')], [-101619903], 'negative Kennung allein')
  assert.deepEqual([...genannteKennungen('Kennungen: -89092, 12 und -335643')], [-89092, 12, -335643], 'gemischte Liste')
  assert.deepEqual([...genannteKennungen('Kennungen: 100-200')], [100], 'der Bindestrich im Bereich ist kein Minus')
  assert.ok(!textNennt('Kennungen: 101619903', rec(-101619903, undefined)) && !textNennt('Kennungen: -101619903', rec(101619903, undefined)), 'das Vorzeichen zählt')
  const fall6582 = [{ id: 169754, slug: 'x-1', namen: [], arten: { weg: { richtung: '-' } } }, { id: 20954, slug: 'y-1', namen: [], arten: { weg: { richtung: '-' } } }]
  assert.equal(erklaere(fall6582, { text: 'Titel 169754 und Titel 20954 verlieren je einen Weg.' }).rest, 0, 'Fall 6582 erklärt über den PR-Text')
  assert.equal(erklaere(fall6582, { text: 'Staffel 2, Titel 2 verliert einen Weg.' }).rest, 2, 'Gegenfall: nichts erklärt')
  assert.equal(erklaere(fall6582, { handzeilen: ['  anilistId: 169754', '- anilistId: 20954'] }).rest, 0, 'Fall 6582 erklärt über die Handdatei')
  assert.equal(erklaere(fall6582, { handzeilen: ['  anilistId: 169754', '  tmdbId: 20954'] }).rest, 1, 'Gegenfall: nur eine Kennung genannt')
  const s = sammelzeilen('x\nBilanz: 12 Titel verlieren Händler-Weg\ny')[0]
  assert.deepEqual([s.n, s.art, s.richtung, s.zeile], [12, 'weg', '-', 'Bilanz: 12 Titel verlieren Händler-Weg'])
  assert.deepEqual(sammelzeilen('Bilanz: 3 Titel kommen neu hinzu').map((x) => [x.art, x.richtung]), [['titel', '+']], 'neue Titel')
  assert.deepEqual(sammelzeilen('Bilanz: 3 Titel entfallen').map((x) => [x.art, x.richtung]), [['titel', '-']], 'entfallene Titel')
  assert.deepEqual(sammelzeilen('Bilanz: 3 Titel gewinnen Termin').map((x) => [x.art, x.richtung]), [['termin', '+']])
  assert.deepEqual(sammelzeilen('Bilanz: 3 Titel Sprache').map((x) => [x.art, x.richtung]), [['sprache', null]], 'ohne Richtung')
  // Zeile 0: nichts passt, auch nicht bei null Treffern
  const nullZeile = erklaere([], { text: 'Bilanz: 0 Titel verlieren Händler-Weg' })
  assert.equal(nullZeile.sammel[0].passt, false)
  assert.deepEqual([nullZeile.sammel[0].n, nullZeile.sammel[0].art, nullZeile.sammel[0].gemessen, nullZeile.sammel[0].offen], [0, 'weg', 0, 0])
  // Name im PR-Text und Handdatei geben verschiedene Gründe
  const r1 = rec(1, 'eins-1'), r2 = rec(2, 'zwei-2')
  const g = erklaere([r1, r2], { text: 'Es geht um eins-1.', handzeilen: ['slug: zwei-2'] })
  assert.deepEqual(g.zeilen.map((z) => z.grund.weg), ['PR-Text', 'Handdatei'])
  assert.equal(g.rest, 0)
  // Sammelzeile erklärt nur die Art, die sie nennt
  const m = erklaere([rec(1, 'a', [], { weg: { richtung: '-' }, termin: { richtung: '~' } })], { text: 'Bilanz: 1 Titel ändern Termin' })
  assert.deepEqual(m.zeilen[0].grund, { termin: 'Sammelzeile' })
  assert.deepEqual(m.zeilen[0].offen, ['weg'])
  assert.equal(m.sammel[0].gemessen, 1)
}

// ── Bericht: genaue Form ─────────────────────────────────────────────────────
{
  const rec = (id, a) => ({ id, slug: `t${id}`, namen: [], arten: a })
  const leer = berichtText({ zeilen: [], sammel: [], rest: 0 })
  assert.equal(leer, '<!-- pr-datenbilanz -->\n## Datenbilanz gegen die Basis (Basis)\n\nKeine Änderung an Terminen, Wegen, Sprache oder Titeln — nichts zu erklären.\n')
  assert.ok(berichtText({ zeilen: [], sammel: [], rest: 0 }, { basisArt: 'frischer Bau' }).includes('(frischer Bau)'))
  const text = berichtText(erklaere([rec(1, { weg: { richtung: '-' }, sprache: { richtung: '~' } })], { text: '' }))
  assert.ok(text.includes('| 1 | t1 |  | - ⚠ | ~ ⚠ |  | **offen: weg, sprache** |'), text)
  // erklärt: Zelle ohne Warnzeichen, Grund statt „offen“, zwei Gründe mit Komma
  const e = berichtText(erklaere([rec(1, { weg: { richtung: '-' }, termin: { richtung: '+' } })], { text: 'Kennung 1', handzeilen: [] }))
  assert.ok(e.includes('| 1 | t1 | + | - |  |  | PR-Text |'), e)
  const zwei = berichtText(erklaere([rec(1, { weg: { richtung: '-' }, termin: { richtung: '+' } })], { text: 'Bilanz: 1 Titel verlieren Händler-Weg', handzeilen: ['titleId: 1'] }))
  assert.ok(zwei.includes('| Handdatei |'), zwei)
  const gemischt = berichtText({
    zeilen: [{ ...rec(1, { weg: { richtung: '-' }, termin: { richtung: '+' } }), grund: { weg: 'PR-Text', termin: 'Handdatei' }, offen: [] }],
    sammel: [],
    rest: 0,
  })
  assert.ok(gemischt.includes('| PR-Text, Handdatei |'), gemischt)
  // Slug fehlt: Fragezeichen
  assert.ok(berichtText(erklaere([{ id: 5, slug: undefined, namen: [], arten: { termin: { richtung: '+' } } }], { text: '' })).includes('| 5 | ? |'))
  // Reihenfolge: offene zuerst, dann nach Kennung
  const reihe = berichtText(erklaere([rec(3, { weg: { richtung: '-' } }), rec(1, { weg: { richtung: '-' } }), rec(2, { weg: { richtung: '-' } })], { text: 'Kennung 1' }))
  const ids = reihe.split('\n').filter((z) => /^\| \d+ /.test(z)).map((z) => Number(z.split('|')[1]))
  assert.deepEqual(ids, [2, 3, 1])
  // Zeilenzahl an der Grenze: 30 ohne Hinweis, 31 mit
  const viele = (n) => erklaere(Array.from({ length: n }, (_, i) => rec(i + 1, { weg: { richtung: '-' } })), { text: '' })
  assert.ok(!berichtText(viele(30)).includes('Gezeigt'))
  assert.ok(berichtText(viele(31)).includes('Gezeigt: die ersten 30.'))
  // Rest genau 1: rot; Rest 0: grün
  assert.ok(berichtText(viele(1)).includes('🔴'))
  assert.ok(!berichtText(viele(1)).includes('🟢'))
  // Summe nach Arten
  assert.ok(berichtText(erklaere([rec(1, { termin: { richtung: '+' } }), rec(2, { termin: { richtung: '+' }, titel: { richtung: '+' } })], { text: '' })).includes('(termin 2, weg 0, sprache 0, titel 1)'))
}

console.log('pr-datenbilanz-einzel.test.mjs: ok')
