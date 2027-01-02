/**
 * Eine Prime-Seite mit mehreren Staffeln ist der Weg zu jeder davon (02.01.2027): die Anlassfälle The Devil Is a Part-Timer! II, Space Dandy und
 * The Asterisk War mit ihren echten Folgenzahlen, Starttagen und Notizen (Kennungen ab 900000), dazu die Fälle, in denen die Folgensumme nichts
 * belegt. Der Bau-Schritt läuft über seinen echten Aufrufer `schreibeSynopsenUndReichereAn` in einem Wegwerf-Ordner (`AK_ROOT`), ohne Netz und
 * ohne Bestand.
 *
 *   npx tsx pipeline/check-prime-sammelseite.ts
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FranchiseMember } from '../shared/franchise-typ.ts'
import type { StreamLink, Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-prime-sammelseite-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data/curated'), { recursive: true })
mkdirSync(join(wurzel, 'public/data'), { recursive: true })
const { messungJeSeite, titelDerSammelseite } = await import('./lib/prime-sammelseite.ts')
const { belegteSammelseiten, gibPrimeSammelseitenWeiter } = await import('./bau/13-1-prime-sammelseite.ts')
const { schreibeSynopsenUndReichereAn } = await import('./bau/13-1-anreichern.ts')
const { kennzeichneBelegeAusDateien } = await import('./bau/beleg-art-laden.ts')
type Quellen = Parameters<typeof gibPrimeSammelseitenWeiter>[1]
type Beleg = Quellen['belege'][number]

const P = 'https://www.amazon.de/gp/video/detail/'
const tv = (id: number, jpStart: string | undefined, episodes: number | undefined, mehr: Partial<FranchiseMember> = {}): FranchiseMember => ({ id, name: `T${id}`, format: 'TV', jpStart, jpYear: jpStart ? Number(jpStart.slice(0, 4)) : undefined, episodes, ...mehr })
const beleg = (anilistId: number, seite: string, folgen: number, abos = 'Prime, aniversede', mehr: Partial<Beleg> & { zweiteQuelle?: string; platform?: string } = {}): Beleg => ({
  anilistId,
  platform: 'primevideo',
  url: P + seite,
  dub: true,
  checkedAt: '2026-08-25',
  note: `Tonspuren: Deutsch, 日本語 — Amazon-Seite ${seite}: alle ${folgen} Folgen geprüft, Abos: ${abos}, zugang=abo_und_kauf`,
  ...mehr,
})
const prime = (seite: string, mehr: Partial<StreamLink> = {}): StreamLink => ({ platform: 'primevideo', url: P + seite, zugang: 'abo', dub: true, ...mehr }) as StreamLink
const titel = (t: FranchiseMember, ...streams: StreamLink[]): Title => ({ id: t.id, slug: `t-${t.id}`, titleDe: t.name, format: t.format, episodes: t.episodes, streams }) as unknown as Title
const KANAL = ' — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg'

/* ---------- Die Folgensumme ---------- */

const TEUFEL = [tv(900001, '2013-04-04', 13), tv(900002, '2022-07-14', 12), tv(900003, '2022-07-17', 24, { format: 'ONA', beiwerk: true }), tv(900004, '2023-07-13', 12)]
const DANDY = [tv(900011, '2014-01-05', 13), tv(900012, '2014-07-06', 13), tv(900013, '2014-07-21', 3, { format: 'SPECIAL', beiwerk: true })]
const ASTERISK = [tv(900021, '2015-10-03', 12), tv(900022, '2016-04-02', 12), tv(900023, '2016-01-15', 8, { format: 'ONA', beiwerk: true })]
const summe = (traeger: number, folgen: number, reihe: FranchiseMember[], am = '2026-08-25'): string => titelDerSammelseite(traeger, folgen, am, reihe)?.map((a) => `${a.id} ${a.von}–${a.bis}`).join(', ') ?? 'offen'

assert.equal(summe(900002, 24, TEUFEL), '900002 1–12, 900004 13–24', 'The Devil Is a Part-Timer! II: der Mini Anime mit 24 Folgen ist Beiwerk und keine zweite Erklärung')
assert.equal(summe(900011, 26, DANDY), '900011 1–13, 900012 14–26', 'Space Dandy: das Special bleibt ohne Weg')
assert.equal(summe(900012, 26, [...DANDY].reverse()), '900011 1–13, 900012 14–26', 'vom zweiten Teil aus und in anderer Reihenfolge dasselbe')
assert.equal(summe(900021, 24, ASTERISK), '900021 1–12, 900022 13–24', 'The Asterisk War')

/* Die Summe geht nicht auf: eine Folge mehr, eine weniger, und eine Staffel allein. */
assert.equal(summe(900002, 25, TEUFEL), 'offen', '13 + 12 ginge auf, 12 + 12 und eine Bonusfolge auch')
assert.equal(summe(900002, 26, TEUFEL), 'offen', '12 + 12 und zwei Bonusfolgen')
assert.equal(summe(900002, 23, TEUFEL), 'offen')
assert.equal(summe(900002, 12, TEUFEL), 'offen')
assert.equal(summe(900099, 24, TEUFEL), 'offen', 'der Träger steht nicht in der Reihe')
assert.equal(summe(900001, 13, [TEUFEL[0]!, tv(900002, '2022-07-14', 25)]), 'offen', 'die Seite einer einzigen Staffel ist keine Sammelseite')

/* Drei Titel: Dr. Stone: Science Future mit 12 + 12 + 13 geht auf; mit 24 passt der mittlere Teil zu beiden Nachbarn und bleibt offen. */
const DREI = [tv(900031, '2025-01-09', 12), tv(900032, '2025-07-10', 12), tv(900033, '2026-04-02', 13)]
assert.equal(summe(900032, 37, DREI), '900031 1–12, 900032 13–24, 900033 25–37')
const GLEICH = [tv(900031, '2025-01-09', 12), tv(900032, '2025-07-10', 12), tv(900033, '2026-04-02', 12)]
assert.equal(summe(900032, 24, GLEICH), 'offen', 'davor oder danach: zwei Ketten')
assert.equal(summe(900031, 24, GLEICH), '900031 1–12, 900032 13–24', 'am Rand gibt es nur eine')
assert.equal(summe(900031, 24, [GLEICH[0]!, tv(900032, '2025-07-10', undefined), GLEICH[2]!]), 'offen', 'eine Staffel ohne Folgenzahl dazwischen')
assert.equal(summe(900031, 24, [GLEICH[0]!, tv(900032, '2025-07-10', 12, { ohneSynchro: true }), GLEICH[2]!]), '900031 1–12, 900032 13–24', 'ein Teil ohne deutsche Fassung zählt mit, der dritte Titel bekommt nichts')

assert.equal(summe(900032, 24, [tv(900030, '2023-01-09', 12), tv(900031, '2024-01-09', undefined), tv(900032, '2025-07-10', 12), GLEICH[2]!]), '900032 1–12, 900033 13–24', 'über eine Staffel ohne Folgenzahl reicht keine zweite Kette')

/* Special dazwischen (Sword Art Online: War of Underworld, 12 + Folge 12.5 + 11): die 23 sind die beiden Staffeln. Mit 24 zählte die Seite es mit: offen. */
const SPECIAL = [tv(900041, '2019-10-13', 12), tv(900042, '2020-07-05', 1, { format: 'SPECIAL', beiwerk: true }), tv(900043, '2020-07-12', 11)]
assert.equal(summe(900041, 23, SPECIAL), '900041 1–12, 900043 13–23')
assert.equal(summe(900041, 24, SPECIAL), 'offen')
/* Ein Special, das die Zahl allein mit dem Träger erklärt (Freezing: 12 + 6), ist eine zweite Erklärung; eines mit ein oder zwei Folgen nicht. */
const OVA = [tv(900051, '2011-01-08', 12), tv(900052, '2011-05-01', 12, { format: 'OVA', beiwerk: true }), tv(900053, '2013-10-04', 12)]
assert.equal(summe(900051, 24, OVA), 'offen')
assert.equal(summe(900054, 15, [tv(900054, '2011-01-08', 12), tv(900055, '2011-05-01', 3, { format: 'OVA', beiwerk: true }), tv(900056, '2013-10-04', 3)]), 'offen', 'drei Folgen: zwei Erklärungen')
assert.equal(summe(900057, 13, [tv(900057, '2011-01-08', 12), tv(900058, '2013-10-04', 1)]), 'offen', 'eine einzelne Folge geht mit jeder Bonusfolge auf')
assert.equal(summe(900057, 14, [tv(900057, '2011-01-08', 12), tv(900058, '2013-10-04', 2)]), 'offen', 'zwei Folgen ebenso')
assert.equal(summe(900057, 15, [tv(900057, '2011-01-08', 12), tv(900058, '2013-10-04', 3)]), '900057 1–12, 900058 13–15', 'drei Folgen sind eine Staffel')

/* The Ancient Magus’ Bride: Staffel 1 hat allein 24 Folgen, die Seite von Staffel 2 (12 + 12) kann sie sein. */
const MAGUS = [tv(900061, '2017-10-08', 24), tv(900062, '2023-04-06', 12), tv(900063, '2023-10-05', 12)]
assert.equal(summe(900062, 24, MAGUS), 'offen')
for (const [n, soll] of [[21, '900062 1–12, 900063 13–24'], [22, 'offen'], [23, 'offen'], [25, '900062 1–12, 900063 13–24']] as const) {
  assert.equal(summe(900062, 24, [tv(900061, '2017-10-08', n), ...MAGUS.slice(1)]), soll, `Staffel 1 mit ${n} Folgen`)
}
/* Die Schleim-Tagebücher: ein Ableger zwischen den Hälften ergänzt jede von ihnen zu 24. */
assert.equal(summe(900071, 24, [tv(900071, '2021-01-12', 12), tv(900072, '2021-04-06', 12, { eigenesWerk: true }), tv(900073, '2021-07-06', 12)]), 'offen')

/* Ein Startmonat ohne Tag reicht nicht. */
assert.equal(summe(900081, 25, [tv(900081, '2022-04-09', 12), tv(900082, '2022-10', 13)]), 'offen')

/* Reihenfolge nicht belegt: derselbe Starttag, nur ein Jahr, gar kein Jahr; eine angekündigte Staffel in einem späteren Jahr stört nicht. */
const PAAR = [tv(900081, '2022-04-09', 12), tv(900082, '2022-10-01', 13)]
assert.equal(summe(900081, 25, PAAR), '900081 1–12, 900082 13–25')
assert.equal(summe(900081, 25, [...PAAR, tv(900083, '2022-10-01', 12)]), 'offen', 'zwei Staffeln vom selben Tag')
assert.equal(summe(900081, 25, [PAAR[0]!, tv(900082, '2022-04-09', 13)]), 'offen', 'beide Teile vom selben Tag')
assert.equal(summe(900081, 25, [...PAAR, tv(900083, '2022', undefined)]), 'offen', 'eine Staffel aus demselben Jahr ohne Tag')
assert.equal(summe(900081, 25, [...PAAR, tv(900083, undefined, undefined)]), 'offen', 'eine Staffel ganz ohne Jahr')
assert.equal(summe(900081, 25, [...PAAR, tv(900083, '2027', undefined)]), '900081 1–12, 900082 13–25')
assert.equal(summe(900081, 25, [...PAAR, tv(900083, '2021', undefined)]), '900081 1–12, 900082 13–25')
assert.equal(summe(900081, 25, [PAAR[0]!, tv(900082, '2022-10-01', 13, { remakeVon: 900081 })]), 'offen', 'eine Neuverfilmung ist keine zweite Hälfte')
assert.equal(summe(900081, 25, [PAAR[0]!, tv(900082, '2022-10-01', 13, { neueZaehlung: true })]), 'offen', 'eine Unterreihe auch nicht')
assert.equal(summe(900081, 25, PAAR, '2022-09-30'), 'offen', 'am Tag der Messung war der zweite Teil nicht angelaufen')
assert.equal(summe(900081, 25, PAAR, '2022-10-01'), '900081 1–12, 900082 13–25')

/* ---------- Was auf der Seite gemessen ist ---------- */

const ton = (...belege: Beleg[]): string => [...messungJeSeite(belege).values()].map((m) => `${m.folgen} ${m.am} ${m.ton}`).join()
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24)), '24 2026-08-25 deutsch')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24, 'aniversede', { note: `${beleg(1, 'B0TEUFEL24', 24).note}${KANAL}` })), '24 2026-08-25 offen', 'auf einem Kanal-Titel belegt Amazon keine Folge')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24, '', { note: 'Tonspuren: English, 日本語 — Amazon-Seite B0TEUFEL24: alle 24 Folgen geprüft' })), '24 2026-08-25 ohne')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24, '', { note: 'Amazon-Seite B0TEUFEL24: alle 24 Folgen geprüft' })), '24 2026-08-25 ohne', 'keine Tonspur genannt')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24, '', { dub: false })), '24 2026-08-25 ohne')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24, '', { available: false })), '24 2026-08-25 ohne')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24, '', { dubRanges: [{ dub: true }] })), '24 2026-08-25 offen', 'Bereiche zählen in der Staffel des gemeldeten Titels')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24, '', { note: 'Folgen 1–12 mit deutschem Ton — Tonspuren: Deutsch — Amazon-Seite B0TEUFEL24: alle 24 Folgen geprüft' })), '24 2026-08-25 offen')
/* Re: Hamatora: dieselben zwölf Folgen zweimal. Eine spätere Messung ohne Bereiche macht die Seite nicht zur Sammelseite. */
const hamatora = beleg(1, 'B0HAMATORA', 24, '', { note: 'Folgen 1–12 mit deutschem Ton, Folgen 13–24 ohne deutschen Ton — Tonspuren: Deutsch — Amazon-Seite B0HAMATORA: alle 24 Folgen geprüft' })
assert.equal(ton(hamatora, beleg(1, 'B0HAMATORA', 24, '', { checkedAt: '2026-09-28' })), '24 2026-09-28 gemischt')
assert.equal(ton(beleg(1, 'B0HAMATORA', 24, '', { dubRanges: [{ dub: true }, { dub: false }] })), '24 2026-08-25 gemischt')
/* Der jüngste Tag gilt, an einem Tag der schwächste Beleg; die Reihenfolge der Zeilen ist gleich. */
const alt = beleg(1, 'B0TEUFEL24', 24, '', { dub: false, checkedAt: '2026-08-01' })
for (const liste of [[alt, beleg(1, 'B0TEUFEL24', 24)], [beleg(1, 'B0TEUFEL24', 24), alt]]) assert.equal(ton(...liste), '24 2026-08-25 deutsch')
const gleichTag = { ...alt, checkedAt: '2026-08-25' }
for (const liste of [[gleichTag, beleg(1, 'B0TEUFEL24', 24)], [beleg(1, 'B0TEUFEL24', 24), gleichTag]]) assert.equal(ton(...liste), '24 2026-08-25 ohne')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24), beleg(1, 'B0TEUFEL24', 24, '', { checkedAt: '2026-09-28', note: 'Tonspuren: Deutsch — Amazon-Seite B0TEUFEL24: nur 12 von 24 Folgen geladen' })), '24 2026-09-28 offen', 'eine halbe Liste misst nicht jede Folge')
assert.equal(ton(beleg(1, 'B0TEUFEL24', 24, '', { note: 'Tonspuren: Deutsch — Amazon-Seite B0TEUFEL24: Film geprüft' })), '', 'ohne Folgenzahl keine Messung')

/* ---------- Der Weg am Geschwistertitel ---------- */

const neuerWeg = (reihe: FranchiseMember[], titles: Title[], belege: Beleg[], mehr: Partial<Quellen> = {}) =>
  gibPrimeSammelseitenWeiter(titles, { reihen: [[tv(900900, '2001-01-01', 12)], reihe], belege, checks: [], gtiBelegt: {}, istTot: () => false, ...mehr })
const wege = (t: Title): string[] => t.streams.map((s) => [s.url.slice(-10), s.dub, s.zugang, s.kanal ?? '', (s.kanaele ?? []).join('+'), s.imPrimeAbo ? 'Prime' : '', s.teilBereich ? `${s.teilBereich.von}–${s.teilBereich.bis}` : '', (s.dubRanges ?? []).map((r) => `${r.from}-${r.to}`).join(), s.sharedWith].join('|'))
const nichts = { neu: [] as string[], schonGezeigt: 0, voll: 0, verneint: 0, ohneDeutsch: 0 }

/* The Devil Is a Part-Timer! II – Teil 2: nur ein Aniverse-Bezugsweg zu einer anderen Seite; die Seite ist im Prime-Abo und ganz deutsch. */
const teufelTitel = (): Title[] => {
  const zwei = titel(TEUFEL[3]!)
  zwei.watchLinks = [{ name: 'Amazon Prime (Aniverse)', url: `${P}B0GHXTRS6B`, kind: 'stream', zugang: 'abo' }]
  return [titel(TEUFEL[0]!), titel(TEUFEL[1]!, prime('B0C9FJN9TB', { kanaele: ['aniverse'], imPrimeAbo: true, dubBeleg: 'hand@2026-08-25' })), zwei]
}
const teufel = teufelTitel()
assert.deepEqual(neuerWeg(TEUFEL, teufel, [beleg(900002, 'B0C9FJN9TB', 24)]), { ...nichts, neu: ['900004 B0C9FJN9TB 13–24 deutsch'] })
assert.deepEqual(teufel.map(wege), [[], ['B0C9FJN9TB|true|abo||aniverse|Prime|||2'], ['B0C9FJN9TB|true|abo||aniverse|Prime|13–24|1-12|2']])
assert.equal(teufel[2]!.streams[0]!.dubBeleg, undefined, 'der Beleg nennt den anderen Titel, die Belegart kommt erst mit belegteSammelseiten')
assert.notEqual(teufel[2]!.streams[0]!.kanaele, teufel[1]!.streams[0]!.kanaele, 'eigene Liste, spätere Schritte ändern sie je Weg')
assert.deepEqual(neuerWeg(TEUFEL, teufel, [beleg(900002, 'B0C9FJN9TB', 24)]), { ...nichts, schonGezeigt: 2 }, 'ein zweiter Lauf legt nichts doppelt an')

/* Space Dandy: Staffel 1 kennt das Abo, Staffel 2 den Kauf; jede bekommt den Zugang der anderen. */
const dandy = [titel(DANDY[0]!, prime('B0CH88PCPB', { kanaele: ['Crunchyroll'], imPrimeAbo: true })), titel(DANDY[1]!, prime('B0CJL3MC84', { zugang: 'kauf' })), titel(DANDY[2]!)]
const dandyBelege = [beleg(900011, 'B0CH88PCPB', 26), beleg(900012, 'B0CJL3MC84', 26, 'keine Angabe')]
assert.deepEqual(neuerWeg(DANDY, dandy, dandyBelege), { ...nichts, neu: ['900012 B0CH88PCPB 14–26 deutsch', '900011 B0CJL3MC84 1–13 deutsch'] })
assert.deepEqual(dandy.map(wege), [
  ['B0CH88PCPB|true|abo||Crunchyroll|Prime|||2', 'B0CJL3MC84|true|kauf||||1–13|1-13|2'],
  ['B0CJL3MC84|true|kauf||||||2', 'B0CH88PCPB|true|abo||Crunchyroll|Prime|14–26|1-13|2'],
  [],
])

/* The Asterisk War II: Kanal-Seite, der Ton der zweiten Hälfte ist nicht belegt. Der Weg kommt ohne Sprachurteil, auch wenn der Träger eine zweite Quelle hat. */
const asteriskBeleg = beleg(900021, 'B0C7JVLPDR', 24, 'aniversede', { note: `Tonspuren: Deutsch — Amazon-Seite B0C7JVLPDR: alle 24 Folgen geprüft, Abos: aniversede, zugang=abo_und_kauf${KANAL}`, zweiteQuelle: 'Anime2You' })
const asterisk = (...zwei: StreamLink[]): Title[] => [titel(ASTERISK[0]!, prime('B0C7JVLPDR', { kanal: 'aniverse' })), titel(ASTERISK[1]!, ...zwei)]
const a = asterisk()
assert.deepEqual(neuerWeg(ASTERISK, a, [asteriskBeleg]), { ...nichts, neu: ['900022 B0C7JVLPDR 13–24'] })
assert.deepEqual(wege(a[1]!), ['B0C7JVLPDR||abo|aniverse|||13–24||2'])

/* Schon gezeigt: gleiche Adresse als Bezugsweg, gleiche Ausgabe (gti) unter anderer Adresse, gleicher Kanal, das Prime-Abo, ein Abo ohne Angabe. */
const versuch = (zwei: StreamLink[], bezug: Title['watchLinks'] = undefined, mehr: Partial<Quellen> = {}) => {
  const t = asterisk(...zwei)
  if (bezug) t[1]!.watchLinks = bezug
  const z = neuerWeg(ASTERISK, t, [asteriskBeleg], mehr)
  assert.equal(t[1]!.streams.length, zwei.length + z.neu.length)
  return z
}
const schon = { ...nichts, schonGezeigt: 1 }
const neu = { ...nichts, neu: ['900022 B0C7JVLPDR 13–24'] }
const GTI = { 'amazon:b0c7jvlpdr': 'amzn1.dv.gti.1', 'amazon:b0andere01': 'amzn1.dv.gti.1', 'amazon:b0andere02': 'amzn1.dv.gti.2' }
const bezugsweg = (name: string, seite: string, mehr: object = {}) => [{ name, url: P + seite, kind: 'stream' as const, zugang: 'abo' as const, ...mehr }]
assert.deepEqual(versuch([], bezugsweg('Amazon Prime (Crunchyroll)', 'B0C7JVLPDR')), schon, 'dieselbe Adresse')
assert.deepEqual(versuch([], bezugsweg('Amazon Prime (Crunchyroll)', 'B0ANDERE01'), { gtiBelegt: GTI }), schon, 'dieselbe gti')
assert.deepEqual(versuch([], bezugsweg('Amazon Prime (Crunchyroll)', 'B0ANDERE02'), { gtiBelegt: GTI }), neu, 'andere gti, anderer Kanal')
assert.deepEqual(versuch([], bezugsweg('Amazon Prime (Crunchyroll)', 'B0ANDERE03')), neu, 'zwei unbekannte Ausgaben sind nicht dieselbe')
assert.deepEqual(versuch([], bezugsweg('Amazon Prime (Aniverse)', 'B0ANDERE02')), schon, 'derselbe Kanal')
assert.deepEqual(versuch([], bezugsweg('Amazon Prime (Aniverse)', 'B0ANDERE02', { kind: 'buy' })), neu, 'ein Kaufweg ist kein Kanal')
assert.deepEqual(versuch([], bezugsweg('Amazon Prime (Aniverse)', 'B0ANDERE02', { zugang: 'kauf' })), neu, 'im Kanal nur zu kaufen')
assert.deepEqual(versuch([prime('B0ANDERE02', { kanal: 'Aniverse' })]), schon)
assert.deepEqual(versuch([prime('B0ANDERE02', { kanaele: ['ADN', 'aniverse'] })]), schon)
assert.deepEqual(versuch([prime('B0ANDERE02', { kanal: 'ADN' })]), neu)
assert.deepEqual(versuch([prime('B0ANDERE02', { kanaele: ['ADN', 'Crunchyroll'] })]), neu)
assert.deepEqual(versuch([prime('B0ANDERE02', { kanal: 'ADN', imPrimeAbo: true })]), schon, 'im Prime-Abo braucht es keinen Kanal')
assert.deepEqual(versuch([prime('B0ANDERE02')]), schon, 'ein Abo ohne Angabe')
assert.deepEqual(versuch([prime('B0ANDERE02', { zugang: 'kauf' })]), neu, 'ein Kauf ersetzt kein Abo')
assert.deepEqual(versuch([prime('B0ANDERE02', { entferntAm: '2026-12-01' })]), neu, 'ein Vermerk ist kein Weg')
assert.deepEqual(versuch([prime('B0ANDERE02', { zugang: 'kauf' }), prime('B0ANDERE03', { kanal: 'ADN' })]), { ...nichts, voll: 1 }, 'kein dritter Prime-Weg')
assert.deepEqual(versuch([prime('B0ANDERE02', { zugang: 'kauf' }), { ...prime('B0ANDERE03'), platform: 'netflix' }]), neu, 'andere Anbieter zählen nicht')

/* Verneint: tote Adresse, Nein am Titel für die Seite, für den Anbieter, und ein Nein neben einem Ja derselben Adresse. */
const nein = { ...nichts, verneint: 1 }
const check = (mehr: object) => ({ checks: [{ anilistId: 900022, platform: 'primevideo', checkedAt: '2026-12-01', ...mehr }] as Quellen['checks'] })
assert.deepEqual(versuch([], undefined, { istTot: (url) => url === `${P}B0C7JVLPDR` }), nein)
assert.deepEqual(versuch([], undefined, check({ url: `${P}B0C7JVLPDR`, dub: false })), nein)
assert.deepEqual(versuch([], undefined, check({ available: false })), nein)
assert.deepEqual(versuch([], undefined, { checks: [...check({ url: `${P}B0C7JVLPDR`, dub: false }).checks, ...check({ url: `${P}B0C7JVLPDR`, dub: true }).checks] }), nein)
assert.deepEqual(versuch([], undefined, check({ url: `${P}B0ANDERE09`, dub: true })), neu)

/* Nicht weitergegeben: gemischte Seite, Seite ohne Deutsch, Weg mit Nein, entfernter Weg, Suchadresse, anderer Anbieter, unbekannte Reihe. */
const mitTraeger = (weg: StreamLink, belege: Beleg[] = [asteriskBeleg], mehr: Partial<Quellen> = {}) => neuerWeg(ASTERISK, [titel(ASTERISK[0]!, weg), titel(ASTERISK[1]!)], belege, mehr)
assert.deepEqual(mitTraeger(prime('B0HAMATORA'), [hamatora]), { ...nichts, ohneDeutsch: 1 })
assert.deepEqual(mitTraeger(prime('B0C7JVLPDR', { dub: undefined }), [{ ...asteriskBeleg, dub: undefined }]), { ...nichts, ohneDeutsch: 1 })
assert.deepEqual(mitTraeger(prime('B0C7JVLPDR', { dub: undefined })), neu, 'ein Weg ohne Urteil am Träger genügt')
assert.deepEqual(mitTraeger(prime('B0C7JVLPDR', { dub: false })), nichts)
assert.deepEqual(mitTraeger(prime('B0C7JVLPDR', { entferntAm: '2026-12-01' })), nichts)
assert.deepEqual(mitTraeger(prime('', { url: 'https://www.amazon.de/s?k=Asterisk&i=instant-video', seite: `${P}B0C7JVLPDR` })), nichts)
assert.deepEqual(mitTraeger({ ...prime('B0C7JVLPDR'), platform: 'aniverse' }), nichts)
assert.deepEqual(mitTraeger(prime('B0C7JVLPDR'), [asteriskBeleg], { reihen: [] }), nichts)
assert.deepEqual(mitTraeger(prime('B0UNBEKANN')), nichts, 'ohne Messung')
assert.deepEqual(neuerWeg(ASTERISK, [titel(ASTERISK[0]!, prime('B0C7JVLPDR'))], [asteriskBeleg]), nichts, 'der andere Teil steht nicht im Bestand')
/* Der Weg nennt die Seite im Feld `seite` (gti-Brücke): Beides geht mit. */
const bruecke = [titel(ASTERISK[0]!, prime('', { url: 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.1', seite: `${P}B0C7JVLPDR` })), titel(ASTERISK[1]!)]
assert.deepEqual(neuerWeg(ASTERISK, bruecke, [asteriskBeleg]), neu)
assert.equal(bruecke[1]!.streams[0]!.seite, `${P}B0C7JVLPDR`)

/* Zwei Seiten für denselben Platz: die mit gemessenem Ton zuerst, sonst die jüngere. */
const zweiSeiten = (am: [string, string], kanalErste: boolean): string => {
  const t = [titel(ASTERISK[0]!, prime('B0ERSTE024', { kanal: 'ADN' }), prime('B0ZWEITE24', { kanal: 'ADN' })), titel(ASTERISK[1]!)]
  const erste = beleg(900021, 'B0ERSTE024', 24, '', { checkedAt: am[0] })
  return neuerWeg(ASTERISK, t, [kanalErste ? { ...erste, note: erste.note + KANAL } : erste, beleg(900021, 'B0ZWEITE24', 24, '', { checkedAt: am[1] })]).neu.join()
}
assert.equal(zweiSeiten(['2026-12-01', '2026-08-01'], false), '900022 B0ERSTE024 13–24 deutsch')
assert.equal(zweiSeiten(['2026-08-01', '2026-12-01'], false), '900022 B0ZWEITE24 13–24 deutsch')
assert.equal(zweiSeiten(['2026-12-01', '2026-08-01'], true), '900022 B0ZWEITE24 13–24 deutsch')

/* ---------- Der Beleg am neuen Weg ---------- */

const teil = { teilBereich: { von: 13, bis: 24 } }
const tage = (weg: StreamLink, b: Beleg): [string, string][] => [...belegteSammelseiten([titel(TEUFEL[3]!, weg)], [b])]
assert.deepEqual(tage(prime('B0C9FJN9TB', teil), beleg(900002, 'B0C9FJN9TB', 24)), [['900004|amazon:b0c9fjn9tb', '2026-08-25']])
assert.deepEqual(tage(prime('B0C9FJN9TB'), beleg(900002, 'B0C9FJN9TB', 24)), [], 'ein Weg ohne Abschnitt ist nicht weitergegeben')
assert.deepEqual(tage(prime('B0C9FJN9TB', { ...teil, dub: undefined }), beleg(900002, 'B0C9FJN9TB', 24)), [])
assert.deepEqual(tage(prime('B0C7JVLPDR', teil), asteriskBeleg), [], 'eine Kanal-Seite belegt nichts')
assert.deepEqual(tage(prime('B0C9FJN9TB', { ...teil, dubAbgeleitet: 'kanal-erbt' }), beleg(900002, 'B0C9FJN9TB', 24)), [], 'ein geerbtes Ja hat keinen Prüftag')

/* ---------- Der Bau: Anreichern (13-1) legt den Weg an, die Belegart nennt den Prüftag ---------- */

try {
  const schreibe = (datei: string, inhalt: unknown): void => writeFileSync(join(wurzel, datei), JSON.stringify(inhalt))
  schreibe('data/dub-confirmed.yaml', [beleg(900002, 'B0C9FJN9TB', 24), { ...asteriskBeleg, zweiteQuelle: 'Anime2You' }])
  schreibe('data/amazon-gti-belegt.json', { 'amazon:b0c7jvlpdr': 'amzn1.dv.gti.7', 'amazon:b0gleich07': 'amzn1.dv.gti.7' })
  schreibe('public/data/franchises.json', { 900001: TEUFEL, 900021: ASTERISK })
  const bau = (istTot: (url: string) => boolean, bezug?: Title['watchLinks']): Title[] => {
    const alle = [...teufelTitel(), ...asterisk()]
    alle[1]!.streams = [prime('B0C9FJN9TB')] // Kanäle und Prime-Abo setzt der Schritt davor aus dem Beleg
    alle[4]!.watchLinks = bezug
    schreibeSynopsenUndReichereAn({ allTitles: alle, releases: [], kanalJeAdresse: new Map(), istTot })
    return alle
  }
  const fertig = bau(() => false)
  assert.deepEqual(wege(fertig[2]!), ['B0C9FJN9TB|true|abo||aniverse|Prime|13–24|1-12|2'])
  assert.deepEqual(wege(fertig[4]!), ['B0C7JVLPDR||abo|aniverse|||13–24||2'])
  kennzeichneBelegeAusDateien(fertig, new Set(), [])
  assert.deepEqual(fertig.map((t) => t.streams.map((s) => s.dubBeleg ?? '')), [[], ['hand@2026-08-25'], ['hand@2026-08-25'], ['hand@2026-08-25'], ['']])
  assert.deepEqual(wege(bau((url) => url.endsWith('B0C9FJN9TB'))[2]!), [], 'die Tot-Frage kommt beim Schritt an')
  assert.deepEqual(wege(bau(() => false, bezugsweg('Amazon Prime (Crunchyroll)', 'B0GLEICH07'))[4]!), [], 'gleiche gti laut amazon-gti-belegt.json')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('check-prime-sammelseite ✓')
