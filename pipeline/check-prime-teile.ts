/**
 * Amazon verkauft Staffeln in Teilen mit eigener Seite (02.01.2027, Nana: gezeigt waren 12 von 47 Folgen). Hier: welche Folgen jede Seite belegt
 * zeigt (`lib/prime-teile.ts`), und was der Bau daraus macht (`bau/13-1-prime-teile.ts`). Die Seiten sind echte (`fixtures/prime-teile.ts`),
 * die Kennungen erfunden. Ohne Netz und ohne Bestand.
 *
 *   npx tsx pipeline/check-prime-teile.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { kanalUndZugangJeAdresse } from './bau/09-1-1-beleg-index.ts'
import { setzePrimeTeile, type TeileBilanz } from './bau/13-1-prime-teile.ts'
import { alsDateien, BAKUGAN, HYOUKA, LAYTON, NANA, PERRINE, POKEMON_XY, TUMBLE_LEAF, ZEXAL, type EchterTitel } from './fixtures/prime-teile.ts'
import { zugangAusNotiz } from './lib/amazon-adresse.ts'
import { gtiAusNotiz } from './lib/amazon-gti.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { merkeGesperrte } from './lib/staffelseite-gesperrt.ts'
import { folgenLeser } from './lib/prime-teile-folgen.ts'
import { teileDesTitels } from './lib/prime-teile.ts'
import type { StreamLink, Title } from '../shared/types.ts'

const anzahl = (s: EchterTitel['seiten'][number]): number => s.anzahl ?? s.folgen.split(' ').length
const spannen = (l: readonly { von: number; bis: number }[]): string => l.map((s) => (s.von === s.bis ? `${s.von}` : `${s.von}–${s.bis}`)).join(', ')

/** Die Teile als Text, „Seite 1–12 | Seite 13–24“, dahinter die Seiten ohne Bereich mit Grund. */
function teile(t: EchterTitel, mehr: { hand?: Record<string, number[]>; seiten?: EchterTitel['seiten'] } = {}): string {
  const echte = mehr.seiten ?? t.seiten
  const { folgen, zugeordnet } = alsDateien([{ ...t, seiten: echte }])
  const seiten = echte.map((s) => ({ seite: s.seite, folgen: anzahl(s), tage: new Set([s.tag]), handFolgen: mehr.hand?.[s.seite] }))
  const u = teileDesTitels(t.id, t.folgenzahl, seiten, folgenLeser(folgen, zugeordnet, seiten))
  return [...u.teile.map((x) => `${x.seite} ${spannen(x.spannen)}`), ...u.ohne.map((x) => `${x.seite}: ${x.grund}`)].join(' | ')
}
/** Eine Seite, deren Meldung ihre Treffer nennt. */
const seite = (name: string, folgen: string, mehr: Partial<EchterTitel['seiten'][number]> = {}): EchterTitel['seiten'][number] => ({
  seite: name,
  tag: '2026-09-28',
  gesehen: `2026-09-28T10:00:${String(name.charCodeAt(name.length - 1) % 60).padStart(2, '0')}Z`,
  folgen,
  gemeldet: folgen.split(' ').filter((f) => /^[0-9]+$/.test(f)).join(' '),
  ...mehr,
})
const werk = (folgenzahl: number, ...seiten: EchterTitel['seiten']): EchterTitel => ({ id: 900001, name: 'Werk', folgenzahl, seiten })

/* ---------- Die Anlassfälle ---------- */

assert.equal(teile(NANA), 'B0B6793P3C 1–12 | B0BZZHN931 13–24 | B0BYSQTVKG 25–36 | B0CHK4DQCW 37–47', 'die erste Seite kennt keine Meldung, die letzte zählt nach den Titeln 36–46')
assert.equal(teile(LAYTON), 'B07ZWDVZPF 1–10 | B0H2ZRY1SP 11–20 | B0H4NKY6QX 21–30 | B0GYMM17XW 31–40 | B0H3LRXK4T 41–50', 'die Seite ohne Treffer füllt den einzigen freien Platz')
assert.equal(teile(BAKUGAN), 'B09CFKMTNS 1–12 | B09CFNWS52 13–24 | B09CF4B3DJ 25–36 | B09CFNWHZ7 37–46', 'ein einzelner Treffer genügt, wenn die Summe aufgeht und die übrigen den Platz frei lassen')
assert.equal(teile(HYOUKA), 'B0B5JVJKCD 1–12 | B0DC75L8BJ 13–22', 'die dreizehnte Folge der ersten Seite ist die OVA')
assert.equal(teile(PERRINE), 'B018H8LJN8 14–26 | B018H8LM62 27–39 | B018MUSJGQ 40, 42–53', 'Folge 41 fehlt bei Amazon; 26 reicht bis zur nächsten Seite')
assert.equal(teile(ZEXAL), 'B0H1R11K51 1–49 | B0GWMY6WCP 50–73', 'die zweite Seite führt danach Zexal II')
assert.equal(teile(werk(20, seite('SEITEA', '1 2 3 4 5 6'), seite('SEITEB', 'F F F F 7 8'))), 'SEITEA 1–6 | SEITEB 7–8', 'vorn ein anderer Titel, hinten dieser: gemessen wird am eigenen Teil')
assert.equal(teile(POKEMON_XY), 'B01K0PL9AE 13–23, 25 | B073GDTGDK 24, 50–59 | B073GDKLVM 83–93', 'Folge 24 steht auf der fünften Seite')
assert.equal(teile(TUMBLE_LEAF), 'B0HCJS9PZM 1–13 | B0HF32H4BV 14–26 | B0HGXRNZFF 27–39 | B0HHK1NNK6 40–52', 'Cartoon: nur die zweite Datei kennt seine Folgen')
const HAND = { B0B6793P3C: [1, 2, 3], B0BYSQTVKG: [10, 11, 12] }
assert.equal(teile(NANA, { hand: HAND }), 'B0B6793P3C 1–3 | B0BYSQTVKG 10–12 | B0BZZHN931 13–24 | B0CHK4DQCW 36–46', 'ein Handbeleg gilt ohne Prüfung und schaltet die Summe ab')

/* ---------- Was nicht geraten wird ---------- */

const A = seite('SEITEA', '1 2 3 4 5 6')
const B = seite('SEITEB', '7 8 9 10 11 12')
assert.equal(teile(werk(20, A, B)), 'SEITEA 1–6 | SEITEB 7–12')
assert.equal(teile(werk(20, A, seite('SEITEB', '- - - - - -'))), 'SEITEA 1–6 | SEITEB: keine Folge zugeordnet')
assert.equal(teile(werk(20, A, seite('SEITEB', 'F F F F F F'))), 'SEITEA 1–6 | SEITEB: Folgen eines anderen Titels')
assert.equal(teile(werk(20, A, seite('SEITEB', '- - 9 - - -'))), 'SEITEA 1–6 | SEITEB: zu wenige Folgen zugeordnet', 'ein Treffer belegt keine Reihenfolge')
assert.equal(teile(werk(20, A, seite('SEITEB', '7 -'))), 'SEITEA 1–6 | SEITEB: zu wenige Folgen zugeordnet', 'auch nicht auf einer Seite mit zwei Folgen')
assert.equal(teile(werk(20, A, seite('SEITEB', '- - 9 10 - -'))), 'SEITEA 1–6 | SEITEB: zu wenige Folgen zugeordnet', 'zwei von sechs')
assert.equal(teile(werk(20, A, seite('SEITEB', '- - 9 10 11 -'))), 'SEITEA 1–6 | SEITEB 7–11', 'die Hälfte genügt; vorn schließt die Seite an, hinten steht nichts')
assert.equal(teile(werk(40, A, seite('SEITEB', '8 10 12 14 16 18'))), 'SEITEA 1–6 | SEITEB: zu wenige Folgen zugeordnet', 'sechs Spannen sind Folgentitel, die nicht passen')
assert.equal(teile(werk(40, A, seite('SEITEB', '8 10 12 13 14 15'))), 'SEITEA 1–6 | SEITEB 8, 10, 12–15', 'drei Spannen')
assert.equal(teile(werk(40, A, seite('SEITEB', '8 10 12 14 15 16'))), 'SEITEA 1–6 | SEITEB: zu wenige Folgen zugeordnet', 'vier nicht')
assert.equal(teile(werk(20, A, seite('SEITEB', '1 2 3 4 5 6'))), 'SEITEA 1–6 | SEITEB: dieselben Folgen wie eine andere Seite', 'zwei Ausgaben: die erste der Liste bleibt')
assert.equal(teile(werk(20, A, seite('SEITEB', '6 7 8 9 10 11'))), 'SEITEA 1–6 | SEITEB: dieselben Folgen wie eine andere Seite', 'auch bei einer gemeinsamen Folge')
assert.equal(teile(werk(20, A, seite('SEITEB', '7 8', { gemeldet: '7 8 9 10 11', anzahl: 4 }))), 'SEITEA 1–6 | SEITEB: mehr Folgen zugeordnet, als die Seite hat')
assert.equal(teile(werk(9, A, seite('SEITEB', '7 8 9 10 11 12'))), 'SEITEA 1–6 | SEITEB 7–9', 'Nummern über der Folgenzahl zählen nicht')

/* Die Meldung nennt die Seite an einem anderen Titel (Pokémon XY und XYZ): Seine Nummern sind nicht unsere. */
const ZWEI = [werk(40, A), { ...werk(40, seite('SEITEB', '7 8 9 10 11 12')), id: 900002 }]
const zweiTitel = alsDateien(ZWEI)
const beide = [A, ZWEI[1]!.seiten[0]!].map((s) => ({ seite: s.seite, folgen: 6, tage: new Set([s.tag]) }))
assert.deepEqual(teileDesTitels(900001, 40, beide, folgenLeser(zweiTitel.folgen, zweiTitel.zugeordnet, beide)).ohne, [{ seite: 'SEITEB', grund: 'Folgen eines anderen Titels' }])

/* Dazwischen: nur, wo die Folgen gleich weit auseinanderliegen wie ihre Stellen. */
assert.equal(teile(werk(40, A, seite('SEITEB', '20 - - 23 24 25'))), 'SEITEA 1–6 | SEITEB 20–25')
assert.equal(teile(werk(40, A, seite('SEITEB', '20 - - 24 25 26'))), 'SEITEA 1–6 | SEITEB 20, 24–26', 'eine fehlt bei Amazon, welche, steht nicht fest')
assert.equal(teile(werk(40, A, seite('SEITEB', '20 21 22 23 24 25', { gemeldet: '20 23 24 25', anzahl: 7 }))), 'SEITEA 1–6 | SEITEB 20, 23–25', 'sieben gemessen, sechs im Lauf: Die Stellen gelten nicht')

/* Rand: nur bis zur nächsten Seite, zum Anfang oder zum Ende. */
const rand = (b: string, n = 40): string => teile(werk(n, A, seite('SEITEB', b)))
assert.equal(rand('- 8 9 10 11 12'), 'SEITEA 1–6 | SEITEB 7–12', 'vorn stößt sie an Folge 6')
assert.equal(rand('- 9 10 11 12 13'), 'SEITEA 1–6 | SEITEB 9–13', 'eine Folge Abstand')
assert.equal(rand('- 7 8 9 10 11'), 'SEITEA 1–6 | SEITEB 7–11', 'Folge 6 gehört der anderen Seite')
assert.equal(rand('35 36 37 38 39 -'), 'SEITEA 1–6 | SEITEB 35–40', 'hinten stößt sie ans Ende')
assert.equal(rand('34 35 36 37 38 -'), 'SEITEA 1–6 | SEITEB 34–38')
assert.equal(rand('36 37 38 39 40 -'), 'SEITEA 1–6 | SEITEB 36–40')
assert.equal(teile(werk(40, seite('SEITEA', '- 2 3 4 5 6'), B)), 'SEITEA 1–6 | SEITEB 7–12', 'vorn steht der Anfang')
assert.equal(teile(werk(40, seite('SEITEA', '1 2 3 4 5 -'), seite('SEITEB', '- 8 9 10 11 12'))), 'SEITEA 1–6 | SEITEB 7–12', 'beide Ränder stoßen aneinander')
assert.equal(teile(werk(40, A, seite('SEITEB', '- 8 9 10 F F'))), 'SEITEA 1–6 | SEITEB 8–10', 'auf einer Seite zweier Titel gibt es keinen Rand')

/* Summe: Jede Bedingung allein. */
const C = seite('SEITEC', '13 14 15 16 17 18')
assert.equal(teile(werk(18, A, seite('SEITEB', '8 9 10 11 12 13'), seite('SEITEC', '14 15 16 17 18 -'))), 'SEITEA 1–6 | SEITEB 7–12 | SEITEC 13–18', 'um eine Folge verrutscht')
assert.equal(teile(werk(18, A, seite('SEITEB', '9 10 11 12 13 14'), C)), 'SEITEA 1–6 | SEITEB 9–14 | SEITEC: dieselben Folgen wie eine andere Seite', 'um zwei Folgen: keine Verschiebung mehr')
assert.equal(teile(werk(19, A, seite('SEITEB', '8 9 10 11 12 13'), C)), 'SEITEA 1–6 | SEITEB 8–13 | SEITEC: dieselben Folgen wie eine andere Seite', 'die Summe geht nicht auf')
assert.equal(teile(werk(9, seite('SEITEA', '1 2 3 4 5 6 7 8'), seite('SEITEB', '-'))), 'SEITEA 1–8 | SEITEB: keine Folge zugeordnet', 'eine einzelne Folge passt davor wie dahinter')
assert.equal(teile(werk(18, A, seite('SEITEB', '- - - - - -'), C)), 'SEITEA 1–6 | SEITEB 7–12 | SEITEC 13–18', 'eine stumme Seite in der Mitte')
assert.equal(teile(werk(18, A, seite('SEITEB', '- - - - - -'), seite('SEITEC', '- - - - - -'))), 'SEITEA 1–6 | SEITEB: keine Folge zugeordnet | SEITEC: keine Folge zugeordnet', 'zwei stumme Seiten: Die Reihenfolge wäre geraten')
assert.equal(teile(werk(18, A, seite('SEITEB', '- - 9 - - -'), seite('SEITEC', '- - 15 - - -'))), 'SEITEA 1–6 | SEITEB: zu wenige Folgen zugeordnet | SEITEC: zu wenige Folgen zugeordnet', 'zwei Seiten mit je einem Treffer')
assert.equal(teile(werk(18, A, seite('SEITEB', '7 8 9 10 11 F'), C)), 'SEITEA 1–6 | SEITEB 7–11 | SEITEC 13–18', 'fremde Folgen: Die Summe ist Zufall')

/* Der herrenlose Lauf: am selben Berliner Tag, gleich lang, genau einer, mindestens zwei Treffer. */
const frei = (name: string, folgen: string, mehr: Partial<EchterTitel['seiten'][number]> = {}): EchterTitel['seiten'][number] => seite(name, folgen, { gemeldet: undefined, ...mehr })
const LAUF = frei('SEITEB', '7 8 9 10 11 12')
/** Gemessen sind Seite A und Seite B mit `n` Folgen; `laeufe` ist der Inhalt der Datei in ihrer Reihenfolge. */
function mitLaeufen(laeufe: EchterTitel['seiten'], n = 6): string {
  const { folgen, zugeordnet } = alsDateien([werk(40, ...laeufe)])
  const seiten = [A, LAUF].map((s) => ({ seite: s.seite, folgen: s === A ? 6 : n, tage: new Set([s.tag]) }))
  return teileDesTitels(900001, 40, seiten, folgenLeser(folgen, zugeordnet, seiten)).teile.map((x) => `${x.seite} ${spannen(x.spannen)}`).join(' | ')
}
const GEFUNDEN = 'SEITEA 1–6 | SEITEB 7–12'
assert.equal(mitLaeufen([A, LAUF]), GEFUNDEN)
assert.equal(mitLaeufen([A, { ...LAUF, gesehen: '2026-09-27T22:10:00Z' }]), GEFUNDEN, 'in Berlin ist es schon der 28.')
assert.equal(mitLaeufen([A, { ...LAUF, gesehen: '2026-09-27T21:10:00Z' }]), 'SEITEA 1–6', 'am Tag davor gemeldet')
assert.equal(mitLaeufen([A, LAUF], 7), 'SEITEA 1–6', 'eine Folge mehr gemessen')
assert.equal(mitLaeufen([A, LAUF, frei('SEITEX', '20 21 22 23 24 25')]), 'SEITEA 1–6', 'zwei Läufe kommen in Frage')
assert.equal(mitLaeufen([A, LAUF, frei('SEITEX', '- - 22 - - -')]), GEFUNDEN, 'mit einem Treffer kommt ein Lauf nicht in Frage')
/* Wo ein Lauf endet: nach der gemessenen Folgenzahl, vor einer bekannten ersten Folge, mit dem Zeitpunkt. */
assert.equal(mitLaeufen([A, { ...LAUF, gesehen: A.gesehen }]), GEFUNDEN, 'in derselben Sekunde nach einer bekannten Seite')
assert.equal(mitLaeufen([LAUF, { ...A, gesehen: LAUF.gesehen }]), GEFUNDEN, 'in derselben Sekunde vor ihr')
assert.equal(mitLaeufen([A, LAUF, frei('SEITEX', '20 21 22')]), GEFUNDEN, 'der nächste Lauf beginnt mit dem neuen Zeitpunkt')

/* Zwei Seiten, auf die derselbe Lauf passt (Monster, B0B649YPX3 und B0BZX9QNZP): keine bekommt ihn. */
const streit = werk(40, A, LAUF, frei('SEITEC', '', { anzahl: 6, gesehen: '' }))
assert.equal(teile(streit), 'SEITEA 1–6 | SEITEB: keine Folge zugeordnet | SEITEC: keine Folge zugeordnet')

/* ---------- Der Bau ---------- */

const P = 'https://www.amazon.de/gp/video/detail/'
const KANAL = ' — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg'
const beleg = (id: number, s: string, n: number, mehr: Partial<DubCheck> = {}, notiz = ''): DubCheck => ({
  anilistId: id,
  platform: 'primevideo',
  url: P + s,
  dub: true,
  checkedAt: '2026-09-28',
  note: `Tonspuren: Deutsch, 日本語 — Amazon-Seite ${s}: alle ${n} Folgen geprüft, Abos: Prime, aniversede, zugang=abo_und_kauf${notiz}`,
  ...mehr,
})
const weg = (s: string, mehr: Partial<StreamLink> = {}): StreamLink => ({ platform: 'primevideo', url: P + s, zugang: 'abo', dub: true, ...mehr })
const titel = (t: EchterTitel, ...streams: StreamLink[]): Title => ({ id: t.id, slug: `t-${t.id}`, titleDe: t.name, format: 'TV', episodes: t.folgenzahl, streams }) as unknown as Title

interface Lauf {
  wege: string
  z: TeileBilanz
  t: Title
}
function baue(t: EchterTitel, streams: StreamLink[], mehr: { belege?: DubCheck[]; checks?: DubCheck[]; tot?: string } = {}): Lauf {
  const fertig = titel(t, ...streams)
  const belege = mehr.belege ?? t.seiten.map((s) => beleg(t.id, s.seite, anzahl(s)))
  const z = setzePrimeTeile([fertig], { ...alsDateien([t]), belege, checks: mehr.checks ?? belege, gtiBelegt: {}, istTot: (url) => Boolean(mehr.tot && url.includes(mehr.tot)) })
  const text = (s: StreamLink): string => `${s.url.slice(P.length)} ${(s.dubRanges ?? []).map((r) => `${r.from}–${r.to}`).join(', ') || 'ohne'}`
  return { wege: fertig.streams.map(text).join(' | '), z, t: fertig }
}
const ohne = (z: TeileBilanz): string => [...z.ohne].map(([g, l]) => `${g}: ${l.join(', ')}`).join(' | ')

const nana = baue(NANA, [weg('B0BYSQTVKG', { dubBeleg: 'hand@2026-09-28' })])
assert.equal(nana.wege, 'B0B6793P3C 1–12 | B0BZZHN931 13–24 | B0BYSQTVKG 25–36 | B0CHK4DQCW 37–47', 'je Seite ein Weg, in der Reihenfolge der Folgen')
assert.deepEqual(nana.t.streams[0], { platform: 'primevideo', url: `${P}B0B6793P3C`, zugang: 'abo', kanaele: ['aniverse'], imPrimeAbo: true, dub: true, dubRanges: [{ from: 1, to: 12, dub: true }] })
assert.equal(nana.t.streams[2]!.dubBeleg, 'hand@2026-09-28', 'der vorhandene Weg behält seine Angaben')
assert.deepEqual([nana.z.neu.length, nana.z.beschriftet, nana.z.unveraendert, ohne(nana.z)], [3, ['900877 B0BYSQTVKG 25–36'], [], ''])

/* Andere Wege behalten ihren Platz, ein vorhandener Weg wird auch über `seite` und gti erkannt. */
const netflix: StreamLink = { platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true, zugang: 'abo' }
assert.deepEqual(baue(NANA, [netflix, weg('B0CHK4DQCW')]).t.streams.map((s) => s.url.split('/').pop()), ['1', 'B0B6793P3C', 'B0BZZHN931', 'B0BYSQTVKG', 'B0CHK4DQCW'])
const gtiUrl = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.50e446a4-a1ca-459c-b114-72826a2026cc'
assert.equal(baue(NANA, [{ ...weg('B0CHK4DQCW'), url: gtiUrl, seite: `${P}B0CHK4DQCW` }]).z.neu.length, 3)
const mitGti = NANA.seiten.map((s, i) => beleg(NANA.id, s.seite, anzahl(s), {}, i ? '' : ', gti=amzn1.dv.gti.50e446a4-a1ca-459c-b114-72826a2026cc'))
assert.deepEqual(baue(NANA, [{ ...weg(''), url: gtiUrl }], { belege: mitGti }).z.beschriftet, ['900877 B0B6793P3C 1–12'])
/* Zwei Seiten derselben Ausgabe sind ein Teil; die gezeigte zählt. */
const zweimal = [...NANA.seiten.map((s) => beleg(NANA.id, s.seite, anzahl(s))), beleg(NANA.id, 'B0ZWEITEAD', 12)].map((b, i) => (i === 1 || i === 4 ? { ...b, note: `${b.note}, gti=amzn1.dv.gti.00000000-0000-0000-0000-000000000001` } : b))
assert.equal(baue(NANA, [weg('B0BYSQTVKG')], { belege: zweimal }).wege, nana.wege)

/* Sprache: Ein Kanal-Titel zählt mit zweiter Quelle, sonst nur, wenn sein Anbieter am Titel Deutsch belegt. */
const kanalBelege = (roh: Partial<DubCheck>, geladen: Partial<DubCheck>): { belege: DubCheck[]; checks: DubCheck[] } => {
  const eine = (m: Partial<DubCheck>): DubCheck[] => NANA.seiten.map((s, i) => beleg(NANA.id, s.seite, anzahl(s), i === 1 ? m : {}, i === 1 ? KANAL : ''))
  const abos = (l: DubCheck[]): DubCheck[] => l.map((b, i) => (i === 1 ? { ...b, note: b.note!.replace('Prime, aniversede', 'crunchyrollde') } : b))
  return { belege: abos(eine(roh)), checks: abos(eine(geladen)) }
}
const ohneBeleg = kanalBelege({}, { dub: undefined, kanalOhneBeleg: true })
assert.equal(ohne(baue(NANA, [weg('B0B6793P3C')], ohneBeleg).z), 'Deutsch nicht belegt: 900877 B0BYSQTVKG')
assert.equal(baue(NANA, [weg('B0B6793P3C')], kanalBelege({ zweiteQuelle: 'Anime2You' }, { zweiteQuelle: 'Anime2You' })).t.streams[2]!.kanal, 'Crunchyroll')
const cr = (dub: boolean | undefined): StreamLink => ({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/X', dub, zugang: 'abo', dubRanges: [{ from: 1, to: 47, dub: true }] })
const geerbt = baue(NANA, [weg('B0B6793P3C'), cr(true)], ohneBeleg).t.streams.find((s) => s.url.endsWith('B0BYSQTVKG'))
assert.deepEqual([geerbt?.dub, geerbt?.dubAbgeleitet, geerbt?.dubRanges], [true, 'kanal-erbt', [{ from: 25, to: 36, dub: true }]])
assert.equal(ohne(baue(NANA, [weg('B0B6793P3C'), cr(undefined)], ohneBeleg).z), 'Deutsch nicht belegt: 900877 B0BYSQTVKG')
/* Nicht ganz deutsche Seiten, tote und verneinte bekommen keinen Weg. */
const anders = (m: Partial<DubCheck>): DubCheck[] => NANA.seiten.map((s, i) => beleg(NANA.id, s.seite, anzahl(s), i === 1 ? m : {}))
assert.equal(ohne(baue(NANA, [weg('B0B6793P3C'), cr(true)], { belege: anders({ dub: false }), checks: anders({ dub: true }) }).z), 'Deutsch nicht belegt: 900877 B0BYSQTVKG')
assert.equal(ohne(baue(NANA, [weg('B0B6793P3C')], { belege: anders({}), checks: anders({ dub: false }) }).z), 'tot oder verneint: 900877 B0BYSQTVKG')
assert.equal(ohne(baue(NANA, [weg('B0B6793P3C')], { tot: 'B0BYSQTVKG' }).z), 'tot oder verneint: 900877 B0BYSQTVKG')
/* Ein Nein zum ganzen Anbieter sperrt auch, was ein Kanal-Teil erben würde; eine gesperrte Staffelseite nur sich selbst. */
const nurKanal = (m: Partial<DubCheck>): DubCheck[] => NANA.seiten.map((s) => ({ ...beleg(NANA.id, s.seite, anzahl(s), m, KANAL), note: beleg(NANA.id, s.seite, anzahl(s), {}, KANAL).note!.replace('Prime, aniversede', 'crunchyrollde') }))
const stumme = { dub: undefined, kanalOhneBeleg: true }
const nein: DubCheck = { anilistId: NANA.id, platform: 'primevideo', dub: false, checkedAt: '2026-10-01' }
assert.equal(baue(NANA, [weg('B0B6793P3C'), cr(true)], { belege: nurKanal({}), checks: nurKanal(stumme) }).z.neu.length, 3)
assert.match(ohne(baue(NANA, [weg('B0B6793P3C'), cr(true)], { belege: nurKanal({}), checks: [...nurKanal(stumme), nein] }).z), /^tot oder verneint: 900877 B0BZZHN931, 900877 B0BYSQTVKG, 900877 B0CHK4DQCW/)
const gesperrt = merkeGesperrte(anders({}), [{ ...anders({})[1]!, dub: undefined, available: false }])
assert.equal(ohne(baue(NANA, [weg('B0B6793P3C')], { belege: anders({}), checks: gesperrt }).z), 'tot oder verneint: 900877 B0BYSQTVKG')
/* Eine Seite ohne Deutsch gehört nicht zur Reihe: Mit ihr ginge die Summe nicht auf (Hazbin Hotel, B0FSGXRPSZ). */
const mitNein = [...NANA.seiten.map((s) => beleg(NANA.id, s.seite, anzahl(s))), beleg(NANA.id, 'B0OHNETON1', 12, { dub: false })]
const fuenf = baue(NANA, [weg('B0BYSQTVKG')], { belege: mitNein })
assert.deepEqual([fuenf.wege, ohne(fuenf.z)], [nana.wege, 'Deutsch nicht belegt: 900877 B0OHNETON1'])
/* Zwei Ausgaben derselben Folgen: Es bleibt die, die schon ein Weg ist. */
const DOPPELT = { ...NANA, seiten: [NANA.seiten[2]!, { ...NANA.seiten[2]!, seite: 'B0AUSGABE2', gesehen: '2026-09-28T11:00:00Z' }, NANA.seiten[1]!] }
assert.equal(baue(DOPPELT, [weg('B0AUSGABE2')]).wege, 'B0AUSGABE2 13–24 | B0BYSQTVKG 25–36')
assert.equal(baue(HYOUKA, [weg('B0B5JVJKCD', { dubRanges: [{ from: 1, to: 3, dub: true }, { from: 5, to: 22, dub: true }] })]).wege, 'B0B5JVJKCD 1–12 | B0DC75L8BJ 13–22', 'zwei Teile genügen')
/* Ohne zwei Teile mit Weg bleibt der Titel, wie er war. */
const zweiSeiten = { ...NANA, folgenzahl: 24, seiten: [NANA.seiten[0]!, NANA.seiten[2]!] }
const allein = baue(zweiSeiten, [weg('B0B6793P3C')], { tot: 'B0BZZHN931' })
assert.deepEqual([allein.wege, ohne(allein.z)], ['B0B6793P3C ohne', 'tot oder verneint: 900877 B0BZZHN931 | weniger als zwei Teile mit deutschem Weg: 900877 B0B6793P3C'])
assert.equal(baue(zweiSeiten, [weg('B0BZZHN931'), weg('B0B6793P3C', { dub: undefined })]).wege, 'B0BZZHN931 ohne | B0B6793P3C ohne', 'an einem der beiden ist die Sprache offen (Pokémon Sonne & Mond)')
/* Eine Seite mit allen Folgen ist kein Teil. */
assert.equal(baue({ ...NANA, folgenzahl: 12 }, [weg('B0B6793P3C')]).wege, 'B0B6793P3C ohne')
const GANZ = werk(12, seite('B0GANZE012', '1 2 3 4 5 6 7 8 9 10 11 12'), seite('B0HAELFTE1', '1 2 3 4 5 6'), seite('B0HAELFTE2', '7 8 9 10 11 12'))
assert.equal(baue(GANZ, []).wege, 'B0HAELFTE1 1–6 | B0HAELFTE2 7–12')

/* Vorhandene Bereiche: Der eigene bleibt, ein geerbter und einer, der auf einen anderen Teil übergreift, nicht. Ohne Urteil kommt keins dazu. */
const da = (m: Partial<StreamLink>): Lauf => baue(NANA, [weg('B0B6793P3C', m)])
assert.match(da({ dubRanges: [{ from: 1, to: 11, dub: true }] }).wege, /^B0B6793P3C 1–11 \|/)
assert.match(da({ dubRanges: [{ from: 1, to: 13, dub: true }] }).wege, /^B0B6793P3C 1–12 \|/, 'Folge 13 steht auf der zweiten Seite')
assert.match(da({ dubRanges: [{ from: 1, to: 11, dub: true }], dubAbgeleitet: 'kanal-erbt' }).wege, /^B0B6793P3C 1–12 \|/)
assert.deepEqual([da({ dub: undefined }).wege.split(' | ')[0], da({ dub: undefined }).z.unveraendert.length], ['B0B6793P3C ohne', 1])

/* Handbeleg: gilt nur mit genau so vielen Folgen, wie die Seite hat, und ganz auf Deutsch (Captain Tsubasa, vier Kaufausgaben). */
const TSUBASA = werk(52, ...['B0CVQW43HC', 'B0DJB5NGNK', 'B0CZTFL57B', 'B0D2M355W6'].map((s, i) => seite(s, '', { gesehen: '', anzahl: i < 2 ? 14 : 12 })))
const bereiche = [[1, 14], [15, 28], [29, 40], [41, 52]] as const
const handBeleg = (mehr: (i: number) => Partial<DubCheck>): DubCheck[] => TSUBASA.seiten.map((s, i) => beleg(TSUBASA.id, s.seite, anzahl(s), { dubRanges: [{ from: bereiche[i]![0], to: bereiche[i]![1], dub: true }], ...mehr(i) }))
assert.equal(baue(TSUBASA, [weg('B0CVQW43HC'), weg('B0DJB5NGNK')], { belege: handBeleg(() => ({})) }).wege, 'B0CVQW43HC 1–14 | B0DJB5NGNK 15–28 | B0CZTFL57B 29–40 | B0D2M355W6 41–52')
const eigeneWorte = handBeleg((i) => ({ note: `Kaufausgabe Teil ${i + 1}: alle ${i < 2 ? 14 : 12} Folgen mit deutschem Ton — Amazon-Seite ${TSUBASA.seiten[i]!.seite}: alle ${i < 2 ? 14 : 12} Folgen geprüft` }))
assert.equal(baue(TSUBASA, [weg('B0CVQW43HC')], { belege: eigeneWorte }).wege, 'B0CVQW43HC 1–14 | B0DJB5NGNK 15–28 | B0CZTFL57B 29–40 | B0D2M355W6 41–52', 'ohne Tonspuren in der Notiz')
assert.equal(ohne(baue(TSUBASA, [weg('B0CVQW43HC')], { belege: handBeleg((i) => (i === 3 ? { dubRanges: [{ from: 41, to: 51, dub: true }] } : {})) }).z), 'keine Folge zugeordnet: 900001 B0D2M355W6')
assert.equal(ohne(baue(TSUBASA, [weg('B0CVQW43HC')], { belege: handBeleg((i) => (i === 3 ? { dubRanges: [{ from: 41, to: 52, dub: false }] } : {})) }).z), 'Deutsch nicht belegt: 900001 B0D2M355W6')

/* Cartoon: derselbe Schritt, dazu der Zugang am vorhandenen Weg und `teilBereich`, wo der Teil genau eine Staffel ist (hier die ersten zwei). */
const cartoon = titel(TUMBLE_LEAF, { platform: 'primevideo', url: `${P}B0HHK1NNK6`, dub: true })
cartoon.westlich = true
cartoon.staffeln = [13, 13, 12, 14].map((folgen, i) => ({ nr: i + 1, folgen }))
const cartoonBelege = TUMBLE_LEAF.seiten.map((s) => beleg(TUMBLE_LEAF.id, s.seite, 13, {}, '').note!.replace('abo_und_kauf', 'kauf')).map((note, i) => ({ ...beleg(TUMBLE_LEAF.id, TUMBLE_LEAF.seiten[i]!.seite, 13), note }))
setzePrimeTeile([cartoon], { ...alsDateien([TUMBLE_LEAF]), belege: cartoonBelege, checks: cartoonBelege, gtiBelegt: {}, istTot: () => false })
assert.deepEqual(cartoon.streams.map((s) => [s.url.slice(P.length), s.zugang, s.teilBereich, s.dubRanges]), [
  ['B0HCJS9PZM', 'kauf', { von: 1, bis: 13 }, [{ from: 1, to: 13, dub: true }]],
  ['B0HF32H4BV', 'kauf', { von: 14, bis: 26 }, [{ from: 14, to: 26, dub: true }]],
  ['B0HGXRNZFF', 'kauf', undefined, [{ from: 27, to: 39, dub: true }]],
  ['B0HHK1NNK6', 'kauf', undefined, [{ from: 40, to: 52, dub: true }]],
])
const imAbo = titel(TUMBLE_LEAF, { platform: 'primevideo', url: `${P}B0HCJS9PZM`, dub: true, zugang: 'abo' })
setzePrimeTeile([imAbo], { ...alsDateien([TUMBLE_LEAF]), belege: cartoonBelege, checks: cartoonBelege, gtiBelegt: {}, istTot: () => false })
assert.equal(imAbo.streams[0]!.zugang, 'abo', 'ein vorhandener Zugang bleibt')
/* Sein Beleg zählt je Seite ab 1: Er nennt nicht unsere Folgen (Blaze). Der erste hätte sonst zwei Seiten auf 1–13 gesetzt. */
const mitZaehlung = cartoonBelege.map((b) => ({ ...b, dubRanges: [{ from: 1, to: 13, dub: true }] }))
const zweiter = titel(TUMBLE_LEAF, { platform: 'primevideo', url: `${P}B0HHK1NNK6`, dub: true })
zweiter.westlich = true
setzePrimeTeile([zweiter], { ...alsDateien([TUMBLE_LEAF]), belege: mitZaehlung, checks: mitZaehlung, gtiBelegt: {}, istTot: () => false })
assert.deepEqual(zweiter.streams.map((s) => s.dubRanges), cartoon.streams.map((s) => s.dubRanges))
/** Die Teilbereiche eines Titels mit Staffeln, als Text. */
function teilBereiche(t: EchterTitel, westlich: boolean, folgenJe: number[], staffelnOffen?: Set<number>): string {
  const mitStaffeln = Object.assign(titel(t), { westlich, staffeln: folgenJe.map((folgen, i) => ({ nr: i + 1, folgen })) })
  const belege = t.seiten.map((s) => beleg(t.id, s.seite, anzahl(s)))
  setzePrimeTeile([mitStaffeln], { ...alsDateien([t]), belege, checks: belege, gtiBelegt: {}, istTot: () => false, staffelnOffen })
  return mitStaffeln.streams.map((s) => (s.teilBereich ? `${s.teilBereich.von}–${s.teilBereich.bis}` : '-')).join(' ')
}
assert.equal(teilBereiche(PERRINE, true, [13, 13, 13, 1, 13]), '14–26 27–39 -', '40, 42–53 ist keine Staffel, auch wenn 40 eine ist')
assert.equal(teilBereiche(PERRINE, true, [13, 13, 13, 14], new Set([PERRINE.id])), '- - -', 'Staffeln auf der Prüfliste sind nicht belegt')
assert.equal(teilBereiche(PERRINE, true, [13, 13, 13, 14], new Set([1])), '14–26 27–39 -')
assert.equal(teilBereiche(PERRINE, false, [13, 13, 13, 14]), '- - -', 'bei Anime zählt `teilBereich` die Nummern der Seite, nicht unsere')

/* Zugang und gti aus der Notiz eines Belegs. */
const zugangJe = ['zugang=abo', 'zugang=abo_und_kauf', 'zugang=kauf', 'zugang=kauf_oder_leihe', 'zugang=unbekannt', undefined].map(zugangAusNotiz)
assert.deepEqual(zugangJe, ['abo', 'abo', 'kauf', 'kauf', undefined, undefined])
const mitZugang = (url: string, checkedAt: string, note: string): DubCheck => ({ anilistId: 1, platform: 'primevideo', url, checkedAt, note })
const { zugangJeAdresse } = kanalUndZugangJeAdresse({ alleChecks: [mitZugang(`${P}B0B6793P3C`, '2026-09-01', 'zugang=abo'), mitZugang(`${P}B0B6793P3C`, '2026-09-28', 'zugang=kauf'), mitZugang(`${P}B0B6793P3C`, '2026-10-01', 'ohne Angabe')] })
assert.deepEqual([...zugangJeAdresse.values()], ['kauf'], 'der jüngste Beleg mit Angabe')
const GTI = 'amzn1.dv.gti.23b95e73-f703-49b7-977a-e19fe8dd59ed'
assert.deepEqual([`zugang=kauf, gti=${GTI} — Kaufausgabe`, `gti=${GTI.slice(0, -1)}`, undefined].map(gtiAusNotiz), [GTI, undefined, undefined])

/* Die Verdrahtung: je eine eigene Anweisung. Anime: nach Terminadressen und Kanal-Ton, vor den Belegen am Weg. Cartoons: nach der Verteilung auf Staffeln, vor dem Schreiben. */
function anweisungenIn(datei: string, name: string): (muster: string) => number {
  const quelle = ts.createSourceFile(datei, readFileSync(new URL(`./bau/${datei}`, import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true)
  const funktion = quelle.statements.find((s): s is ts.FunctionDeclaration => ts.isFunctionDeclaration(s) && s.name?.text === name)
  const texte = [...(funktion?.body?.statements ?? [])].map((s) => s.getText(quelle))
  return (muster) => texte.findIndex((t) => t.startsWith(muster))
}
const imBau = anweisungenIn('13-schreiben.ts', 'schreibeDatensatz')
const anime = imBau('setzePrimeTeileImBau(allTitles, istTot)')
assert.ok(anime > imBau('tonDerKanalWege(') && anime > 0, 'nach dem Ton der Kanal-Wege')
assert.ok(anime < imBau('kennzeichneBelegeAusDateien('), 'vor den Belegen am Weg')
const beiCartoons = anweisungenIn('nebendateien.ts', 'schreibeCartoons')
const cartoons = beiCartoons('setzePrimeTeileImBau(titel, totLautHandbeleg(), ungeprueft)')
assert.ok(cartoons > beiCartoons('verteileWege(') && cartoons > 0, 'nach der Verteilung auf Staffeln')
assert.ok(cartoons < beiCartoons('writeJson('), 'vor dem Schreiben')

console.log('Prime-Teile: alle Fälle bestanden')
