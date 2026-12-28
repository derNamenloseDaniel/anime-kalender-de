/** Test des Lighthouse-Urteils (`lighthouse-urteil.mjs`): Kennzahlen aus dem Bericht, Median, Grenzen in beide Richtungen, Ratsche samt Ausnahmeweg `LOCKERUNGEN`. */
import assert from 'node:assert/strict'
import { teilenPfad } from '../shared/teilen.ts'
import { ANSICHT_SEITEN } from '../shared/ansicht-seiten.ts'
import { GRENZEN, LOCKERUNGEN, SEITEN, SEITEN_JE_PROFIL } from './lighthouse-grenzen.mjs'
import { datenAnfragen, datenZeilen, gelockert, gemessenZeile, gemessenerLcp, groessteAnfragen, kennzahlen, kritischeKette, kurzeUrl, lcpElement, lcpPhasen, lcpUrsache, fruehAnfragen, mediane, tabelle, ursacheZeilen, verstoesse, zeitleiste, zeitleisteZeilen } from './lighthouse-urteil.mjs'

const bericht = {
  audits: { 'largest-contentful-paint': { numericValue: 923.4 }, 'cumulative-layout-shift': { numericValue: 0.00123 }, 'total-blocking-time': { numericValue: 93.2 }, 'total-byte-weight': { numericValue: 198145 } },
  categories: { performance: { score: 0.99 }, accessibility: { score: 0.96 }, 'best-practices': { score: 0.96 }, seo: { score: 1 } },
}
const k = kennzahlen(bericht)
assert.deepEqual(k, { lcp: 923, cls: 0.001, tbt: 93, bytes: 198145, performance: 99, accessibility: 96, 'best-practices': 96, seo: 100, benchmark: 0 }, 'Kennzahlen aus dem Bericht')
assert.equal(kennzahlen({ ...bericht, environment: { benchmarkIndex: 1834.6 } }).benchmark, 1835, 'Rechnergeschwindigkeit mitgeschrieben')
assert.equal(kennzahlen({ ...bericht, categories: { ...bericht.categories, seo: { score: null } } }).seo, undefined, 'Kategorie ohne Punkte bleibt leer')

assert.equal(mediane([{ ...k, lcp: 900 }, { ...k, lcp: 5000 }, { ...k, lcp: 1000 }]).lcp, 1000, 'Median, nicht Mittel: ein Ausreißer zählt nicht')

const dreiBytes = (a, b, c) => mediane([a, b, c].map((bytes) => ({ ...k, bytes }))).bytes
const bytesVerstoss = (bytes) => verstoesse('Titel', { ...k, bytes }, GRENZEN.pr.Titel).filter((v) => /bytes/.test(v))
assert.equal(dreiBytes(4698189, 4040380, 3415434), 3415434, 'Bytes: Minimum, nicht Median (PR 4317, Lauf 44590780116)')
assert.deepEqual(bytesVerstoss(dreiBytes(4698189, 4040380, 3415434)), [], 'Minimum unter 3 800 000: grün')
assert.deepEqual(bytesVerstoss(dreiBytes(4698189, 4040380, 3900000)), ['Titel: bytes 3900000 > 3800000'], 'alle drei über der Grenze: rot')

const items = [{ url: 'a', transferSize: 10 }, { url: 'b', transferSize: 300 }, { url: 'c' }, { url: 'd', transferSize: 20 }]
assert.deepEqual(groessteAnfragen({ audits: { 'network-requests': { details: { items } } } }, 2), [{ url: 'b', bytes: 300 }, { url: 'd', bytes: 20 }], 'Anfragen nach Größe, gekürzt, ohne Größe weggelassen')
assert.deepEqual(groessteAnfragen(bericht), [], 'ohne Anfrageliste: leer')

const g = { lcp: 1000, cls: 0.1, tbt: 200, bytes: 200000, performance: 95, accessibility: 96, 'best-practices': 96, seo: 100 }
assert.deepEqual(verstoesse('Kalender', k, g), [], 'auf und unter den Grenzen: grün')
assert.deepEqual(verstoesse('Kalender', { ...k, lcp: 1001 }, g), ['Kalender: lcp 1001 > 1000'], 'Obergrenze 1 ms überschritten: rot')
assert.deepEqual(verstoesse('Kalender', { ...k, performance: 94 }, g), ['Kalender: performance 94 < 95'], 'Untergrenze 1 Punkt unterschritten: rot')
assert.equal(verstoesse('Kalender', { ...k, seo: undefined }, g).length, 1, 'nicht gemessen: rot')
assert.equal(verstoesse('Kalender', k, { ...g, tbt: undefined }).length, 1, 'Grenze fehlt: rot')
assert.equal(verstoesse('Kalender', k, undefined).length, 1, 'Seite ohne Grenzen: rot')

const JETZT_FEST = new Date('2026-11-24T18:00:00Z')
const alt = { pr: { Kalender: g } }
assert.deepEqual(gelockert(alt, alt, [], JETZT_FEST), [], 'unverändert: keine Lockerung')
assert.deepEqual(gelockert({ pr: { Kalender: { ...g, performance: 96, lcp: 900 } } }, alt, [], JETZT_FEST), [], 'strenger: erlaubt')
assert.deepEqual(gelockert({ pr: { Kalender: { ...g, performance: 94 } } }, alt, [], JETZT_FEST), ['pr/Kalender/performance: 95 → 94'], 'Kategorie gesenkt: rot')
assert.deepEqual(gelockert({ pr: { Kalender: { ...g, bytes: 200001 } } }, alt, [], JETZT_FEST), ['pr/Kalender/bytes: 200000 → 200001'], 'Byte-Grenze angehoben: rot')
assert.equal(gelockert({ pr: {} }, alt, [], JETZT_FEST).length, 8, 'Seite entfernt: jede Grenze zählt')
assert.deepEqual(gelockert(alt, null, [], JETZT_FEST), [], 'ohne Basis (Datei neu): keine Prüfung')

assert.match(tabelle({ Kalender: k }, { Kalender: g }), /\| Kalender \| 923 \(≤ 1000\) .* 194 KB \(≤ 195 KB\)/, 'Tabelle mit Grenze je Zelle')

// A33 (seit 28.12.2026 mit Datenbankseite): sechs Reiter nur im Profil `live` (die PR-Kette bleibt gleich lang), unter der echten Adresse des Seitenbaus.
const PR_SEITEN = { Kalender: '', Datenbank: '#/datenbank', Titel: '#/datenbank?t=21', Titelseite: 't/21/' }
const REITER = { Datenbankseite: 'datenbank/', Saison: 'saison/', Entdecken: 'entdecken/', News: 'news/', Abo: 'abo/', Verpasst: 'verpasst/' }
assert.deepEqual(SEITEN_JE_PROFIL, { pr: PR_SEITEN, live: { ...PR_SEITEN, ...REITER } }, 'Seiten je Profil')
for (const adresse of Object.values(REITER)) assert.ok(ANSICHT_SEITEN.includes(adresse.slice(0, -1)), `${adresse}: der Seitenbau schreibt diese Seite`)

for (const profil of ['pr', 'live']) {
  const seiten = SEITEN_JE_PROFIL[profil]
  for (const seite of Object.keys(seiten)) assert.deepEqual(verstoesse(seite, { ...k, lcp: 0, tbt: 0, bytes: 0, cls: 0, performance: 100, accessibility: 100, 'best-practices': 100, seo: 100, benchmark: 3500 }, GRENZEN[profil][seite]), [], `${profil}/${seite}: jede Grenze gesetzt`)
  assert.deepEqual(Object.keys(GRENZEN[profil]).sort(), Object.keys(seiten).sort(), `${profil}: Grenzen genau für die gemessenen Seiten`)
  // N-441 (17.12.2026): die Titelseite ist vorläufig so streng wie „Titel“ (noch keine Kettenmessung), je Profil dessen Bytes (pr 3 800 000, live 4 000 000).
  assert.deepEqual(GRENZEN[profil].Titelseite, GRENZEN[profil].Titel, `${profil}: Titelseite vorläufig mit den Grenzen von Titel`)
}
assert.deepEqual([GRENZEN.pr.Titelseite.bytes, GRENZEN.live.Titelseite.bytes, GRENZEN.pr.Titelseite.lcp], [3800000, 4000000, 19500], 'Titelseite: Bytes je Profil, LCP wie Titel')

// N-441: „Titelseite“ ist dieselbe Kennung wie die Raute von „Titel“, unter dem Pfad, den der Seitenbau schreibt (`teilenPfad`), ohne Raute.
const titelKennung = new URLSearchParams(SEITEN.Titel.split('?')[1]).get('t')
assert.equal(titelKennung, '21', 'Titel misst Kennung 21')
assert.equal(SEITEN.Titelseite, teilenPfad(titelKennung), 'Titelseite = Pfad des Seitenbaus für dieselbe Kennung')
assert.equal(SEITEN.Titelseite, 't/21/', 'Titelseite misst t/21/')

// A33: vorläufige Grenzen der Reiter (lokaler Median/Minimum × 2); ein lokaler Messwert liegt darin, eine Verdopplung fällt auf.
assert.deepEqual(Object.keys(REITER).map((s) => [s, GRENZEN.live[s].lcp, GRENZEN.live[s].bytes]), [['Datenbankseite', 2500, 2000000], ['Saison', 11500, 1700000], ['Entdecken', 12500, 2100000], ['News', 3300, 2000000], ['Abo', 5500, 1000000], ['Verpasst', 11000, 1500000]], 'LCP und Bytes je Reiter')
for (const s of Object.keys(REITER)) assert.deepEqual([GRENZEN.live[s].seo, GRENZEN.live[s].cls, GRENZEN.live[s].accessibility, GRENZEN.live[s].tbt, GRENZEN.live[s]['performance-langsam']], [69, 0.1, 100, 680, 48], `${s}: noindex-SEO 69, CLS-Budget, Bänder der Datenbank`)
const news = { lcp: 2796, cls: 0, tbt: 451, bytes: 970406, performance: 67, accessibility: 100, 'best-practices': 96, seo: 69, benchmark: 2269 }
assert.deepEqual(verstoesse('News', news, GRENZEN.live.News), [], 'Live-Median vom 27.12.2026: grün')
assert.deepEqual(verstoesse('News', { ...news, lcp: 3301 }, GRENZEN.live.News), ['News: lcp 3301 > 3300'], 'Rückfall über die Grenze: rot')
// Ratsche: neue Seiten sind erlaubt (auf main fehlen sie), danach dürfen sie nicht lockerer werden und nicht verschwinden.
const ohneReiter = { pr: GRENZEN.pr, live: Object.fromEntries(Object.entries(GRENZEN.live).filter(([s]) => !(s in REITER))) }
const amA33 = new Date('2026-12-23T12:00:00Z')
assert.deepEqual(gelockert(GRENZEN, ohneReiter, [], amA33), [], 'neue Seiten: keine Lockerung')
assert.deepEqual(gelockert({ pr: GRENZEN.pr, live: { ...GRENZEN.live, News: { ...GRENZEN.live.News, lcp: 3301 } } }, GRENZEN, [], amA33), ['live/News/lcp: 3300 → 3301'], 'Reiter gelockert: rot')
assert.ok(gelockert(ohneReiter, GRENZEN, [], amA33).includes('live/Abo/lcp: entfernt (main 5500)'), 'Reiter entfernt: rot')

// Runner-Normierung (21.11.2026): echte Lauf-Mediane der Datenbank-Seite aus den Kettenläufen; Messwerte der übrigen Kennzahlen sind gleichgültig (grün).
const db = { ...k, lcp: 14000, cls: 0.001, bytes: 2956332, accessibility: 100, 'best-practices': 100, seo: 100 }
const dbGrenze = GRENZEN.pr.Datenbank
const lauf = (tbt, performance, benchmark) => verstoesse('Datenbank', { ...db, tbt, performance, benchmark }, dbGrenze)
assert.deepEqual(lauf(1047, 53, 2483), [], 'langsamer Runner, Nachlauf 44914299460: TBT 1047 war mit der Einheitsgrenze 1000 rot, jetzt grün')
assert.deepEqual(lauf(1147, 52, 2466), [], 'langsamer Runner, Nachlauf 44903062607: der höchste gemessene Wert (1147) bleibt grün')
assert.deepEqual(lauf(1421, 52, 2466), ['Datenbank: tbt 1421 > 1420 [benchmark 2466]'], 'langsamer Runner: über Band-Grenze (p99 × 1,15, 24.11.2026): rot')
assert.deepEqual(lauf(253, 70, 4304), [], 'schneller Runner, Nachlauf 44897592132: TBT 253, Performance 70 grün')
assert.deepEqual(lauf(681, 70, 4304), ['Datenbank: tbt 681 > 680 [benchmark 4304]'], 'schneller Runner: eigene Grenze, 1 ms darüber rot')
assert.deepEqual(lauf(250, 58, 4304), ['Datenbank: performance 58 < 59 [benchmark 4304]'], 'schneller Runner: Performance 58 war mit 51 grün, jetzt rot')
assert.deepEqual(lauf(542, 61, 2984), [], 'mittlerer Runner (ab 2750): Median aus den Kettenläufen grün')
assert.deepEqual(lauf(981, 61, 2984), ['Datenbank: tbt 981 > 980 [benchmark 2984]'], 'mittlerer Runner: eigene Grenze')
assert.equal(lauf(1000, 54, 2749).length, 0, 'knapp unter 2750: langsames Band')
assert.equal(lauf(1000, 50, 2750).length, 2, 'ab 2750: mittleres Band (TBT und Performance rot)')
// Kante 2750 (18.12.2026, Fahrt-PR 7292, Lauf 50356458960): Performance 54 bei benchmark 2841 war mit 55 rot, Seite unverändert; jetzt grün.
assert.deepEqual(lauf(950, 54, 2841), [], 'Lauf 50356458960: Performance 54 an der Bandkante grün')
assert.deepEqual(lauf(950, 51, 2750), [], 'Untergrenze im Band mittel: 51 grün')
assert.deepEqual(lauf(950, 45, 2841), ['Datenbank: performance 45 < 51 [benchmark 2841]'], 'echte Verschlechterung (45) im Band mittel bleibt rot')
assert.deepEqual(lauf(950, 50, 2841), ['Datenbank: performance 50 < 51 [benchmark 2841]'], 'ein Punkt unter der Grenze: rot')
assert.equal(lauf(300, 54, 3300).length, 1, 'schnelles Band bleibt bei 59: 54 rot')
assert.equal(lauf(680, 66, 3250).length, 0, 'ab 3250 schnelles Band, 680 ≤ 680')
assert.deepEqual(lauf(500, 60, 0), ['Datenbank: benchmark nicht gemessen'], 'ohne benchmark kein stilles Grün');
for (const [profil, seiten] of Object.entries(GRENZEN)) {
  for (const [seite, grenzen] of Object.entries(seiten)) {
    assert.ok(grenzen.tbt <= grenzen['tbt-mittel'] && grenzen['tbt-mittel'] <= grenzen['tbt-langsam'], `${profil}/${seite}: TBT-Grenzen wachsen mit langsamerem Runner`)
    assert.ok(grenzen.performance >= grenzen['performance-mittel'] && grenzen['performance-mittel'] >= grenzen['performance-langsam'], `${profil}/${seite}: Performance-Grenzen sinken mit langsamerem Runner`)
  }
}
// Ratsche je Band: Obergrenze höher / Untergrenze tiefer ist eine Lockerung, auch bei den Bandschlüsseln.
const altBand = { pr: { Datenbank: { tbt: 540, 'tbt-langsam': 1320, performance: 59, 'performance-langsam': 48 } } }
assert.deepEqual(gelockert({ pr: { Datenbank: { ...altBand.pr.Datenbank, 'tbt-langsam': 1330 } } }, altBand, [], JETZT_FEST), ['pr/Datenbank/tbt-langsam: 1320 → 1330'], 'Bandgrenze TBT angehoben: rot')
assert.deepEqual(gelockert({ pr: { Datenbank: { ...altBand.pr.Datenbank, 'performance-langsam': 47 } } }, altBand, [], JETZT_FEST), ['pr/Datenbank/performance-langsam: 48 → 47'], 'Bandgrenze Performance gesenkt: rot')
assert.deepEqual(gelockert({ pr: { Datenbank: { ...altBand.pr.Datenbank, 'tbt-langsam': 1200, 'performance-langsam': 50 } } }, altBand, [], JETZT_FEST), [], 'Bandgrenzen strenger: erlaubt')
// Ausnahmeweg (24.11.2026): eine Lockerung kommt nur durch, wenn genau dieser Schritt in LOCKERUNGEN steht.
const schritt = { profil: 'pr', seite: 'Datenbank', grenze: 'tbt-langsam', von: 1320, auf: 1420, datum: '2026-11-24', grund: 'Test' }
const locker = { pr: { Datenbank: { ...altBand.pr.Datenbank, 'tbt-langsam': 1420 } } }
assert.deepEqual(gelockert(locker, altBand, [], JETZT_FEST), ['pr/Datenbank/tbt-langsam: 1320 → 1420'], 'ohne Eintrag: rot (Stand main)')
const heute = new Date('2026-11-24T18:00:00Z')
assert.deepEqual(gelockert(locker, altBand, [schritt], heute), [], 'genau dieser Schritt eingetragen: erlaubt')
assert.deepEqual(gelockert(locker, altBand, [schritt], new Date('2026-12-08T00:00:00Z')), [], 'Eintrag 14 Tage alt: noch erlaubt')
assert.deepEqual(gelockert(locker, altBand, [schritt], new Date('2026-12-09T00:00:00Z')), ['pr/Datenbank/tbt-langsam: 1320 → 1420'], 'Eintrag älter als 14 Tage: rot (Rückschritt auf denselben Wert)')
for (const [feld, wert] of [['profil', 'live'], ['seite', 'Titel'], ['grenze', 'tbt'], ['von', 1300], ['auf', 1400]]) {
  assert.deepEqual(gelockert(locker, altBand, [{ ...schritt, [feld]: wert }], heute), ['pr/Datenbank/tbt-langsam: 1320 → 1420'], `Eintrag mit anderem ${feld}: rot`)
}
assert.deepEqual(gelockert({ pr: { Datenbank: { ...altBand.pr.Datenbank, 'tbt-langsam': 1430 } } }, altBand, [schritt], heute), ['pr/Datenbank/tbt-langsam: 1320 → 1430'], 'weiter als eingetragen: rot')
assert.deepEqual(gelockert({ pr: { Datenbank: { tbt: 540, performance: 59, 'performance-langsam': 48 } } }, altBand, [schritt], heute), ['pr/Datenbank/tbt-langsam: entfernt (main 1320)'], 'entfernte Grenze: rot trotz Eintrag')
const main2111 = { pr: { Titel: { tbt: 760, 'tbt-mittel': 1100, 'tbt-langsam': 1610 } }, live: { Kalender: { tbt: 100 } } }
assert.deepEqual(gelockert(GRENZEN, main2111, LOCKERUNGEN, heute), [], 'Lockerung vom 24.11.2026 steht in LOCKERUNGEN (pr und live)')
assert.equal(gelockert(GRENZEN, main2111, [], JETZT_FEST).length, 4, 'dieselbe Lockerung ohne LOCKERUNGEN: rot')
// Lockerung vom 18.12.2026: Datenbank performance-mittel 55 → 51 in pr und live, nur mit Eintrag und nur 14 Tage.
const main1812 = { pr: { Datenbank: { performance: 59, 'performance-mittel': 55 } }, live: { Datenbank: { performance: 59, 'performance-mittel': 55 } } }
const am1812 = new Date('2026-12-18T20:00:00Z')
assert.deepEqual(gelockert(GRENZEN, main1812, LOCKERUNGEN, am1812), [], 'Lockerung vom 18.12.2026 steht in LOCKERUNGEN (pr und live)')
assert.equal(gelockert(GRENZEN, main1812, [], JETZT_FEST).length, 2, 'ohne Eintrag: rot in pr und live')
assert.equal(gelockert(GRENZEN, main1812, LOCKERUNGEN, new Date('2027-01-02T00:00:00Z')).length, 2, 'Eintrag nach 14 Tagen nur noch Chronik: rot')
// Alarm 24.11.2026 (Nachlauf 45424597997): Titel TBT 1102 bei benchmark 2754 ist im Band mittel jetzt grün.
assert.deepEqual(verstoesse('Titel', { ...db, lcp: 14000, bytes: 3459355, tbt: 1102, performance: 50, benchmark: 2754 }, GRENZEN.pr.Titel), [], 'Nachlauf 45424597997: grün')
assert.match(tabelle({ Datenbank: { ...db, tbt: 1047, performance: 53, benchmark: 2483 } }, { Datenbank: dbGrenze }), /1047 \(≤ 1420\).* 53 \(≥ 48\).* 2483 \|$/m, 'Tabelle zeigt die Grenze des Bands und den benchmark')

// Gemessener LCP und Bytes davor (Q9r, 06.12.2026): Ausschnitte echter Berichte `#/datenbank` (Build 5990a54eba, Lighthouse 13.6.0); Anfragen: [Datei, networkRequestTime, transferSize, resourceSize].
const echt = (observed, anfragen) => ({
  audits: {
    ...(observed === undefined ? {} : { metrics: { details: { items: [{ observedLargestContentfulPaint: observed }] } } }),
    'network-requests': { details: { items: anfragen.map(([url, networkRequestTime, transferSize, resourceSize]) => ({ url: `http://127.0.0.1:1/${url}`, networkRequestTime, transferSize, resourceSize })) } },
  },
})
const JS = ['index-ewi7-cUX.js', 71.03, 140787, 431358]
const CORE = ['titles-core.json?v=ca3afedc', 106.408, 235010, 1147314]
const REL = ['releases.json?v=c8eaa713', 106.554, 130384, 980318]
// a-0: alles übertragen (simulierter LCP 11823 ms), danach ein Lazy-Chunk mit transferSize 0 nach dem gemessenen LCP.
const a0 = echt(600, [JS, CORE, REL, ['titles.json?v=34a94813', 295.127, 864261, 4048444], ['synonyme.json?v=a22bbb35', 296.189, 156078, 412787], ['cartoons.json?v=2873080c', 298.331, 339671, 1328652], ['DetailPanel-BQc_mnlf.js', 672.506, 0, 180448]])
// a-1: Cache-Gipfel (simulierter LCP 5046 ms): die drei großen Dateien mit transferSize 0; der Lazy-Chunk mit 0 liegt vor dem LCP, ist aber kein JSON.
const a1 = echt(782, [JS, CORE, REL, ['titles.json?v=34a94813', 322.924, 0, 4048444], ['synonyme.json?v=a22bbb35', 323.118, 0, 412787], ['cartoons.json?v=2873080c', 326.718, 0, 1328652], ['DetailPanel-BQc_mnlf.js', 419.366, 0, 180448]])
// b-0: nur cartoons.json aus dem Cache, angefragt 688,03 ms nach Navigationsbeginn; gemessener LCP 693 ms.
const b0 = (observed) => echt(observed, [['index-Bg2lfquM.js', 45.722, 140806, 431393], ['titles-core.json?v=ca3afedc', 89.422, 236765, 1161373], ['releases.json?v=c8eaa713', 89.56, 130546, 981124], ['titles.json?v=34a94813', 310.097, 878772, 4106510], ['synonyme.json?v=a22bbb35', 310.555, 158072, 416838], ['cartoons.json?v=2873080c', 688.032, 0, 1328652]])
assert.deepEqual(gemessenerLcp(a0), { lcp: 600, bytesDavor: 1866191, cacheGipfel: false }, 'a-0: Bytes bis zum gemessenen LCP ohne den späteren Chunk, kein Cache-Gipfel')
assert.deepEqual(gemessenerLcp(a1), { lcp: 782, bytesDavor: 506181, cacheGipfel: true }, 'a-1: drei große JSON-Dateien mit 0 Bytes = Cache-Gipfel; Chunk mit 0 allein nicht')
assert.deepEqual(gemessenerLcp(b0(693)), { lcp: 693, bytesDavor: 1544961, cacheGipfel: true }, 'b-0: eine einzige große JSON-Datei mit 0 genügt')
assert.equal(gemessenerLcp(b0(689)).cacheGipfel, true, 'b-0 knapp darüber: Anfrage bei 688,03 ms liegt vor dem LCP 689')
assert.deepEqual(gemessenerLcp(b0(688)), { lcp: 688, bytesDavor: 1544961, cacheGipfel: false }, 'b-0 knapp darunter: Anfrage 688,03 ms liegt nach dem LCP 688, zählt nicht')
assert.deepEqual(gemessenerLcp(echt(600, [['a.json', 600, 0, 100000]])), { lcp: 600, bytesDavor: 0, cacheGipfel: true }, 'Anfrage genau zum Zeitpunkt des LCP zählt als davor')
assert.equal(gemessenerLcp(echt(600, [JS, ['unfertig.js', 100, undefined, 5]])).bytesDavor, 140787, 'Anfrage ohne transferSize (nie fertig) bleibt aus der Summe')
assert.equal(gemessenerLcp(echt(600.4, [JS])).lcp, 600, 'gemessener LCP auf ms gerundet')
assert.equal(gemessenerLcp(echt(600, [['a.json', 10, 0, 100000]])).cacheGipfel, true, 'Grenze 100 000 Byte: genau erreicht zählt')
assert.equal(gemessenerLcp(echt(600, [['a.json', 10, 0, 99999]])).cacheGipfel, false, 'ein Byte darunter: kein Cache-Gipfel')
assert.equal(gemessenerLcp(echt(600, [['bild.jpg?x=1', 10, 0, 500000]])).cacheGipfel, false, 'große Nicht-JSON-Datei mit 0: kein Cache-Gipfel')
assert.equal(gemessenerLcp(echt(600, [['titles.json?v=1', 10, 1, 500000]])).cacheGipfel, false, 'übertragen (transferSize 1): kein Cache-Gipfel')
// Ohne gemessenen Wert: nie 0 vortäuschen; der Cache-Gipfel wird über alle Anfragen gesucht.
assert.deepEqual(gemessenerLcp(echt(undefined, [JS, CORE])), { lcp: undefined, bytesDavor: undefined, cacheGipfel: false }, 'ohne observed: lcp und Bytes leer')
assert.deepEqual(gemessenerLcp(echt(undefined, a1.audits['network-requests'].details.items.map((i) => [i.url.split('/').pop(), i.networkRequestTime, i.transferSize, i.resourceSize]))), { lcp: undefined, bytesDavor: undefined, cacheGipfel: true }, 'ohne observed, Cache-Gipfel über alle Anfragen')
assert.equal(gemessenerLcp(echt('x', [JS])).lcp, undefined, 'kein Zahlenwert: leer')
assert.deepEqual(gemessenerLcp(bericht), { lcp: undefined, bytesDavor: undefined, cacheGipfel: false }, 'Bericht ganz ohne Metrik und Anfragen')
assert.equal(gemessenZeile(gemessenerLcp(a0)), 'gemessener LCP 600 ms, davor angefragt 1822 KB', 'Zeile ohne Cache-Gipfel')
assert.equal(gemessenZeile(gemessenerLcp(a1)), 'gemessener LCP 782 ms, davor angefragt 494 KB [Cache-Gipfel: große JSON-Datei mit transferSize 0]', 'Zeile mit Cache-Gipfel')
assert.equal(gemessenZeile(gemessenerLcp(bericht)), 'gemessener LCP nicht gemessen, davor angefragt –', 'Zeile ohne gemessenen Wert')
// Das Urteil bleibt am simulierten LCP: kennzahlen() liest nur largest-contentful-paint, nie den gemessenen Wert.
assert.equal(kennzahlen({ ...bericht, audits: { ...bericht.audits, metrics: { details: { items: [{ observedLargestContentfulPaint: 5 }] } } } }).lcp, 923, 'Urteil unverändert am simulierten LCP')
// Angeforderte Dateien unter data/ (N-14): zwei Seiten, mehrere Anfragen, eine außerhalb data/ (Skript) und Fälle an den Grenzen.
const lh = (anfragen) => ({ audits: { 'network-requests': { details: { items: anfragen.map(([url, transferSize]) => ({ url, transferSize, resourceSize: 999999 })) } } } })
const kalender = lh([['http://127.0.0.1:1/assets/index.js', 140000], ['http://127.0.0.1:1/data/titles-core.json?v=ca3', 235010], ['http://127.0.0.1:1/data/meta.json?v=ca3', 700], ['http://127.0.0.1:1/data/releases.json?v=c8e', 130384]])
const datenbank = lh([['http://127.0.0.1:1/data/ohne-synchro.json?v=x1', 1790000], ['http://127.0.0.1:1/data/titles.json?v=34a', 0], ['http://127.0.0.1:1/data/unfertig.json?v=1', undefined], ['http://127.0.0.1:1/index.html', 900000], ['http://127.0.0.1:1/data/serien/a.json#x', 50]])
assert.deepEqual(datenAnfragen(kalender), [{ pfad: 'data/titles-core.json', bytes: 235010 }, { pfad: 'data/releases.json', bytes: 130384 }, { pfad: 'data/meta.json', bytes: 700 }], 'Kalender: nur data/, größte zuerst, Skript draußen, ohne Abfrageteil')
assert.deepEqual(datenAnfragen(datenbank), [{ pfad: 'data/ohne-synchro.json', bytes: 1790000 }, { pfad: 'data/serien/a.json', bytes: 50 }, { pfad: 'data/titles.json', bytes: 0 }], 'Datenbank: Cache-Treffer (0 Byte) bleibt, ohne Größe und HTML draußen, Unterordner mit Pfad')
assert.deepEqual(datenAnfragen(bericht), [], 'ohne Anfrageliste: leer')
const viele = lh(Array.from({ length: 17 }, (_, n) => [`http://h/data/d${n}.json`, 100 + n]))
assert.equal(datenAnfragen(viele).length, 15, 'höchstens 15 Zeilen')
assert.equal(datenAnfragen(viele)[14].pfad, 'data/d2.json', 'die kleinsten zwei fallen weg (Rang 15 bleibt)')
assert.equal(datenAnfragen(viele, 3).length, 3, 'Anzahl einstellbar')
// groessteAnfragen schneidet bei 20 über alle Anfragen: eine Datei hinter 20 größeren Nicht-Daten-Anfragen wäre dort unsichtbar, hier nicht.
const hinten = lh([...Array.from({ length: 21 }, (_, n) => [`http://h/assets/a${n}.js`, 5000 + n]), ['http://h/data/ohne-synchro.json', 10]])
assert.deepEqual(datenAnfragen(hinten), [{ pfad: 'data/ohne-synchro.json', bytes: 10 }], 'Datendatei wird nicht von den 20 größten Anfragen verdrängt')
assert.equal(datenZeilen('Kalender', 1, datenAnfragen(kalender)), 'Kalender Lauf 1 data/: 3 Anfragen\n  data/titles-core.json: 235010 B\n  data/releases.json: 130384 B\n  data/meta.json: 700 B', 'Protokollzeilen Kalender')
assert.equal(datenZeilen('Datenbank', 2, datenAnfragen(datenbank)), 'Datenbank Lauf 2 data/: 3 Anfragen\n  data/ohne-synchro.json: 1790000 B\n  data/serien/a.json: 50 B\n  data/titles.json: 0 B', 'Protokollzeilen Datenbank')
assert.equal(datenZeilen('Titel', 3, []), 'Titel Lauf 3 data/: keine Anfrage', 'ohne Anfrage unter data/ steht das im Protokoll')

// LCP-Element und frühe Abrufe (N-236). Rollen mit je zwei Gliedern: Bild-LCP (Banner als Hintergrund), Text-LCP, Bericht ohne Element-Audit.
const mitElement = (knoten, observed, abrufe) => ({
  audits: {
    'largest-contentful-paint-element': { details: { items: [{ type: 'table', items: [{ node: knoten }] }, { type: 'table', items: [{ phase: 'TTFB' }] }] } },
    metrics: { details: { items: [{ observedLargestContentfulPaint: observed }] } },
    'network-requests': { details: { items: abrufe.map(([url, networkRequestTime, networkEndTime, transferSize]) => ({ url, networkRequestTime, networkEndTime, transferSize })) } },
  },
})
const bildA = mitElement({ selector: 'div.detail-banner', nodeLabel: 'x' }, 9000, [['https://h/img/w1280/a.jpg?v=1', 500, 8800.4, 205000], ['https://h/index.js', 100, 900, 140000], ['https://h/spaet.jpg', 9001, 9500, 999999]])
const bildB = mitElement({ selector: 'img.poster' }, 700, [['https://h/p.webp#x', 90, 650.5, 30000]])
const textA = mitElement({ nodeLabel: 'Beschreibung' }, 1200, [['https://h/titles.json?v=2', 300, 1100, 765000]])
const textB = mitElement({ selector: '', nodeLabel: 'Überschrift' }, 800, [])
const ohneA = { audits: { 'network-requests': { details: { items: [{ url: 'https://h/a.js', transferSize: 10, networkRequestTime: 5, networkEndTime: 20 }] } } } }
const ohneB = bericht
assert.equal(lcpElement(bildA), 'div.detail-banner', 'Bild A: Selektor vor Beschreibung')
assert.equal(lcpElement(bildB), 'img.poster', 'Bild B: Selektor')
assert.equal(lcpElement(textA), 'Beschreibung', 'Text A: ohne Selektor die Knotenbeschreibung')
assert.equal(lcpElement(textB), 'Überschrift', 'Text B: leerer Selektor gilt als fehlend')
assert.equal(lcpElement(mitElement({ selector: '', nodeLabel: '' }, 1, [])), undefined, 'Selektor und Beschreibung leer: kein Element')
assert.equal(lcpElement(ohneA), undefined, 'ohne Element-Audit: nichts erfunden (A)')
assert.equal(lcpElement(ohneB), undefined, 'ohne Element-Audit: nichts erfunden (B)')
assert.equal(lcpElement({ audits: { 'largest-contentful-paint-element': { details: { items: [{ node: { selector: 'p.flach' } }] } } } }), 'p.flach', 'flache Form älterer Berichte')
// Echte Form von Lighthouse 13.6.0 (N-247), abgeleitet aus der Quelle des Pakets (Datei core/audits/insights/lcp-breakdown-insight.js, audit(): Zeilen 70-80,
// `Audit.makeListDetails([Teilzeiten-Tabelle, Knoten])`; Knoten aus `makeNodeItem` in core/audits/audit.js, Zeilen 283-293; `replacesAudits: ['largest-contentful-paint-element']`).
// Das alte Audit gibt es in 13.6 nicht mehr; die Liste hat zuerst die Tabelle der Teilzeiten, danach den Knoten (Typ `node`, ohne `node`-Schlüssel).
const echt13 = (knoten) => ({
  audits: {
    'lcp-breakdown-insight': {
      id: 'lcp-breakdown-insight',
      details: {
        type: 'list',
        items: [
          { type: 'table', headings: [{ key: 'label', valueType: 'text' }, { key: 'duration', valueType: 'ms' }], items: [{ subpart: 'timeToFirstByte', label: 'Time to first byte', duration: 12.5 }, { subpart: 'elementRenderDelay', label: 'Element render delay', duration: 80 }] },
          ...(knoten ? [{ type: 'node', lhId: 'page-0-DIV', path: '1,HTML,1,BODY,0,DIV', selector: 'body > div.detail-banner', boundingRect: { top: 0, bottom: 200, left: 0, right: 360, width: 360, height: 200 }, snippet: '<div class="detail-banner">', nodeLabel: 'Banner', ...knoten }] : []),
        ],
      },
    },
  },
})
assert.equal(lcpElement(echt13({})), 'body > div.detail-banner', 'echte Form 13.6: Selektor des Knotens in der Liste')
assert.equal(lcpElement(echt13({ selector: 'img.poster' })), 'img.poster', 'echte Form 13.6: zweiter Fall, anderer Selektor')
assert.equal(lcpElement(echt13({ selector: '', nodeLabel: 'Überschrift' })), 'Überschrift', 'echte Form 13.6: leerer Selektor, dann Beschreibung')
assert.equal(lcpElement(echt13(undefined)), undefined, 'echte Form 13.6 ohne Knoten (nur Teilzeiten): nichts erfunden')
assert.equal(lcpElement({ audits: { 'lcp-breakdown-insight': { details: { type: 'list', items: [{ type: 'table', items: [{ subpart: 'x', selector: 'nicht.der.knoten' }] }] } } } }), undefined, 'Tabellenzeile mit Selektor-Feld ist kein Knoten')
assert.equal(lcpElement({ audits: { 'lcp-breakdown-insight': echt13({}).audits['lcp-breakdown-insight'], 'largest-contentful-paint-element': { details: { items: [{ node: { selector: 'p.alt' } }] } } } }), 'body > div.detail-banner', 'beide Audits: das neue gewinnt')
assert.deepEqual(fruehAnfragen(bildA), [{ url: 'https://h/img/w1280/a.jpg', bytes: 205000, endeMs: 8800 }, { url: 'https://h/index.js', bytes: 140000, endeMs: 900 }], 'Bild A: Bytes absteigend, Abfrage weg, Ende gerundet, Abruf nach dem LCP fehlt')
assert.deepEqual(fruehAnfragen(bildB), [{ url: 'https://h/p.webp', bytes: 30000, endeMs: 651 }], 'Bild B: Fragment weg, Ende 650,5 → 651')
assert.deepEqual(fruehAnfragen(textA), [{ url: 'https://h/titles.json', bytes: 765000, endeMs: 1100 }], 'Text A: titles.json als größter Abruf')
assert.deepEqual(fruehAnfragen(textB), [], 'Text B: keine Abrufe')
assert.deepEqual(fruehAnfragen(ohneA), [{ url: 'https://h/a.js', bytes: 10, endeMs: 20 }], 'ohne observed: alle Abrufe zählen')
assert.deepEqual(fruehAnfragen(ohneB), [], 'ohne Anfrageliste: leer')
const grenzeLcp = (rt) => mitElement({ selector: 'x' }, 600, [['https://h/a', rt, 700, 1]])
assert.equal(fruehAnfragen(grenzeLcp(600)).length, 1, 'Abruf genau zum LCP-Zeitpunkt zählt als davor')
assert.equal(fruehAnfragen(grenzeLcp(601)).length, 0, 'Abruf eine ms nach dem LCP zählt nicht')
assert.equal(fruehAnfragen(mitElement({ selector: 'x' }, 600.4, [['https://h/a', 600, 700, 1]])).length, 1, 'LCP gerundet wie in gemessenerLcp (600,4 → 600): Abruf bei 600 zählt als davor')
assert.equal(fruehAnfragen(mitElement({ selector: 'x' }, 600.4, [['https://h/a', 600.4, 700, 1]])).length, 0, 'Abruf bei 600,4 liegt nach dem gerundeten LCP 600')
assert.deepEqual(fruehAnfragen(mitElement({ selector: 'x' }, 600, [['https://h/a', 1, undefined, 7], ['https://h/b', 1, 5, undefined]])), [{ url: 'https://h/a', bytes: 7, endeMs: undefined }], 'Ende fehlt: Lücke, Abruf ohne Größe fehlt')
const sechs = mitElement({ selector: 'x' }, 9999, Array.from({ length: 7 }, (_, n) => [`https://h/f${n}`, 1, 2, 100 + n]))
assert.deepEqual(fruehAnfragen(sechs).map((a) => a.bytes), [106, 105, 104, 103, 102], 'höchstens fünf, die größten')
assert.equal(fruehAnfragen(sechs, 2).length, 2, 'Anzahl einstellbar')
assert.deepEqual(lcpUrsache(bildB), { element: 'img.poster', abrufe: [{ url: 'https://h/p.webp', bytes: 30000, endeMs: 651 }] }, 'lcpUrsache bündelt Element und Abrufe')
assert.equal(ursacheZeilen('Titel', 1, lcpUrsache(bildA)), 'Titel Lauf 1 LCP-Element: div.detail-banner\nTitel Lauf 1 größte Abrufe bis LCP: 2\n  https://h/img/w1280/a.jpg: 205000 B, Ende 8800 ms\n  https://h/index.js: 140000 B, Ende 900 ms', 'Zeilen Bild')
assert.equal(ursacheZeilen('Datenbank', 2, lcpUrsache(textB)), 'Datenbank Lauf 2 LCP-Element: Überschrift\nDatenbank Lauf 2 größte Abrufe bis LCP: keine', 'Zeilen Text ohne Abrufe')
assert.equal(ursacheZeilen('Kalender', 3, lcpUrsache(ohneB)), 'Kalender Lauf 3 LCP-Element: nicht im Bericht\nKalender Lauf 3 größte Abrufe bis LCP: keine', 'Zeilen ohne Element')
assert.match(ursacheZeilen('Kalender', 3, { element: 'x', abrufe: [{ url: 'u', bytes: 1, endeMs: undefined }] }), /u: 1 B, Ende –$/, 'fehlendes Ende als Strich')

// Zeitleiste (N-844): Form von Lighthouse 13.6.0 aus der Quelle des Pakets. Teilzeiten: core/audits/insights/lcp-breakdown-insight.js, makeSubpartsTable() (Schlüssel `subpart`, `duration` in ms;
// resourceLoadDelay/-Duration fehlen bei Text-LCP). Kette: core/audits/insights/network-dependency-tree-insight.js, traceEngineNodesToDetailsNodes() (Schlüssel = requestId, Felder url,
// navStartToEndTime, transferSize, isLongest, children) als `list-section` mit `value.type` 'network-tree'. Start, Ende, Vorrang: core/audits/network-requests.js (networkRequestTime, networkEndTime, priority).
const knotenBaum = (url, ende, bytes, isLongest, children = {}) => ({ url, navStartToEndTime: ende, transferSize: bytes, isLongest, children })
const zeitBericht = (teile, chains, abrufe) => ({
  audits: {
    ...(teile ? { 'lcp-breakdown-insight': { details: { type: 'list', items: [{ type: 'table', items: teile.map(([subpart, duration]) => ({ subpart, label: subpart, duration })) }] } } } : {}),
    ...(chains ? { 'network-dependency-tree-insight': { details: { type: 'list', items: [{ type: 'list-section', value: { type: 'network-tree', chains, longestChain: { duration: 1 } } }, { type: 'list-section', value: { type: 'text', value: 'keine' } }] } } } : {}),
    'network-requests': { details: { items: abrufe.map(([url, networkRequestTime, networkEndTime, priority]) => ({ url, networkRequestTime, networkEndTime, priority, transferSize: 1 })) } },
  },
})
// Seite A: Bild-LCP mit drei Gliedern (Dokument → CSS → Banner), zwei Geschwisterketten, die kürzere zählt nicht; Seite B: Text-LCP, nur Dokument und Daten.
const seiteA = zeitBericht(
  [['timeToFirstByte', 12.4], ['resourceLoadDelay', 300.6], ['resourceLoadDuration', 450], ['elementRenderDelay', 5]],
  { r1: knotenBaum('https://h/index.html?x=1', 100, 5000, true, { r2: knotenBaum('https://h/app.css', 180, 9000, false), r3: knotenBaum('https://h/img/w1280/banner.jpg#a', 900, 205000, true) }) },
  [['https://h/index.html?x=1', 0.4, 99.6, 'VeryHigh'], ['https://h/app.css', 101, 180, 'VeryHigh'], ['https://h/img/w1280/banner.jpg#a', 410.5, 899.5, 'High']],
)
const seiteB = zeitBericht([['timeToFirstByte', 20], ['elementRenderDelay', 33.3]], { q1: knotenBaum('https://h/t/21/', 60, 3000, true, { q2: knotenBaum('https://h/data/titles.json', 700, 765000, true) }) }, [['https://h/t/21/', 0, 60, 'VeryHigh'], ['https://h/data/titles.json', 80, 700, 'Medium']])
assert.deepEqual(lcpPhasen(seiteA), { timeToFirstByte: 12, resourceLoadDelay: 301, resourceLoadDuration: 450, elementRenderDelay: 5 }, 'Seite A: vier Teilzeiten gerundet')
assert.deepEqual(lcpPhasen(seiteB), { timeToFirstByte: 20, elementRenderDelay: 33 }, 'Seite B: Text-LCP ohne Ladeverzug und Ladedauer, Schlüssel fehlen (nie 0)')
assert.equal(lcpPhasen(zeitBericht(undefined, undefined, [])), undefined, 'ohne Audit: nichts erfunden')
assert.equal(lcpPhasen(zeitBericht([], undefined, [])), undefined, 'leere Tabelle: nichts erfunden')
assert.equal(lcpPhasen(zeitBericht([['unbekannt', 5]], undefined, [])), undefined, 'nur fremde Teilzeiten: nichts erfunden')
assert.equal(lcpPhasen(zeitBericht([['timeToFirstByte', 'x']], undefined, [])), undefined, 'Dauer keine Zahl: nichts erfunden')
assert.deepEqual(kritischeKette(seiteA), [
  { url: '/index.html', bytes: 5000, startMs: 0, endeMs: 100, vorrang: 'VeryHigh', navEndeMs: 100 },
  { url: '/img/w1280/banner.jpg', bytes: 205000, startMs: 411, endeMs: 900, vorrang: 'High', navEndeMs: 900 },
], 'Seite A: längste Kette (isLongest), Abfrage und Fragment weg, Start/Ende/Vorrang aus network-requests')
assert.deepEqual(kritischeKette(seiteB), [
  { url: '/t/21/', bytes: 3000, startMs: 0, endeMs: 60, vorrang: 'VeryHigh', navEndeMs: 60 },
  { url: '/data/titles.json', bytes: 765000, startMs: 80, endeMs: 700, vorrang: 'Medium', navEndeMs: 700 },
], 'Seite B: Dokument und Datenabruf')
assert.deepEqual(kritischeKette(zeitBericht(undefined, { r: knotenBaum('https://h/a.js', 50, 7, false) }, [])), [{ url: '/a.js', bytes: 7, startMs: undefined, endeMs: undefined, vorrang: undefined, navEndeMs: 50 }], 'ohne passenden Abruf: Lücken, nie 0')
assert.deepEqual(kritischeKette(zeitBericht(undefined, { a: knotenBaum('https://h/a', 10, 1, false), b: knotenBaum('https://h/b', 90, 1, false) }, [])).map((g) => g.url), ['/b'], 'ohne isLongest gewinnt das späteste Ende')
assert.equal(kritischeKette(zeitBericht(undefined, undefined, [])), undefined, 'ohne Baum: nichts erfunden')
assert.equal(kritischeKette(zeitBericht(undefined, {}, [])).length, 0, 'leerer Baum: leere Kette')
const tief = knotenBaum('https://h/0', 1, 1, true, { x: knotenBaum('https://h/1', 2, 1, true, { x: knotenBaum('https://h/2', 3, 1, true, { x: knotenBaum('https://h/3', 4, 1, true) }) }) })
assert.deepEqual(kritischeKette(zeitBericht(undefined, { r: tief }, []), 2).map((g) => g.url), ['/0', '/1'], 'Anzahl begrenzt die Kette')
assert.deepEqual(kritischeKette(zeitBericht(undefined, { a: knotenBaum('https://h/a', 10, 1, true), b: knotenBaum('https://h/b', 90, 1, false) }, [])).map((g) => g.url), ['/a'], 'isLongest geht vor dem spätesten Ende')
const zehn = Array.from({ length: 10 }).reduceRight((kinder, _, n) => ({ k: knotenBaum(`https://h/${n}`, n, 1, true, kinder) }), {})
assert.equal(kritischeKette(zeitBericht(undefined, zehn, [])).length, 8, 'ohne Angabe höchstens acht Glieder (KETTE_ZEILEN)')
assert.equal(kritischeKette(zeitBericht(undefined, zehn, []), 20).length, 10, 'Anzahl einstellbar über acht hinaus')
assert.equal(kritischeKette(zeitBericht(undefined, { r: knotenBaum('https://h/a', 10.5, 1, true) }, [['https://h/a', 2.5, 7.5, 'Low']]))[0].navEndeMs, 11, 'Ende laut Baum gerundet')
assert.equal(kurzeUrl('https://h/' +'a'.repeat(100)).length, 80, 'lange Adresse auf 80 Zeichen gekürzt')
assert.equal(kurzeUrl('https://h'), '/', 'nur Ursprung: Wurzelpfad')
assert.equal(lcpPhasen({ audits: { 'lcp-breakdown-insight': { details: { items: [{ type: 'node', items: [{ subpart: 'timeToFirstByte', duration: 99 }] }, { type: 'table', items: [{ subpart: 'timeToFirstByte', duration: 12 }] }] } } } }).timeToFirstByte, 12, 'Teilzeiten nur aus der Tabelle, nicht aus einem anderen Listeneintrag')
const mitText = zeitBericht(undefined, { r: knotenBaum('https://h/a', 10, 1, true) }, [])
mitText.audits['network-dependency-tree-insight'].details.items.unshift({ type: 'list-section', value: { type: 'text', value: 'kein Baum' } })
assert.deepEqual(kritischeKette(mitText).map((g) => g.url), ['/a'], 'der Baum wird am Typ erkannt, auch hinter einem Textabschnitt')
assert.equal(kurzeUrl('https://h/' + 'a'.repeat(79)), '/' + 'a'.repeat(79), 'genau 80 Zeichen bleiben unverändert')
assert.equal(kurzeUrl('https://h/' + 'a'.repeat(80)).length, 80, '81 Zeichen werden auf 80 gekürzt')
assert.equal(zeitleisteZeilen('Titel', 2, zeitleiste(seiteA)), [
  'Titel Lauf 2 Zeitleiste (beobachtet; die simulierte Lantern-Zeitleiste steht nicht im JSON-Bericht)',
  'Titel Lauf 2 Zeitleiste LCP-Phasen: TTFB 12 ms, Ladeverzug 301 ms, Ladedauer 450 ms, Renderverzug 5 ms',
  'Titel Lauf 2 Zeitleiste kritische Kette: 2 Glieder',
  '  /index.html: Start 0 ms, Ende 100 ms, Vorrang VeryHigh, 5000 B, Kettenende 100 ms',
  '  /img/w1280/banner.jpg: Start 411 ms, Ende 900 ms, Vorrang High, 205000 B, Kettenende 900 ms',
].join('\n'), 'Zeilen Seite A')
assert.match(zeitleisteZeilen('Datenbank', 1, zeitleiste(seiteB)), /LCP-Phasen: TTFB 20 ms, Ladeverzug –, Ladedauer –, Renderverzug 33 ms\n/, 'Seite B: fehlende Teile als Strich')
assert.equal(zeitleisteZeilen('Kalender', 3, zeitleiste(zeitBericht(undefined, undefined, []))).split('\n').slice(1).join('\n'), 'Kalender Lauf 3 Zeitleiste LCP-Phasen: Zeitleiste nicht im Bericht\nKalender Lauf 3 Zeitleiste kritische Kette: Zeitleiste nicht im Bericht', 'fehlt alles: klare Zeilen, nichts übersprungen')
console.log('lighthouse-urteil ✓')
