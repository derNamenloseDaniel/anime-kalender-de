/** Test für `tools/auftrag-issue.mjs` und `tools/auftrag-zweige-raeumen.mjs` mit injiziertem gh (kein Netz). */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { anlegen, liste, pruefen, schliessen } from './auftrag-issue.mjs'
import { raeumen } from './auftrag-zweige-raeumen.mjs'

/** gh-Attrappe: zeichnet Aufrufe auf, Antworten kommen aus `antwort(args)`. */
function attrappe(antwort) {
  const aufrufe = []
  const gh = async (args) => { aufrufe.push(args); return (await antwort(args)) ?? { code: 0, out: '' } }
  return { gh, aufrufe }
}
const gesamt = (aufrufe) => aufrufe.map((a) => a.join(' ')).join('\n')

// anlegen: Labels auftrag + rang-N, Kennung = Issue-Nummer, Zweig daraus.
{
  const { gh, aufrufe } = attrappe((a) => (a.includes('POST') && a[3].endsWith('/issues') ? { code: 0, out: JSON.stringify({ number: 77, html_url: 'https://x/77' }) } : null))
  const r = await anlegen({ titel: 'Liste bauen', ziel: 'Ziel', fertig: 'Test grün', rang: '2' }, { gh })
  assert.deepEqual([r.ok, r.nummer, r.zweig], [true, 77, 'claude/auftrag-77'])
  const text = gesamt(aufrufe)
  assert.match(text, /labels\[\]=auftrag/)
  assert.match(text, /labels\[\]=rang-2/)
  assert.match(text, /body=## Ziel\nZiel\n\n## Fertig wenn\nTest grün/)
}
// anlegen: Privat-Treffer verweigert, kein Issue, Antwort nennt nur die Art.
{
  const { gh, aufrufe } = attrappe(() => null)
  const r = await anlegen({ titel: 'T', ziel: 'Mail an max@beispiel.de', fertig: 'f', rang: 1 }, { gh })
  assert.deepEqual([r.ok, r.arten], [false, ['Mailadresse']])
  assert.equal(aufrufe.length, 0)
  assert.ok(!JSON.stringify(r).includes('beispiel'))
  const r2 = await anlegen({ titel: 'Sonderwort im Titel', ziel: 'z', fertig: 'f', rang: 1 }, { gh, privatMuster: 'sonderwort' })
  assert.deepEqual(r2.arten, ['eigenes Muster'])
}
// anlegen: Pflichtfelder und Rang.
await assert.rejects(anlegen({ titel: 'T', ziel: 'z', fertig: 'f', rang: 6 }, { gh: attrappe(() => null).gh }), /rang/)
await assert.rejects(anlegen({ titel: '', ziel: 'z', fertig: 'f', rang: 1 }, { gh: attrappe(() => null).gh }), /Pflicht/)

// liste: Rang, dann Alter; Pull Requests raus; ohne Rang ans Ende.
{
  const i = (number, rang, created_at, extra = {}) => ({ number, title: `T${number}`, created_at, labels: [{ name: 'auftrag' }, ...(rang ? [{ name: `rang-${rang}` }] : [])], ...extra })
  const { gh } = attrappe(() => ({ code: 0, out: JSON.stringify([i(1, 3, '2026-11-01'), i(2, 1, '2026-11-05'), i(3, 1, '2026-11-02'), i(4, null, '2026-10-01'), i(5, 1, '2026-10-01', { pull_request: {} })]) }))
  assert.deepEqual((await liste({ gh })).map((a) => a.nummer), [3, 2, 1, 4])
}

// schliessen: Kommentar mit PR-Verweis, dann geschlossen; ohne PR Fehler.
{
  const { gh, aufrufe } = attrappe(() => null)
  await schliessen(77, { pr: '5300' }, { gh })
  const text = gesamt(aufrufe)
  assert.match(text, /issues\/77\/comments -f body=Erledigt in PR #5300/)
  assert.match(text, /PATCH repos\/\S+\/issues\/77 -f state=closed/)
  await assert.rejects(schliessen(77, {}, { gh }), /--pr/)
}

// pruefen: Treffer → auftrag weg, privat-verdacht dran; sauber → keine Änderung.
{
  const { gh, aufrufe } = attrappe((a) => (a.length === 2 ? { code: 0, out: JSON.stringify({ title: 'x', body: 'siehe C:\\Users\\wer' }) } : null))
  const r = await pruefen(9, { gh })
  assert.deepEqual(r.arten, ['Windows-Benutzerpfad'])
  assert.match(gesamt(aufrufe), /DELETE repos\/\S+\/issues\/9\/labels\/auftrag/)
  assert.match(gesamt(aufrufe), /issues\/9\/labels -f labels\[\]=privat-verdacht/)
  const sauber = attrappe((a) => (a.length === 2 ? { code: 0, out: JSON.stringify({ title: 'x', body: null }) } : null))
  assert.deepEqual((await pruefen(9, { gh: sauber.gh })).arten, [])
  assert.equal(sauber.aufrufe.length, 1)
}

// raeumen: geschlossenes Issue, altes „frei“, Test-Zweig → löschen; offen/frisch/fremd → behalten.
{
  const TAG = 86_400_000
  const jetzt = () => Date.parse('2026-11-28T12:00:00Z')
  const zweige = [
    ['refs/heads/claude/auftrag-1', 'sha1'], // Issue geschlossen
    ['refs/heads/claude/auftrag-2', 'sha2'], // offen, belegt
    ['refs/heads/claude/auftrag-3', 'sha3'], // offen, frei seit 8 Tagen
    ['refs/heads/claude/auftrag-4', 'sha4'], // offen, frei seit 2 Tagen
    ['refs/heads/claude/auftrag-test-x', 'sha5'],
    ['refs/heads/claude/auftrag-bau2', 'sha6'], // fremder Name
    ['refs/heads/claude/auftrag-5', 'sha7'], // fremder Commit
  ]
  const frei = (tage) => JSON.stringify({ zustand: 'frei', bis: new Date(jetzt() - tage * TAG).toISOString() })
  const msgs = { sha2: JSON.stringify({ zustand: 'griff', bis: '2026-11-29T00:00:00Z' }), sha3: frei(8), sha4: frei(2), sha7: 'kein JSON' }
  const zustand = { 1: 'closed', 2: 'open', 3: 'open', 4: 'open', 5: 'open' }
  const bauen = (spitzen = new Map(zweige)) => attrappe((a) => {
    const rf = /git\/ref\/(.+)$/.exec(a[1] ?? '')
    if (rf) return { code: 0, out: JSON.stringify({ object: { sha: spitzen.get(`refs/${rf[1]}`) } }) }
    if (a.includes('--paginate')) return { code: 0, out: zweige.map((z) => z.join('\t')).join('\n') }
    const m = /issues\/(\d+)$/.exec(a[1])
    if (m) return { code: 0, out: JSON.stringify({ state: zustand[m[1]] }) }
    const c = /git\/commits\/(\w+)$/.exec(a[1])
    if (c) return { code: 0, out: JSON.stringify({ message: `${msgs[c[1]]}\n` }) }
    return null
  })
  const echt = bauen()
  const b = await raeumen({ gh: echt.gh, jetzt })
  assert.deepEqual([b.geloescht, b.behalten, b.fehler], [3, 4, 0])
  const geloescht = echt.aufrufe.filter((a) => a.includes('DELETE')).map((a) => a[3])
  assert.deepEqual(geloescht.map((p) => p.replace(/^repos\/\S+?\/git\/refs\/heads\//, '')), ['claude/auftrag-1', 'claude/auftrag-3', 'claude/auftrag-test-x'])
  // Wettlauf: auftrag-3 wechselt nach dem Lesen auf einen neuen Griff → bleibt stehen, kein DELETE darauf.
  const lauf = bauen(new Map([...zweige, ['refs/heads/claude/auftrag-3', 'neu']]))
  const w = await raeumen({ gh: lauf.gh, jetzt })
  assert.deepEqual([w.geloescht, w.behalten], [2, 5])
  assert.ok(!lauf.aufrufe.some((a) => a.includes('DELETE') && a[3].endsWith('auftrag-3')), 'gewechselte Spitze wird nicht gelöscht')
  const trocken = bauen()
  const t = await raeumen({ trocken: true, gh: trocken.gh, jetzt })
  assert.deepEqual([t.geloescht, t.behalten], [3, 4])
  assert.equal(trocken.aufrufe.filter((a) => a.includes('DELETE')).length, 0, 'Trockenlauf löscht nichts')
}
// raeumen: scheitert das Löschen, zählt es als Fehler und nicht als gelöscht.
{
  const { gh } = attrappe((a) => {
    if (a.includes('--paginate')) return { code: 0, out: 'refs/heads/claude/auftrag-test-y\tsha' }
    if (a.includes('DELETE')) return { code: 1, out: 'HTTP 403' }
    return null
  })
  const b = await raeumen({ gh })
  assert.deepEqual([b.geloescht, b.fehler], [0, 1])
}
// Verdrahtung der Workflows (Text): Trockenlauf-Eingabe wählt --trocken, labeled löst die Prüfung nur für das Label auftrag aus.
{
  const lies = (n) => readFileSync(new URL(`../.github/workflows/${n}`, import.meta.url), 'utf8')
  const raeum = lies('auftrag-zweige-raeumen.yml')
  assert.match(raeum, /default: true\n\s+type: boolean/, 'Trockenlauf ist Voreinstellung')
  assert.match(raeum, /if \[ "\$TROCKEN" = "true" \]; then\n\s+node tools\/auftrag-zweige-raeumen\.mjs --trocken\n\s+else\n\s+node tools\/auftrag-zweige-raeumen\.mjs\n\s+fi/)
  assert.match(raeum, /TROCKEN: \$\{\{ inputs\.trocken \}\}/)
  const pruef = lies('auftrag-privat-pruefung.yml')
  assert.match(pruef, /types: \[opened, edited, labeled\]/)
  assert.match(pruef, /github\.event\.action != 'labeled' \|\| github\.event\.label\.name == 'auftrag'/)
}
console.log('auftrag-issue: ok')
