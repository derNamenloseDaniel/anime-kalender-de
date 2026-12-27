/**
 * Zusicherungen zu `lib/cartoon-je-staffel.ts` und `versatzUnbekannt` (`lib/disney-gesamtnummer.ts`): viele Disney+-Staffeln, eine Kennung.
 * Fälle nach Die Simpsons (27.12.2026, ein Titel mit 38 Staffeln), RoboGobo (Halbfolgen: Disney+ 25, wir 50) und Family Guy (Extras als
 * Staffel −1). Der ganze Weg durch den Abholer und die Prüfliste steht in `tools/disney-staffeln-eine-kennung.test.mjs`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cartoonJeStaffel, passenderSchnitt, type AnbieterZahl, type StaffelMeldung } from './lib/cartoon-je-staffel.ts'
import { hakeAngekommeneAb, ordneJeStaffel } from './lib/pruefungen-je-staffel.ts'
import { mitNachgelesenen, NACHLESEN, offeneNachlesefaelle, ohneNachgelesene } from './lib/meldungen-nachlesen.ts'
import type { Pruefung } from './lib/pruefungen-hilfen.ts'
import { ordneMeldungZuPlattform, versatzUnbekannt, type DisneyStaffel } from './lib/disney-gesamtnummer.ts'

let fehler = 0
const pruefe = (name: string, ist: unknown, soll: unknown) => {
  const [a, b] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (a === b) return console.log(`  ✓ ${name}`)
  fehler++
  console.log(`  ✗ ${name} — ist ${a}, soll ${b}`)
}

let id = 0
const folge = (staffel: number | null, nr: number | null, mehr: Partial<StaffelMeldung> = {}): StaffelMeldung => ({ id: ++id, befund: 'dub', folge_nr: nr, staffel, gemeldet_am: '2026-12-26T20:00:00Z', ...mehr })
const staffel = (nr: number | null, von: number, bis: number, mehr: Partial<StaffelMeldung> = {}) => Array.from({ length: bis - von + 1 }, (_, i) => folge(nr, von + i, mehr))
const titel = (...folgen: number[]) => ({ episodes: folgen.reduce((n, f) => n + f, 0), staffeln: folgen.map((f, i) => ({ nr: i + 1, folgen: f })) })
const spannen = (e: ReturnType<typeof cartoonJeStaffel>) => e?.bereiche.map((b) => [b.von, b.bis, b.dub]) ?? null
const nein = { befund: 'kein_dub' }

console.log('\nCartoon: jede Disney+-Staffel zählt für sich')
const drei = titel(13, 22, 24)
const voll = cartoonJeStaffel([...staffel(1, 1, 13), ...staffel(2, 1, 22), ...staffel(3, 1, 24)], drei)
pruefe('alle Staffeln gemessen: durchlaufend 1–59 statt 1–24', spannen(voll), [[1, 59, true]])
pruefe('belegt sind genau die gemeldeten Folgen', voll?.bereiche[0]!.belegt.length, 59)
pruefe('gemessene Staffeln', voll?.staffeln, [1, 2, 3])
const ohneZwei = cartoonJeStaffel([...staffel(3, 1, 24), ...staffel(1, 1, 13)], drei)
pruefe('fehlt Staffel 2, wird sie nicht mitbehauptet', spannen(ohneZwei), [[1, 13, true], [36, 59, true]])
pruefe('Staffel 2 steht nicht unter den gemessenen', ohneZwei?.staffeln, [1, 3])
pruefe('Folge 23 und 24 fehlen: die Staffel endet bei der gemessenen', spannen(cartoonJeStaffel([...staffel(1, 1, 13), ...staffel(3, 1, 22)], drei)), [[1, 13, true], [36, 57, true]])
pruefe('Ja und Nein je Staffel bleiben getrennt', spannen(cartoonJeStaffel([...staffel(1, 1, 13), ...staffel(2, 1, 22, nein), ...staffel(3, 1, 24)], drei)), [[1, 13, true], [14, 35, false], [36, 59, true]])
pruefe('gemischte Staffel mit passender Folgenzahl: Bereiche in ihr', spannen(cartoonJeStaffel([...staffel(2, 1, 10), ...staffel(2, 11, 22, nein)], drei)), [[14, 23, true], [24, 35, false]])
const zuViel = cartoonJeStaffel([...staffel(1, 1, 16), ...staffel(2, 1, 22)], drei)
pruefe('Nummern hinter unserem Staffelende fallen weg', spannen(zuViel), [[1, 35, true]])
pruefe('und die Meldungen gelten als angekommen', zuViel?.offen.length, 0)

pruefe('zwölf Staffeln: nach der Zahl geordnet, nicht nach dem Text', cartoonJeStaffel([...staffel(10, 1, 5), ...staffel(2, 1, 5)], titel(...Array.from({ length: 12 }, () => 5)))?.staffeln, [2, 10])

console.log('\nDisney+ schneidet anders')
const halb = titel(50, 50, 50)
pruefe('Halbfolgen, alle deutsch: nur die gemessenen Nummern je Staffel', spannen(cartoonJeStaffel([...staffel(1, 1, 25), ...staffel(3, 1, 20)], halb)), [[1, 25, true], [101, 120, true]])
const gemischt = [...staffel(1, 1, 10), ...staffel(1, 11, 25, nein)]
const halbNein = cartoonJeStaffel([...gemischt, ...staffel(2, 1, 25)], halb)
pruefe('Halbfolgen mit Ja und Nein: Staffel 1 bleibt offen, Staffel 2 gilt', [spannen(halbNein), halbNein?.staffeln], [[[51, 75, true]], [2]])
pruefe('offen sind genau die 25 Meldungen der Staffel 1', halbNein?.offen.map((m) => m.id), gemischt.map((m) => m.id))
const gesamt = (nr: number, n: number | null): AnbieterZahl => ({ seq: nr, folgen: 25, gesamt: n })
pruefe('die Größe laut Seite entscheidet, ob Ja und Nein passen', spannen(cartoonJeStaffel(gemischt, halb, [gesamt(1, 47)])), [[1, 10, true], [11, 25, false]])
pruefe('eine Folge mehr Abstand: offen', spannen(cartoonJeStaffel(gemischt, halb, [gesamt(1, 46)])), [])
const vier = [13, 13, 13, 13].flatMap((n, i) => staffel(i + 1, 1, n))
const anbieterVier = [1, 2, 3, 4].map((seq) => ({ seq, folgen: 13, gesamt: null }))
pruefe('Summe geht auf, Schnitt anders: der übliche Weg gilt', cartoonJeStaffel(vier, titel(26, 26), anbieterVier), null)
pruefe('die Summe geht auf: drei Folgen mehr oder weniger, nicht vier', [titel(26, 29), titel(26, 23), titel(26, 30), titel(26, 22)].map((t) => cartoonJeStaffel(vier, t, anbieterVier) === null), [true, true, false, false])
const zwei = (a: number, b: number) => cartoonJeStaffel([...staffel(1, 1, a), ...staffel(2, 1, b)], titel(26, 26), [{ seq: 1, folgen: a }, { seq: 2, folgen: b }])
pruefe('gleich geschnitten: drei Folgen über unserer Staffel', spannen(zwei(29, 23)), [[1, 49, true]])
pruefe('vier darüber: anders geschnitten', zwei(30, 22), null)
const nurZwei = cartoonJeStaffel(vier, titel(26, 40), anbieterVier)
pruefe('Summe geht nicht auf: bekannte Staffeln gelten, Staffel 3 und 4 bleiben offen', [spannen(nurZwei), nurZwei?.offen.length], [[[1, 13, true], [27, 39, true]], 26])
pruefe('gleicher Schnitt geht der Summe vor: Staffel 2 fehlt und wird nicht behauptet', spannen(cartoonJeStaffel([...staffel(1, 1, 26), ...staffel(3, 1, 26)], titel(26, 2, 26), [{ seq: 1, folgen: 26 }, { seq: 3, folgen: 26 }])), [[1, 26, true], [29, 54, true]])

const st = (...folgen: number[]) => titel(...folgen).staffeln
let gefragt = 0
const nieTmdb = () => (gefragt++, undefined)
pruefe('Schnitt: eigene Staffeln, solange die Summe passt (3 Abstand)', passenderSchnitt({ ...titel(20, 20), episodes: 43 }, nieTmdb), st(20, 20))
pruefe('und TMDB wird dafür nicht gelesen', gefragt, 0)
pruefe('Schnitt: ein Abstand mehr, TMDB gilt', passenderSchnitt({ ...titel(20, 20), episodes: 44 }, () => st(24, 20)), st(24, 20))
pruefe('Schnitt: passt keiner, keiner', passenderSchnitt({ ...titel(20, 20), episodes: 60 }, () => st(24, 20)), undefined)
pruefe('Schnitt: ohne Folgenzahl keiner', passenderSchnitt({ ...titel(20, 20), episodes: undefined }, () => st(40)), undefined)
pruefe('Schnitt: keine Quelle nennt Staffeln', passenderSchnitt({ episodes: 40 }, nieTmdb), undefined)

console.log('\nWer gemeint ist')
const extras = cartoonJeStaffel([...staffel(-1, 1, 5), folge(0, 1), ...staffel(null, 1, 5), ...staffel(1, 1, 13), folge(1, null, { befund: 'weg' })], drei)
pruefe('Extras ohne Staffel: kein Bereich, nicht offen', [spannen(extras), extras?.offen.length], [[[1, 13, true]], 0])
pruefe('Staffel, die wir nicht kennen: offen', cartoonJeStaffel([...staffel(1, 1, 13), ...staffel(9, 1, 4)], drei)?.offen.length, 4)
const doppelt = cartoonJeStaffel([folge(2, 5, { ...nein, gemeldet_am: '2026-12-26T21:00:00Z' }), folge(2, 5), folge(2, 6, nein)], drei)
pruefe('die jüngere Meldung gewinnt, gleich in welcher Reihenfolge; der Widerspruch steht durchlaufend da', [spannen(doppelt), doppelt?.widersprueche], [[[18, 19, false]], [18]])
pruefe('nur Extras: nicht betroffen', cartoonJeStaffel(staffel(null, 1, 5), drei), null)
pruefe('ein Cartoon mit einer Staffel: nicht betroffen', cartoonJeStaffel(staffel(1, 1, 5), titel(13)), null)
pruefe('ein Cartoon mit zwei Staffeln schon', spannen(cartoonJeStaffel(staffel(2, 1, 5), titel(13, 5))), [[14, 18, true]])
pruefe('Staffeln unbekannt: nicht betroffen', cartoonJeStaffel(staffel(2, 1, 5), { episodes: 18 }), null)

console.log('\nAnime mit einer Kennung: Versatz unbekannt')
const SH = [{ id: 1735, titel: 'Naruto Shippuden', folgen: 500 }]
const ds = (g: (number | null)[], folgen = [53, 59, 54]): DisneyStaffel[] => folgen.map((f, i) => ({ seq: i + 1, name: '', folgen: f, erste: 1, gesamt: g[i], davor: null }))
const ohneGroesse = ds([null, null, null])
const nr = (s: number, f: number, a: DisneyStaffel[], u = SH) => ordneMeldungZuPlattform('disneyplus', { staffel: s, folge: f }, u, a)?.folgeInStaffel ?? null
pruefe('Größe nicht sicher: Staffel 2 wird nicht über Staffel 1 gelegt', nr(2, 1, ohneGroesse), null)
pruefe('Staffel 1 bleibt', nr(1, 7, ohneGroesse), 7)
pruefe('Summe geht auf (3 Abstand): Versatz aus der Summe', nr(2, 1, ohneGroesse, [{ ...SH[0]!, folgen: 169 }]), 54)
pruefe('ein Abstand mehr: unzugeordnet', nr(2, 1, ohneGroesse, [{ ...SH[0]!, folgen: 170 }]), null)
pruefe('zwei Staffeln gemeldet, Größe nicht sicher', versatzUnbekannt(2, SH, ohneGroesse.slice(0, 2)), true)
pruefe('es zählt die Größe der eigenen Staffel', [2, 3].map((n) => versatzUnbekannt(n, SH, ds([53, 59, null]))), [false, true])
pruefe('nur eine Staffel gemeldet: nichts liegt übereinander', versatzUnbekannt(2, SH, [ohneGroesse[1]!]), false)
pruefe('Größe bekannt: nicht betroffen', versatzUnbekannt(2, SH, ds([53, 59, 54])), false)
pruefe('ältere Meldung ohne das Feld: bisheriger Weg', versatzUnbekannt(2, SH, ohneGroesse.map(({ gesamt: _g, ...rest }) => rest)), false)
pruefe('zwei Titel an der Adresse: nicht betroffen', versatzUnbekannt(2, [...SH, { id: 8, titel: 'B', folgen: 20 }], ohneGroesse), false)

console.log('\nAbhaken: nur was angekommen ist')
const pruefungen = (liste: StaffelMeldung[]) => liste.map((m) => ({ ...m, plattform: 'disneyplus', url: 'https://x', titel: 'Reihe', serientitel: null })) as unknown as Pruefung[]
const reihe = pruefungen([...staffel(1, 1, 2), ...staffel(2, 1, 3), folge(2, null, { befund: 'weg' }), ...staffel(3, 1, 1)])
const anime = ordneJeStaffel({ gruppe: reihe, ids: [1735], liste: [{ id: 1735, episodes: 500 }], staffeln: SH, anbieterStaffeln: ohneGroesse })
pruefe('Anime ohne Staffelgröße: Staffel 2 und 3 nicht angekommen, ein „weg“ schon', [anime.cartoon, anime.nichtAngekommen.map((m) => m.staffel)], [undefined, [2, 2, 2, 3]])
pruefe('dieselbe Seite bei Netflix: nicht betroffen', ordneJeStaffel({ gruppe: reihe.map((m) => ({ ...m, plattform: 'netflix' })), ids: [1735], liste: [], staffeln: SH, anbieterStaffeln: ohneGroesse }).nichtAngekommen, [])
const zweiIds = ordneJeStaffel({ gruppe: pruefungen(staffel(2, 1, 3)), ids: [-900001, -900002], liste: [{ ...drei, id: -900001 }], staffeln: [], anbieterStaffeln: undefined })
pruefe('zwei Titel an der Adresse: der übliche Weg', [zweiIds.cartoon, zweiIds.nichtAngekommen], [undefined, []])
const animeMitStaffeln = ordneJeStaffel({ gruppe: pruefungen(staffel(2, 1, 3)), ids: [900001], liste: [{ ...drei, id: 900001 }], staffeln: SH, anbieterStaffeln: undefined })
pruefe('Anime mit positiver Kennung: der übliche Weg', animeMitStaffeln.cartoon, undefined)
const aufgehend = ordneJeStaffel({ gruppe: pruefungen(vier), ids: [-900001], liste: [{ ...titel(26, 26), id: -900001 }], staffeln: [], anbieterStaffeln: ds([13, 13, 13, 13], [13, 13, 13, 13]) })
pruefe('die Staffelliste der Seite reicht bis zur Regel: Summe geht auf', aufgehend.cartoon, undefined)
const einCartoon = ordneJeStaffel({ gruppe: pruefungen(gemischt), ids: [-900001], liste: [{ ...drei, id: -5 }, { ...halb, id: -900001 }, { ...drei, id: -6 }], staffeln: [], anbieterStaffeln: undefined })
pruefe('Cartoon: offen ist, was keine Staffel fand', [einCartoon.cartoon?.bereiche, einCartoon.nichtAngekommen.length], [[], 25])
const [erledigt, warnungen, arbeit] = [new Set<number>(), [] as string[], [] as { url: string; name: string; zuTun?: string }[]]
hakeAngekommeneAb({ gruppe: reihe, nichtAngekommen: anime.nichtAngekommen, erledigteIds: erledigt, offenGeblieben: warnungen, ohneZuordnung: arbeit as never, ids: [1735] })
pruefe('abgehakt sind Staffel 1 und das „weg“', [...erledigt], reihe.filter((m) => m.staffel === 1 || m.befund === 'weg').map((m) => m.id))
pruefe('der Rest steht mit seinen Staffeln in der Arbeitsliste', [warnungen.length, arbeit[0]?.name, arbeit[0]?.zuTun], [1, 'Reihe — Staffel 2, 3 nicht zuzuordnen', 'Staffelaufteilung der Seite klären'])
hakeAngekommeneAb({ gruppe: reihe, nichtAngekommen: [], erledigteIds: erledigt, offenGeblieben: warnungen, ohneZuordnung: arbeit as never, ids: [1735] })
pruefe('alles angekommen: alles abgehakt, keine Zeile', [erledigt.size, warnungen.length], [reihe.length, 1])
hakeAngekommeneAb({ gruppe: reihe, nichtAngekommen: reihe.slice(0, 1), erledigteIds: new Set(), offenGeblieben: warnungen, ohneZuordnung: arbeit as never, ids: [1735] })
pruefe('auch eine einzelne liegende Meldung steht in der Arbeitsliste', [warnungen.length, arbeit[1]?.name], [2, 'Reihe — Staffel 1 nicht zuzuordnen'])

console.log('\nNachlesen: bis der Beleg berichtigt ist')
const FALL = { id: -7, url: 'https://x/7', bis: 25 }
const alt = { anilistId: -7, platform: 'disneyplus', dubRanges: [{ to: 25 }] }
const offenFuer = (...belege: Parameters<typeof offeneNachlesefaelle>[0][number][]) => offeneNachlesefaelle(belege, [FALL]).length
pruefe('Beleg endet an der längsten Staffel: nachlesen', offenFuer(alt), 1)
pruefe('ohne Beleg nichts zu berichtigen', offenFuer({ ...alt, anilistId: -8 }, { ...alt, platform: 'netflix' }), 0)
pruefe('ein Beleg reicht darüber hinaus: fertig', offenFuer(alt, { ...alt, dubRanges: [{ to: 3 }, { to: 26 }] }), 0)
pruefe('ein Beleg nennt seine Staffeln: fertig', offenFuer(alt, { ...alt, staffelnGemessen: [5] }), 0)
pruefe('ein Beleg ohne Bereiche gilt der ganzen Serie: fertig', offenFuer({ ...alt, dubRanges: undefined }, alt), 0)
pruefe('drei Fälle: Simpsons, Futurama, Timon und Pumbaa', NACHLESEN.map((f) => [f.id, f.bis, f.url.slice(-12)]), [[-456, 25, '1cf1cc7b9568'], [-615, 20, '7289217a0b74'], [-4429, 39, '3614583c5706']])
const offene = [{ id: 1, url: 'https://x' }]
pruefe('ohne offenen Fall kein Abruf, dieselbe Liste', (await mitNachgelesenen(offene, 'https://nicht.erreichbar', 't', '/gibt/es/nicht')) === offene, true)
const wurzel = mkdtempSync(join(tmpdir(), 'nachlesen-'))
mkdirSync(join(wurzel, 'data'))
const falsch = (kennung: number, bis: number) => `- anilistId: ${kennung}\n  platform: disneyplus\n  dub: true\n  dubRanges:\n    - { from: 1, to: ${bis}, dub: true }\n`
writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), falsch(-456, 25) + falsch(-615, 20))
const [echtesFetch, echtesLog, echtesWarn] = [globalThis.fetch, console.log, console.warn]
/** Liest mit einem Briefkasten, der auf jede Seite dieselbe Antwort gibt; zurück kommen Liste, Abrufe und Protokoll. */
async function nachgelesen(antwort: object, status = 200) {
  const [abrufe, protokoll]: string[][] = [[], []]
  globalThis.fetch = async (u) => {
    abrufe.push(String(u))
    if (abrufe.length > 5) throw new Error('liest endlos')
    return new Response(JSON.stringify(antwort), { status })
  }
  console.log = (...t: string[]) => protokoll.push(`log ${t.join(' ')}`)
  console.warn = (...t: string[]) => protokoll.push(`warn ${t.join(' ')}`)
  try {
    const liste = await mitNachgelesenen([{ id: 5, url: NACHLESEN[1]!.url }], 'https://b/pruefung', 't', wurzel)
    return { ids: liste.map((m) => m.id), abrufe: abrufe.length, protokoll: protokoll.join() }
  } finally {
    globalThis.fetch = echtesFetch
    console.log = echtesLog
    console.warn = echtesWarn
  }
}
const seite = [{ id: 5, url: NACHLESEN[1]!.url }, { id: 6, url: NACHLESEN[0]!.url }, { id: 7, url: NACHLESEN[2]!.url }, { id: 8, url: 'https://x' }]
const gut = await nachgelesen({ pruefungen: seite, weiter: null })
pruefe('nur die Adressen der offenen Fälle, was schon offen ist nicht doppelt', gut.ids, [5, 6])
pruefe('das Protokoll nennt Zahl und Titel', gut.protokoll.replace(/^log \S+ /, ''), 'Meldungen nachlesen: 1 schon abgehakte Meldungen zu -456, -615 noch einmal gelesen')
const leer = await nachgelesen({ pruefungen: [], weiter: 0 })
pruefe('nichts gefunden: Warnung statt Stille', [leer.ids, leer.abrufe, leer.protokoll.startsWith('warn ')], [[5], 1, true])
pruefe('eine Marke, die nicht vorrückt, beendet das Lesen', (await nachgelesen({ pruefungen: seite, weiter: 9 })).abrufe, 2)
const stoerung = await nachgelesen({}, 503)
pruefe('Störung: die offenen allein, Warnung mit allen Titeln', [stoerung.ids, stoerung.protokoll.includes('-456, -615 bleiben für den nächsten Lauf')], [[5], true])
rmSync(wurzel, { recursive: true, force: true })
pruefe('Nachgelesenes wird nicht noch einmal abgehakt', [...ohneNachgelesene(new Set([1, 2, 3]), [{ id: 1, url: 'x' }, { id: 2, url: 'x', nachgelesen: true }, { id: 9, url: 'x', nachgelesen: true }])], [1, 3])

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
