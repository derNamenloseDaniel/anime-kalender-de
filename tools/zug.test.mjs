/**
 * Tests für tools/zug.mjs und tools/zug-trocken.mjs. Erwartete Werte (Zug-Größe 16, Ratschen-Zahlen, Befehle) stehen fest hier, nicht aus dem Modul.
 * Ratschen-Zeilen wörtlich aus den roten Läufen vom 05./06.11.2026 (daniel-zum-abarbeiten/berichte/2026-11/rot-nach-gruen-2026-11-06.md).
 * Kreislauf: Fahrt rot → Schuldsuche → Revert → nächste Fahrt, mit einem Orakel statt echter Ketten.
 */
import { DATEN_APP_DATEIEN, ersteProbeRot, probeNachricht, probeNummer, rotePruefungen, DATEN_APP_ORDNER, basisGrenzen, basisRef, bauUndDeployBefehle, fahrtLog, fahrtSchritt, fahrtWeg, istDatenAppPfad, ketteArt, zugStandGeprueft, ratschenZustand, ffEntscheidung, halbierungVersuch, halbierungWeiter, ratschenFall, ratschenMeldung, revertPlan, schuldsuche, sperrGruende, verdaechtige, zugEintraege, zugPlan, zurueckholen } from './zug.mjs'
import * as Z from './zug.mjs'
import { logJobs, trocken } from './zug-trocken.mjs'
import { standardTrotzCoverMaengel } from '../pipeline/lib/plakat-vorschau-wache.ts'
import { coverVorschauBestandMangel } from '../pipeline/lib/cover-vorschau-bestand.ts'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b)

const T0 = Date.parse('2026-11-06T10:00:00Z')
const min = (m) => new Date(T0 + m * 60000).toISOString()
const kopfVon = (nr) => `${String(nr).padStart(2, '0')}b2c3d4e5f60718293a4b5c6d7e8f9012345678`.slice(0, 40)
const GRUEN = [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', completedAt: min(0) }]
const ROT = [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'FAILURE', completedAt: min(0) }]
const OFFEN = [{ name: 'PR-Prüfkette', status: 'IN_PROGRESS', conclusion: '', completedAt: '0001-01-01T00:00:00Z', startedAt: min(0) }]
const urteil = (nr, minute, art = 'ok') => ({ author: { login: 'github-actions' }, createdAt: min(minute), body: `**Prüfer-Review** für ${kopfVon(nr).slice(0, 9)} - Urteil: **${art}**\n\nText` })
const pr = (nr, minute, extra = {}) => ({ number: nr, title: `PR ${nr}`, headRefOid: kopfVon(nr), kopfZeit: T0 - 3600000, isDraft: false, mergeable: 'MERGEABLE', statusCheckRollup: GRUEN, comments: [urteil(nr, minute)], ...extra })

console.log('sperrGruende: jede Sperre allein')
pruefe('freigegeben → keine Gründe', gleich(sperrGruende(pr(1, 5)), []))
pruefe('Entwurf', gleich(sperrGruende(pr(1, 5, { isDraft: true })), ['Entwurf']))
pruefe('Konflikt', gleich(sperrGruende(pr(1, 5, { mergeable: 'CONFLICTING' })), ['Konflikt']))
pruefe('UNKNOWN zählt nicht als Konflikt', gleich(sperrGruende(pr(1, 5, { mergeable: 'UNKNOWN' })), []))
pruefe('Kette rot', gleich(sperrGruende(pr(1, 5, { statusCheckRollup: ROT })), ['Kette rot']))
pruefe('Kette offen (Lauf läuft, completedAt 0001-01-01)', gleich(sperrGruende(pr(1, 5, { statusCheckRollup: OFFEN })), ['Kette offen']))
pruefe('kein Urteil', gleich(sperrGruende(pr(1, 5, { comments: [] })), ['kein Urteil auf dem Kopf']))
pruefe('Urteil für einen alten Kopf zählt nicht', gleich(sperrGruende(pr(1, 5, { comments: [urteil(2, 5)] })), ['kein Urteil auf dem Kopf']))
pruefe('Prüfer: ändern', gleich(sperrGruende(pr(1, 5, { comments: [urteil(1, 5, 'aendern')] })), ['Prüfer: ändern']))
pruefe('Ändern, danach Ok auf demselben Kopf (Nachtrag-Ablauf) → frei', gleich(sperrGruende(pr(1, 5, { comments: [urteil(1, 5, 'aendern'), urteil(1, 9)] })), []))
pruefe('Ok, danach Ändern auf demselben Kopf → gesperrt', gleich(sperrGruende(pr(1, 5, { comments: [urteil(1, 5), urteil(1, 9, 'aendern')] })), ['Prüfer: ändern']))
pruefe('zwei Gründe zugleich', gleich(sperrGruende(pr(1, 5, { isDraft: true, statusCheckRollup: ROT })), ['Entwurf', 'Kette rot']))

console.log('zugPlan: Reihenfolge, Größe, schon im Zug')
const frei = [pr(30, 20), pr(10, 20), pr(20, 5), pr(40, 50)]
pruefe('früheste Freigabe zuerst, bei Gleichstand die kleinere Nummer', gleich(zugPlan(frei).aufnehmen.map((a) => a.nr), [20, 10, 30, 40]))
const viele = Array.from({ length: 18 }, (_, i) => pr(100 + i, i))
const p16 = zugPlan(viele)
pruefe('Standardgröße 16: genau 16 aufgenommen, 2 warten', p16.aufnehmen.length === 16 && gleich(p16.zurueck.map((z) => z.nr), [116, 117]) && p16.zurueck[0].gruende[0] === 'Zug voll', p16)
pruefe('max 17: 17 aufgenommen, einer wartet', zugPlan(viele, { max: 17 }).aufnehmen.length === 17 && zugPlan(viele, { max: 17 }).zurueck.length === 1)
pruefe('max 18: alle', zugPlan(viele, { max: 18 }).zurueck.length === 0)
pruefe('Zug schon über max (4 drin, max 3): nichts aufnehmen, alle warten', zugPlan([pr(1, 1), pr(2, 2)], { max: 3, imZug: [7, 8, 9, 10] }).aufnehmen.length === 0 && zugPlan([pr(1, 1), pr(2, 2)], { max: 3, imZug: [7, 8, 9, 10] }).zurueck.length === 2)
const mitZug = zugPlan(viele, { max: 16, imZug: [100, 101, 102] })
pruefe('im Zug: zählt gegen max, kommt nicht doppelt', mitZug.aufnehmen.length === 13 && !mitZug.aufnehmen.some((a) => [100, 101, 102].includes(a.nr)) && !mitZug.zurueck.some((z) => [100, 101, 102].includes(z.nr)), mitZug.aufnehmen.length)
pruefe('voller Zug: nichts aufnehmen', zugPlan(viele, { max: 3, imZug: [100, 101, 102] }).aufnehmen.length === 0)
pruefe('gesperrte PRs stehen mit Grund unter zurueck', gleich(zugPlan([pr(5, 1, { isDraft: true }), pr(6, 2)]).zurueck, [{ nr: 5, gruende: ['Entwurf'] }]))
pruefe('Freigabe zählt vom jüngsten Ok (spätes Ok nach frühem Ok)', gleich(zugPlan([pr(7, 1, { comments: [urteil(7, 1), urteil(7, 90)] }), pr(8, 50)]).aufnehmen.map((a) => a.nr), [8, 7]))
pruefe('Freigabe zählt vom Ok nach dem Ändern, nicht vom ersten Urteil', gleich(zugPlan([pr(7, 1, { comments: [urteil(7, 1, 'aendern'), urteil(7, 90)] }), pr(8, 50)]).aufnehmen.map((a) => a.nr), [8, 7]))

console.log('zugEintraege: echte Betreffzeilen')
const LOG = [
  '\x01aaaa111\tbbbb222 cccc333\tMerge pull request #2757 from derNamenloseDaniel/ci/workflows-pruefung\ntools/a.mjs\n.github/workflows/pr-pruefung.yml\n',
  '\x01dddd444\teeee555\tCI: Tests der Workflows-Prüfung auf zwei Kettenjobs teilen (#2764)\ntools/b.mjs\n',
  "\x01ffff666\tgggg777 hhhh888\tMerge branch 'main' into zug\n",
].join('')
const eint = zugEintraege(LOG)
pruefe('drei Einträge, neuester zuerst', eint.length === 3 && eint[0].sha === 'aaaa111')
pruefe('Merge-Commit: Nummer, zwei Eltern, Dateien', eint[0].nr === 2757 && eint[0].eltern === 2 && gleich(eint[0].dateien, ['tools/a.mjs', '.github/workflows/pr-pruefung.yml']), eint[0])
pruefe('Squash-Commit: Nummer aus (#N), ein Elternteil', eint[1].nr === 2764 && eint[1].eltern === 1 && gleich(eint[1].dateien, ['tools/b.mjs']), eint[1])
pruefe('Main-Merge ohne Nummer: nr null, keine Dateien', eint[2].nr === null && eint[2].eltern === 2 && eint[2].dateien.length === 0, eint[2])
pruefe('leeres Log → keine Einträge', zugEintraege('').length === 0)

console.log('revertPlan')
const ZUG = [
  { sha: 'c3', eltern: 2, nr: 3, titel: 't3', dateien: ['x.ts', 'z.ts'] },
  { sha: 'c2', eltern: 1, nr: 2, titel: 't2', dateien: ['y.ts'] },
  { sha: 'm1', eltern: 2, nr: null, titel: "Merge branch 'main' into zug", dateien: [] },
  { sha: 'c1', eltern: 2, nr: 1, titel: 't1', dateien: ['x.ts'] },
]
const rp = revertPlan(ZUG, [1, 3])
pruefe('neuester zuerst, Merge-Commits mit -m 1', gleich(rp.befehle.map((b) => b.befehl), ['git revert --no-edit -m 1 c3', 'git revert --no-edit -m 1 c1']), rp.befehle)
pruefe('Risiko: PR 1 wird von PR 3 überlagert (gleiche Datei x.ts), PR 3 nicht', gleich(rp.befehle.map((b) => b.risiko), [[], [3]]), rp.befehle)
pruefe('Squash-Commit ohne -m', revertPlan(ZUG, [2]).befehle[0].befehl === 'git revert --no-edit c2')
pruefe('Nummer nicht im Zug → fehlt, kein Befehl', gleich(revertPlan(ZUG, [2, 99]).fehlt, [99]) && revertPlan(ZUG, [99]).befehle.length === 0)
pruefe('Main-Merge wird nie zurückgenommen', revertPlan(ZUG, [1, 2, 3]).befehle.length === 3)

console.log('Ratschen: wörtliche Meldungen')
// Cover-Texte kommen aus den Erzeugerfunktionen der Wächter (check-teilseiten bzw. check-cover-vorschau-bestand), nicht von Hand getippt.
const coverTeilseiten = (n, max) => standardTrotzCoverMaengel(Array.from({ length: n }, (_, i) => ({ slug: `s${i}`, coverImage: 'c', bild: 'https://x/og/default.jpg' })), 'https://x/', max)[0]
const coverBestand = (n, max) => coverVorschauBestandMangel(Array.from({ length: n }, (_, i) => ({ id: i + 1 })), max)
const COVER = coverTeilseiten(471, 449)
const COVER_V = coverBestand(171, 170)
pruefe('Cover-Texte der Erzeuger: Teilseiten ohne, Bestand mit Kennungs-Anhang', !COVER.includes('jüngste Kennungen') && COVER_V.endsWith('(jüngste Kennungen: 171)'), [COVER, COVER_V])
const UMFANG = '  pipeline: Überlänge der funktionen 8986 statt höchstens 8964'
const BUDGET = 'start-budget: 250.2 KB gzip, 0.2 KB über der Grenze von 250.0 KB (index 120.1)'
pruefe('Cover', gleich(ratschenMeldung(COVER), { name: 'cover-standardbild', wert: 471, grenze: 449, schluessel: 'cover-standardbild:teilseiten' }))
pruefe('Umfang', gleich(ratschenMeldung(UMFANG), { name: 'umfang', wert: 8986, grenze: 8964, schluessel: 'umfang:pipeline:funktionen' }))
pruefe('Umfang je Bereich und Art: web/src dateien', gleich(ratschenMeldung('web/src: Überlänge der dateien 300 statt höchstens 295'), { name: 'umfang', wert: 300, grenze: 295, schluessel: 'umfang:web/src:dateien' }))
pruefe('Umfang Ketten', gleich(ratschenMeldung('shared: Ketten (mehrere Anweisungen/Felder/Einträge in einer Zeile) 37 statt höchstens 36'), { name: 'umfang', wert: 37, grenze: 36, schluessel: 'umfang:shared:ketten' }))
pruefe('Cover aus der Bestandsprüfung (Anhang „jüngste Kennungen“)', gleich(ratschenMeldung(COVER_V), { name: 'cover-standardbild', wert: 171, grenze: 170, schluessel: 'cover-standardbild:vorschau' }))
pruefe('Cover Teilseiten mit dreistelliger Grenze: Ziffern nicht abgeschnitten', gleich(ratschenMeldung(coverTeilseiten(1200, 1195)), { name: 'cover-standardbild', wert: 1200, grenze: 1195, schluessel: 'cover-standardbild:teilseiten' }))
pruefe('Cover Bestand mit mehreren Kennungen im Anhang', ratschenMeldung(coverBestand(175, 170))?.schluessel === 'cover-standardbild:vorschau' && ratschenMeldung(coverBestand(175, 170))?.grenze === 170)
pruefe('Start-Budget', gleich(ratschenMeldung(BUDGET), { name: 'start-budget', wert: 250.2, grenze: 250 }))
pruefe('andere Meldung → null', ratschenMeldung('FEHL Fortsetzungsseite (nach > 0): auch ohne COUNT(*)') === null && ratschenMeldung('') === null)
pruefe('wert ≤ Grenze → ok', ratschenFall({ wert: 449, grenze: 449 }, 500) === 'ok')
pruefe('eins über der Grenze, Basisgrenze hält → ratsche', ratschenFall({ wert: 450, grenze: 449 }, 450) === 'ratsche')
pruefe('eins über der Basisgrenze → zug', ratschenFall({ wert: 451, grenze: 449 }, 450) === 'zug')
pruefe('Basisgrenze unbekannt → ratsche-pruefen', ratschenFall({ wert: 450, grenze: 449 }, null) === 'ratsche-pruefen' && ratschenFall({ wert: 450, grenze: 449 }, undefined) === 'ratsche-pruefen')

console.log('verdaechtige: Job und Dateien')
const PRS = [
  { nr: 1, dateien: ['.github/workflows/a.yml'] },
  { nr: 2, dateien: [['web', 'src', 'App.tsx'].join('/')] },
  { nr: 3, dateien: [['data', 'x.yaml'].join('/')] },
  { nr: 4, dateien: ['docs/wissen/betrieb.md'] },
]
pruefe('Workflows-Job → Workflow- und Tools-Dateien', gleich(verdaechtige(PRS, [{ name: 'Kette – Workflows 2' }]), [1]))
pruefe('Aussehen-Job → web/', gleich(verdaechtige(PRS, [{ name: 'PR-Aussehen – Panel' }]), [2]))
pruefe('Daten-Job → Datenordner', gleich(verdaechtige(PRS, [{ name: 'Kette – Daten, Erweiterung, Belege' }]), [3]))
pruefe('Job ohne Eingrenzung (Bau) → alle', gleich(verdaechtige(PRS, [{ name: 'Kette – Bau und Installation' }]), [1, 2, 3, 4]))
pruefe('zwei Jobs, einer ohne Eingrenzung → alle', gleich(verdaechtige(PRS, [{ name: 'Kette – Workflows' }, { name: 'Kette – Logik' }]), [1, 2, 3, 4]))
pruefe('zwei eingegrenzte Jobs → Vereinigung', gleich(verdaechtige(PRS, [{ name: 'Kette – Workflows' }, { name: 'PR-Aussehen – x' }]), [1, 2]))
pruefe('kein Job → alle', gleich(verdaechtige(PRS, []), [1, 2, 3, 4]))
pruefe('ein PR mit zwei Dateien, nur eine passt → Verdächtiger', gleich(verdaechtige([{ nr: 1, dateien: ['docs/a.md', 'tools/a.mjs'] }], [{ name: 'Kette – Workflows' }]), [1]))
// Tabelle: Job → Dateien, die ihn färben können (Ja) bzw. nicht (Nein); jede Alternative der Heuristik hat einen Fall.
const DATEN = ['data', 'x.yaml'].join('/')
const TABELLE = [
  ['Kette – Workflows', ['.github/workflows/a.yml', 'tools/a.mjs'], ['web/src/a.tsx', DATEN, 'docs/a.md']],
  ['Kette – Workflows 2', ['.github/actions/a.yml', 'tools/a.test.mjs'], ['worker/a.ts', 'docs/a.md']],
  ['Kette – Typen und Worker', ['worker/a.ts', 'shared/a.ts', 'tools/a.ts', 'pipeline/a.ts', 'web/src/a.tsx', 'tsconfig.json'], ['docs/a.md', DATEN, 'extension/a.js']],
  ['PR-Aussehen – Panel', ['web/a.tsx', 'tools/ansicht-bild.mjs', 'docs/ansicht-a.png'], ['pipeline/a.ts', 'docs/wissen/a.md', 'worker/a.ts']],
  ['Kette – Daten, Erweiterung, Belege', [DATEN, 'extension/a.js', 'pipeline/a.ts', 'tools/a.mjs'], ['web/src/a.tsx', 'docs/a.md', 'worker/a.ts']],
]
for (const [job, ja, nein] of TABELLE) {
  for (const d of ja) pruefe(`${job}: ${d} kommt in Frage`, gleich(verdaechtige([{ nr: 1, dateien: [d] }], [{ name: job }]), [1]))
  for (const d of nein) pruefe(`${job}: ${d} kommt nicht in Frage`, gleich(verdaechtige([{ nr: 1, dateien: [d] }], [{ name: job }]), []))
}

console.log('schuldsuche: Reihenfolge der Prüfungen')
const jobBau = (meldung) => ({ name: 'Kette – Bau und Installation', meldung })
const JOBS_ROT = { jobs: [{ name: 'Kette – Workflows', meldung: 'FEHL irgendwas' }] }
const s0 = (extra) => schuldsuche({ zugPrs: PRS, fehlschlag: JOBS_ROT, mainAllein: 'gruen', ...extra })
pruefe('main allein rot → main, nichts zurücknehmen', gleich(s0({ mainAllein: 'rot' }), { art: 'main' }))
pruefe('main rot schlägt auch eine Ratsche', s0({ mainAllein: 'rot', fehlschlag: { jobs: [jobBau(UMFANG)] } }).art === 'main')
pruefe('Ratsche, Basisgrenze hält → ratsche (Anlass 4 von 7 Rot-nach-Grün-Köpfen)', gleich(s0({ fehlschlag: { jobs: [jobBau(UMFANG)] }, grenzeBasis: { umfang: 8986 } }), { art: 'ratsche', ratsche: 'umfang', fall: 'ratsche', job: 'Kette – Bau und Installation' }))
pruefe('Ratsche, Basisgrenze unbekannt → ratsche, fall ratsche-pruefen', s0({ fehlschlag: { jobs: [jobBau(COVER)] } }).fall === 'ratsche-pruefen')
pruefe('Ratsche eingehalten (Wert = Grenze) → keine Ratsche, weiter zur Suche', s0({ fehlschlag: { jobs: [jobBau('pipeline: Überlänge der funktionen 8964 statt höchstens 8964')] }, grenzeBasis: { umfang: 9000 } }).art === 'halbieren')
pruefe('Ratsche vom Zug selbst gerissen → keine Ratsche, weiter zur Suche', s0({ fehlschlag: { jobs: [jobBau(UMFANG)] }, grenzeBasis: { umfang: 8970 } }).art === 'halbieren')
pruefe('Ratsche steht in einem von zwei Jobs → trotzdem ratsche', s0({ fehlschlag: { jobs: [{ name: 'Kette – Workflows', meldung: 'x' }, jobBau(COVER)] }, grenzeBasis: { 'cover-standardbild:teilseiten': 480 } }).art === 'ratsche')
pruefe('genau ein Verdächtiger nach Job und Dateien → pr', gleich(s0({}), { art: 'pr', nr: 1, wie: 'job+dateien' }))
pruefe('mehrere Verdächtige → halbieren über sie, der Rest bleibt', gleich(s0({ fehlschlag: { jobs: [{ name: 'Kette – Typen und Worker', meldung: 'x' }, { name: 'PR-Aussehen – a', meldung: 'y' }] }, zugPrs: [{ nr: 1, dateien: ['worker/a.ts'] }, { nr: 2, dateien: ['web/src/b.tsx'] }, { nr: 3, dateien: ['docs/c.md'] }] }).zustand, { bleibt: [3], verdacht: [1, 2], draussen: [] }))
pruefe('kein Verdächtiger passt → alle werden halbiert', gleich(s0({ fehlschlag: JOBS_ROT, zugPrs: [{ nr: 4, dateien: ['docs/a.md'] }, { nr: 5, dateien: ['docs/b.md'] }] }).zustand, { bleibt: [], verdacht: [4, 5], draussen: [] }))
pruefe('ausgeschlossen: vergeblich zurückgenommener PR kommt nicht wieder in Frage, Eingrenzung entfällt', gleich(s0({ ausgeschlossen: [1] }).zustand, { bleibt: [], verdacht: [2, 3, 4], draussen: [] }))
const DREI = [{ nr: 1, dateien: ['tools/a.mjs'] }, { nr: 2, dateien: ['tools/b.mjs'] }, { nr: 3, dateien: ['docs/c.md'] }]
pruefe('Eingrenzung vor dem Verdacht: Workflows-Job nennt 1 und 2 → Halbierung nur über sie', gleich(s0({ zugPrs: DREI }).zustand, { bleibt: [3], verdacht: [1, 2], draussen: [] }))
pruefe('nach vergeblichem Verdacht auf 1 gilt die Eingrenzung nicht mehr: Halbierung über 2 und 3', gleich(s0({ zugPrs: DREI, ausgeschlossen: [1] }).zustand, { bleibt: [], verdacht: [2, 3], draussen: [] }))
pruefe('ausgeschlossen: bleibt nur einer übrig → er wird zum Verdächtigen', gleich(s0({ ausgeschlossen: [1, 2, 3] }), { art: 'pr', nr: 4, wie: 'job+dateien' }))

console.log('Halbierung: jeder Schuldige, jede Zuggröße')
function suche(n, schuldig) {
  let z = { bleibt: [], verdacht: Array.from({ length: n }, (_, i) => i + 1), draussen: [] }
  let versuche = 0
  for (;;) {
    const v = halbierungVersuch(z)
    if (v.schuldig !== undefined) return { schuldig: v.schuldig, versuche }
    versuche += 1
    z = halbierungWeiter(z, !v.zug.includes(schuldig))
  }
}
let allesRichtig = true
let zuViele = null
for (let n = 1; n <= 16; n++) {
  for (let s = 1; s <= n; s++) {
    const r = suche(n, s)
    if (r.schuldig !== s) allesRichtig = false
    if (r.versuche > Math.ceil(Math.log2(n))) zuViele = { n, s, r }
  }
}
pruefe('Schuldiger wird immer gefunden (n = 1…16)', allesRichtig)
pruefe('höchstens ceil(log2 n) Versuche', zuViele === null, zuViele)
pruefe('16 PRs, Schuldiger Nr. 11: genau 4 Versuche', suche(16, 11).versuche === 4)
pruefe('Versuchs-Zug nimmt die erste Hälfte (abgerundet) mit', gleich(halbierungVersuch({ bleibt: [9], verdacht: [1, 2, 3], draussen: [] }), { zug: [9, 1] }))
pruefe('ein Verdächtiger → schuldig; Zug danach ohne ihn, zurückgestellte wieder dabei', gleich(halbierungVersuch({ bleibt: [9], verdacht: [3], draussen: [5, 6] }), { schuldig: 3, zug: [9, 5, 6] }))
pruefe('grün → zweite Hälfte verdächtig, erste bleibt', gleich(halbierungWeiter({ bleibt: [], verdacht: [1, 2, 3, 4], draussen: [] }, true), { bleibt: [1, 2], verdacht: [3, 4], draussen: [] }))
pruefe('rot → erste Hälfte verdächtig, zweite zurückgestellt', gleich(halbierungWeiter({ bleibt: [], verdacht: [1, 2, 3, 4], draussen: [7] }, false), { bleibt: [], verdacht: [1, 2], draussen: [7, 3, 4] }))

console.log('Kreislauf: Fahrt → Schuldsuche → Revert → Fahrt (Orakel)')
const nrn = [11, 12, 13, 14, 15]
const zugVon = (nr) => ({ nr, dateien: nr === 13 ? ['.github/workflows/x.yml'] : [nr === 12 ? 'web/src/y.tsx' : 'docs/z.md'] })
function fahre(schuldig, jobName, ratscheVor = null) {
  let imZug = [...nrn]
  const ausgeschlossen = []
  let fahrten = 0
  let halb = null
  for (;;) {
    fahrten += 1
    if (fahrten > 10) return { fehler: 'Endlosschleife', imZug }
    if (!imZug.includes(schuldig)) return { imZug, ausgeschlossen, fahrten, zurueckholen: zurueckholen(ausgeschlossen, schuldig) }
    const s = schuldsuche({ zugPrs: imZug.map(zugVon), fehlschlag: { jobs: [{ name: jobName, meldung: ratscheVor ?? 'rot' }] }, mainAllein: 'gruen', ausgeschlossen })
    if (s.art === 'pr') { imZug = imZug.filter((n) => n !== s.nr); ausgeschlossen.push(s.nr) }
    else if (s.art === 'halbieren') {
      halb = s.zustand
      for (;;) {
        const v = halbierungVersuch(halb)
        if (v.schuldig !== undefined) { imZug = imZug.filter((n) => n !== v.schuldig); ausgeschlossen.push(v.schuldig); break }
        fahrten += 1
        halb = halbierungWeiter(halb, !v.zug.includes(schuldig))
      }
    } else return { art: s.art, imZug, fahrten }
  }
}
const k1 = fahre(13, 'Kette – Workflows')
pruefe('Job nennt den richtigen PR: eine Rot-Fahrt, Revert, grün → 2 Fahrten, nichts zurückzuholen', k1.fahrten === 2 && gleich(k1.imZug, [11, 12, 14, 15]) && k1.zurueckholen.length === 0, k1)
const k2 = fahre(12, 'Kette – Workflows')
pruefe('falscher Verdacht (13) bleibt rot → Halbierung findet 12, 13 muss zurück', gleich(k2.imZug, [11, 14, 15]) && gleich(k2.zurueckholen, [13]), k2)
const k3 = fahre(14, 'Kette – Logik')
pruefe('Job ohne Eingrenzung → Halbierung über alle fünf findet 14', gleich(k3.imZug, [11, 12, 13, 15]) && k3.ausgeschlossen.length === 1, k3)
const k4 = fahre(13, 'Kette – Bau und Installation', UMFANG)
pruefe('Ratsche: nichts wird zurückgenommen (keine Basisgrenze → ratsche-pruefen)', k4.art === 'ratsche' && k4.imZug.length === 5, k4)

console.log('ffEntscheidung')
pruefe('alles passt → ff', ffEntscheidung({ mainImZug: true, kettenKopf: 'a', zugKopf: 'a' }).art === 'ff')
pruefe('main weitergelaufen → main-holen', ffEntscheidung({ mainImZug: false, kettenKopf: 'a', zugKopf: 'a' }).art === 'main-holen')
pruefe('Zug hat sich bewegt → neu-fahren, auch wenn main fehlt', ffEntscheidung({ mainImZug: false, kettenKopf: 'a', zugKopf: 'b' }).art === 'neu-fahren')
pruefe('Zug hat sich bewegt, main drin → neu-fahren', ffEntscheidung({ mainImZug: true, kettenKopf: 'a', zugKopf: 'b' }).art === 'neu-fahren')

console.log('Trockenlauf: Verdrahtung, nichts wird geschrieben')
// Echte Zeile aus `gh run view 42176593329 --log-failed` (Tabulatoren): Job, Schritt, Zeit + Text.
const LOG_ECHT = 'Kette – Bau und Installation\tUNKNOWN STEP\t2026-11-06T07:00:38.2159533Z   pipeline: Überlänge der funktionen 8986 statt höchstens 8964\nKette – Bau und Installation\tUNKNOWN STEP\t2026-11-06T07:00:39.0000000Z ##[error]Process completed with exit code 1.\nKopfzeile ohne Tabulator\n'
const jl = logJobs(LOG_ECHT)
pruefe('logJobs: ein Job, beide Zeilen, Ratsche darin lesbar', jl.length === 1 && jl[0].name === 'Kette – Bau und Installation' && ratschenMeldung(jl[0].meldung)?.wert === 8986, jl)
pruefe('logJobs: Meldung beginnt bei der Zeit, ohne Schrittname', jl[0].meldung.startsWith('2026-11-06T07:00:38.2159533Z   pipeline: Überlänge') && !jl[0].meldung.includes('UNKNOWN STEP'), jl[0].meldung)
pruefe('logJobs: Zeile mit nur einem Tabulator zählt nicht', logJobs('Job\tnur zwei Spalten\n').length === 0)
pruefe('logJobs: zwei Jobs getrennt', gleich(logJobs('A\ts\tz eins\nB\ts\tz zwei\nA\ts\tz drei\n').map((j) => [j.name, j.meldung]), [['A', 'z eins\nz drei\n'], ['B', 'z zwei\n']]))

function attrappen(zugLog, mainFehlt = false) {
  const aufrufe = []
  const ghFn = (a) => {
    aufrufe.push(['gh', ...a])
    const f = a[a.indexOf('--json') + 1]
    if (a[0] === 'pr' && a.includes('--base')) return JSON.stringify([{ number: 1 }, { number: 2 }, { number: 4 }])
    if (a[0] === 'pr' && f?.startsWith('number,title')) return JSON.stringify([1, 2, 3, 4].map((n) => ({ number: n, title: `T${n}`, headRefOid: kopfVon(n), createdAt: min(0), mergeable: 'MERGEABLE', mergeStateStatus: 'CLEAN', isDraft: false, body: '' })))
    if (a[0] === 'pr' && f?.includes('statusCheckRollup')) return JSON.stringify([1, 2, 3, 4].map((n) => ({ number: n, reviews: [], statusCheckRollup: GRUEN })))
    if (a[0] === 'pr' && f?.includes('comments')) return JSON.stringify([1, 2, 3, 4].map((n) => ({ number: n, comments: [n === 4 ? { author: { login: 'derNamenloseDaniel' }, createdAt: min(-120), body: 'Prüfer: freigeben' } : urteil(n, n * 10)] })))
    if (a[0] === 'api' && a[1] === 'graphql') throw new Error('keine Karte')
    if (a[0] === 'api') return min(-60)
    if (a[0] === 'run') return LOG_ECHT
    throw new Error(`unerwarteter gh-Aufruf ${a.join(' ')}`)
  }
  const gitFn = (a) => {
    aufrufe.push(['git', ...a])
    if (a[0] === 'rev-parse') {
      if (zugLog === null) throw new Error('unknown revision')
      return 'kopf1\n'
    }
    if (a[0] === 'merge-base') {
      if (mainFehlt) throw new Error('kein Vorfahr')
      return ''
    }
    if (a[0] === 'log') return a.includes('origin/main..origin/zug') ? zugLog : '\x01s1\tp1\tUmbau (#2757)\ntools/umfang-grenzen.json\n\x01s2\tp2\tPlan (#2764)\ntools/b.mjs\n'
    throw new Error(`unerwarteter git-Aufruf ${a.join(' ')}`)
  }
  return { aufrufe, ghFn, gitFn }
}
const LESEND_GIT = new Set(['rev-parse', 'log', 'merge-base'])
const LESEND_GH = new Set(['pr list', 'api', 'run view'])
function nurLesend(aufrufe) {
  return aufrufe.every(([w, ...a]) => (w === 'git' ? LESEND_GIT.has(a[0]) : LESEND_GH.has(a[0] === 'api' ? 'api' : `${a[0]} ${a[1]}`)))
}

const a1 = attrappen(null)
const aus1 = []
const exit1 = await trocken(['trocken'], (z) => aus1.push(z), { ghFn: a1.ghFn, gitFn: a1.gitFn })
const text1 = aus1.join('\n')
pruefe('ohne Zug: Exit 0, Plan nur aus der Basis (PR 1 und 2 frei, PR 4 mit altem Daniel-Urteil gesperrt, nicht 3)', exit1 === 0 && /ZUG-PLAN: 2 PRs aufnehmen, 1 bleiben/.test(text1) && /#4 kein Urteil auf dem Kopf/.test(text1) && !/#3 /.test(text1), text1)
pruefe('ohne Zug: Übung mit Schuldsuche (Ratsche, Basisgrenze 8986) und Revert-Befehl', /"art":"ratsche","ratsche":"umfang","fall":"ratsche","job":"Kette – Bau und Installation"/.test(text1) && /REVERT #2757: git revert --no-edit s1/.test(text1), text1)
pruefe('Schlusszeile „nichts geschrieben“', /zug trocken: nichts geschrieben$/.test(text1))
pruefe('nur lesende gh-/git-Aufrufe', nurLesend(a1.aufrufe), a1.aufrufe.map((x) => x.slice(0, 3).join(' ')))

const a2 = attrappen('\x01z1\tp1 p2\tMerge pull request #1 from d/x\ntools/a.mjs\n')
const aus2 = []
const exit2 = await trocken(['trocken', '--max', '1'], (z) => aus2.push(z), { ghFn: a2.ghFn, gitFn: a2.gitFn })
const text2 = aus2.join('\n')
pruefe('mit Zug: Zugstand und Fast-Forward-Lage; PR 1 liegt drin, max 1 → PR 2 wartet', exit2 === 0 && /ZUG: 1 PR-Commits, 1 Commits seit main/.test(text2) && /"art":"ff"/.test(text2) && /ZUG-PLAN: 0 PRs aufnehmen, 2 bleiben/.test(text2) && /#2 Zug voll/.test(text2) && !/UEBUNG/.test(text2), text2)
pruefe('mit Zug: nur lesende Aufrufe', nurLesend(a2.aufrufe))
const a6 = attrappen('\x01z1\tp1 p2\tMerge pull request #1 from d/x\ntools/a.mjs\n', true)
const aus6 = []
await trocken(['trocken'], (z) => aus6.push(z), { ghFn: a6.ghFn, gitFn: a6.gitFn })
pruefe('mit Zug, main nicht im Zug → main-holen', /"art":"main-holen"/.test(aus6.join('\n')))
const a7 = attrappen(null)
await trocken(['trocken', '--basis', 'zug'], () => {}, { ghFn: a7.ghFn, gitFn: a7.gitFn })
const basisAufruf = a7.aufrufe.find((x) => x[0] === 'gh' && x.includes('--base'))
pruefe('--basis zug wird an gh weitergegeben, Standard ist main', basisAufruf?.[basisAufruf.indexOf('--base') + 1] === 'zug' && a1.aufrufe.find((x) => x.includes('--base'))[a1.aufrufe.find((x) => x.includes('--base')).indexOf('--base') + 1] === 'main')

const aus3 = []
const exit3 = await trocken(['trocken'], (z) => aus3.push(z), { ghFn: () => { throw new Error('HTTP 502') }, gitFn: a1.gitFn })
pruefe('Abruffehler → Exit 2 mit Fehlerzeile, kein Plan', exit3 === 2 && /FEHLER HTTP 502/.test(aus3.join('\n')) && !/ZUG-PLAN/.test(aus3.join('\n')))
const aus4 = []
pruefe('falscher Aufruf → Exit 2', (await trocken(['los'], (z) => aus4.push(z), { ghFn: a1.ghFn, gitFn: a1.gitFn })) === 2 && /Aufruf:/.test(aus4[0]))

console.log('basisGrenzen: Grenzen am Basisstand aus den Dateitexten')
const DATEIEN = {
  'pipeline/check-cover-vorschau-bestand.ts': 'import x\nexport const HOECHSTENS = 170\n',
  'pipeline/check-teilseiten.ts': 'const STANDARD_TROTZ_COVER_HOECHSTENS = 168\n',
  'tools/start-budget.mjs': 'const KB = 1024\nexport const GRENZE = 190 * KB\n',
  'tools/umfang-grenzen.json': JSON.stringify({ ueberlaenge: { pipeline: { funktionen: 8907, dateien: 1030, ketten: 285 }, 'web/src': { funktionen: 3333 } } }),
}
const bg = basisGrenzen((d) => DATEIEN[d] ?? null)
pruefe('Cover: je Wächter eine eigene Grenze (Vorschau 170, Teilseiten 168)', bg['cover-standardbild:vorschau'] === 170 && bg['cover-standardbild:teilseiten'] === 168)
pruefe('Start-Budget in KB', bg['start-budget'] === 190)
pruefe('Umfang je Bereich und Art', bg['umfang:pipeline:funktionen'] === 8907 && bg['umfang:pipeline:ketten'] === 285 && bg['umfang:web/src:funktionen'] === 3333)
pruefe('Umfang: nichts erfunden', Object.keys(bg).length === 7, Object.keys(bg))
pruefe('Datei fehlt am Basisstand → Schlüssel fehlt (kein Raten)', gleich(basisGrenzen(() => null), {}))
pruefe('nur eine der Cover-Dateien da → nur deren Schlüssel', gleich(basisGrenzen((d) => (d === 'pipeline/check-teilseiten.ts' ? DATEIEN[d] : null)), { 'cover-standardbild:teilseiten': 168 }))
pruefe('schuldsuche Cover Teilseiten: eigene Basisgrenze 480 hält 471 → ratsche (Minimum 170 hätte Zug gesagt)', s0({ fehlschlag: { jobs: [jobBau(COVER)] }, grenzeBasis: { 'cover-standardbild:teilseiten': 480, 'cover-standardbild:vorschau': 170 } }).art === 'ratsche')
pruefe('schuldsuche Cover Vorschau: eigene Basisgrenze 175 hält 171 → ratsche (Minimum 168 hätte Zug gesagt)', s0({ fehlschlag: { jobs: [jobBau(COVER_V)] }, grenzeBasis: { 'cover-standardbild:vorschau': 175, 'cover-standardbild:teilseiten': 168 } }).art === 'ratsche')
pruefe('schuldsuche Cover: Basisgrenze des anderen Wächters zählt nicht → Zug', s0({ fehlschlag: { jobs: [jobBau(COVER_V)] }, grenzeBasis: { 'cover-standardbild:vorschau': 170, 'cover-standardbild:teilseiten': 999 } }).art === 'halbieren')
const zust = ratschenZustand([jobBau(COVER_V)], { 'cover-standardbild:vorschau': 175, 'cover-standardbild:teilseiten': 168 })
pruefe('Fahrt-Log Cover: Name mit Wächter, Basis 175, Fall ratsche', zust[0].name === 'cover-standardbild:vorschau' && zust[0].basis === 175 && zust[0].fall === 'ratsche', zust)
const UMF2 = 'web/src: Überlänge der funktionen 3340 statt höchstens 3333'
pruefe('schuldsuche: Basisgrenze je Bereich, hält → ratsche', s0({ fehlschlag: { jobs: [jobBau(UMF2)] }, grenzeBasis: { 'umfang:web/src:funktionen': 3340, 'umfang:pipeline:funktionen': 1 } }).art === 'ratsche')
pruefe('schuldsuche: Basisgrenze des anderen Bereichs zählt nicht → Zug', s0({ fehlschlag: { jobs: [jobBau(UMF2)] }, grenzeBasis: { 'umfang:web/src:funktionen': 3335, 'umfang:pipeline:funktionen': 9999 } }).art === 'halbieren')

console.log('Fahrt: reine Regeln')
for (const [status, conclusion, soll] of [['completed', 'success', 'gruen'], ['completed', 'failure', 'rot'], ['completed', 'timed_out', 'rot'], ['completed', 'cancelled', 'offen'], ['completed', 'skipped', 'offen'], ['in_progress', '', 'offen'], ['queued', 'success', 'offen']]) {
  pruefe(`ketteArt ${status}/${conclusion || '-'} → ${soll}`, ketteArt({ status, conclusion }) === soll)
}
pruefe('Fahrt: Kette offen → abwarten', fahrtSchritt({ kette: 'offen' }).art === 'abwarten')
pruefe('Fahrt: grün und ff → ff-pruefen', fahrtSchritt({ kette: 'gruen', ff: { art: 'ff', grund: 'x' } }).art === 'ff-pruefen')
pruefe('Fahrt: grün, main weitergelaufen → main-holen mit Grund', gleich(fahrtSchritt({ kette: 'gruen', ff: { art: 'main-holen', grund: 'g' } }), { art: 'main-holen', grund: 'g' }))
pruefe('Fahrt: rot ohne Probe → probe-starten, mit Probe (auch gruen) → schuldsuche', fahrtSchritt({ kette: 'rot' }).art === 'probe-starten' && fahrtSchritt({ kette: 'rot', mainAllein: 'gruen' }).art === 'schuldsuche' && fahrtSchritt({ kette: 'rot', mainAllein: 'rot' }).art === 'schuldsuche')
console.log('Fahrt: Probe main allein wiederholen (V39)')
pruefe('erste Probe rot → probe-wiederholen', fahrtSchritt({ kette: 'rot', mainAllein: 'rot', probe: 1 }).art === 'probe-wiederholen')
pruefe('zweite Probe rot → schuldsuche (Halt wie bisher)', fahrtSchritt({ kette: 'rot', mainAllein: 'rot', probe: 2 }).art === 'schuldsuche')
pruefe('zweite Probe grün → ausreisser', fahrtSchritt({ kette: 'rot', mainAllein: 'gruen', probe: 2 }).art === 'ausreisser')
pruefe('erste Probe grün → schuldsuche, Nummer unlesbar → altes Urteil', fahrtSchritt({ kette: 'rot', mainAllein: 'gruen', probe: 1 }).art === 'schuldsuche' && fahrtSchritt({ kette: 'rot', mainAllein: 'rot', probe: undefined }).art === 'schuldsuche' && fahrtSchritt({ kette: 'rot', mainAllein: 'gruen', probe: undefined }).art === 'schuldsuche')
pruefe('probeNachricht ↔ probeNummer ↔ ersteProbeRot', probeNachricht(1) === 'Probe 1: main allein (Sammelzug)' && probeNummer(probeNachricht(1)) === 1 && probeNummer(probeNachricht(2, ['A (a.test.mjs)', 'B'])) === 2 && ersteProbeRot(probeNachricht(2, ['A (a.test.mjs)', 'B'])) === 'A (a.test.mjs), B' && ersteProbeRot(probeNachricht(1)) === '' && probeNummer('Probe: main allein (Sammelzug)') === undefined && probeNummer(null) === undefined)
console.log('rotePruefungen: nur Dateien mit Exit ≠ 0 (N-439, Halt 17.12.2026 01:01Z, Kettenlauf 49944746302)')
// Echter Ausschnitt (gekürzt) aus „Kette – Workflows“, Schritt check:tests-1: drei grüne Testdateien vor der roten, die Schlusszeile von tests-alle nennt
// laeufe-abruf.test.mjs, danach listet „Nicht gestartet“ weitere Dateien. Der Halt nannte die drei grünen (erste Dateinamen der Meldung).
const zeitW = (t) => `Kette – Workflows\tRun npm run check:tests-1\t2026-12-17T00:55:47.4803963Z ${t}`
const HALT_1712 = logJobs([
  '> node tools/tests-alle.mjs --teil 1/2',
  'tests-alle: Teil 1/2, 323 von 646 Tests.',
  '[tests-alle] tools/../.claude/hooks/zug-halt-meldung-test.mjs (0.0 s)',
  '[tests-alle] tools/abnahme-freigabe.test.mjs (0.1 s)',
  '✓ abnahme-freigabe: 40 Fälle (Autor, OWNER, Präfix, Hash kurz/alt/gültig, Lauf mit gh-Attrappe, Workflow-Struktur)',
  '[tests-alle] tools/abschnitt-schnittstelle.test.mjs (22.7 s)',
  'abschnitt-schnittstelle.test: 20 Fälle ok',
  '[tests-alle] tools/adn-ausschnitte-erzeugen.test.mjs (0.4 s)',
  'adn-ausschnitte-erzeugen.test: 8 Fälle ok',
  '    at file:///home/runner/work/anime-kalender-de/anime-kalender-de/tools/laeufe-abruf.test.mjs:144:8 {',
  "  code: 'ERR_ASSERTION',",
  '[tests-alle] tools/laeufe-abruf.test.mjs (2.0 s)',
  '[tests-alle] tools/quellen-pr.test.mjs (39.4 s)',
  '  ✓ das Skript endet mit Erfolg',
  'tests-alle: tools/laeufe-abruf.test.mjs ist rot.',
  'Weitere Fehler dahinter bleiben verdeckt. Alle roten Tests auf einmal: `node tools/tests-alle.mjs --alle`.',
  'Nicht gestartet (171): tools/lauf-arten-lesen.test.mjs, tools/leerlauf-urteil.test.mjs,',
  '  tools/zug-herkunft.test.mjs, tools/zug-schalter-tests.test.mjs, tools/zug.test.mjs,',
  '##[error]Process completed with exit code 1.',
].map(zeitW).join('\n'))
const R1712 = rotePruefungen([...HALT_1712, { name: 'PR-Prüfkette', meldung: '' }])
pruefe('Halt 17.12.: nennt laeufe-abruf.test.mjs (Exit ≠ 0), keine der grünen davor und keine ungestartete; Job ohne Exit-Block: roter Test unbekannt',
  gleich(R1712, ['Kette – Workflows (tools/laeufe-abruf.test.mjs)', 'PR-Prüfkette (roter Test unbekannt)']), R1712)
// Zwei rote Dateien in einem Job (Form tools/check-logic-alle.mjs meldeRote): grüne Datei mit erwartetem ✖ davor und dazwischen zählt nicht.
const zeitL = (t) => `Kette – Logik 1\tRun npm run check:logic-1\t2026-12-17T00:55:47.4803963Z ${t}`
const ZWEI_ROT = logJobs([
  '[check:logic-1 1/90] pipeline/check-gruen-a.ts',
  '  ✖ Kennung doppelt unter den Einstiegen',
  '[check:logic-1 2/90] tools/gruen-b.test.mjs',
  '--- pipeline/check-rot-a.ts (Exit 1), letzte Zeilen:',
  '    ✖ echter Fehler a',
  '--- tools/rot-b.test.mjs (Exit 2), letzte Zeilen:',
  '    ✖ echter Fehler b in tools/gruen-b.test.mjs',
  'check:logic-1: pipeline/check-rot-a.ts ist rot (86 von 90 Prüfungen grün gelaufen).',
].map(zeitL).join('\n'))
const RZWEI = rotePruefungen(ZWEI_ROT)
pruefe('zwei rote Dateien (Exit 1 und Exit 2): beide in Reihenfolge, einmal, ohne die grünen', gleich(RZWEI, ['Kette – Logik 1 (pipeline/check-rot-a.ts, tools/rot-b.test.mjs)']), RZWEI)

console.log('rotePruefungen: ohne Exit-Block kein geratener Name (E163-Fall 13.12.2026 06:00Z, Lauf 49074608721)')
// Form wie der echte Job-Log: npm druckt die ganze &&-Kette in eine Zeile, danach nur noch ok-/FEHL-Zeilen ohne Dateinamen.
const zeit = (t) => `Kette – Typen und Worker\tRun npm run check:worker\t2026-12-13T06:03:53.5647155Z ${t}`
const KETTE_ZEILE = '> tsc --noEmit -p worker/tsconfig.json && tsx tools/worker-stapel.test.ts && tsx tools/worker-tagesdeckel.test.ts && tsx tools/worker-wecker.test.ts && node tools/stand-ablage.test.mjs'
const FEHL_TEXT = 'Fortsetzungsseite (nach > 0): auch ohne COUNT(*) (der Bau setzt über `weiter` fort)'
const FALL_LOG = logJobs([
  zeit('> anime-kalender-de@0.2.0 check:worker'),
  zeit(KETTE_ZEILE),
  ...Array.from({ length: 40 }, (_, i) => zeit(`  ok   Prüfung ${i}`)),
  zeit(`  FEHL ${FEHL_TEXT}`),
  zeit('Lesezeilen: /lauf wird 120 Sekunden gehalten'),
  zeit('  ok   erster Aufruf liest die Läufe (45 Abfragen)'),
  zeit('1 Prüfung(en) fehlgeschlagen.'),
  zeit('##[error]Process completed with exit code 1.'),
].join('\n'))
const FALL = rotePruefungen(FALL_LOG)
pruefe('Fall 13.12.: FEHL-Zeile und &&-Kette ohne Exit-Block → roter Test unbekannt, keine Datei aus der Kettenzeile', gleich(FALL, ['Kette – Typen und Worker (roter Test unbekannt)']), FALL)
const OHNE = rotePruefungen([{ name: 'J', meldung: 'erwähnt tools/x.test.mjs\nnot ok 3 - tools/y.test.ts: zu langsam\n✗ tools/z.test.mjs bricht\n--- tools/n.test.mjs (Exit 0), letzte Zeilen:' }])
pruefe('rote Zeilen (not ok, ✗), bloße Nennung und „(Exit 0)“ sind kein Exit-Block → roter Test unbekannt', gleich(OHNE, ['J (roter Test unbekannt)']), OHNE)

console.log('Rote Fahrt ohne eindeutigen PR: einmal wiederholen je Fahrt-Kopf (E163)')
const reaktion = Z.rotReaktion ?? (() => ({}))
pruefe('Schuldsuche nennt einen PR → herausnehmen, auch im ersten Versuch', reaktion({ urteil: { art: 'pr', nr: 5 }, versuch: 1 }).art === 'herausnehmen' && reaktion({ urteil: { art: 'pr', nr: 5 }, versuch: 2 }).art === 'herausnehmen')
for (const art of ['main', 'ratsche', 'halbieren', 'unklar']) pruefe(`ohne eindeutigen PR (${art}), erster Versuch → wiederholen`, reaktion({ urteil: { art }, versuch: 1 }).art === 'wiederholen')
pruefe('zweiter Versuch rot → halt (ein dritter nie)', reaktion({ urteil: { art: 'main' }, versuch: 2 }).art === 'halt' && reaktion({ urteil: { art: 'main' }, versuch: 3 }).art === 'halt')
pruefe('Versuch unlesbar → halt wie bisher', reaktion({ urteil: { art: 'main' }, versuch: undefined }).art === 'halt' && reaktion({ urteil: { art: 'main' }, versuch: '1' }).art === 'halt' && reaktion({ urteil: { art: 'main' }, versuch: 0 }).art === 'halt')
const RLOG = fahrtLog({ kopf: 'abcdef0123', kette: 'rot', schritt: fahrtSchritt({ kette: 'rot', mainAllein: 'gruen', probe: 2 }), rot: ['erste Probe: A (x.test.mjs)', 'zweite: B'] })
pruefe('fahrtLog: Roter Check und Ausreißer-Zeile', RLOG[1] === 'Roter Check: erste Probe: A (x.test.mjs); zweite: B' && /^Ausreißer: /.test(RLOG[2]), RLOG)
pruefe('basisRef: Merge-Commit → Zug vor main, sonst main', basisRef(2) === 'origin/zug-fahrt^1' && basisRef(1) === 'origin/main')
const ZST = ratschenZustand([{ name: 'Kette – Bau', meldung: UMFANG }, { name: 'Kette – Logik', meldung: 'FEHL anderes' }, { name: 'Kette – Aussehen', meldung: BUDGET }], { 'umfang:pipeline:funktionen': 8986, 'start-budget': 240 })
pruefe('ratschenZustand: nur Jobs mit Ratsche, Basis je Schlüssel', ZST.length === 2 && gleich(ZST[0], { job: 'Kette – Bau', name: 'umfang:pipeline:funktionen', wert: 8986, grenze: 8964, basis: 8986, fall: 'ratsche' }) && ZST[1].fall === 'zug' && ZST[1].basis === 240, ZST)
const OHNE_BASIS = ratschenZustand([{ name: 'j', meldung: UMFANG }], {})
pruefe('ratschenZustand: Basisgrenze fehlt → null (nicht undefined) und ratsche-pruefen', OHNE_BASIS[0].basis === null && OHNE_BASIS[0].fall === 'ratsche-pruefen', OHNE_BASIS)
pruefe('fahrtLog: unbekannte Basis steht als ? im Log', fahrtLog({ kopf: 'a', kette: 'rot', schritt: { art: 'schuldsuche' }, ratschen: OHNE_BASIS }).at(-1).includes('Basis ? → Basisgrenze unbekannt'))
const FLOG = fahrtLog({ kopf: 'abcdef0123456789', kette: 'rot', schritt: { art: 'schuldsuche' }, ratschen: ZST, grenzeBasis: { 'start-budget': 240 }, urteil: { art: 'main' } })
pruefe('fahrtLog: Kopf, Urteil, Ratschen-Stand und je Ratsche eine Zeile', FLOG[0] === '## Fahrt abcdef012: Kette rot, Schritt schuldsuche' && FLOG[1] === 'Schuldsuche: {"art":"main"}' && FLOG[2] === 'Ratschen am Basisstand: start-budget=240' && FLOG.length === 5 && /Wert 8986, Grenze main 8964, Basis 8986 → Senkung auf main/.test(FLOG[3]) && /→ vom Zug gerissen/.test(FLOG[4]), FLOG)
pruefe('fahrtLog: ohne Grenzen und Ratschen sagt es beides', fahrtLog({ kopf: 'a', kette: 'grün', schritt: { art: 'ff-pruefen', grund: 'ok' } }).join('|') === '## Fahrt a: Kette grün, Schritt ff-pruefen (ok)|Ratschen am Basisstand: keine gelesen|Ratschen im Fehlschlag: keine gemeldet')
pruefe('bauUndDeployBefehle: erst Bau, dann Deploy, beide auf main', gleich(bauUndDeployBefehle(), [['workflow', 'run', 'bestand-bauen.yml', '--ref', 'main'], ['workflow', 'run', 'deploy.yml', '--ref', 'main']]))

console.log('Schneller Weg: Pfadliste der Datenläufe, Bedingung (a), Wahl des Wegs')
for (const p of ['public/data/titles.json', 'public/og/x.png', 'daniel-zum-abarbeiten/listen/x.md', 'data/proposals/a.json', 'data/adn-raw/1.json', 'data/adn-raw/a/b.json', 'data/youtube-kauf.json', 'data/meldungen-an-claude.jsonl', 'data/youtube-kauf.json', 'daniel-zum-abarbeiten/00-wache.md']) {
  pruefe(`istDatenAppPfad: ${p} → ja`, istDatenAppPfad(p) === true)
}
for (const p of ['web/src/x.ts', 'tools/zug.mjs', 'pipeline/build.ts', '.github/workflows/zug-fahrt.yml', 'tools/umfang-grenzen.json', 'tools/design-klassen-grenzen.json', 'extension/manifest.json', 'extension/offene-amazon.js', 'data/dub-confirmed.yaml', 'data/synchro-ankuendigungen.yaml', 'data/curated/a.yaml', 'data/patchnotes/a.yaml', 'data/kanal-seiten.json', 'data/curated-ids.json', 'data/justwatch-handpruefung.json', 'data/youtube-kauf.json.bak', 'data/adn-raw.json', 'data/neu-sammler.json', 'xdata/youtube-kauf.json', 'daniel-zum-abarbeiten/stand.md', 'public/data', 'data/x-raw', 'pipeline/data/x-raw/a.ts']) {
  pruefe(`istDatenAppPfad: ${p} → nein`, istDatenAppPfad(p) === false)
}
pruefe('DATEN_APP_DATEIEN: 111 Dateien unter data/ und 3 Wache-Dateien, keine außerhalb', DATEN_APP_DATEIEN.size === 114 && [...DATEN_APP_DATEIEN].filter((d) => d.startsWith('data/')).length === 111 && [...DATEN_APP_DATEIEN].every((d) => /^(data\/[a-z0-9-]+\.jsonl?|daniel-zum-abarbeiten\/00-[A-Za-z-]+\.md)$/.test(d)), DATEN_APP_DATEIEN.size)
pruefe('DATEN_APP_ORDNER: genau die fünf Ordner', gleich(DATEN_APP_ORDNER, ['public/data/', 'public/og/', 'daniel-zum-abarbeiten/listen/', ['daniel-zum-abarbeiten', 'archiv', 'wache-auswertung/'].join('/'), 'data/proposals/']))

const KOPF = 'k'.repeat(40)
const PR = { number: 101, head: { sha: KOPF } }
const LAUF = (id, conclusion, extra = {}) => ({ databaseId: id, headSha: KOPF, status: 'completed', conclusion, workflowName: 'PR-Prüfkette', ...extra })
const A = (x) => zugStandGeprueft({ zugBaum: 'T', pr: PR, kopfBaum: 'T', laeufe: [LAUF(77, 'success')], ...x })
pruefe('zugStandGeprueft: gleicher Baum, jüngster Lauf grün → ok mit Nummer und Lauf', gleich(A({}), { ok: true, grund: 'Baum der zug-Spitze = Kopf kkkkkkkkk von #101, PR-Prüfkette grün (Lauf 77)', nr: 101, lauf: 77 }), A({}))
pruefe('zugStandGeprueft: kein PR → nicht belegt', gleich(A({ pr: null }), { ok: false, grund: 'zug-Spitze ist kein Merge-Commit eines PR mit Basis zug' }))
pruefe('zugStandGeprueft: anderer Baum → nicht belegt', A({ kopfBaum: 'U' }).ok === false && /^Baum der zug-Spitze ungleich Kopf kkkkkkkkk von #101/.test(A({ kopfBaum: 'U' }).grund))
pruefe('zugStandGeprueft: Kopfbaum unbekannt (null) → nicht belegt, auch bei zugBaum null', A({ kopfBaum: null, zugBaum: null }).ok === false)
pruefe('zugStandGeprueft: PR ohne Kopf → nicht belegt', A({ pr: { number: 101 }, kopfBaum: null }).ok === false)
pruefe('zugStandGeprueft: keine Läufe → nicht belegt', A({ laeufe: [] }).grund === 'kein Lauf PR-Prüfkette auf dem Kopf kkkkkkkkk von #101')
pruefe('zugStandGeprueft: Lauf auf anderem Kopf zählt nicht', A({ laeufe: [LAUF(77, 'success', { headSha: 'x'.repeat(40) })] }).ok === false)
pruefe('zugStandGeprueft: Lauf eines anderen Workflows zählt nicht', A({ laeufe: [LAUF(77, 'success', { workflowName: 'PR-Aussehen' })] }).ok === false)
pruefe('zugStandGeprueft: jüngster Lauf rot, älterer grün → nicht belegt', A({ laeufe: [LAUF(78, 'failure'), LAUF(77, 'success')] }).grund === 'jüngster Lauf 78 auf dem Kopf kkkkkkkkk von #101: completed/failure')
pruefe('zugStandGeprueft: jüngster Lauf läuft noch → nicht belegt', A({ laeufe: [LAUF(78, '', { status: 'in_progress' }), LAUF(77, 'success')] }).grund === 'jüngster Lauf 78 auf dem Kopf kkkkkkkkk von #101: in_progress/-')
pruefe('zugStandGeprueft: jüngster Lauf abgebrochen → nicht belegt', A({ laeufe: [LAUF(78, 'cancelled')] }).ok === false)
pruefe('zugStandGeprueft: fremder Lauf vorn, eigener grüner danach → ok', A({ laeufe: [LAUF(79, 'failure', { workflowName: 'PR-Aussehen' }), LAUF(77, 'success')] }).ok === true)

const JA = { ok: true, grund: 'g' }
const NEIN = { ok: false, grund: 'n' }
const pfade = (n) => Array.from({ length: n }, (_, i) => `public/data/f${i}.json`)
const W = (geprueft, p) => fahrtWeg({ geprueft, pfade: p })
pruefe('fahrtWeg: (a) und (b) → schnell, drei Zeilen', gleich(W(JA, ['data/youtube-kauf.json']), { art: 'schnell', zeilen: ['Weg: schnell, ohne Kette (Zug-Stand geprüft, main bringt nur Daten)', '(a) Zug-Stand geprüft: g', '(b) main bringt 1 Pfade, nur Pfade der Datenläufe: data/youtube-kauf.json'] }), W(JA, ['data/youtube-kauf.json']))
pruefe('fahrtWeg: main bringt nichts → schnell', W(JA, []).art === 'schnell' && W(JA, []).zeilen[2] === '(b) main bringt 0 Pfade, nichts')
pruefe('fahrtWeg: nur (a) fehlt → kette', W(NEIN, ['data/youtube-kauf.json']).art === 'kette' && W(NEIN, []).zeilen[0] === 'Weg: Kette (volle PR-Prüfkette auf dem Fahrt-PR)' && W(NEIN, []).zeilen[1] === '(a) Zug-Stand nicht belegt: n')
pruefe('fahrtWeg: nur (b) fehlt (ein Code-Pfad unter Daten) → kette, nennt nur die fremden Pfade', gleich(W(JA, ['data/youtube-kauf.json', 'web/src/x.ts']).zeilen.slice(2), ['(b) main bringt 2 Pfade, nicht nur Datenläufe, 1 andere Pfade: web/src/x.ts']) && W(JA, ['web/src/x.ts']).art === 'kette')
pruefe('fahrtWeg: 20 Pfade stehen ganz im Log', W(JA, pfade(20)).zeilen[2].endsWith('public/data/f19.json'))
pruefe('fahrtWeg: 21 Pfade → 20 und „… und 1 weitere“', W(JA, pfade(21)).zeilen[2].endsWith('public/data/f19.json … und 1 weitere') && !W(JA, pfade(21)).zeilen[2].includes('f20'))
pruefe('fahrtWeg: 21 fremde Pfade → ebenso gekürzt', W(JA, pfade(21).map((p) => `web/${p}`)).zeilen[2].endsWith('web/public/data/f19.json … und 1 weitere'))

console.log('Datenbilanz als benannter roter Test (Zug-Halt 18.12.2026, Lauf 50299341640)')
const BILANZ_LOG = [
  '| Kennung | Titel | termin | weg | sprache | titel | Erklärt durch |',
  '| 1 | a | | - ⚠ | | | **offen: weg** |',
  '| 2 | b | | - ⚠ | | | **offen: weg** |',
  '##[error]Datenbilanz: 421 Titel mit unerklärter Änderung — jede Bilanzzeile gehört mit Begründung in den PR-Text',
].join('\n')
const jobDaten = { name: 'Kette – Daten, Erweiterung, Belege', meldung: BILANZ_LOG }
const texte = { 1: 'Code ohne Daten', 2: 'Amazon-EAN-Suche entfällt.\nBilanz: 423 Titel verlieren Händler-Weg', 3: 'Bilanz: 5 Titel ändern Termin' }
pruefe('datenbilanzMeldung: Zahl und Arten aus dem Log', gleich(Z.datenbilanzMeldung(BILANZ_LOG), { n: 421, arten: ['weg'] }))
pruefe('datenbilanzMeldung: ohne Fehlerzeile null', Z.datenbilanzMeldung('FEHL irgendwas') === null && Z.datenbilanzMeldung(undefined) === null)
pruefe('rotePruefungen: „Datenbilanz: 421 Titel unerklärt“ statt „roter Test unbekannt“', gleich(rotePruefungen([jobDaten]), ['Kette – Daten, Erweiterung, Belege (Datenbilanz: 421 Titel unerklärt)']))
pruefe('rotePruefungen: Datenbilanz neben einer roten Datei', rotePruefungen([{ name: 'J', meldung: `--- tools/x.test.mjs (Exit 1), letzte Zeilen:\n${BILANZ_LOG}` }])[0] === 'J (tools/x.test.mjs, Datenbilanz: 421 Titel unerklärt)')
const sd = (extra) => schuldsuche({ zugPrs: [{ nr: 1, dateien: ['a'] }, { nr: 2, dateien: ['data/x.json'] }, { nr: 3, dateien: ['data/y.json'] }], fehlschlag: { jobs: [jobDaten] }, mainAllein: 'gruen', prTexte: texte, ...extra })
const ud = sd({})
pruefe('Schuldsuche: Datenbilanz → art datenbilanz, nicht halbieren', ud.art === 'datenbilanz' && ud.unerklaert === 421 && gleich(ud.arten, ['weg']))
pruefe('… nennt den Unter-PR, dessen Sammelzeile zur Art passt (PR 2, nicht PR 3 mit Termin)', gleich(ud.prs, [2]) && ud.text === 'Datenbilanz: 421 Titel unerklärt (weg), Unter-PR mit passender Sammelzeile: PR 2', ud)
pruefe('… ohne lesbare PR-Texte keine geratene Zuordnung', gleich(sd({ prTexte: {} }).prs, []) && sd({ prTexte: {} }).text.endsWith('kein Unter-PR mit passender Sammelzeile'))
pruefe('… main allein rot geht vor', sd({ mainAllein: 'rot' }).art === 'main')
pruefe('… ohne Datenbilanz bleibt die Suche wie bisher', schuldsuche({ zugPrs: PRS, fehlschlag: JOBS_ROT, mainAllein: 'gruen' }).art === 'pr')
pruefe('rotReaktion: Datenbilanz → sofort halt, keine Wiederholung', gleich(Z.rotReaktion({ urteil: ud, versuch: 1 }), { art: 'halt', grund: null }))

if (fehler.length > 0) {
  console.error(`zug.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug.test: alle Fälle grün')
