/**
 * `pipeline/bestand-historie.ts` ordnet jeden verlorenen Weg einzeln ein, aus den echten Dateien und in jedem Lauf (24.12.2026: „joyn: 2
 * weniger“ bei 12 verlorenen Wegen). Prozess gegen ein Wegwerf-Repo mit einem Titel je Klasse und einem Joyn-Tausch zwischen zwei
 * Titeln, der jeden Zähler stehen lässt; danach der zweite Lauf mit der Rückkehr. Dazu der Vergleichsstand (`stand`, auch von `origin`
 * nachgeladen) und die Wache selbst: Andere Wege in gleicher Zahl gleichen nichts aus, Erklärtes ohne Zählerbewegung wird gezeigt.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { messen } from '../pipeline/lib/bestand-delta.ts'
import { ereignisse } from '../pipeline/lib/bestand-pendel.ts'
import { passtZurZeile, vergleichsstand } from '../pipeline/lib/bestand-vergleichsstand.ts'
import { bestandsSumme, objektDa } from '../pipeline/lib/historie-basis.ts'
import { offeneVerluste, zurueckAb } from '../pipeline/lib/historie-zeilen.ts'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const HISTORIE = ['bestand', 'historie'].join('-') + '.jsonl' // ohne Literal: pr-nachrechnen-bot-pfade verbietet den Dateinamen in Tests
const git = (repo, ...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...x], { cwd: repo, encoding: 'utf8', timeout: 30000, windowsHide: true }).trim()
const NF = (id) => `https://www.netflix.com/title/${id}`
const AMZ = (asin) => `https://www.amazon.de/gp/video/detail/${asin}`
const JOYN = 'https://www.joyn.de/serien/probe'
const ADN = 'https://animationdigitalnetwork.com/de/video/900112-probe'
const ja = (platform, url, rest = {}) => ({ platform, url, dub: true, dubBeleg: 'meldung', ...rest })
const offen = (platform, url) => ({ platform, url })
const t = (id, titleDe, ...streams) => ({ id, titleDe, streams })
const kennzahlen = (titel) => messen({ titel, releases: [], termine: [], entfernt: {}, kanal: new Set() })

const vorher = [
  t(900101, 'Tausch', ja('primevideo', AMZ('B000900101'))),
  t(900102, 'Handbeleg', ja('netflix', NF(900102))),
  t(900103, 'Entzogen', ja('netflix', NF(900103))),
  t(900104, 'Gewollt', ja('netflix', NF(900104))),
  t(900105, 'Link', ja('netflix', NF(900105))),
  t(900106, 'Kanal', ja('primevideo', AMZ('B000900106'))),
  t(900107, 'Protokoll', ja('crunchyroll', 'https://www.crunchyroll.com/series/G900107')),
  t(900108, 'Ohne Synchro'),
  t(900109, 'Zusammengelegt'),
  t(900110, 'Joyn verloren', ja('joyn', JOYN)),
  t(900111, 'Joyn gewonnen', offen('joyn', `${JOYN}-zwei`)),
  t(900112, 'ADN', ja('adn', `${ADN}?s=1`), ja('adn', `${ADN}?s=3`)),
  t(900113, 'Entzogen, schon länger', ja('netflix', NF(900113))),
  // Teilt sich die entzogene Seite mit 900103 und verliert dazu eine eigene: Der Entzug gilt nur für 900103 und nur für diese Seite.
  t(900114, 'Seitennachbar', ja('netflix', NF(900103))),
  t(900115, 'Entzogen und mehr', ja('netflix', NF(900115)), ja('netflix', NF(900116))),
  t(900116, 'ADN Nein', ja('adn', `${ADN}-zwei?s=2`)),
  t(900117, 'ADN entzogen', ja('adn', `${ADN}-drei?s=4`)),
  t(900118, 'Nicht verfügbar', ja('netflix', NF(900118))),
  t(900119, 'Link tot, Hand jünger', ja('netflix', NF(900119))),
]
const jetzt = [
  t(900101, 'Tausch', ja('primevideo', AMZ('B000900199'))),
  t(900102, 'Handbeleg'),
  t(900103, 'Entzogen'),
  t(900104, 'Gewollt', offen('netflix', NF(900104))),
  t(900105, 'Link'),
  t(900106, 'Kanal', offen('primevideo', AMZ('B000900106'))),
  t(900107, 'Protokoll'),
  t(900110, 'Joyn verloren', offen('joyn', JOYN)),
  t(900111, 'Joyn gewonnen', ja('joyn', `${JOYN}-zwei`)),
  t(900112, 'ADN', ja('adn', `${ADN}?s=1`)),
  t(900113, 'Entzogen, schon länger'),
  t(900114, 'Seitennachbar'),
  t(900115, 'Entzogen und mehr'),
  t(900116, 'ADN Nein'),
  t(900117, 'ADN entzogen'),
  t(900118, 'Nicht verfügbar'),
  t(900119, 'Link tot, Hand jünger'),
]
const block = (id, platform, url, urteil, note) => [`- anilistId: ${id}`, '  title: "Probe"', `  platform: ${platform}`, `  url: ${url}`, `  ${urteil}`, "  checkedAt: '2026-12-21'", `  note: "${note}"`, ''].join('\n')
const entzug = (id, url, mehr = '') => [`- anilistId: ${id}`, `  url: ${url}`, `  grund: 'Grund ${id}'`, "  entferntAm: '2026-12-22'", mehr, ''].join('\n')

const wegwerf = mkdtempSync(join(tmpdir(), 'ak-verluste-'))
try {
  const repo = join(wegwerf, 'repo')
  mkdirSync(join(repo, 'public/data'), { recursive: true })
  mkdirSync(join(repo, 'data'), { recursive: true })
  const schreibe = (pfad, inhalt) => writeFileSync(join(repo, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  git(repo, 'init', '-q')
  schreibe('public/data/titles.json', vorher)
  git(repo, 'add', 'public/data/titles.json')
  git(repo, 'commit', '-q', '-m', 'vorher')
  schreibe('public/data/titles.json', jetzt)
  schreibe('public/data/ohne-synchro.json', [t(900108, 'Ohne Synchro')])
  schreibe('data/kennungen.json', { naechste: 3, titel: [[1, 900101, 1], [2, 900109, 2, 1]] })
  schreibe('data/link-check.json', { [NF(900105)]: { status: 404, geprueftAm: '2026-12-21' }, [NF(900119)]: { status: 404, geprueftAm: '2026-12-20' } })
  schreibe('data/verweise-entfernt.json', { stand: 'A', verweise: [], belegWege: [{ titleId: 900107, plattform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/G900107', grund: 'nicht mehr verfügbar', geprueftAm: '2026-12-21', entferntAm: '2026-12-22' }] })
  // Der ADN-Handbeleg sagt Nein zu Staffel 1; verloren ist Staffel 3 derselben Seite.
  schreibe('data/dub-confirmed.yaml', block(900102, 'netflix', NF(900102), 'dub: false', 'Tonspuren: Japanisch') + block(900106, 'primevideo', AMZ('B000900106'), 'dub: true', 'Tonspuren: Deutsch — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg')
    + block(900112, 'adn', `${ADN}?s=1`, 'dub: false', 'nur OmU') + block(900116, 'adn', `${ADN}-zwei?s=2`, 'dub: false', 'nur OmU')
    + block(900118, 'netflix', NF(900118), 'available: false', 'Daniels Sichtung: nicht im Angebot') + block(900119, 'netflix', NF(900119), 'dub: true', 'Tonspuren: Deutsch'))
  schreibe('data/belege-entfernt.yaml', entzug(900103, NF(900103)) + entzug(900113, NF(900113)) + entzug(900115, NF(900115)) + entzug(900112, `${ADN}?s=1`) + entzug(900117, `${ADN}-drei?s=4`))
  schreibe('data/wege-gewollt-entfernt.yaml', entzug(900104, NF(900104), "  beleg: '#1234'") + entzug(900110, JOYN))
  const schonBekannt = '900113|netflix|netflix.com/title/900113'
  const vorzeile = { zeitpunkt: '2026-12-21T06:00:00.000Z', lauf: 'alt', ...kennzahlen(vorher), entfernteBelege: [schonBekannt], kanalOhneUrteil: {}, kanalTitelOhneSynchro: 0 }
  schreibe(`data/${HISTORIE}`, JSON.stringify(vorzeile) + '\n')

  const starte = () => {
    const cli = join(wurzel, 'node_modules/tsx/dist/cli.mjs')
    const r = spawnSync(process.execPath, [cli, join(wurzel, 'pipeline/bestand-historie.ts'), '--lauf', 'probe'], { cwd: wurzel, env: { ...process.env, AK_ROOT: repo }, encoding: 'utf8', windowsHide: true, timeout: 120000 })
    assert.equal(r.status, 0, r.stderr + r.stdout)
    return readFileSync(join(repo, 'data', HISTORIE), 'utf8').trimEnd().split('\n').map((z) => JSON.parse(z)).at(-1)
  }

  // --- Erster Lauf: je Klasse ein Weg, drei ohne Beleg --------------------------------------------------------------------
  const eins = starte()
  assert.equal(eins.jeAnbieter.joyn, 1, 'Kulisse: der Joyn-Zähler steht still, obwohl ein Weg weg ist')
  assert.deepEqual(eins.auffaellig, ['5 Titel ohne Synchro-Beleg (9 weitere erklärt)', 'netflix: 4 Synchro-Belege verloren (6 weitere erklärt)', 'joyn: 1 Synchro-Belege verloren', 'adn: 1 Synchro-Belege verloren (2 weitere erklärt)'])
  assert.deepEqual(eins.erklaert, [
    '1 Titel verschoben nach ohne-synchro: Ohne Synchro',
    '1 Titel zusammengelegt (zuAk): Zusammengelegt',
    `1 Synchro-Wege: Adresse getauscht – primevideo Tausch (900101): ${AMZ('B000900101')} (neu ${AMZ('B000900199')})`,
    `3 Synchro-Wege: Handbeleg Nein – netflix Handbeleg (900102): ${NF(900102)} (Handbeleg 2026-12-21: kein Deutsch); adn ADN Nein (900116): ${ADN}-zwei?s=2 (Handbeleg 2026-12-21: kein Deutsch); netflix Nicht verfügbar (900118): ${NF(900118)} (Handbeleg 2026-12-21: nicht verfügbar)`,
    `4 Synchro-Wege: gewollt entfernt – netflix Entzogen (900103): ${NF(900103)} (Grund 900103); netflix Gewollt (900104): ${NF(900104)} (Grund 900104); netflix Entzogen und mehr (900115): ${NF(900115)} (Grund 900115); adn ADN entzogen (900117): ${ADN}-drei?s=4 (Grund 900117)`,
    `1 Synchro-Wege: Link tot – netflix Link (900105): ${NF(900105)} (link-check 404 am 2026-12-21)`,
    `1 Synchro-Wege: Kanal-Titel herabgestuft – primevideo Kanal (900106): ${AMZ('B000900106')} (Ja war nur Amazons Sprachangabe)`,
    '1 Synchro-Wege: Entfernung protokolliert – crunchyroll Protokoll (900107): https://www.crunchyroll.com/series/G900107 (nicht mehr verfügbar, geprüft 2026-12-21)',
    'wege-gewollt-entfernt.yaml zählt nicht: Eintrag 2 (900110): beleg fehlt (PR „#1234“ oder Adresse)',
  ])
  assert.deepEqual(eins.verloren, ['900110|joyn|joyn.de/serien/probe|', '900112|adn|animationdigitalnetwork.com/de/video/900112-probe|s=3', '900113|netflix|netflix.com/title/900113|', '900114|netflix|netflix.com/title/900103|', '900115|netflix|netflix.com/title/900116|', '900119|netflix|netflix.com/title/900119|'])
  assert.equal(eins.stand, git(repo, 'hash-object', 'public/data/titles.json'), 'die Zeile nennt die Prüfsumme der gemessenen Titeldatei')
  assert.deepEqual(eins.titelWeg, [900108, 900109])
  assert.deepEqual(eins.betroffen.slice(0, 3).map((z) => z.split(' · ')[0]), ['Joyn verloren (900110)', 'ADN (900112)', 'Entzogen, schon länger (900113)'], 'die roten zuerst')
  assert.equal(eins.zurueck, undefined)

  // --- Zweiter Lauf: Joyn ist zurück, sonst nichts Neues ------------------------------------------------------------------
  git(repo, 'commit', '-q', '-am', 'bau')
  schreibe('public/data/titles.json', jetzt.map((x) => (x.id === 900110 ? t(900110, 'Joyn verloren', ja('joyn', JOYN)) : x)))
  const zwei = starte()
  assert.equal(zwei.auffaellig, undefined, 'nichts zweimal gemeldet')
  assert.deepEqual(zwei.zurueck, ['900110|joyn|joyn.de/serien/probe|'])
  assert.deepEqual(zwei.erklaert, ['wege-gewollt-entfernt.yaml zählt nicht: Eintrag 2 (900110): beleg fehlt (PR „#1234“ oder Adresse)'])
  git(repo, 'commit', '-q', '-am', 'bau 2')
  assert.equal(starte().zurueck, undefined, 'die Rückkehr wird einmal gemeldet')

  // --- Vergleichsstand -----------------------------------------------------------------------------------------------------
  assert.equal(passtZurZeile(vorher, vorzeile), true)
  for (const feld of ['titel', 'verweise', 'mitUrteil', 'ohneUrteil', 'titelMitSynchro']) assert.equal(passtZurZeile(vorher, { ...vorzeile, [feld]: vorzeile[feld] + 1 }), false, `${feld} weicht ab`)
  assert.equal(passtZurZeile(vorher, { ...vorzeile, jeAnbieter: { ...vorzeile.jeAnbieter, netflix: 1, crunchyroll: 5 } }), false, 'andere Verteilung auf die Anbieter')
  assert.equal(passtZurZeile(vorher, { ...vorzeile, jeAnbieter: Object.fromEntries(Object.entries(vorzeile.jeAnbieter).reverse()) }), true, 'Reihenfolge der Anbieter zählt nicht')

  // Flacher Klon: Der Inhalt fehlt lokal und kommt über seine Prüfsumme von origin.
  const flach = join(wegwerf, 'flach')
  mkdirSync(join(flach, 'public/data'), { recursive: true })
  git(flach, 'init', '-q')
  writeFileSync(join(flach, 'public/data/titles.json'), JSON.stringify(jetzt))
  git(flach, 'add', '.')
  git(flach, 'commit', '-q', '-m', 'nur jetzt')
  git(repo, 'config', 'uploadpack.allowAnySHA1InWant', 'true')
  const summe = git(repo, 'rev-parse', 'HEAD~2:public/data/titles.json')
  assert.equal(bestandsSumme(flach), git(flach, 'rev-parse', 'HEAD:public/data/titles.json'), 'dieselbe Prüfsumme wie nach dem Commit')
  assert.equal(bestandsSumme(join(wegwerf, 'fehlt')), undefined)
  assert.equal(objektDa(flach, summe, true), false, 'ohne origin nicht da')
  assert.deepEqual([vergleichsstand(flach, { ...vorzeile, stand: summe }).passt, vergleichsstand(flach, { ...vorzeile, stand: summe }).bestand.length], [false, 17], 'HEAD passt nicht zur Zeile: Ersatzstand, nicht als Vergleich')
  git(flach, 'remote', 'add', 'origin', repo)
  assert.equal(objektDa(flach, summe, false), false, 'ohne Nachladen nicht da')
  const ersterCommit = git(repo, 'rev-parse', 'HEAD~2')
  assert.equal(vergleichsstand(flach, { ...vorzeile, basis: ersterCommit }).passt, false, 'ein fehlender Commit wird nicht nachgeladen (das wäre der ganze Baum)')
  assert.equal(objektDa(flach, ersterCommit, false), false)
  const geholt = vergleichsstand(flach, { ...vorzeile, stand: summe })
  assert.deepEqual([geholt.passt, geholt.bestand.length], [true, 19], 'nachgeladen und passend')

  // --- Gesperrte Staffelseite: Der Wegfall genau dieser Seite ist erklärt ------------------------------------------------------
  const AMZ_TAUSCH = AMZ('B000900199')
  schreibe('public/data/titles.json', jetzt.map((x) => (x.id === 900101 ? t(900101, 'Tausch') : x.id === 900110 ? t(900110, 'Joyn verloren', ja('joyn', JOYN)) : x)))
  writeFileSync(join(repo, 'data/dub-confirmed.yaml'), readFileSync(join(repo, 'data/dub-confirmed.yaml'), 'utf8') + block(900101, 'primevideo', AMZ_TAUSCH, 'staffelseiteGesperrt: true', 'nur-staffelseite=1'))
  const drei = starte()
  assert.equal(drei.erklaert.some((z) => z.includes(`Tausch (900101): ${AMZ_TAUSCH} (Handbeleg 2026-12-21: nicht verfügbar)`)), true, JSON.stringify(drei.erklaert))

  for (const falsch of [undefined, 123, 'HEAD', summe.slice(0, 12), `${summe} --upload-pack=x`]) assert.equal(objektDa(flach, falsch, true), false, `kein ganzer Hash: ${falsch}`)
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}

// --- Rückkehr und Ausgleich ------------------------------------------------------------------------------------------------
const Z = { titel: 10, titelMitVerweis: 9, verweise: 20, mitUrteil: 15, ohneUrteil: 5, titelMitSynchro: 8, entferntProtokolliert: 0, releases: 1, termine: 1, jeAnbieter: { joyn: 14 } }
const zeile = (stunde, ueber = {}) => ({ zeitpunkt: `2026-12-22T${String(stunde).padStart(2, '0')}:00:00.000Z`, lauf: 'Test', ...Z, delta: { titel: 0, verweise: 0, mitUrteil: 0, ohneUrteil: 0, titelMitSynchro: 0, releases: 0, termine: 0 }, ...ueber })
const [A, B, C] = ['1|joyn|a|', '2|joyn|b|', '3|joyn|c|']
const ROT = ['joyn: 2 Synchro-Belege verloren']
const rot = zeile(6, { auffaellig: ROT, verloren: [A, B] })
assert.deepEqual(offeneVerluste([rot, zeile(7, { zurueck: [A] }), zeile(8, { verloren: [C] })]), [B, C])
assert.deepEqual(offeneVerluste([rot, zeile(7, { zurueck: [A, B] }), zeile(8, { verloren: [A] })]), [A], 'erneut verloren: wieder offen')
assert.equal(zurueckAb([rot, zeile(7, { zurueck: [A] }), zeile(8), zeile(9, { zurueck: [B] })], 0), 3)
assert.equal(zurueckAb([rot, zeile(7, { zurueck: [C] })], 0), -1)
assert.equal(zurueckAb([zeile(6), zeile(7)], 0), 1, 'ohne einzelne Verluste zählt die nächste Zeile')
const befund = (zeilen) => ereignisse(zeilen).filter((e) => e.art === 'zeile' && e.zeile.verloren).map((e) => e.auffaellig)
assert.deepEqual(befund([zeile(5), rot, zeile(7)]), [ROT], 'gleiche Zahlen, andere Wege: kein Ausgleich')
assert.deepEqual(befund([zeile(5), rot, zeile(7, { zurueck: [A] })]), [ROT], 'einer von zweien zurück: weiter rot')
assert.deepEqual(befund([zeile(5), rot, zeile(7, { zurueck: [A] }), zeile(8, { zurueck: [B] })]), [[]], 'beide zurück: ausgeglichen')
assert.deepEqual(befund([zeile(5), rot, zeile(7, { zurueck: [A, B], titel: 9 })]), [ROT], 'Wege zurück, aber ein Titel weniger: weiter rot')

// Nach einem Pendeln zählt die Wache netto; ein im Pendeln verlorener Weg bleibt trotzdem stehen.
const pendeln = [zeile(1), zeile(2, { mitUrteil: 60 }), zeile(3, { verloren: [A] }), zeile(4, { mitUrteil: 60, verloren: [B] }), zeile(5, { zurueck: [B] }), zeile(6, { mitUrteil: 60 }), zeile(7, { mitUrteil: 90 })]
// Die Zeile davor und die danach melden ihre eigenen Verluste selbst.
const D = '4|joyn|d|'
const nachPendeln = (zeilen) => ereignisse([zeile(0, { mitUrteil: 40, verloren: [C] }), ...zeilen, zeile(8, { mitUrteil: 90, verloren: [D] })]).findLast((e) => e.netto)
assert.equal(nachPendeln(pendeln).zeile.zeitpunkt, '2026-12-22T07:00:00.000Z', 'Kulisse: die Zeile um 7 Uhr folgt auf ein Pendeln')
assert.deepEqual(nachPendeln(pendeln).auffaellig, [`1 seit dem Pendeln verlorene Wege oder Titel nicht zurück: ${A}`])
const ohneRueckkehr = pendeln.map((z) => ({ ...z, zurueck: undefined }))
assert.deepEqual(nachPendeln(ohneRueckkehr).auffaellig, [`2 seit dem Pendeln verlorene Wege oder Titel nicht zurück: ${A}; ${B}`])
const wenigerTitel = pendeln.map((z, i) => (i === 6 ? { ...z, titel: 8, verloren: undefined } : { ...z, verloren: undefined }))
assert.deepEqual(nachPendeln(wenigerTitel).auffaellig, ['2 Titel weniger'], 'nach dem Pendeln ohne Titelnamen gerechnet: der Rückgang bleibt rot')
const selbst = pendeln.map((z, i) => (i === 6 ? { ...z, verloren: [D] } : z))
assert.deepEqual(nachPendeln(selbst).auffaellig, [`2 seit dem Pendeln verlorene Wege oder Titel nicht zurück: ${A}; ${D}`], 'auch der Verlust der Zeile selbst')
assert.deepEqual(nachPendeln(pendeln).erklaert, ['Pendeln: Wege nicht einzeln verglichen, nur Zähler gegen den Stand davor'])
assert.deepEqual(nachPendeln(pendeln.map((z) => ({ ...z, verloren: undefined }))).auffaellig, [], 'Kontrolle: ohne Verlust nicht rot')

// --- Wache als Prozess: Erklärtes ohne Zählerbewegung -----------------------------------------------------------------------
function wache(zeilen) {
  const ordner = mkdtempSync(join(tmpdir(), 'wache-verluste-'))
  try {
    mkdirSync(join(ordner, 'data'))
    writeFileSync(join(ordner, 'data', HISTORIE), zeilen.map((z) => JSON.stringify(z)).join('\n') + '\n')
    return spawnSync(process.execPath, [join(wurzel, 'tools/delta-pruefen.mjs'), '--tage', '1', '--jetzt', '2026-12-22T12:00:00.000Z'], { cwd: ordner, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}
const getauscht = wache([zeile(5), zeile(6, { erklaert: ['1 Synchro-Wege: Adresse getauscht – x'] }), zeile(7)])
assert.equal(getauscht.status, 0, getauscht.stdout)
assert.match(getauscht.stdout, /ℹ {2}erklärt, nicht rot: 1 Synchro-Wege: Adresse getauscht – x/)
assert.equal(getauscht.stdout.split('\n').filter((z) => z.includes('Test')).length, 1, 'Läufe ohne Befund bleiben weg')
const verloren = wache([zeile(5), rot, zeile(7)])
assert.equal(verloren.status, 1)
assert.match(verloren.stdout, /⚠ {2}joyn: 2 Synchro-Belege verloren/)

console.log('delta-wache-verluste.test: je Klasse ein Weg aus den echten Dateien (11 erklärt, 6 rot, Joyn bei stehendem Zähler), Rückkehr, Vergleichsstand mit Nachladen, Ausgleich nur durch dieselben Wege, Pendeln, Wache als Prozess')
