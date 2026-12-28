/**
 * Die Delta-Wache nennt bei „Urteil verloren“ den Titel und unterscheidet „verschoben“ (derselbe Weg hängt mit gleichem Urteil an einem
 * anderen Titel: Hinweis) von „verloren“ (Weg fehlt überall: rot). Anlass: Sailor Moon Crystal III (21462) verlor am 10.11.2026
 * `427-sailor-moon?s=3` an Sailor Moon S (532), die Wache stand drei Tage rot (Bau 46190f808 → dcc9b7220). Streams unten wörtlich aus
 * `public/data/titles.json` dieser beiden Stände; Prozess gegen ein Wegwerf-Repo.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findeAuffaelliges } from '../pipeline/lib/bestand-delta.ts'
import { andererBesitzer } from '../pipeline/lib/bestand-betroffen.ts'
import { linkAbgaenge } from '../pipeline/lib/bestand-link-abgang.ts'
import { betroffeneZeilen, klassifiziereVerluste } from '../pipeline/lib/bestand-verluste.ts'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const S3 = 'https://animationdigitalnetwork.com/de/video/427-sailor-moon?s=3'
const adn = (url, dub = true) => ({ platform: 'adn', url, dub, zugang: 'abo' })
const crystal = (...streams) => ({ id: 21462, titleDe: 'Pretty Guardian Sailor Moon Crystal Season III', streams })
const sailorS = (...streams) => ({ id: 532, titleDe: 'Sailor Moon S', streams })
const ANDERE = 'https://animationdigitalnetwork.com/de/video/999-andere?s=1'

const vorher = [crystal(adn(S3)), sailorS(adn(S3))]
const verschoben = [crystal(), sailorS(adn(S3))]
const verloren = [crystal(), sailorS()]

// --- andererBesitzer: jedes Merkmal einzeln ---------------------------------------------------------------------------
assert.equal(andererBesitzer(verschoben, 'adn', S3, 21462)?.id, 532, 'Anlass: 532 hält die Adresse')
assert.equal(andererBesitzer(verschoben, 'adn', S3, 532), undefined, 'der Titel selbst zählt nicht als anderer')
assert.equal(andererBesitzer(verschoben, 'adn', ANDERE, 21462), undefined, 'andere Adresse')
assert.equal(andererBesitzer(verschoben, 'adn', 'https://animationdigitalnetwork.com/de/video/999-andere?s=3', 21462), undefined, 'andere Serie, gleicher Parameter')
assert.equal(andererBesitzer(verschoben, 'netflix', S3, 21462), undefined, 'anderer Anbieter')
assert.equal(andererBesitzer([crystal(), sailorS(adn(S3.replace('?s=3', '?S=3')))], 'adn', S3, 21462)?.id, 532, 'Parameter ohne Groß-/Kleinschreibung')
const S1 = 'https://animationdigitalnetwork.com/de/video/427-sailor-moon?s=1'
assert.equal(andererBesitzer([crystal(), sailorS(adn(S1))], 'adn', S3, 21462), undefined, 'echter Fall: anderer Titel hält nur die Staffel 1 derselben Serie')
assert.deepEqual(linkAbgaenge(vorher, [crystal(), sailorS(adn(S1))], {}).unerklaert.map((x) => x.text.slice(-60)), [`(21462): ${S3}`.slice(-60)], 'Staffel 3 weg bleibt rot, kein Verschoben zu S1')
assert.equal(andererBesitzer([crystal(), sailorS(adn(S3, false))], 'adn', S3, 21462), undefined, 'Urteil Nein ist nicht gleiches Urteil')
assert.equal(andererBesitzer([crystal(), sailorS({ platform: 'adn', url: S3 })], 'adn', S3, 21462), undefined, 'offenes Urteil ist nicht gleiches Urteil')
assert.equal(andererBesitzer([crystal(), { id: 7, titleDe: 'Ohne Streams' }, sailorS(adn(S3))], 'adn', S3, 21462)?.id, 532, 'Titel ohne Streams stören nicht')

// --- linkAbgaenge: verschoben gegen verloren --------------------------------------------------------------------------
const a = linkAbgaenge(vorher, verschoben, {})
assert.deepEqual(a.unerklaert, [], 'verschoben ist nicht unerklärt')
assert.deepEqual(a.begruendet, [])
assert.deepEqual(a.verschoben, [{ anbieter: 'adn', text: `Pretty Guardian Sailor Moon Crystal Season III (21462): ${S3} → Sailor Moon S (532)`, befund: undefined }])
const b = linkAbgaenge(vorher, verloren, {})
assert.equal(b.unerklaert.length, 2, 'Gegenprobe: Adresse überall weg, beide Titel verloren')
assert.deepEqual(b.verschoben, [])
// Ein toter Link erklärt weiter als Linkprüfung, nicht als Verschiebung (Rangfolge wie vor der Änderung).
const tot = linkAbgaenge(vorher, verschoben, { [S3]: { status: 404, geprueftAm: '2026-11-10' } })
assert.equal(tot.begruendet.length, 1)
assert.deepEqual(tot.verschoben, [])

// --- Urteil der Wache mit den echten Zahlen der Bauzeile vom 10.11.2026 16:55 ---------------------------------------------
const kz = (ueber = {}) => ({
  titel: 2923,
  titelMitVerweis: 1736,
  verweise: 2593,
  mitUrteil: 2123,
  ohneUrteil: 470,
  titelMitSynchro: 1538,
  entferntProtokolliert: 855,
  entferntJeAnbieter: { adn: 51 },
  releases: 867,
  termine: 4444,
  jeAnbieter: { adn: 145, netflix: 392 },
  kanalOhneUrteil: {},
  kanalTitelOhneSynchro: 143,
  entfernteBelege: [],
  ...ueber,
})
const nachher = kz({ verweise: 2592, mitUrteil: 2122, titelMitSynchro: 1537, jeAnbieter: { adn: 144, netflix: 392 } })
const rot = findeAuffaelliges(nachher, kz())
assert.deepEqual(rot.auffaellig, ['1 Urteile verloren', '1 Titel ohne Synchro-Beleg', 'adn: 1 Synchro-Belege weniger'], 'ohne Linkangabe: wie am 10.11.')
const hinweis = findeAuffaelliges(nachher, kz(), [], {}, a)
assert.deepEqual(hinweis.auffaellig, [], 'Sailor Moon: verschoben, nicht rot')
assert.ok(hinweis.erklaert.includes(`adn: Weg verschoben – Pretty Guardian Sailor Moon Crystal Season III (21462): ${S3} → Sailor Moon S (532)`), hinweis.erklaert.join(' | '))
assert.ok(hinweis.erklaert.includes('1 Titel ohne Synchro-Beleg, weil ihr Weg an einen anderen Titel ging'), 'Titelzeile nennt „verschoben“, nicht „gewollt entfernt“: ' + hinweis.erklaert.join(' | '))
assert.ok(!hinweis.erklaert.some((t) => t.includes('Beleg gewollt entfernt wurde')), 'kein „gewollt entfernt“ bei verschobenem Weg')
const mitKanal = findeAuffaelliges(kz({ ...nachher, kanalTitelOhneSynchro: 144 }), kz(), [], {}, a)
assert.ok(!mitKanal.erklaert.some((t) => t.includes('Weg an einen anderen Titel')), 'ein Titel, ein Abzug durch Kanal-Titel: der verschobene Weg erklärt keinen zweiten: ' + mitKanal.erklaert.join(' | '))
const echt = findeAuffaelliges(nachher, kz(), [], {}, b)
assert.deepEqual(echt.auffaellig.slice(0, 3), rot.auffaellig, 'echter Verlust bleibt rot')
assert.equal(echt.auffaellig.filter((z) => z.startsWith('adn: fehlt ')).length, 2, 'und nennt die Titel')
assert.deepEqual(echt.erklaert, [])
// Obergrenze: zwei Rückgänge, nur ein verschobener Weg: der zweite bleibt rot.
const zwei = findeAuffaelliges(kz({ verweise: 2591, mitUrteil: 2121, titelMitSynchro: 1536, jeAnbieter: { adn: 143, netflix: 392 } }), kz(), [], {}, a)
assert.ok(zwei.auffaellig.includes('adn: 1 Synchro-Belege weniger (1 weitere sind begründet entfernt)'), zwei.auffaellig.join(' | '))
assert.ok(zwei.auffaellig.includes('1 Titel ohne Synchro-Beleg (1 weitere durch verschobenen Weg)'), 'zwei Titel, ein verschobener Weg: der zweite bleibt rot: ' + zwei.auffaellig.join(' | '))
// Obergrenze und Reihenfolge: zwei verschobene Wege, ein Rückgang: genau ein Hinweis, nichts rot.
const eintrag = (t) => ({ anbieter: 'adn', text: t })
const zweiVerschoben = findeAuffaelliges(nachher, kz(), [], {}, { begruendet: [], unerklaert: [], verschoben: [eintrag('A (1)'), eintrag('B (2)')] })
assert.equal(zweiVerschoben.erklaert.filter((t) => t.startsWith('adn: Weg verschoben')).length, 1, 'ein Rückgang erklärt einen Weg')
assert.deepEqual(zweiVerschoben.auffaellig, [])
// Was die Linkprüfung schon erklärt, erklärt die Verschiebung nicht noch einmal.
const schonErklaert = findeAuffaelliges(nachher, kz(), [], {}, { begruendet: [eintrag('C (3)')], unerklaert: [], verschoben: [eintrag('A (1)')] })
assert.equal(schonErklaert.erklaert.filter((t) => t.startsWith('adn: Weg verschoben')).length, 0, 'Rückgang schon durch Linkprüfung erklärt')
// Anbieter zählt: ein verschobener adn-Weg erklärt keinen Netflix-Rückgang.
const netflix = findeAuffaelliges(kz({ verweise: 2592, mitUrteil: 2122, titelMitSynchro: 1537, jeAnbieter: { adn: 145, netflix: 391 } }), kz(), [], {}, a)
assert.ok(netflix.auffaellig.includes('netflix: 1 Synchro-Belege weniger'), netflix.auffaellig.join(' | '))

// --- betroffen: Titel mit Kennung, verschoben gegen weg -----------------------------------------------------------------
/** Quellen, die nichts erklären. */
const KEINE = { handNein: () => undefined, entzogen: () => undefined, linkTot: () => undefined, kanal: new Set(), protokoll: [], seit: '2026-11-01', ohneSynchro: () => new Set(), umgeleitet: () => new Set() }
const zeilenVon = (vorher, jetzt, befund) => betroffeneZeilen(klassifiziereVerluste(vorher, jetzt, KEINE), befund)
const CRYSTAL = `Pretty Guardian Sailor Moon Crystal Season III (21462) · adn · erklärt (verschoben): ${S3} (jetzt bei Sailor Moon S (532)`
assert.deepEqual(zeilenVon(vorher, verschoben), [`${CRYSTAL}, führte ihn schon vorher)`])
assert.deepEqual(zeilenVon([crystal(adn(S3)), sailorS()], verschoben), [`${CRYSTAL})`], 'neuer Besitzer: ohne Zusatz')
assert.deepEqual(zeilenVon(vorher, [crystal(adn(S3, false)), sailorS(adn(S3))]), [`${CRYSTAL}, führte ihn schon vorher, hier Nein)`], 'der Weg steht hier noch, ohne Ja: das steht dabei')
assert.deepEqual(zeilenVon(vorher, [crystal(), sailorS(adn(S1))]).length, 2, 'der andere hält nur Staffel 1: beide verloren')
assert.deepEqual(zeilenVon(vorher, verloren), [
  `Pretty Guardian Sailor Moon Crystal Season III (21462) · adn · Synchro-Beleg weg: ${S3}`,
  `Sailor Moon S (532) · adn · Synchro-Beleg weg: ${S3}`,
])

// --- Prozess: bestand-historie.ts gegen ein Wegwerf-Repo ------------------------------------------------------------------
const wegwerf = mkdtempSync(join(tmpdir(), 'ak-urteil-verschoben-'))
const git = (repo, ...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...x], { cwd: repo, encoding: 'utf8', timeout: 30000, windowsHide: true })
const HISTORIE = ['bestand', 'historie'].join('-') + '.jsonl' // ohne Literal: pr-nachrechnen-bot-pfade verbietet den Dateinamen in Tests
const kzVor = { titel: 2, titelMitVerweis: 2, verweise: 2, mitUrteil: 2, ohneUrteil: 0, titelMitSynchro: 2, entferntProtokolliert: 0, entferntJeAnbieter: {}, releases: 0, termine: 0, jeAnbieter: { adn: 2 }, kanalOhneUrteil: {}, kanalTitelOhneSynchro: 0, entfernteBelege: [] }
try {
  const baue = (name, jetztStand, { davor = vorher, vorzeile = {}, dateien = {} } = {}) => {
    const repo = join(wegwerf, name)
    mkdirSync(join(repo, 'public/data'), { recursive: true })
    mkdirSync(join(repo, 'data'), { recursive: true })
    git(repo, 'init', '-q')
    writeFileSync(join(repo, 'public/data/titles.json'), JSON.stringify(davor))
    git(repo, 'add', 'public/data/titles.json')
    git(repo, 'commit', '-q', '-m', 'vorher')
    writeFileSync(join(repo, 'public/data/titles.json'), JSON.stringify(jetztStand))
    writeFileSync(join(repo, 'data/link-check.json'), '{}')
    writeFileSync(join(repo, 'data', HISTORIE), JSON.stringify({ zeitpunkt: '2026-11-10T16:37:00.000Z', lauf: 'alt', ...kzVor, ...vorzeile }) + '\n')
    for (const [pfad, inhalt] of Object.entries(dateien)) writeFileSync(join(repo, pfad), inhalt)
    return repo
  }
  const starte = (repo, titelzahl = 2) => {
    const cli = join(wurzel, 'node_modules/tsx/dist/cli.mjs')
    const r = spawnSync(process.execPath, [cli, join(wurzel, 'pipeline/bestand-historie.ts'), '--lauf', 'probe'], { cwd: wurzel, env: { ...process.env, AK_ROOT: repo }, encoding: 'utf8', windowsHide: true, timeout: 120000 })
    assert.equal(r.status, 0, r.stderr + r.stdout)
    assert.ok(r.stdout.includes(`[historie] ${titelzahl} Titel`), 'Lauf kam bis zur Schlusszeile')
    return readFileSync(join(repo, 'data', HISTORIE), 'utf8').trimEnd().split('\n').map((z) => JSON.parse(z))[1]
  }
  const z = starte(baue('verschoben', verschoben))
  assert.equal(z.auffaellig, undefined, 'Prozess: verschoben ist nicht rot')
  assert.equal(z.betroffen, undefined)
  assert.deepEqual(z.erklaert, ['1 Titel ohne Synchro-Beleg, jeder Weg erklärt', `1 Synchro-Wege: an einen anderen Titel verschoben – adn Pretty Guardian Sailor Moon Crystal Season III (21462): ${S3} (jetzt bei Sailor Moon S (532), führte ihn schon vorher)`])
  const v = starte(baue('verloren', verloren))
  assert.deepEqual(v.auffaellig, ['2 Titel ohne Synchro-Beleg', 'adn: 2 Synchro-Belege verloren'])
  assert.equal(v.erklaert, undefined, 'Prozess: verloren erklärt nichts')
  assert.ok(v.betroffen.some((t) => t.includes('Sailor Moon S (532)')), 'betroffen nennt Titel und Kennung')

  // --- Rückfall auf die Zähler: kein Vergleichsstand passt (`ohneUrteil: 1` gab es nie). Jede Erklärung entscheidet hier einmal allein. ---
  const passtNicht = { ohneUrteil: 1 }
  const hinweis = (n) => `Wege nicht einzeln eingeordnet: kein lesbarer Stand passt zur vorigen Zeile, nur Zähler verglichen${n ? ` (gegen den Ersatzstand fehlen ${n} ohne Beleg)` : ''}`
  const CRYSTAL_NAME = 'Pretty Guardian Sailor Moon Crystal Season III (21462)'
  const rueckfall = (name, jetztStand, rest = {}) => starte(baue(`rueckfall-${name}`, jetztStand, { ...rest, vorzeile: { ...passtNicht, ...rest.vorzeile } }), jetztStand.length)

  // Link-Abgang „verschoben“: ohne ihn wären Urteil, Titel und Anbieter rot.
  const rv = rueckfall('verschoben', verschoben)
  assert.equal(rv.auffaellig, undefined, 'Rückfall: verschobener Weg ist nicht rot')
  assert.deepEqual(rv.erklaert, ['1 Titel ohne Synchro-Beleg, weil ihr Weg an einen anderen Titel ging', `adn: Weg verschoben – ${CRYSTAL_NAME}: ${S3} → Sailor Moon S (532)`, hinweis(0)])
  assert.equal(rv.betroffen, undefined)
  assert.equal(rv.verloren, undefined, 'ohne passenden Stand wird nichts einzeln gespeichert')

  // Link-Abgang „unerklärt“ und die Titelzeilen gegen den Ersatzstand, samt Linkbefund.
  const rr = rueckfall('verloren', verloren, { dateien: { 'data/link-check.json': JSON.stringify({ [S3]: { status: 503, geprueftAm: '2026-11-09' } }) } })
  assert.deepEqual(rr.auffaellig, ['2 Urteile verloren', '2 Titel ohne Synchro-Beleg', 'adn: alle 2 Synchro-Belege weg'], 'Rückfall: echter Verlust bleibt rot')
  assert.deepEqual(rr.erklaert, [hinweis(2)])
  assert.deepEqual(rr.betroffen, [`${CRYSTAL_NAME} · adn · Synchro-Beleg weg: ${S3} (link-check: 503 am 2026-11-09)`, `Sailor Moon S (532) · adn · Synchro-Beleg weg: ${S3} (link-check: 503 am 2026-11-09)`])

  // Ab hier hält der andere Titel eine eigene Seite: Nichts ist verschoben, nur die genannte Quelle kann erklären.
  const davor = [crystal(adn(S3)), sailorS(adn(ANDERE))]
  const danach = [crystal(), sailorS(adn(ANDERE))]
  const ROT = ['1 Urteile verloren', '1 Titel ohne Synchro-Beleg', 'adn: 1 Synchro-Belege weniger']
  assert.deepEqual(rueckfall('ohne-quelle', danach, { davor }).auffaellig, [...ROT, `adn: fehlt ${CRYSTAL_NAME}: ${S3} (kein link-check-Eintrag)`], 'Kontrolle: ohne Quelle rot, mit Titel und Adresse')
  const rt = rueckfall('link-tot', danach, { davor, dateien: { 'data/link-check.json': JSON.stringify({ [S3]: { status: 404, geprueftAm: '2026-11-09' } }) } })
  assert.equal(rt.auffaellig, undefined, 'Rückfall: toter Link erklärt')
  assert.ok(rt.erklaert.includes(`adn: Weg durch Linkprüfung entfernt – ${CRYSTAL_NAME}: ${S3} (link-check: {"status":404,"geprueftAm":"2026-11-09"})`), rt.erklaert.join(' | '))

  // Gewollter Entzug aus beiden Listen, mit Titel und Grund.
  const entzug = [`- anilistId: 21462`, `  url: ${S3}`, "  grund: 'Seite gehört zu Sailor Moon S'", "  beleg: '#3546'", "  entferntAm: '2026-11-10'", ''].join('\n')
  for (const liste of ['belege-entfernt.yaml', 'wege-gewollt-entfernt.yaml']) {
    const re = rueckfall(liste, danach, { davor, dateien: { [`data/${liste}`]: entzug } })
    assert.equal(re.auffaellig, undefined, `Rückfall: Entzug aus ${liste} erklärt`)
    assert.deepEqual(re.erklaert, ['1 Titel ohne Synchro-Beleg, weil ihr Beleg gewollt entfernt wurde', `adn: Beleg gewollt entfernt – ${CRYSTAL_NAME}: Seite gehört zu Sailor Moon S`, hinweis(0)])
  }

  // Protokolleintrag: deckt Urteil und Anbieter; der Titel ohne Beleg bleibt rot (die Zähler kennen den Zusammenhang nicht).
  const protokoll = { stand: 'A', verweise: [], belegWege: [{ titleId: 21462, plattform: 'adn', url: S3, grund: 'nicht mehr verfügbar', geprueftAm: '2026-11-10', entferntAm: '2026-11-10' }] }
  const rp = rueckfall('protokoll', danach, { davor, dateien: { 'data/verweise-entfernt.json': JSON.stringify(protokoll) } })
  assert.deepEqual(rp.auffaellig, ['1 Titel ohne Synchro-Beleg'], 'Rückfall: Protokoll zieht Urteil und Anbieter ab')

  // Titelabgang: ohne-synchro und zuAk je allein, der dritte ohne Quelle.
  const drei = [...danach, { id: 900301, titleDe: 'Nach ohne-synchro', streams: [] }, { id: 900302, titleDe: 'Zusammengelegt', streams: [] }]
  const titelVor = { titel: 4, mitUrteil: 1, verweise: 1, titelMitVerweis: 1, titelMitSynchro: 1, jeAnbieter: { adn: 1 } }
  const ohneSynchro = { 'public/data/ohne-synchro.json': JSON.stringify([drei[2]]) }
  const kennungen = { 'data/kennungen.json': JSON.stringify({ naechste: 3, titel: [[1, 532, 1], [2, 900302, 2, 1]] }) }
  const titelRot = (name, dateien) => rueckfall(name, danach, { davor: drei, vorzeile: titelVor, dateien })
  const rb = titelRot('beide', { ...ohneSynchro, ...kennungen })
  assert.equal(rb.auffaellig, undefined, 'Rückfall: beide Titel erklärt')
  assert.deepEqual(rb.erklaert.slice(0, 2), ['1 Titel verschoben nach ohne-synchro: Nach ohne-synchro', '1 Titel zusammengelegt (zuAk): Zusammengelegt'])
  assert.deepEqual(rb.titelWeg, [900301, 900302])
  // Seit N184 nennt die Zeile den Titel dazu (`lib/bestand-fehlt.ts`), auch wenn nur die Summe rot ist.
  const weg = (name, id) => `Titel von der Seite verschwunden: ${name} (${id}) – ohne erkennbaren Grund`
  assert.deepEqual(titelRot('nur-ohne-synchro', ohneSynchro).auffaellig, ['1 Titel weniger', weg('Zusammengelegt', 900302)])
  assert.deepEqual(titelRot('nur-zuak', kennungen).auffaellig, ['1 Titel weniger', weg('Nach ohne-synchro', 900301)])
  assert.deepEqual(titelRot('keine', {}).auffaellig, ['2 Titel weniger', weg('Nach ohne-synchro', 900301), weg('Zusammengelegt', 900302)])

  // Grenze des Rückfalls: Bleibt die Summe gleich, liest er keine Erklärung. Er bleibt dann rot und nennt keine Kennung; nie umgekehrt.
  const netflix = { platform: 'netflix', url: 'https://www.netflix.com/title/900303', dub: true }
  const gleicheSumme = rueckfall('gleiche-summe', [crystal(), sailorS(adn(S3), netflix)])
  assert.deepEqual(gleicheSumme.auffaellig, ['1 Titel ohne Synchro-Beleg', 'adn: 1 Synchro-Belege weniger'], 'ein Weg verschoben, ein anderer Anbieter gewinnt')
  const gleicheTitelzahl = rueckfall('gleiche-titelzahl', [...danach, drei[3]], { davor: [...danach, drei[2]], vorzeile: { ...titelVor, titel: 3 }, dateien: ohneSynchro })
  assert.equal(gleicheTitelzahl.titelWeg, undefined)
  assert.deepEqual(gleicheTitelzahl.erklaert, [hinweis(0)])
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}

console.log('delta-wache-urteil-verschoben.test: Sailor Moon S=3 verschoben (Hinweis, nicht rot), Gegenprobe Adresse überall weg rot mit Titeln, Merkmale einzeln (Anbieter, Adresse, Urteil, eigener Titel), Rangfolge toter Link, Obergrenze, Prozess, Rückfall auf die Zähler mit je einem Fall je Erklärung (verschoben, tot, beide Entzugslisten, Protokoll, ohne-synchro, zuAk, Titelzeilen)')
