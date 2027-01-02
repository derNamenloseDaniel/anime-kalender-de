/**
 * Anbieter schneidet eine Serie in mehrere Staffeln (`lib/anbieterstaffeln-reihe.ts`, 01.01.2027): die Regel mit den Größen
 * echter Fälle, das Meldungsarchiv (`meldungsArchiv`) und der echte Abholer `fetch-pruefungen.ts` als Prozess.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { legeAus, ordneUeberAnbieterstaffeln, vorhandenerBeleg, staffelGroessen, type KettenTitel, type ReiheMeldung } from './lib/anbieterstaffeln-reihe.ts'
import { meldungsArchiv } from './lib/meldungen-nachlesen.ts'
import { eigenerSchnitt } from './lib/pruefungen-je-staffel.ts'
import { ordneOhneNummer } from './lib/pruefungen-staffel-unbekannt.ts'
import { amazonTitelAdresse } from './lib/amazon-adresse.ts'
import { schluesselAdresse } from './lib/zuordnung.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'

const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const zeile = (staffel: number, folgen: number, x: Partial<ReiheMeldung> & { seite?: string } = {}): ReiheMeldung => ({
  befund: 'dub',
  folge_nr: null,
  folgen,
  staffel,
  staffeln: null,
  notiz: `Amazon-Seite ${x.seite ?? `B0SEITE${String(staffel).padStart(3, '0')}`}: alle ${folgen} Folgen geprüft`,
  gemeldet_am: '2026-09-25T10:00:00Z',
  ...x,
})
const staffeln = (...groessen: number[]): ReiheMeldung[] => groessen.map((g, i) => zeile(i + 1, g))
const kette = (...folgen: (number | undefined)[]): KettenTitel[] => folgen.map((f, i) => ({ id: 100 + i, folgen: f }))
const urteil = (alle: ReiheMeldung[], k: KettenTitel[], staffelNr: number, gruppe = alle.filter((m) => m.staffel === staffelNr)) =>
  ordneUeberAnbieterstaffeln({ gruppe, alle, kette: k, staffelNr })
const bereiche = (u: ReturnType<typeof urteil>) => u?.bereiche.map((b) => `${b.von}-${b.bis}${b.dub ? '' : 'n'}`).join(',') ?? null
const lage = (g: number[], k: KettenTitel[]) => legeAus(g, k)?.map((l) => `${l.id}+${l.versatz}x${l.laenge}`).join(',') ?? null

/* Bleach: Disney+ nennt 16 Staffeln in jeder Meldung, zusammen 366. */
const BLEACH = [20, 21, 22, 28, 18, 22, 20, 16, 22, 16, 7, 17, 36, 51, 26, 24]
const liste = (g: number[], gesamt?: (number | null)[]) => JSON.stringify(g.map((folgen, i) => ({ seq: i + 1, folgen, erste: 1, ...(gesamt && { gesamt: gesamt[i] }) })))
const bleach = BLEACH.flatMap((g, i) => Array.from({ length: g }, (_, n) => zeile(i + 1, 0, { folgen: null, folge_nr: n + 1, notiz: null, staffeln: liste(BLEACH) })))
gleich('Bleach: Größen', staffelGroessen(bleach), BLEACH)
gleich('Bleach: Staffel 16 trägt alle gemeldeten Folgen', bereiche(urteil(bleach, kette(366, 13), 16)), '1-366')
gleich('Bleach: nur Staffel 1 und 16 gemeldet, dazwischen nichts', bereiche(urteil(bleach.filter((m) => m.staffel === 1 || m.staffel === 16), kette(366), 16)), '1-20,343-366')
gleich('Disney gesamt unbekannt', staffelGroessen([zeile(1, 3, { staffeln: liste([3, 4], [12, null]) })]), null)
gleich('Disney gesamt schlägt die gemeldete Zahl', staffelGroessen([zeile(1, 3, { staffeln: liste([3, 4], [12, 13]) })]), [12, 13])
gleich('Disney Liste mit Lücke', staffelGroessen([zeile(1, 3, { staffeln: '[{"seq":1,"folgen":3},{"seq":3,"folgen":3}]' })]), null)

/* Naruto: Prime lud von Staffel 5 nur 28 von 29; mit der 29 geht die Liste auf 220 exakt auf. */
const naruto = [19, 33, 28, 26, 28, 22, 26, 25, 12].map((g, i) => zeile(i + 1, g, i === 4 ? { notiz: 'Amazon-Seite B0SEITE005: nur 28 von 29 Folgen geladen — Rest ungeprüft' } : {}))
gleich('Naruto: Teilladung zählt mit der Gesamtzahl', staffelGroessen(naruto), [19, 33, 28, 26, 29, 22, 26, 25, 12])
gleich('Naruto: Staffel 2, die Teilladung behauptet nichts', bereiche(urteil(naruto, kette(220, 500), 2)), '1-106,136-220')
gleich('Naruto: die teilgeladene Staffel selbst bleibt offen', urteil(naruto, kette(220, 500), 5), null)

/* Folgenweise aus einer Teilladung: nur eigene Staffelgrenzen sagen, welche Folgen die Stellen sind. */
const teilweise = [zeile(1, 12), ...[1, 2].map((n) => zeile(2, 1, { folge_nr: n, notiz: 'Amazon-Seite B0SEITE002: nur 2 von 12 Folgen geladen' })), zeile(2, 12, { seite: 'B0SEITE002' })]
gleich('Teilladung je Folge ohne eigene Grenzen', urteil(teilweise.slice(0, 3).concat(zeile(1, 10, { seite: 'B0SEITE001' })), kette(12), 2), null)
const zwoelf = [zeile(1, 12), ...Array.from({ length: 12 }, (_, i) => zeile(2, 1, { folge_nr: i + 1, notiz: 'Amazon-Seite B0SEITE002: nur 12 von 15 Folgen geladen' }))]
gleich('Teilladung je Folge: ohne Grenzen offen', urteil(zwoelf, kette(24), 2), null)
gleich('Teilladung je Folge: mit eigenen Grenzen', bereiche(urteil(zwoelf, [{ id: -5, folgen: 24, schnitt: [12, 12] }], 2)), '1-24')
/* My Little Pony: je Folge eine deutsche und eine englische Zeile, nur die Hälfte geladen. Das Nein belegt nichts, die Lücke bleibt offen. */
const mitNein = (zeilen: ReiheMeldung[], ...folgen: number[]) => zeilen.map((m) => (m.staffel === 2 && folgen.includes(m.folge_nr!) ? { ...m, befund: 'kein_dub' } : m))
const zweiAusgaben = [{ id: -5, folgen: 24, schnitt: [12, 12] }]
gleich('Teilladung mit Ja und Nein: Nein bleibt offen', bereiche(urteil(mitNein(zwoelf, 2, 3, 12), zweiAusgaben, 2)), '1-13,16-23')
gleich('Teilladung nur mit Nein: bleibt ein Nein', bereiche(urteil(mitNein(zwoelf, ...Array.from({ length: 12 }, (_, i) => i + 1)), zweiAusgaben, 2)), '1-12,13-24n')
gleich('alle Zeilen geladen: das Nein gilt', bereiche(urteil(mitNein(zwoelf.map((m) => ({ ...m, notiz: m.notiz!.replace('12 von 15', '12 von 12') })), 2), zweiAusgaben, 2)), '1-13,14-14n,15-24')

/* InuYasha: sechs Staffeln sind 167, die siebte ist der Folgetitel der Reihe mit 26. */
const inu = staffeln(27, 27, 28, 28, 28, 29, 26)
gleich('InuYasha: Lage', lage([27, 27, 28, 28, 28, 29, 26], kette(167, 26)), '100+0x27,100+27x27,100+54x28,100+82x28,100+110x28,100+138x29,101+0x26')
gleich('InuYasha: Staffel 7 geht an den Folgetitel', urteil(inu, kette(167, 26), 7)?.id, 101)
gleich('InuYasha: Staffel 7 zählt dort ab 1', bereiche(urteil(inu, kette(167, 26), 7)), '1-26')
gleich('InuYasha: Staffel 4 bleibt beim Auftragstitel', bereiche(urteil(inu, kette(167, 26), 4)), '1-167')

/* Avatar: Prime führt 20/19/21, wir 20/20/21 — unsere Staffelgrenzen zählen, Buch 3 beginnt bei 41. */
const avatar: KettenTitel[] = [{ id: -246, folgen: 61, schnitt: [20, 20, 21] }]
gleich('Avatar: Buch 3 beginnt bei 41', bereiche(urteil(staffeln(20, 19, 21), avatar, 3)), '1-39,41-61')
gleich('Cartoon: eine Staffel länger als unsere, Summe ungenau', urteil(staffeln(19, 21, 20), avatar, 3), null)
gleich('Eine Folge zu viel: zwei Befunde, keine Aussage', bereiche(urteil([...Array.from({ length: 14 }, (_, n) => zeile(1, 14, { folge_nr: n + 1, befund: n ? 'dub' : 'kein_dub' }))], kette(13), 1)), null)
gleich('Eine Folge zu viel: ein Befund gilt', bereiche(urteil(Array.from({ length: 14 }, (_, n) => zeile(1, 14, { folge_nr: n + 1 })), kette(13), 1)), '1-13')
gleich('Avatar: gemessene Staffeln', urteil(staffeln(20, 19, 21), avatar, 3)?.staffeln, [1, 2, 3])
gleich('Eigener Schnitt passt nicht und Summe ungenau', urteil(staffeln(30, 30), avatar, 2), null)
gleich('Eigener Schnitt passt nicht, Summe genau', bereiche(urteil(staffeln(30, 31), avatar, 2)), '1-61')
gleich('Staffel weicht um zwei ab und Summe ungenau', urteil(staffeln(20, 18, 22), avatar, 2), null)

/* Nicht aufgehend: offen lassen. */
gleich('Cosmo und Wanda (69 von 268)', lage([13, 13, 13, 13, 17], kette(268)), null)
gleich('Emily Erdbeer (36 von 50)', lage([4, 12, 4, 16], kette(50)), null)
gleich('Helluva Boss (20 von 35)', lage([8, 12], kette(35)), null)
gleich('Mehrere Staffeln genau', lage([10, 12], kette(22)), '100+0x10,100+10x12')
gleich('Mehrere Staffeln, eine Folge zu wenig: Versätze unsicher', lage([10, 11], kette(22)), null)
gleich('Mehrere Staffeln, eine Folge zu viel: Versätze unsicher', lage([11, 12], kette(22)), null)
gleich('Eine Staffel, eine Folge zu wenig', lage([21], kette(22)), null)
gleich('Eine Staffel, eine Folge zu viel', lage([23], kette(22)), '100+0x22')
gleich('Zu viel nur allein: hinter einer anderen Staffel offen', lage([10, 13], kette(22)), null)
gleich('Eine Staffel, zwei zu wenig', lage([20], kette(22)), null)
gleich('Eine Folge zu viel geht auf und wird gekappt', lage([12, 14], kette(12, 13)), '100+0x12,101+0x13')
gleich('Zwei Folgen zu viel bleiben offen', lage([13, 15], kette(13, 13)), null)
gleich('Staffel ragt über den Titel', lage([12, 24, 12], kette(24, 24)), null)
gleich('Titel ohne Folgenzahl', lage([12], kette(undefined)), null)
gleich('Mehr Staffeln als Titel', lage([12, 12], kette(12)), null)

/* Lücken und Widersprüche in der Liste. */
gleich('Lücke: Staffel 2 fehlt', staffelGroessen([zeile(1, 12), zeile(3, 12)]), null)
gleich('Beginnt bei Staffel 2', staffelGroessen([zeile(2, 12), zeile(3, 12)]), null)
gleich('Nur „weg“ in Staffel 2', staffelGroessen([zeile(1, 12), zeile(2, 0, { befund: 'weg' }), zeile(3, 12)]), null)
gleich('Zwei Seiten, zwei Größen', staffelGroessen([zeile(1, 12), zeile(1, 13, { seite: 'B0ANDERE01' })]), null)
gleich('Je Folge gemeldet zählt die höchste Nummer', staffelGroessen([1, 2, 3].map((n) => zeile(1, 1, { folge_nr: n }))), [3])

/* Nur Gemeldetes, je Art des Angebots. */
const ausgaben = [...staffeln(12, 12, 12), zeile(2, 12, { seite: 'B0ANDERE02', befund: 'kein_dub' })]
gleich('Zwei Ausgaben, zwei Tonspuren: Staffel bleibt offen', urteil(ausgaben, kette(36), 2), null)
gleich('Zwei Ausgaben: die übrigen Staffeln ohne sie', bereiche(urteil(ausgaben, kette(36), 3)), '1-12,25-36')
const kanal = [zeile(1, 12), zeile(2, 12, { notiz: 'Amazon-Seite B0SEITE002: alle 12 Folgen geprüft — ACHTUNG: Kanal-Titel' }), zeile(3, 12)]
gleich('Kanal-Staffel zieht nicht mit', bereiche(urteil(kanal, kette(36), 3)), '1-12,25-36')
gleich('Kanal-Gruppe nimmt nur Kanal', bereiche(urteil(kanal, kette(36), 2)), '13-24')
gleich('kein_dub bleibt kein_dub', bereiche(urteil([35, 11, 24].map((g, i) => zeile(i + 1, g, { befund: 'kein_dub' })), kette(70), 2)), '1-70n')
gleich('„weg“ in der Gruppe', urteil(staffeln(12, 12), kette(24), 2, [zeile(2, 12, { befund: 'weg' })]), null)
gleich('Die offene Gruppe zählt ohne Archivzeile mit', bereiche(urteil([zeile(1, 12)], kette(24), 2, [zeile(2, 12)])), '1-24')

/* Ein Ja für den ganzen Titel wird nicht zu Teilbereichen. */
const ja = { anilistId: 20, platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B07VP6VPVR', dub: true }
const teil = [{ von: 1, bis: 106, dub: true, belegt: [] }]
const nein1 = [{ von: 1, bis: 5, dub: false, belegt: [] }]
const ganz = (belege: Parameters<typeof vorhandenerBeleg>[0], bereiche = teil, folgetitel = false) => vorhandenerBeleg(belege, { id: 20, plattform: 'primevideo', url: ja.url, bereiche, folgetitel })
const anders = { ...ja, url: 'https://www.amazon.de/gp/video/detail/B0ANDERE03' }
gleich('Ganzes Ja an der Adresse', ganz([ja]), 'schon')
gleich('Ein Nein träfe auf das ganze Ja', ganz([ja], nein1), 'offen')
gleich('Dort stehen schon Bereiche', ganz([{ ...ja, dubRanges: [{}] }, { ...ja, url: undefined }], nein1), 'frei')
gleich('Ohne Beleg der Adresse zählt der für die Plattform', ganz([{ ...ja, url: undefined }]), 'schon')
gleich('Ja an anderer Adresse', ganz([anders]), 'frei')
gleich('Folgetitel hat den Anbieter schon woanders', ganz([anders], teil, true), 'offen')
gleich('Folgetitel ohne Beleg', ganz([], teil, true), 'frei')
gleich('Folgetitel mit Ja an der Seite', ganz([ja, anders], teil, true), 'schon')
gleich('Anderer Titel', ganz([{ ...ja, anilistId: 21 }], teil, true), 'frei')
gleich('Anderer Anbieter', ganz([{ ...ja, platform: 'netflix' }], teil, true), 'frei')
gleich('Kein Ja', ganz([{ ...ja, dub: false }]), 'frei')

/* Größen und Aussagen an den Rändern. */
const T = (n: number) => `2026-12-${String(n).padStart(2, '0')}T00:00:00Z`
gleich('Größe: eine spätere kleinere Zeile derselben Seite zählt nicht zurück', staffelGroessen([zeile(1, 12), zeile(1, 1, { folge_nr: 3 })]), [12])
gleich('Größe: Zeile ohne Staffel zählt nicht', staffelGroessen([zeile(1, 12), zeile(1, 5, { staffel: null })]), [12])
gleich('Größe: „nur 12 von 12“ ist keine Teilladung', bereiche(urteil([zeile(1, 12, { notiz: 'Amazon-Seite B0SEITE001: nur 12 von 12 Folgen geladen' })], kette(12), 1)), '1-12')
const wechsel = [zeile(1, 12, { gemeldet_am: T(2) }), zeile(1, 12, { befund: 'kein_dub', gemeldet_am: T(1) })]
gleich('Dieselbe Seite: die jüngste Aussage gilt', bereiche(urteil(wechsel, kette(12), 1)), '1-12')
gleich('Gefragte Staffel jenseits der Liste', urteil(staffeln(12), kette(12), 9), null)
const jeFolge = (s: number, n: number, x: Record<string, unknown> = {}) => Array.from({ length: n }, (_, i) => zeile(s, 1, { folge_nr: i + 1, ...x }))
const gemischteFolgen = [...jeFolge(1, 3).slice(1), zeile(1, 1, { folge_nr: 1, befund: 'kein_dub' }), ...jeFolge(2, 3)]
gleich('Gemischte Befunde ohne Kappung gelten je Folge', bereiche(urteil(gemischteFolgen, kette(6), 1)), '1-1n,2-6')
gleich('Anime nennt keine gemessenen Staffeln', urteil(gemischteFolgen, kette(6), 1)?.staffeln, [])
const doppelt = [...jeFolge(1, 3), zeile(1, 1, { folge_nr: 2, befund: 'kein_dub', seite: 'B0ANDERE02' }), ...jeFolge(1, 3, { seite: 'B0ANDERE02' }).filter((m) => m.folge_nr !== 2)]
gleich('Widerspruch je Folge wird weitergereicht', urteil(doppelt, kette(3), 1)?.widersprueche, [2])
gleich('Zusammengehängte Bereiche behalten ihre Belege', urteil([...jeFolge(1, 2), ...jeFolge(2, 2)], kette(4), 1)?.bereiche.map((b) => [b.von, b.bis, b.belegt]), [[1, 4, [1, 2, 3, 4]]])
const anbieterListe = (seq: number[], folgen: number) => JSON.stringify(seq.map((s) => ({ seq: s, folgen })))
const disney = [zeile(1, 12, { staffeln: anbieterListe([2, 1], 13), gemeldet_am: T(3) }), zeile(1, 12, { staffeln: anbieterListe([1, 2], 12), gemeldet_am: T(1) })]
gleich('Disney-Liste: die jüngste gilt, nach Nummer sortiert', staffelGroessen(disney), [13, 13])

gleich('Disney-Liste: Größe nicht sicher', staffelGroessen([zeile(1, 12, { staffeln: '[{"seq":1,"folgen":12,"gesamt":null}]' })]), null)
gleich('Staffel 0 gehört nicht zur Liste', staffelGroessen([zeile(0, 3), zeile(1, 12)]), [12])
const elf = Array.from({ length: 11 }, (_, i) => zeile(11 - i, 11 - i))
gleich('Ab zehn Staffeln nach Zahl sortiert', staffelGroessen(elf), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
gleich('Teilladung in einer Nachbarstaffel: die gefragte gilt', bereiche(urteil([zeile(1, 3), ...jeFolge(2, 3, { notiz: 'Amazon-Seite B0SEITE002: nur 3 von 4 Folgen geladen' }), zeile(2, 4, { seite: 'B0SEITE002' })], kette(7), 1)), '1-3')

/* Das Archiv: einmal je Lauf, nur Prime und Disney+, Nachspiel aus der Datei, Zurückgestelltes zählt nicht, Störung ist `null`. */
async function archivFaelle(): Promise<void> {
  const tmp = mkdtempSync(join(tmpdir(), 'anbieterstaffeln-archiv-'))
  const echt = globalThis.fetch
  const umgebung = ['MELDUNGEN_ANTWORT', 'MELDUNGEN_SICHERN', 'MELDUNGEN_OHNE'] as const
  for (const k of umgebung) delete process.env[k]
  let abrufe = 0
  const zeilen = [1, 2, 3].map((id) => ({ id, url: 'u', plattform: id === 3 ? 'netflix' : 'primevideo' }))
  try {
    globalThis.fetch = (async () => {
      abrufe++
      return new Response(JSON.stringify({ pruefungen: zeilen }))
    }) as typeof fetch
    process.env.MELDUNGEN_SICHERN = join(tmp, 'antwort.json')
    const archiv = meldungsArchiv('https://example.invalid/pruefung', 't')
    gleich('Archiv: nur Prime der Adresse', (await archiv('primevideo', 'u'))?.map((m) => m.id), [1, 2])
    gleich('Archiv: andere Adresse leer', await archiv('primevideo', 'v'), [])
    gleich('Archiv: einmal gelesen', abrufe, 1)
    delete process.env.MELDUNGEN_SICHERN
    process.env.MELDUNGEN_ANTWORT = join(tmp, 'antwort.json')
    writeFileSync(join(tmp, 'ohne.json'), '[2]')
    process.env.MELDUNGEN_OHNE = join(tmp, 'ohne.json')
    gleich('Nachspiel: aus der Datei ohne Zurückgestellte', (await meldungsArchiv('x', 't')('primevideo', 'u'))?.map((m) => m.id), [1])
    gleich('Nachspiel: kein Abruf', abrufe, 1)
    process.env.MELDUNGEN_ANTWORT = join(tmp, 'fehlt.json')
    gleich('Nachspiel ohne Auszug', await meldungsArchiv('x', 't')('primevideo', 'u'), null)
    delete process.env.MELDUNGEN_ANTWORT
    delete process.env.MELDUNGEN_OHNE
    globalThis.fetch = (async () => new Response('', { status: 500 })) as typeof fetch
    gleich('Störung', await meldungsArchiv('x', 't')('primevideo', 'u'), null)
  } finally {
    globalThis.fetch = echt
    for (const k of umgebung) delete process.env[k]
    rmSync(tmp, { recursive: true, force: true })
  }
}
await archivFaelle()

/* Die Staffelgrößen eines Cartoons und die Reihenfolge der Auskünfte, wo die Nummer fehlt. */
gleich('Eigener Schnitt: nur Cartoons', [eigenerSchnitt({ id: -1, episodes: 5, staffeln: [{ nr: 1, folgen: 2 }, { nr: 2, folgen: 3 }] }), eigenerSchnitt({ id: 1, episodes: 5, staffeln: [{ nr: 1, folgen: 5 }] })], [[2, 3], undefined])

const ADRESSE = 'https://www.amazon.de/gp/video/detail/B0REIHE0001'
const frage = async (x: { url?: string; kennung?: string; plattform?: string; ids?: number[]; struktur?: Record<string, unknown>; erste?: number; belege?: DubCheck[]; archiv?: null }) => {
  const p = { ...zeile(2, 12), id: 1, plattform: x.plattform ?? 'primevideo', url: x.url ?? ADRESSE, seiten_kennung: x.kennung ?? '' } as never
  const u = await ordneOhneNummer({
    p,
    gruppe: [p],
    ids: x.ids ?? [100],
    staffelNr: 2,
    reihe: [100, 101].map((id, i) => ({ id, name: `Reihe ${i}`, format: 'TV', jpStart: `200${i}-01-01` })),
    liste: [{ id: 100, episodes: x.erste ?? 24 }, { id: 101, episodes: 12 }],
    archiv: async () => (x.archiv === null ? null : ([zeile(1, 12), zeile(2, 12)] as never)),
    nachUrl: new Map([[schluesselAdresse(amazonTitelAdresse('B0VERWEIS0')), [101]]]),
    gtiLage: { belegt: {}, besitzer: new Map() } as never,
    belege: x.belege ?? [],
    anbieterStruktur: x.struktur ?? {},
  })
  return 'ids' in u ? `${u.art} ${u.ids.join()}` : u.art
}
gleich('Ohne Nummer: Reihe', await frage({}), 'reihe 100')
gleich('Ohne Nummer: der Verweis der Seite geht vor', await frage({ kennung: 'B0VERWEIS0' }), 'titel 101')
const NETFLIX = 'https://www.netflix.com/title/900001'
gleich('Ohne Nummer: Netflix eigene Aufteilung geht vor', await frage({ url: NETFLIX, plattform: 'netflix', struktur: { '900001': { staffeln: [{ seq: 2, folgen: 12 }] } } }), 'netflix')
gleich('Ohne Nummer: Reihe beginnt nicht beim Auftragstitel', await frage({ ids: [101] }), 'offen')
gleich('Ohne Nummer: der Auftrag ist schon der Folgetitel, die Folgensumme bestätigt ihn', await frage({ ids: [101], erste: 12 }), 'titel 101')
gleich('Ohne Nummer: Archiv nicht lesbar', await frage({ ids: [101], erste: 12, archiv: null }), 'offen')
gleich('Ohne Nummer: Folgetitel', await frage({ erste: 12 }), 'reihe 101')
const amTitel: DubCheck = { anilistId: 100, platform: 'primevideo', url: ADRESSE, dub: true, checkedAt: '2026-09-01' }
gleich('Ohne Nummer: steht schon am Titel', await frage({ belege: [amTitel] }), 'schon')
gleich('Ohne Nummer: Folgetitel mit anderem Weg', await frage({ erste: 12, belege: [{ ...amTitel, anilistId: 101, url: 'https://www.amazon.de/gp/video/detail/B0ANDERE03' }] }), 'offen')
gleich('Ohne Nummer: Beleg an der gelesenen Seite des Folgetitels', await frage({ erste: 12, kennung: 'B0SEITE002', belege: [{ ...amTitel, anilistId: 101, url: 'https://www.amazon.de/gp/video/detail/B0SEITE002' }] }), 'schon')
/* Ein Cartoon bringt seine gemessenen Staffeln mit: Prime führt eine Folge weniger als wir. */
const ohneDeutsch = { ...zeile(2, 12, { befund: 'kein_dub' }), id: 1, plattform: 'primevideo', url: ADRESSE, seiten_kennung: '' } as never
const neinBereich: DubCheck = { anilistId: -100, platform: 'primevideo', url: ADRESSE, checkedAt: '2026-09-01', dubRanges: [{ from: 14, to: 25, dub: false }] }
const cartoonNein = await ordneOhneNummer({
  p: ohneDeutsch,
  gruppe: [ohneDeutsch],
  ids: [-100],
  staffelNr: 2,
  reihe: [{ id: -100, name: 'Reihe', format: 'TV', jpStart: '2000-01-01' }],
  liste: [{ id: -100, episodes: 25, staffeln: [{ nr: 1, folgen: 13 }, { nr: 2, folgen: 12 }] }] as never,
  archiv: async () => [],
  nachUrl: new Map(),
  gtiLage: { belegt: {}, besitzer: new Map() } as never,
  anbieterStruktur: {},
  belege: [neinBereich],
})
gleich('Ohne Nummer: Cartoon, der Bereich an der Adresse sagt es schon', cartoonNein.art, 'schon')
const cartoon = await ordneOhneNummer({
  p: { ...zeile(2, 12), id: 1, plattform: 'primevideo', url: ADRESSE, seiten_kennung: '' } as never,
  gruppe: [zeile(2, 12) as never],
  ids: [-100],
  staffelNr: 2,
  reihe: [{ id: -100, name: 'Reihe', format: 'TV', jpStart: '2000-01-01' }],
  liste: [{ id: -100, episodes: 25, staffeln: [{ nr: 1, folgen: 13 }, { nr: 2, folgen: 12 }] }] as never,
  archiv: async () => [zeile(1, 12), zeile(2, 12)] as never,
  nachUrl: new Map(),
  gtiLage: { belegt: {}, besitzer: new Map() } as never,
  anbieterStruktur: {},
  belege: [],
})
gleich('Ohne Nummer: Cartoon nach eigenen Staffeln', cartoon.art === 'reihe' && cartoon.urteil.bereiche.map((b) => `${b.von}-${b.bis}`).join(), '1-12,14-25')
gleich('Ohne Nummer: fremder Anbieter', await frage({ plattform: 'adn' }), 'offen')
gleich('Ohne Nummer: Suchadresse', await frage({ url: 'https://www.amazon.de/s?k=Reihe' }), 'offen')

/* Der echte Abholer: Staffel 1 ist abgehakt und steht nur im Archiv; Staffel 2 und 3 sind offen. */
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/anbieterstaffeln-mock.mjs')).href
const URL_REIHE = 'https://www.amazon.de/gp/video/detail/B0KULISSE1'
const titel = (id: number, name: string, episodes: number) => ({ id, titleDe: name, format: 'TV', episodes, franchiseId: 900401, streams: id === 900401 ? [{ platform: 'primevideo', url: URL_REIHE }] : [] })
const BESTAND = [titel(900401, 'Kulissenheld', 36), titel(900402, 'Kulissenheld: Nachspiel', 10)]
const reihen = (bestand: typeof BESTAND) => ({ 900401: bestand.map((t, i) => ({ id: t.id, name: t.titleDe, format: 'TV', episodes: t.episodes, jpYear: 2000 + i, jpStart: `${2000 + i}-10-01` })) })
const meldung = (staffel: number, folgen: number, url = URL_REIHE) => ({
  ...zeile(staffel, folgen),
  id: 960000 + staffel,
  plattform: 'primevideo',
  url,
  sprachen: '["Deutsch"]',
  titel: 'Kulissenheld',
  serientitel: 'Kulissenheld',
  teil_von: null,
  teil_bis: null,
  seiten_kennung: `B0SEITE${String(staffel).padStart(3, '0')}`,
  titel_id: 900401,
  folge: null,
  seiten_adresse: null,
})

function lauf(offen: unknown[], alle: unknown[], belege = '', bestand = BESTAND, handwege = '') {
  const tmp = mkdtempSync(join(tmpdir(), 'anbieterstaffeln-lauf-'))
  try {
    for (const ordner of ['data/curated', 'public/data', 'extension', 'daniel-zum-abarbeiten/listen']) mkdirSync(join(tmp, ordner), { recursive: true })
    writeFileSync(join(tmp, 'public/data/titles.json'), JSON.stringify(bestand))
    writeFileSync(join(tmp, 'public/data/franchises.json'), JSON.stringify(reihen(bestand)))
    for (const datei of ['cartoons', 'ohne-synchro', 'ohne-synchro-namen']) writeFileSync(join(tmp, `public/data/${datei}.json`), '[]')
    writeFileSync(join(tmp, 'data/prime-zugeordnet.json'), '{}')
    writeFileSync(join(tmp, 'data/dub-confirmed.yaml'), belege)
    if (handwege) writeFileSync(join(tmp, 'data/verweise-von-hand.yaml'), handwege)
    writeFileSync(join(tmp, 'meldungen.json'), JSON.stringify({ offen, alle }))
    const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-pruefungen.ts')], {
      cwd: wurzel,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120_000,
      env: { ...process.env, LAUF_TOKEN: 'test', AK_ROOT: tmp, AK_MELDUNGEN: join(tmp, 'meldungen.json') },
    })
    const ausgabe = `${r.stdout}\n${r.stderr}`
    if (r.status !== 0 || !ausgabe.includes('Prüfungen abgeholt')) fehler.push(`Lauf endete mit ${r.status}: ${ausgabe.slice(-800)}`)
    const datei = join(tmp, 'data/dub-confirmed.yaml')
    const abhaken = join(tmp, 'data/cache/quittung-offen/pruefungen-abhaken.json')
    return { ausgabe, belege: existsSync(datei) ? readFileSync(datei, 'utf8') : '', erledigt: existsSync(abhaken) ? (JSON.parse(readFileSync(abhaken, 'utf8')) as number[]).sort() : [] }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const offen = [meldung(2, 12), meldung(3, 12)]
const alle = [meldung(1, 12), ...offen]
const aufgegangen = lauf(offen, alle)
gleich('Lauf: beide offenen abgehakt', aufgegangen.erledigt, [960002, 960003])
gleich('Lauf: Beleg am Auftragstitel', [...new Set(aufgegangen.belege.match(/anilistId: \d+/g))], ['anilistId: 900401'])
gleich('Lauf: Beleg an der Adresse der Serie, nie an der Staffelseite', [...new Set(aufgegangen.belege.match(/url: .*/g))], [`url: ${URL_REIHE}`])
gleich('Lauf: ganzer Titel ohne Bereiche', [aufgegangen.belege.includes('dub: true'), aufgegangen.belege.includes('dubRanges')], [true, false])

const ohneErste = lauf(offen, offen)
gleich('Lauf ohne Staffel 1: nichts geschrieben', [ohneErste.erledigt, ohneErste.belege.includes('anilistId')], [[], false])
gleich('Lauf ohne Staffel 1: Grund steht da', ohneErste.ausgabe.includes('Staffel 2 in der Reihe nicht zu bestimmen'), true)

const vorhanden = `- anilistId: 900401\n  platform: primevideo\n  url: ${URL_REIHE}\n  dub: true\n  checkedAt: '2026-09-01'\n`
const schmal = lauf([meldung(2, 12)], [meldung(2, 12), meldung(1, 12), { ...meldung(3, 12), notiz: 'Amazon-Seite B0SEITE003: nur 11 von 12 Folgen geladen' }], vorhanden)
gleich('Lauf: ein ganzes Ja wird nicht zu Bereichen', [schmal.belege, schmal.erledigt], [vorhanden, [960002]])

const widerspruch = lauf([{ ...meldung(3, 12), befund: 'kein_dub' }], [meldung(1, 12), meldung(2, 12), { ...meldung(3, 12), befund: 'kein_dub' }], vorhanden)
gleich('Lauf: ein Nein gegen ein ganzes Ja bleibt offen', [widerspruch.belege, widerspruch.erledigt, widerspruch.ausgabe.includes('widerspräche dem Beleg am Titel 900401')], [vorhanden, [], true])

/* InuYasha-Muster: Staffel 4 ist der Folgetitel der Reihe und steht an der gelesenen Seite. */
const vier = [meldung(1, 12), meldung(2, 12), meldung(3, 12), meldung(4, 10)]
const folgetitel = lauf([vier[3]!], vier)
gleich('Lauf Folgetitel: Beleg am Folgetitel', [...new Set(folgetitel.belege.match(/anilistId: \d+/g))], ['anilistId: 900402'])
gleich('Lauf Folgetitel: an der gelesenen Seite', folgetitel.belege.match(/url: .*/g), ['url: https://www.amazon.de/gp/video/detail/B0SEITE004'])
gleich('Lauf Folgetitel: abgehakt', folgetitel.erledigt, [960004])
const zweiTeile = [meldung(1, 12), meldung(2, 12), meldung(3, 12), meldung(4, 5), meldung(5, 5)]
gleich('Lauf Folgetitel mit zwei Staffeln bleibt offen', lauf([zweiTeile[3]!], zweiTeile).erledigt, [])

/* Bereiche aus der Staffelliste kommen im Beleg an. */
const nein = { ...meldung(3, 12), befund: 'kein_dub' }
const gemischt = lauf([nein], [meldung(1, 12), meldung(2, 12), nein])
gleich('Lauf: Bereiche je Anbieter-Staffel', [/from: 1\s+to: 24\s+dub: true/.test(gemischt.belege), /from: 25\s+to: 36\s+dub: false/.test(gemischt.belege)], [true, true])

const suche = 'https://www.amazon.de/s?k=Kulissenheld&i=instant-video'
const ueberSuche = lauf([meldung(2, 12, suche)], [meldung(1, 12, suche), meldung(2, 12, suche), meldung(3, 12, suche)])
gleich('Lauf: eine Suchadresse bleibt offen', [ueberSuche.erledigt, ueberSuche.belege.includes('anilistId')], [[], false])

/* Dr.-Stone-Muster: Staffel 1 und 2 tragen ihre Nummer, Staffel 3 ist bei uns drei Titel mit zusammen 37 Folgen. */
const steine = [titel(900401, 'Kulissenstein', 24), titel(900402, 'Kulissenstein: Staffel 2', 11), titel(900403, 'Kulissenstein: Zukunft', 12), titel(900404, 'Kulissenstein: Zukunft - Cour 2', 12), titel(900405, 'Kulissenstein: Zukunft - Cour 3', 13)]
const staffelDrei = [meldung(3, 37)]
const dreiTitel = lauf(staffelDrei, staffelDrei, '', steine)
gleich('Lauf: die Folgensumme nennt drei Titel', dreiTitel.belege.match(/anilistId: \d+/g), ['anilistId: 900403', 'anilistId: 900404', 'anilistId: 900405'])
gleich('Lauf: alle drei an der gelesenen Seite', [...new Set(dreiTitel.belege.match(/url: .*/g))], ['url: https://www.amazon.de/gp/video/detail/B0SEITE003'])
gleich('Lauf: die Folgensumme hakt ab', dreiTitel.erledigt, [960003])
gleich('Lauf: das Protokoll nennt die drei', dreiTitel.ausgabe.includes(`Staffel 3 von ${URL_REIHE}: gehört zu 900403, 900404, 900405`), true)
const andereZaehlung = lauf(staffelDrei, [meldung(1, 60), ...staffelDrei], '', steine)
gleich('Lauf: eine abgehakte Staffel 1 mit 60 statt 24 Folgen zählt anders als wir', [andereZaehlung.erledigt, andereZaehlung.belege.includes('anilistId')], [[], false])
const zuLang = lauf([meldung(2, 24)], [meldung(2, 24)], '', steine)
gleich('Lauf: Staffel 2 mit 24 statt 11 Folgen bleibt offen', [zuLang.erledigt, zuLang.ausgabe.includes('Staffel 2: 24 Folgen gemeldet, Zielstaffel hat 11')], [[], true])
const ungenau = lauf([meldung(3, 36)], [meldung(3, 36)], '', steine)
gleich('Lauf: eine ungenaue Folgensumme bleibt offen', [ungenau.erledigt, ungenau.belege.includes('anilistId'), ungenau.ausgabe.includes('Staffel 3 in der Reihe nicht zu bestimmen')], [[], false, true])
gleich('Lauf: Staffel 2 mit passender Folgenzahl', lauf([meldung(2, 11)], [meldung(2, 11)], '', steine).belege.match(/anilistId: \d+/g), ['anilistId: 900402'])
const ohneZahl = [{ ...meldung(2, 11), folgen: null }]
gleich('Lauf: Staffel 2 ohne Folgenzahl', lauf(ohneZahl, ohneZahl, '', steine).belege.match(/anilistId: \d+/g), ['anilistId: 900402'])
const jaAn = (...ids: number[]) => ids.map((id) => `- anilistId: ${id}\n  platform: primevideo\n  url: https://www.amazon.de/gp/video/detail/B0ANDERE${id % 100}\n  dub: true\n  checkedAt: '2026-09-01'\n`).join('')
const schonDa = lauf(staffelDrei, staffelDrei, jaAn(900403, 900404, 900405), steine)
gleich('Lauf: steht das Ja an allen drei, wird nur abgehakt', [schonDa.belege, schonDa.erledigt], [jaAn(900403, 900404, 900405), [960003]])
gleich('Lauf: das Protokoll sagt es', schonDa.ausgabe.includes(`Staffel 3 von ${URL_REIHE}: steht schon an 900403, 900404, 900405`), true)
const neinDrei = [{ ...meldung(3, 37), befund: 'kein_dub' }]
const gegenJa = lauf(neinDrei, neinDrei, jaAn(900404), steine)
gleich('Lauf: ein Nein gegen ein Ja der Folgensumme bleibt offen', [gegenJa.belege, gegenJa.erledigt, gegenJa.ausgabe.includes('Staffel 3: „kein Deutsch“ widerspräche dem Beleg am Titel 900404')], [jaAn(900404), [], true])
/* Haikyu-Muster: Die Seite steht seit Wochen als Handverweis da, die Meldung lag trotzdem. */
const vonHand = "- anilistId: 900402\n  platform: primevideo\n  url: https://www.amazon.de/dp/B0SEITE004\n  belegtAm: '2026-09-10'\n  beleg: Kulisse\n"
gleich('Lauf: der Handverweis der Seite gilt', lauf([meldung(4, 11)], [meldung(4, 11)], '', steine, vonHand).belege.match(/anilistId: \d+/g), ['anilistId: 900402'])

if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log('Anbieterstaffeln über die Reihe: alle Fälle grün')
