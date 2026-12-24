/**
 * `verdacht-ungemessene-folgen.mjs`: Eine Wochenserie mit drei Folgen, die seit der letzten Messung niemand sah, kommt auf die Prüfliste, eine neue
 * Meldung schließt den Eintrag. Der letzte Teil geht über `verdachtsfaelle` gegen eine Wegwerf-Wurzel.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { addDays, todayIso } from '../shared/time.ts'
import { ungemesseneFolgen } from './verdacht-ungemessene-folgen.mjs'
import { antwortAb, verdachtHinweis, verdachtsfaelle } from './verdacht.mjs'

const HEUTE = '2026-12-24'
const URL = 'https://www.netflix.com/title/81171925'
/* Folgen samstags ab 10.10.2026, Folge 1 am Starttag belegt. */
const serie = (schedule = {}, mehr = {}) => ({
  slug: 'ranma',
  titleId: 1,
  name: 'R',
  platform: 'netflix',
  platformUrl: URL,
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2026-10-10', episodeCount: 11, ...schedule },
  ...mehr,
})
const beleg = (checkedAt, mehr = {}) => ({ anilistId: 1, platform: 'netflix', dub: true, checkedAt, ...mehr })
const fall = (r, belege = [], heute = HEUTE, plattform = 'netflix') => ungemesseneFolgen([r], belege, plattform, heute).get(1)

assert.deepEqual(fall(serie(), [beleg('2026-10-24')]), { ungemessen: { folgen: 8, am: '2026-10-24' }, seit: '2026-11-14', url: URL })
assert.equal(fall(serie(), [beleg('2026-10-24')], '2026-11-13'), undefined, 'zwei Folgen reichen nicht')
assert.equal(fall(serie(), [beleg('2026-10-24')], '2026-11-14')?.ungemessen.folgen, 3, 'die dritte am Tag selbst zählt')

/* Jede Art von Messung zählt, die jüngste entscheidet; Zukünftiges und Fremdes nicht. */
assert.equal(fall(serie(), [beleg('2026-10-24'), beleg('2026-12-20')]), undefined, 'neue Meldung schließt')
assert.equal(fall(serie(), [beleg('2026-12-20'), beleg('2026-10-24')]), undefined, 'Reihenfolge der Belege egal')
assert.equal(fall(serie(), [beleg('2026-10-24', { nachgemessenAm: '2026-12-20' })]), undefined, 'Nachmessung zählt')
assert.equal(fall(serie(), [beleg('2026-12-20T09:00:00Z')]), undefined, 'Zeitstempel zählt als Tag')
assert.equal(fall(serie(), [beleg(`${HEUTE}T09:00:00Z`)]), undefined, 'auch der von heute')
assert.equal(fall(serie(), [beleg('2026-10-24'), beleg('2026-12-20', { platform: 'primevideo' })])?.ungemessen.folgen, 8, 'anderer Anbieter')
assert.equal(fall(serie(), [beleg('2026-10-24'), beleg('2026-12-20', { anilistId: 2 })])?.ungemessen.folgen, 8, 'anderer Titel')
assert.equal(fall(serie({ belegtBis: { folge: 11, am: '2026-12-20' } })), undefined, 'belegtBis zählt')
assert.equal(fall(serie({ belegtBis: { folge: 1, am: '2026-12-20' } })), undefined, 'auch als Tag der Messung')
assert.equal(fall(serie({ observed: { 10: '2026-12-12' } })), undefined, 'beobachtete Folge zählt')
assert.equal(fall(serie(), [beleg('2026-10-24'), beleg('2026-12-25')])?.ungemessen.am, '2026-10-24', 'ein Tag in der Zukunft ist keine Messung')
assert.equal(fall(serie())?.ungemessen.am, undefined, 'ohne jede Messung kein Tag')
assert.equal(fall(serie())?.seit, '2026-10-24', 'ohne Messung ab der dritten Folge')
/* „≈“ zählt nicht: Der belegte Start allein trägt den Rest ohne Zeichen; ein belegter Sendeplan und gesehene Folgen fallen weg. */
assert.equal(fall(serie({ estimated: true }), [beleg('2026-10-24')])?.ungemessen.folgen, 8)
assert.equal(fall(serie({ sendeplanBelegt: true }), [beleg('2026-10-24')]), undefined)
assert.equal(fall(serie({ belegtBis: { folge: 5, am: '2026-10-24' } }))?.ungemessen.folgen, 6, 'bis Folge 5 gesehen, obwohl ihr Tag später liegt')
assert.equal(fall(serie({ observed: { 1: '2026-10-10' }, belegtBis: { folge: 9, am: '2026-10-24' } })), undefined)

/* Kein Fall: anderer Anbieter, Staffel auf einmal, lange vorbei (Grenze 120 Tage). */
assert.equal(fall(serie(), [], HEUTE, 'primevideo'), undefined)
assert.equal(fall(serie({}, { releaseType: 'batch' })), undefined)
assert.equal(fall(serie(), [], addDays('2026-12-05', 120))?.ungemessen.folgen, 3, 'die drittletzte Folge ist genau 120 Tage her')
assert.equal(fall(serie(), [], addDays('2026-12-05', 121)), undefined)
assert.equal('url' in fall(serie({}, { platformUrl: undefined })), false)

assert.equal(verdachtHinweis({ ungemessen: { folgen: 8, am: '2026-10-24' } }), 'Läuft noch: 8 Folgen sind seit der letzten Messung am 2026-10-24 nur gerechnet — bitte alle Folgen melden')
assert.equal(verdachtHinweis({ ungemessen: { folgen: 3 } }), 'Läuft noch: 3 Folgen sind seit der letzten Messung nur gerechnet — bitte alle Folgen melden')
assert.deepEqual(antwortAb(fall(serie(), [beleg('2026-10-24')])), { antwortAb: '2026-11-14' })

/* Kreislauf über die echte Kette, mit heutigem Tag: steht auf der Liste, eine Meldung von heute nimmt ihn herunter. */
const heute = todayIso() // uhr-echt: verdachtsfaelle liest selbst den heutigen Tag
/* Je Aufruf ein frischer Ordner: `regeln()` merkt sich die Regeldatei je Wurzel. */
function liste(checkedAt, erweitert, erbeten = []) {
  const wurzel = mkdtempSync(join(tmpdir(), 'ungemessen-'))
  const schreibe = (pfad, inhalt) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  }
  try {
    schreibe('public/data/titles.json', [])
    schreibe('public/data/releases.json', [serie({ firstEpisodeDate: addDays(heute, -35) })])
    schreibe('data/dub-confirmed.yaml', [beleg(checkedAt)])
    schreibe('data/pruefliste-regeln.json', { erweitert })
    schreibe('data/erneut-melden.yaml', erbeten)
    return verdachtsfaelle(wurzel, 'netflix').get(1)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}
const alt = addDays(heute, -34)
assert.equal(liste(alt, false), undefined, 'nur mit erweiterten Regeln')
assert.equal(liste(alt, true)?.ungemessen.folgen, 5)
assert.equal(liste(alt, true, [{ anilistId: 1, platform: 'netflix', seit: heute, grund: 'Probe' }])?.wiedervorlage, 'Probe', 'ein anderer Grund bleibt stehen')
assert.equal(liste(heute, true), undefined, 'die Meldung schließt den Eintrag')
console.log('verdacht-ungemessene-folgen: ok')
