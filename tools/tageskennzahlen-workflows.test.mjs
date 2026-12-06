import assert from 'node:assert/strict'
import { test } from 'node:test'
import { laeufeFuerJobs, laeufeJeWorkflow, zaehleFehlschritte } from './tageskennzahlen-workflows.mjs'

const lauf = (id, path, conclusion, sha, createdAt, name = path, minuten = 4) => ({
  id,
  path,
  name,
  headSha: sha,
  conclusion,
  createdAt,
  start: createdAt,
  ende: new Date(Date.parse(createdAt) + minuten * 60_000).toISOString(),
})
const W = '.github/workflows/'

test('zählt je Workflow-Datei: skipped zählt nicht, rot = failure + timed_out, abgebrochen getrennt', () => {
  const tag = [
    lauf(1, `${W}a.yml`, 'success', 's1', '2026-12-04T08:00:00Z'),
    lauf(2, `${W}a.yml`, 'failure', 's2', '2026-12-04T09:00:00Z'),
    lauf(3, `${W}a.yml`, 'timed_out', 's3', '2026-12-04T10:00:00Z'),
    lauf(4, `${W}a.yml`, 'cancelled', 's4', '2026-12-04T11:00:00Z'),
    lauf(5, `${W}a.yml`, 'skipped', 's5', '2026-12-04T12:00:00Z'),
  ]
  assert.deepEqual(laeufeJeWorkflow(tag, tag), { [`${W}a.yml`]: { laeufe: 4, rot: 2, abgebrochen: 1, flakes: 0, medianMin: 4 } })
})

test('nur Workflows mit rotem oder abgebrochenem Lauf; alles grün oder nur skipped = kein Eintrag', () => {
  const tag = [lauf(1, `${W}gruen.yml`, 'success', 's', '2026-12-04T08:00:00Z'), lauf(2, `${W}leer.yml`, 'skipped', 's', '2026-12-04T08:00:00Z')]
  assert.deepEqual(laeufeJeWorkflow(tag, tag), {})
  const nurAbbruch = [lauf(3, `${W}b.yml`, 'cancelled', 's', '2026-12-04T08:00:00Z')]
  assert.deepEqual(laeufeJeWorkflow(nurAbbruch, nurAbbruch), { [`${W}b.yml`]: { laeufe: 1, rot: 0, abgebrochen: 1, flakes: 0 } }, 'ohne grünen Lauf fehlt medianMin')
})

test('Flake: rot, später grün bei gleichem Namen und Kopf-Commit; auch wenn grün am Folgetag', () => {
  const rot = lauf(1, `${W}a.yml`, 'failure', 'sha1', '2026-12-04T23:50:00Z')
  const tag = [rot, lauf(2, `${W}a.yml`, 'failure', 'sha2', '2026-12-04T10:00:00Z')]
  const alle = [
    ...tag,
    lauf(3, `${W}a.yml`, 'success', 'sha1', '2026-12-05T00:10:00Z'), // später, gleicher Kopf: Flake
    lauf(4, `${W}a.yml`, 'success', 'sha2', '2026-12-04T09:00:00Z'), // früher grün: kein Flake
    lauf(5, `${W}a.yml`, 'success', 'sha9', '2026-12-05T01:00:00Z'), // anderer Kopf
    lauf(6, `${W}x.yml`, 'success', 'sha2', '2026-12-05T01:00:00Z', 'anderer Name'), // anderer Workflow
  ]
  assert.equal(laeufeJeWorkflow(tag, alle)[`${W}a.yml`].flakes, 1)
  assert.equal(laeufeJeWorkflow([tag[1]], alle)[`${W}a.yml`].flakes, 0, 'nur der Lauf mit früherem Grün: kein Flake')
  assert.equal(laeufeJeWorkflow(tag, tag)[`${W}a.yml`].flakes, 0, 'ohne spätere Läufe in den geholten Daten kein Flake')
})

test('Median-Dauer: nur grüne Läufe, in Minuten', () => {
  const tag = [
    lauf(1, `${W}a.yml`, 'success', 's1', '2026-12-04T08:00:00Z', undefined, 2),
    lauf(2, `${W}a.yml`, 'success', 's2', '2026-12-04T09:00:00Z', undefined, 6),
    lauf(3, `${W}a.yml`, 'failure', 's3', '2026-12-04T10:00:00Z', undefined, 60),
  ]
  assert.equal(laeufeJeWorkflow(tag, tag)[`${W}a.yml`].medianMin, 4)
})

test('Jobs-Abrufe: nur die 3 Workflows mit den meisten roten Läufen, höchstens 15 Läufe, nur rote', () => {
  const rote = (pfad, von, n) => Array.from({ length: n }, (_, i) => lauf(von + i, `${W}${pfad}.yml`, 'failure', `s${von + i}`, `2026-12-04T${String(8 + i).padStart(2, '0')}:00:00Z`))
  const tag = [...rote('a', 100, 8), ...rote('b', 200, 7), ...rote('c', 300, 2), ...rote('d', 400, 1), lauf(900, `${W}a.yml`, 'success', 'x', '2026-12-04T07:00:00Z')]
  const gewaehlt = laeufeFuerJobs(tag)
  assert.equal(gewaehlt.length, 15, 'Obergrenze 15: 8 + 7 = 15, c fällt heraus')
  assert.deepEqual([...new Set(gewaehlt.map((g) => g.schluessel))], [`${W}a.yml`, `${W}b.yml`])
  assert.equal(gewaehlt.some((g) => g.id === 900), false, 'grüner Lauf wird nicht abgerufen')
  assert.equal(gewaehlt[0].id, 107, 'neuester roter Lauf zuerst')
  const viele = ['a', 'b', 'c', 'd'].flatMap((p, i) => rote(p, 100 * (i + 1), 2))
  assert.deepEqual([...new Set(laeufeFuerJobs(viele).map((g) => g.schluessel))], [`${W}a.yml`, `${W}b.yml`, `${W}c.yml`], 'bei Gleichstand der Schlüssel aufsteigend, höchstens 3 Workflows')
})

test('Top-3-Fehlschritte als „Job / Schritt“ mit Häufigkeit, je Workflow', () => {
  const s = (job, schritt) => ({ job, schritt })
  const r = zaehleFehlschritte([
    { schluessel: 'a', schritte: [s('test', 'npm test'), s('lint', 'eslint')] },
    { schluessel: 'a', schritte: [s('test', 'npm test')] },
    { schluessel: 'a', schritte: [s('build', 'tsc'), s('x', 'y'), s('test', 'npm test')] },
    { schluessel: 'b', schritte: [s('j', 'k')] },
  ])
  assert.deepEqual(r.a, [{ schritt: 'test / npm test', n: 3 }, { schritt: 'build / tsc', n: 1 }, { schritt: 'lint / eslint', n: 1 }])
  assert.deepEqual(r.b, [{ schritt: 'j / k', n: 1 }])
})

test('Verdrahtung: tageszeile trägt den Block, ohne rote Läufe fehlt er; Fehlschritte kommen aus daten', async () => {
  const { tageszeile, erzeugeZeilen } = await import('./tageskennzahlen.mjs')
  const basis = {
    prs: [],
    commits: [],
    rotJeTag: {},
    urteile: new Map(),
    lehren: new Map(),
    seite: () => ({}),
    punkte: new Map(),
    schreiblast: {},
  }
  const rot = [lauf(1, `${W}a.yml`, 'failure', 's', '2026-12-04T10:00:00Z')]
  const z = tageszeile('2026-12-04', { ...basis, laeufe: rot, fehlschritte: { '2026-12-04': { [`${W}a.yml`]: [{ schritt: 'test / npm test', n: 1 }] } } })
  assert.deepEqual(z.laeufeJeWorkflow, { [`${W}a.yml`]: { laeufe: 1, rot: 1, abgebrochen: 0, flakes: 0, fehlschritte: [{ schritt: 'test / npm test', n: 1 }] } })
  assert.equal(z.rotLaeufe, 1)
  assert.equal('laeufeJeWorkflow' in tageszeile('2026-12-04', { ...basis, laeufe: [lauf(2, `${W}a.yml`, 'success', 's', '2026-12-04T10:00:00Z')] }), false)

  const aufrufe = []
  const q = {
    lehrenText: () => '',
    prs: () => [],
    commits: () => [],
    laeufe: () => rot,
    urteile: () => [],
    seite: () => ({}),
    kette: () => null,
    warne: () => {},
    fehlschritte: (laeufeTag) => {
      aufrufe.push(laeufeTag.length)
      return { [`${W}a.yml`]: [{ schritt: 'j / s', n: 2 }] }
    },
  }
  const zeile = JSON.parse(erzeugeZeilen('2026-12-04', '2026-12-04', Date.parse('2026-12-06T00:00:00Z'), q).zeilen[0])
  assert.deepEqual(zeile.laeufeJeWorkflow[`${W}a.yml`].fehlschritte, [{ schritt: 'j / s', n: 2 }])
  assert.deepEqual(aufrufe, [1], 'die Quelle bekommt nur die Läufe des Tages')
})

test('fehlschritteJeTag: höchstens 15 Abrufe, Abruffehler lässt nur diesen Lauf weg, Zählung aus dem Abruf', async () => {
  const { fehlschritteJeTag } = await import('./tageskennzahlen.mjs')
  const rote = Array.from({ length: 20 }, (_, i) => lauf(100 + i, `${W}a.yml`, 'failure', `s${i}`, `2026-12-04T${String(i).padStart(2, '0')}:00:00Z`))
  const ids = []
  const holen = (id) => {
    ids.push(id)
    if (id === 119) throw new Error('Netz weg')
    return [{ job: 'test', schritt: 'npm test' }]
  }
  const r = fehlschritteJeTag(rote, holen)
  assert.equal(ids.length, 15, 'Obergrenze 15 Abrufe')
  assert.deepEqual(r, { [`${W}a.yml`]: [{ schritt: 'test / npm test', n: 14 }] }, 'der fehlgeschlagene Abruf zählt nicht, die übrigen 14 schon')
  assert.deepEqual(fehlschritteJeTag([lauf(1, `${W}a.yml`, 'success', 's', '2026-12-04T08:00:00Z')], holen), {}, 'ohne rote Läufe kein Abruf')
  assert.equal(ids.length, 15)
})

test('main reicht fehlschritteJeTag als Quelle q.fehlschritte an erzeugeZeilen (Textprobe: main ist nicht aufrufbar ohne Netz)', async () => {
  const { readFileSync } = await import('node:fs')
  const quelltext = readFileSync(new URL('./tageskennzahlen.mjs', import.meta.url), 'utf8')
  assert.match(quelltext, /^\s+fehlschritte: fehlschritteJeTag,$/m)
})
