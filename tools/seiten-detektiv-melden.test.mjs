/** Test für tools/seiten-detektiv-melden.mjs: Meldungszeilen (einmal je Fundstand), Sammel-Issue (anlegen, aktualisieren, schließen) und der Aufruf mit Dateien. Kein Netz: `gh` ist eine Attrappe. */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { HOECHSTENS, ISSUE_JE_REGEL, ISSUE_TITEL, SEITEN, VERLAUF_TAGE, findeIssue, issueAbgleichen, issueKoerper, main, meldungsText, neueZeilen, stempel, verlaufNach } from './seiten-detektiv-melden.mjs'

const JETZT = new Date('2026-12-21T20:00:00Z')
const treffer = (...ids) => ids.map((id) => ({ schluessel: id, text: `Fund ${id}`, ort: `/t/${id}/` }))
const regel = (id, ids, extra = {}) => ({ id, name: `Regel ${id}`, folge: `Folge ${id}`, geprueft: 100, messung: false, anzahl: ids.length, treffer: treffer(...ids), ...extra })
const ergebnis = (...regeln) => ({ stand: '2026-12-21T20:00:00.000Z', heute: '2026-12-21', datensatz: '2026-12-21T17:30:06.101Z', regeln })
const texte = (zeilen) => zeilen.map((z) => JSON.parse(z).text)

// ---- Stempel und Wortlaut ----
assert.equal(stempel(treffer('a', 'b')), stempel(treffer('b', 'a')), 'Reihenfolge ändert den Stempel nicht')
assert.notEqual(stempel(treffer('a', 'b')), stempel(treffer('a', 'c')), 'andere Funde, anderer Stempel')
assert.match(meldungsText(regel('DD-27', ['1', '2'])), /^Seiten-Detektiv DD-27 \(Regel DD-27\): 2 Fund\(e\) von 100 geprüft, z\. B\. Fund 1 \[Stand [0-9a-f]{8}\]$/)

// ---- Meldungszeilen ----
{
  const e = ergebnis(regel('DD-27', ['1']), regel('DD-28', []), regel('DD-30', ['1', '2', '3'], { messung: true }), regel('DD-31', ['x', 'y']))
  const zeilen = neueZeilen(e, '', JETZT)
  assert.equal(zeilen.length, 2, 'nur Regeln mit Funden, Messung nie')
  assert.ok(zeilen.every((z) => z.endsWith('\n')))
  const erste = JSON.parse(zeilen[0])
  assert.deepEqual({ ...erste, text: undefined }, { am: '2026-12-21T20:00:00.000Z', quelle: 'seiten-detektiv', schwere: 'warnung', text: undefined })
  assert.deepEqual(texte(zeilen).map((t) => t.slice(0, 26)), ['Seiten-Detektiv DD-27 (Reg', 'Seiten-Detektiv DD-31 (Reg'])
  // derselbe Fundstand: nicht noch einmal
  assert.deepEqual(neueZeilen(e, zeilen.join(''), JETZT), [], 'gemeldeter Fundstand wird nicht wiederholt')
  // anderer Fundstand derselben Regel: neue Zeile
  const geaendert = ergebnis(regel('DD-27', ['1', '2']), regel('DD-31', ['x', 'y']))
  const neu = neueZeilen(geaendert, zeilen.join(''), JETZT)
  assert.equal(neu.length, 1, 'nur die Regel mit geänderter Fundmenge')
  assert.match(JSON.parse(neu[0]).text, /DD-27/)
  // unlesbare Zeilen im Posteingang stören nicht
  assert.equal(neueZeilen(e, 'kein json\n' + zeilen.join(''), JETZT).length, 0)
  // Obergrenze
  const viele = ergebnis(...Array.from({ length: HOECHSTENS + 3 }, (_, i) => regel(`DD-${i + 40}`, ['a'])))
  assert.equal(neueZeilen(viele, '', JETZT).length, HOECHSTENS, 'höchstens so viele neue Wortlaute je Lauf')
  assert.deepEqual(neueZeilen(ergebnis(regel('DD-27', [])), '', JETZT), [], 'ohne Funde keine Zeile')
}

// ---- Issue-Körper ----
{
  const viele = Array.from({ length: ISSUE_JE_REGEL + 5 }, (_, i) => `k${i}`)
  const k = issueKoerper(ergebnis(regel('DD-27', viele), regel('DD-30', ['m'], { messung: true }), regel('DD-28', [])), 'https://github.com/x/actions/runs/1')
  assert.match(k, /\*\*1 Regel\(n\) mit Funden\.\*\*/, 'Messungen zählen nicht als offene Regel')
  assert.match(k, /\| DD-27 Regel DD-27 \| 30 \| 100 \|/)
  assert.match(k, /\| DD-30 Regel DD-30 \(Messung\) \| 1 \| 100 \|/)
  assert.match(k, /Lauf: https:\/\/github\.com\/x\/actions\/runs\/1/)
  assert.equal((k.match(/^- Fund k/gm) ?? []).length, ISSUE_JE_REGEL, 'höchstens so viele Funde je Regel im Text')
  assert.match(k, /… und 5 weitere/)
  assert.match(k, /- Fund m \(\/t\/m\/\)/, 'Funde der Messung stehen mit im Issue')
  assert.match(issueKoerper(ergebnis(regel('DD-27', []))), /\*\*Keine offenen Funde\.\*\*/)
  assert.doesNotMatch(issueKoerper(ergebnis(regel('DD-28', []))), /### DD-28/)
  assert.doesNotMatch(issueKoerper(ergebnis(regel('DD-27', Array.from({ length: ISSUE_JE_REGEL }, (_, i) => String(i))))), /weitere/, 'genau die Grenze: kein Rest')
  assert.match(issueKoerper(ergebnis(regel('DD-27', ['1']), regel('DD-28', []))), /\*\*1 Regel\(n\) mit Funden/)
  assert.match(issueKoerper(ergebnis(regel('DD-63', ['1'], { hinweis: 'je Anbieter: Joyn 1' }))), /Folge DD-63\.\n\nje Anbieter: Joyn 1\n\n- Fund 1/)
}

// ---- Issue abgleichen (gh ist eine Attrappe) ----
{
  const aufrufe = []
  const attrappe = (vorhandene) => (args, eingabe) => {
    aufrufe.push({ args, eingabe })
    return args.includes('GET') ? vorhandene : undefined
  }
  const mit = ergebnis(regel('DD-27', ['1']))
  const ohne = ergebnis(regel('DD-27', []), regel('DD-30', ['1'], { messung: true }))
  const opt = (v) => ({ gh: attrappe(v), repo: 'o/r' })

  assert.equal(issueAbgleichen(mit, opt([])), 'Issue angelegt')
  const post = aufrufe.at(-1)
  assert.deepEqual(post.args, ['-X', 'POST', 'repos/o/r/issues'])
  assert.equal(post.eingabe.title, ISSUE_TITEL)
  assert.match(post.eingabe.body, /DD-27/)

  aufrufe.length = 0
  assert.equal(issueAbgleichen(ohne, opt([])), 'kein Issue nötig', 'ohne Funde und ohne Issue wird nichts angelegt')
  assert.equal(aufrufe.length, 1, 'nur die Abfrage')

  const alt = [{ number: 7, title: 'anderes' }, { number: 8, title: ISSUE_TITEL, pull_request: {} }, { number: 9, title: ISSUE_TITEL }]
  aufrufe.length = 0
  assert.equal(issueAbgleichen(mit, opt(alt)), 'Issue 9 aktualisiert', 'Titel ist der Schlüssel, ein PR gleichen Titels zählt nicht')
  assert.deepEqual(aufrufe.at(-1).args, ['-X', 'PATCH', 'repos/o/r/issues/9'])
  assert.equal(aufrufe.at(-1).eingabe.state, 'open')
  assert.equal(issueAbgleichen(ohne, opt(alt)), 'Issue 9 geschlossen', 'nur Messungen: das Issue schließt sich')
  assert.equal(aufrufe.at(-1).eingabe.state, 'closed')
}

// ---- Suche über Seiten ----
{
  const fuell = Array.from({ length: 100 }, (_, i) => ({ number: i + 1, title: `anderes ${i}` }))
  const seiten = []
  const gh = (args) => {
    const seite = Number(args.find((a) => a.startsWith("page=")).split("=")[1])
    seiten.push(seite)
    return seite === 1 ? fuell : [{ number: 500, title: ISSUE_TITEL }]
  }
  assert.equal(findeIssue(gh, 'o/r').number, 500, 'das Issue auf der zweiten Seite wird gefunden (kein Duplikat)')
  assert.deepEqual(seiten, [1, 2])
  const immerVoll = []
  assert.equal(findeIssue((a) => { immerVoll.push(1); return fuell }, 'o/r'), undefined)
  assert.equal(immerVoll.length, SEITEN, 'höchstens SEITEN Abfragen')
}

// ---- Aufruf mit Dateien ----
{
  const dir = mkdtempSync(join(tmpdir(), 'sd-melden-'))
  try {
    const erg = join(dir, 'e.json')
    const ziel = join(dir, 'm.jsonl')
    writeFileSync(erg, JSON.stringify(ergebnis(regel('DD-27', ['1']))))
    assert.equal(main(['melden', erg, ziel], JETZT), 0)
    assert.equal(readFileSync(ziel, 'utf8').split('\n').filter(Boolean).length, 1)
    assert.equal(main(['melden', erg, ziel], JETZT), 0)
    assert.equal(readFileSync(ziel, 'utf8').split('\n').filter(Boolean).length, 1, 'zweiter Lauf, gleicher Stand: keine neue Zeile')
    writeFileSync(ziel, '{"text":"alt"}')
    assert.equal(main(['melden', erg, ziel], JETZT), 0)
    assert.equal(readFileSync(ziel, 'utf8').split('\n').filter(Boolean).length, 2, 'Datei ohne Zeilenende: die neue Zeile hängt in einer eigenen Zeile')
    assert.equal(main([], JETZT), 2, 'ohne Argumente: Aufruf zeigen')
    assert.equal(main(['melden', erg], JETZT), 2, 'melden braucht das Ziel')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
console.log('ok seiten-detektiv-melden')

// Kennzahl DD-52 mit Verlauf: die Zahlen aus dem bisherigen Issue bleiben, ein Wert je Tag, höchstens 30 Tage.
{
  const mit = (tag, anzahl) => ({ stand: `${tag}T08:00:00.000Z`, datensatz: tag, regeln: [{ id: 'DD-52', name: 'x', folge: 'y', geprueft: 9, messung: false, anzahl, treffer: [] }] })
  const erst = issueKoerper(mit('2026-12-23', 122))
  assert.match(erst, /<!-- dd52-verlauf 2026-12-23:122 -->/)
  const dann = issueKoerper(mit('2026-12-24', 90), '', erst)
  assert.match(dann, /<!-- dd52-verlauf 2026-12-23:122,2026-12-24:90 -->/)
  assert.match(dann, /23\.12\.: 122 · 24\.12\.: 90/)
  assert.match(issueKoerper(mit('2026-12-24', 80), '', dann), /2026-12-23:122,2026-12-24:80 -->/)
  const voll = verlaufNach(mit('2027-02-01', 1), `<!-- dd52-verlauf ${Array.from({ length: VERLAUF_TAGE }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}:${i}`).join(',')} -->`)
  assert.equal(voll.length, VERLAUF_TAGE)
  assert.deepEqual(voll.at(-1), ['2027-02-01', '1'])
  assert.equal(voll[0][0], '2027-01-02')
  assert.doesNotMatch(issueKoerper({ stand: '2026-12-23T08:00:00.000Z', datensatz: 'x', regeln: [] }), /dd52-verlauf/)
}
console.log('✓ Verlauf der Kennzahl')

// Verlauf sortiert, und das Aktualisieren des Issues liest den bisherigen Verlauf.
{
  const stand = { stand: '2026-12-24T08:00:00.000Z', datensatz: 'x', regeln: [{ id: 'DD-52', name: 'x', folge: 'y', geprueft: 9, messung: false, anzahl: 7, treffer: [{ schluessel: 'a', text: 't' }] }] }
  assert.deepEqual(verlaufNach(stand, '<!-- dd52-verlauf 2026-12-23:9,2026-12-21:5 -->').map((p) => p[0]), ['2026-12-21', '2026-12-23', '2026-12-24'])
  const aufrufe = []
  const gh = (args, body) => {
    aufrufe.push(body)
    return body ? undefined : [{ number: 9, title: ISSUE_TITEL, body: '<!-- dd52-verlauf 2026-12-23:9 -->' }]
  }
  issueAbgleichen(stand, { gh, repo: 'o/r' })
  assert.match(aufrufe.at(-1).body, /dd52-verlauf 2026-12-23:9,2026-12-24:7 -->/)
}
console.log('✓ Verlauf beim Aktualisieren')
