/**
 * Zuordnung über Episodentitel: Zusicherungen an echten Fällen (Spezifikation: `daniel-zum-abarbeiten/berichte/2026-10/zuordnung-ueber-episodentitel.md`).
 *
 * Fälle: Avatar (Cartoon -246, Netflix Buch 1–3 = 20/20/21 gegen 61 Folgen bei uns), Niko (Cartoon -72898, Prime 13 + 10) und zwei
 * Anime mit Netflix-Teilen (Great Pretender 14 + 9 je Teil ab 1, Carole & Tuesday 12 + 12 durchgezählt). Die Titel stammen aus
 * `pipeline/fixtures/cartoon-folgen-probe.json` (Auszug aus `data/cartoon-folgen.json` (TMDB) und `data/anisearch-folgen.json`,
 * Stand 11.10.2026); die Meldungen daraus mit anderer Schreibweise nachgebaut. Die Prüfung läuft ohne die große Datei.
 */
import { existsSync, readFileSync } from 'node:fs'
import { regeln } from '../tools/pruef-bestand.mjs'
import { readJson } from './lib/util.ts'
import { ordneBlockZu, folgenZuTitel, unsereFolgen, type CartoonFolge, type UnsereFolge } from './lib/episodentitel-block.ts'
import { fremdeStellen } from './lib/folgentitel-fremd.ts'
import { istDoppelfolge, teileBlock, teileVon } from './lib/doppelfolgen.ts'
import { blockUrteile, folgenlisteVon, nummernUeberBlock, probelisten, type BlockEingang } from './lib/titel-bloecke.ts'
import { verteileMeldungen } from './lib/meldungen-verteilen.ts'
import { ordneMeldungZu, ordneNachStaffelliste, type AnbieterStaffel } from './lib/folgenbereiche.ts'

let fehler = 0
const pruefe = (name: string, ok: boolean, gefunden?: unknown) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler++
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

/** Schreibweise, wie ein Anbieter sie abweichend führen kann: Großschreibung, Anführungszeichen, Schlusspunkt. */
const variante = (t: string | null) => `„${(t ?? '').toUpperCase()}“.`

const block = (liste: UnsereFolge[], von: number, bis: number) =>
  liste.filter((f) => f.nr >= von && f.nr <= bis).map((f, i) => ({ pos: i + 1, titel: variante(f.de) }))

/** Meldungen eines Anbieter-Blocks, wie die Erweiterung sie schickt: Staffel, Nummer im Block, Titel in der Notiz. */
function meldungen(liste: UnsereFolge[], seq: number, erste: number, von: number, bis: number, nurRand = false): Array<BlockEingang & { plattform: string }> {
  return liste
    .filter((f) => f.nr >= von && f.nr <= bis && (!nurRand || f.nr === von || f.nr === bis))
    .map((f) => ({
      staffel: seq,
      folge_nr: f.nr - von + erste,
      notiz: `Folge ${f.nr - von + erste}: ${variante(f.de)} — Netflix: Staffel ${seq}`,
      befund: 'dub',
      plattform: 'netflix',
    }))
}

const anbieter = (groessen: number[], durchgezaehlt: boolean): AnbieterStaffel[] =>
  groessen.map((folgen, i) => ({
    seq: i + 1,
    name: `Buch ${i + 1}`,
    folgen,
    erste: durchgezaehlt ? groessen.slice(0, i).reduce((n, x) => n + x, 0) + 1 : 1,
  }))

function pruefeBloecke(name: string, liste: UnsereFolge[] | null, groessen: number[], durchgezaehlt: boolean): void {
  console.log(`\n${name}`)
  if (!liste) return pruefe(`${name}: Folgenliste liegt vor`, false)
  const summe = groessen.reduce((n, x) => n + x, 0)
  pruefe(`Folgenliste führt ${summe} Folgen`, liste.length === summe, liste.length)
  const a = anbieter(groessen, durchgezaehlt)
  let davor = 0
  for (const st of a) {
    const eingang = meldungen(liste, st.seq, st.erste, davor + 1, davor + st.folgen)
    const urteil = blockUrteile(eingang, a, liste).get(st.seq)
    pruefe(`Block ${st.seq}: sicher mit Versatz ${davor}`, urteil?.sicher === true && urteil.versatz === davor, urteil)
    const rand = blockUrteile(meldungen(liste, st.seq, st.erste, davor + 1, davor + st.folgen, true), a, liste).get(st.seq)
    pruefe(`Block ${st.seq}: auch nur Anfang und Ende (E1 + E${st.folgen}) genügen`, rand?.sicher === true && rand.versatz === davor, rand)
    const nr = nummernUeberBlock(eingang[eingang.length - 1]!, a, blockUrteile(eingang, a, liste))
    pruefe(`Block ${st.seq}: letzte Folge ist unsere Nr. ${davor + st.folgen}`, String(nr) === String(davor + st.folgen), nr)
    davor += st.folgen
  }
  const unser = [{ id: 1, titel: name, folgen: summe }]
  const z = ordneNachStaffelliste(a, unser)
  pruefe(
    'ohne Titel: Versatz je Block aus den Summen davor',
    z.paare.map((p) => p.versatz ?? 0).join() === groessen.map((_, i) => groessen.slice(0, i).reduce((n, x) => n + x, 0)).join(),
    z.paare.map((p) => p.versatz),
  )
  const letzter = a[a.length - 1]!
  const ohne = ordneMeldungZu({ folge: letzter.erste, staffel: letzter.seq }, unser, a)
  pruefe('ohne Titel: erste Folge des letzten Blocks liegt hinter den früheren', ohne?.folgeInStaffel === summe - letzter.folgen + 1, ohne)
}

/** Die Verteilung der Meldungen auf unseren einen Titel, wie `fetch-pruefungen.ts` sie benutzt. */
function pruefeVerteilung(): void {
  console.log('\nAvatar: Meldungen von Netflix auf unsere 61 Folgen verteilen')
  const liste = folgenlisteVon(-246)
  if (!liste) return pruefe('Folgenliste liegt vor', false)
  const a = anbieter([20, 20, 21], false)
  const unser = [{ id: -246, titel: 'Avatar', folgen: 61 }]
  const buecher = (nurRand: boolean) => [
    ...meldungen(liste, 1, 1, 1, 20, nurRand),
    ...meldungen(liste, 2, 1, 21, 40, nurRand),
    ...meldungen(liste, 3, 1, 41, 61, nurRand),
  ]
  const folgenVon = (v: ReturnType<typeof verteileMeldungen>) => (v.jeStaffel.get(-246) ?? []).map((x) => x.folge).sort((x, y) => x - y)
  const voll = verteileMeldungen(buecher(false), a, unser)
  const alle = Array.from({ length: 61 }, (_, i) => i + 1).join()
  pruefe('alle 61 Folgen kommen an ihre Stelle, jede über den Titel', folgenVon(voll).join() === alle && voll.ueberFolgentitel === 61, voll.ueberFolgentitel)
  const rand = verteileMeldungen(buecher(true), a, unser)
  pruefe('nur E1 + E20 je Buch: Folgen 1, 20, 21, 40, 41, 61', folgenVon(rand).join() === '1,20,21,40,41,61', folgenVon(rand))
  const ohneTitel = buecher(true).map((m) => ({ ...m, notiz: 'Netflix' }))
  const nurZahl = verteileMeldungen(ohneTitel, a, unser)
  pruefe('ohne Titel entscheidet die Zahl mit Versatz: Buch 2 Folge 1 ist unsere 21', folgenVon(nurZahl).join() === '1,20,21,40,41,61' && nurZahl.ueberFolgentitel === 0, folgenVon(nurZahl))
  const gegen = verteileMeldungen(meldungen(liste, 2, 1, 41, 60), a, unser)
  pruefe('Titel gewinnt gegen die gemeldete Staffel: Buch-3-Titel unter „Buch 2" landen bei 41–60', folgenVon(gegen).join() === Array.from({ length: 20 }, (_, i) => i + 41).join(), folgenVon(gegen))
  const streit = verteileMeldungen([...meldungen(liste, 2, 1, 21, 30), ...meldungen(liste, 2, 11, 41, 50)], a, unser)
  pruefe('Titel aus zwei Blöcken in einer Staffel: nichts zugeordnet, Grund für die Prüfliste', folgenVon(streit).length === 0 && streit.zuPruefen.length === 1, streit.zuPruefen)
}

type NetflixListe = Record<string, { vertrauen?: string; staffeln: Array<{ id?: number; folgen: number }> }>

/**
 * Adressen, die nicht zum Schalter `erweitert` passen (`tools/extension-offene-liste.mjs`): eingeschaltet trägt jeder Eintrag
 * ohne Anbieter-Staffeln (`data/anbieter-staffeln.json`) die Angaben aus `eintragsInfo`; ausgeschaltet trägt keiner sie, und
 * kein Cartoon (Kennung negativ) steht darin. Eine Eigenschaft statt einer Mindestzahl: Die Liste führt nur offene Titel und darf leer werden.
 */
function listenModusFehler(liste: NetflixListe, erweitert: boolean, struktur: Record<string, { staffeln?: unknown[] }>): string[] {
  return Object.entries(liste)
    .filter(([id, e]) =>
      erweitert
        ? !struktur[id]?.staffeln?.length && e.vertrauen === undefined
        : e.vertrauen !== undefined || e.staffeln.some((s) => (s.id ?? 0) < 0),
    )
    .map(([id]) => id)
}

/** Die Fälle von `listenModusFehler` an einer kleinen Liste: drei Adressen, die mittlere ist die geprüfte. */
function pruefeListenModus(): void {
  const cartoon = { vertrauen: 'ungeprueft', staffeln: [{ id: -9, folgen: 3 }] }
  const anime = { staffeln: [{ folgen: 12 }, { id: 5, folgen: 12 }] }
  const anbieter = { '2': { staffeln: [{}] } }
  pruefe('eingeschaltet, alle Cartoons beantwortet (leere Liste): stimmig', listenModusFehler({}, true, {}).length === 0)
  pruefe('eingeschaltet, Eintrag mit Angaben und einer mit Anbieter-Staffeln: stimmig', listenModusFehler({ '1': cartoon, '2': anime, '3': cartoon }, true, anbieter).length === 0)
  pruefe('eingeschaltet, Eintrag ohne Angaben: beim Erzeugen ausgeschaltet', listenModusFehler({ '1': cartoon, '2': anime, '3': cartoon }, true, {}).join() === '2')
  pruefe('ausgeschaltet, Hauptbestand ohne Angaben: stimmig', listenModusFehler({ '1': anime, '2': anime, '3': anime }, false, anbieter).length === 0)
  pruefe('ausgeschaltet, Cartoon ohne Angaben: beim Erzeugen eingeschaltet', listenModusFehler({ '1': anime, '2': { staffeln: [{ id: 5, folgen: 12 }, { id: -9, folgen: 3 }, { id: 6, folgen: 12 }] }, '3': anime }, false, anbieter).join() === '2')
  pruefe('ausgeschaltet, Eintrag mit Angaben: beim Erzeugen eingeschaltet', listenModusFehler({ '1': anime, '2': { ...anime, vertrauen: 'hoch' }, '3': anime }, false, {}).join() === '2')
}

/** Die Liste der Erweiterung passt zum Schalter `erweitert`; Avatar steht nur darin, solange er ungeprüft ist (seit dem Handbeleg vom 11.10.2026 nicht mehr), dann als ein Eintrag -246 mit 61 Folgen. */
function pruefeErweiterungsliste(): void {
  console.log('\nErweiterung: die Liste der Netflix-Adressen passt zum Schalter der Prüfliste')
  pruefeListenModus()
  const text = readFileSync('extension/offene-netflix.js', 'utf8').replace(/^globalThis\.AK_OFFENE_TITEL = /, '')
  const liste = JSON.parse(text) as NetflixListe
  const struktur = existsSync('data/anbieter-staffeln.json') ? JSON.parse(readFileSync('data/anbieter-staffeln.json', 'utf8')) : {}
  const { erweitert } = regeln(process.cwd())
  const unpassend = listenModusFehler(liste, erweitert, struktur)
  pruefe(`Netflix-Liste passt zur Prüfliste (erweitert: ${erweitert})`, unpassend.length === 0, unpassend.slice(0, 5))
  const avatar = liste['70142405']
  pruefe('Avatar (Netflix 70142405): fehlt (geprüft) oder ein Eintrag -246 mit 61 Folgen', !avatar || (avatar.staffeln.length === 1 && avatar.staffeln[0]!.id === -246 && avatar.staffeln[0]!.folgen === 61), avatar)
}

console.log('Zuordnung über Episodentitel')

console.log('\nSchreibweisen und Platzhalter')
const probe: UnsereFolge[] = [
  { nr: 1, de: 'Der Junge im Eisberg', en: 'The Boy in the Iceberg' },
  { nr: 2, de: 'Die Rückkehr des Avatars', en: 'The Avatar Returns' },
  { nr: 3, de: 'Folge 3', en: 'Episode 3' },
  { nr: 4, de: 'Das Finale', en: 'The Finale' },
  { nr: 5, de: 'Das Finale', en: 'The Finale' },
  { nr: 6, de: 'Die Reise nach Ba Sing Se im Zug der Erde', en: 'Journey to Ba Sing Se' },
]
pruefe('Groß-/Kleinschreibung, Satzzeichen, Akzente zählen nicht', folgenZuTitel('der JUNGE im eisberg!', probe).join() === '1')
pruefe('englischer Titel trifft, wenn der deutsche nicht passt', folgenZuTitel('The Avatar Returns', probe).join() === '2')
pruefe('Platzhalter („Folge 3") zählen nie', folgenZuTitel('Folge 3', probe).length === 0)
pruefe('zwei gleich heißende Folgen bleiben beide Kandidat', folgenZuTitel('Das Finale', probe).join() === '4,5')
pruefe('Wortüberlappung ≥ 0,8 mit einem Treffer', folgenZuTitel('Die Reise nach Ba Sing Se im Zug', probe).join() === '6')
pruefe('Wortüberlappung darunter trifft nichts', folgenZuTitel('Die Reise nach Ba Sing Se', probe).length === 0)

console.log('\nEntscheidung je Block (synthetisch)')
const lang: UnsereFolge[] = Array.from({ length: 40 }, (_, i) => ({ nr: i + 1, de: `Eigener Folgentitel Nummer ${i + 1} im Test`, en: null }))
pruefe('ein einzelner Titel entscheidet nicht', ordneBlockZu(block(lang, 21, 21), lang).sicher === false)
pruefe('zwei Titel mit demselben Versatz genügen', (() => { const u = ordneBlockZu([block(lang, 21, 40)[0]!, block(lang, 21, 40)[19]!], lang); return u.sicher && u.versatz === 20 })())
const gemischt = [...block(lang, 1, 5), ...block(lang, 21, 25).map((m) => ({ ...m, pos: m.pos + 5 }))]
const unklar = ordneBlockZu(gemischt, lang)
pruefe('zwei Blöcke gleich stark: keine Zuordnung, Widerspruch', unklar.sicher === false && unklar.widerspruch === true, unklar)
const meist = [...block(lang, 21, 38), ...block(lang, 1, 2).map((m) => ({ ...m, pos: m.pos + 18 }))]
pruefe('18 von 20 Titeln im selben Block (90 %): sicher, zwei Abweichungen gezählt', (() => { const u = ordneBlockZu(meist, lang); return u.sicher && u.versatz === 20 && u.abweichend === 2 })())
const zuwenig = [...block(lang, 21, 23), ...block(lang, 1, 2).map((m) => ({ ...m, pos: m.pos + 3 })), ...block(lang, 11, 12).map((m) => ({ ...m, pos: m.pos + 5 }))]
pruefe('weniger als 80 % im selben Block: nicht sicher, Widerspruch', (() => { const u = ordneBlockZu(zuwenig, lang); return u.sicher === false && u.widerspruch })())
pruefe('Titel ohne Treffer: nicht sicher, aber kein Widerspruch (die Zahl entscheidet)', (() => { const u = ordneBlockZu([{ pos: 1, titel: 'Unbekannt A B C' }, { pos: 2, titel: 'Unbekannt D E F' }], lang); return u.sicher === false && !u.widerspruch })())

/** Mission Scooby-Doo, Netflix Staffel 2 (01.01.2027): von den Titeln des Blocks trifft nur ein Teil, der Rest ist anders übersetzt. */
console.log('\nTitel ohne Treffer widersprechen nicht, wo die Zählung dasselbe sagt')
/** Unsere Liste führt diese Folgen nur englisch (`de` = `en`): Ein deutscher Titel daneben lässt sich nicht vergleichen. */
const nurEnglisch = lang.map((f) => ({ ...f, en: f.de }))
const fremd = (pos: number) => ({ pos, titel: `Ganz anders übersetzt ${pos}` })
const teils = (treffer: number, von = 21) => [...block(lang, von, von + treffer - 1), ...Array.from({ length: 10 - treffer }, (_, i) => fremd(treffer + i + 1))]
const urteilZu = (m: Parameters<typeof ordneBlockZu>[0], gezaehlt?: number) => ordneBlockZu(m, nurEnglisch, 10, gezaehlt)
const sicherMit = (u: ReturnType<typeof ordneBlockZu>, versatz: number) => u.sicher && u.versatz === versatz
const streitig = (u: ReturnType<typeof ordneBlockZu>) => !u.sicher && u.widerspruch
pruefe('5 von 10 treffen, alle wie gezählt: sicher', sicherMit(urteilZu(teils(5), 20), 20), urteilZu(teils(5), 20))
pruefe('1 von 10 trifft, wie gezählt: die Zahl entscheidet, kein Widerspruch', !urteilZu(teils(1), 20).sicher && !streitig(urteilZu(teils(1), 20)), urteilZu(teils(1), 20))
pruefe('Treffer neben der Zählung: bleibt Widerspruch', streitig(urteilZu(teils(5), 10)) && streitig(urteilZu(teils(1), 10)))
pruefe('ohne Zählung: bleibt Widerspruch', streitig(urteilZu(teils(5))))
pruefe('ein Treffer in einem anderen Block: bleibt Widerspruch', streitig(urteilZu([...teils(5).slice(0, 9), { pos: 10, titel: variante(lang[2]!.de) }], 20)))
pruefe('Doppelfolge („A / B“) im Block: bleibt Widerspruch', streitig(urteilZu([...teils(5).slice(0, 9), { pos: 10, titel: 'Der Held des Tages / Eine kalte Angelegenheit' }], 20)))
const zuStaffel3 = (seqs: number[], von: number) => blockUrteile(
  teils(5, von).map((m) => ({ staffel: 3, folge_nr: m.pos, notiz: `Folge ${m.pos}: ${m.titel} — Netflix: Staffel 3`, befund: 'dub' })),
  seqs.map((seq) => ({ seq, name: `Staffel ${seq}`, folgen: 10, erste: 1 })), nurEnglisch).get(3)
pruefe('Staffelliste 1–3: Staffel 3 zählt ab Versatz 20, sicher', zuStaffel3([1, 2, 3], 21)?.sicher === true, zuStaffel3([1, 2, 3], 21))
pruefe('Staffelliste ohne Staffel 1 (2, 3): keine Zählung, bleibt Widerspruch', streitig(zuStaffel3([2, 3], 11)!), zuStaffel3([2, 3], 11))

/** Ada Twist, Peppa Wutz und Alvinnn!!! bei Netflix (01.01.2027): eine Folge des Anbieters sind zwei von uns, jede mit eigenem Titel. */
console.log('\nDoppelfolgen in Teilen zählen')
const KURZ = -999001
probelisten.set(KURZ, lang)
type Folge = { seq: number; nr: number; teile: number[]; befund?: string; ohneTitel?: boolean }
const doppelt = (seq: number, paare: number[][]): Folge[] => paare.map((teile, i) => ({ seq, nr: i + 1, teile }))
const verteilt = (folgen: Folge[], groessen: Array<[number, number]>) => {
  const v = verteileMeldungen(
    folgen.map((f) => ({ staffel: f.seq, folge_nr: f.nr, befund: f.befund ?? 'dub', plattform: 'netflix', notiz: f.ohneTitel ? 'Netflix' : `Folge ${f.nr}: ${f.teile.map((n) => lang[n - 1]?.de ?? `Fremd ${n} im Test`).join(' / ')} — Netflix: Staffel ${f.seq}` })),
    groessen.map(([seq, folgenZahl]) => ({ seq, name: `Staffel ${seq}`, folgen: folgenZahl, erste: 1 })), [{ id: KURZ, titel: 'Kurzfolgen', folgen: 40 }])
  return { nr: (v.jeStaffel.get(KURZ) ?? []).map((x) => x.folge).join(), nein: (v.jeStaffel.get(KURZ) ?? []).filter((x) => !x.dub).map((x) => x.folge).join(), alle: v.alleUeberFolgentitel, ohneOrt: v.ohneOrt.length, offen: v.zuPruefen.length }
}
pruefe('teileVon trennt an „ / “, ein Titel ohne bleibt ganz', teileVon('A / B / C').join() === 'A,B,C' && teileVon('Fate/Zero').join() === 'Fate/Zero')
pruefe('istDoppelfolge: nur mit „ / “, fehlender Titel nie', istDoppelfolge('A / B') && !istDoppelfolge('Fate/Zero') && !istDoppelfolge(null))
const geteilt = teileBlock(new Map([[1, 'A'], [2, 'B / C']]), 2)
pruefe('teileBlock zählt die Teile durch, ohne „ / “ oder mit Lücke nichts', JSON.stringify(geteilt?.nummern) === '[[1],[2,3]]' && teileBlock(new Map([[1, 'A']]), 1) === null && teileBlock(new Map([[2, 'B / C']]), 2) === null, geteilt)
const S1 = doppelt(1, [[1, 2], [3, 4], [5, 6]])
const S2 = doppelt(2, [[7, 8], [9, 10], [11, 12]])
const beide = verteilt([...S1, ...S2], [[1, 3], [2, 3]])
pruefe('zwei Staffeln zu drei Doppelfolgen: unsere Folgen 1–12, alle über Titel', beide.nr === '1,2,3,4,5,6,7,8,9,10,11,12' && beide.alle, beide)
const gemischtLang = verteilt(doppelt(1, [[1], [2, 3], [4]]), [[1, 3]])
pruefe('Doppelfolge zwischen einzelnen: 1, 2+3, 4', gemischtLang.nr === '1,2,3,4', gemischtLang)
const nein = verteilt([...S1.slice(0, 2), { ...S1[2]!, befund: 'kein_dub' }], [[1, 3]])
pruefe('ohne deutschen Ton gilt für beide Teile', nein.nein === '5,6', nein)
const spaet = verteilt(doppelt(5, [[21, 22], [23, 24]]), [[5, 2]])
pruefe('nur Staffel 5 gemeldet: die Titel allein nennen die Folgen 21–24', spaet.nr === '21,22,23,24', spaet)
const quer = verteilt([...S1, ...doppelt(2, [[9, 8], [7, 10], [12, 11]])], [[1, 3], [2, 3]])
pruefe('Staffel anders sortiert: jeder Teil bekommt die Nummer seines Titels', quer.nr === '1,2,3,4,5,6,9,8,7,10,12,11', quer)
const querLuecke = verteilt([...S1, ...doppelt(2, [[9, 8], [7, 10], [12, 99]])], [[1, 3], [2, 3]])
pruefe('Teil ohne Treffer, seine Stelle ist belegt: keine Nummer statt einer falschen', querLuecke.nr === '1,2,3,4,5,6,9,8,7,10,12', querLuecke)
const querDraussen = verteilt([...S1, ...doppelt(2, [[9, 8], [7, 10], [11, 31]])], [[1, 3], [2, 3]])
pruefe('Teil gehört laut Titel in einen anderen Block: keine Nummer, auch wenn seine Stelle frei ist', querDraussen.nr === '1,2,3,4,5,6,9,8,7,10,11', querDraussen)
const ohneTreffer = verteilt([...S1, ...doppelt(2, [[91, 92], [93, 94], [95, 96]])], [[1, 3], [2, 3]])
pruefe('Doppelfolgen ohne Treffer: offen statt nach der Zahl', ohneTreffer.nr === '1,2,3,4,5,6' && ohneTreffer.offen === 1, ohneTreffer)
const danach = verteilt([...S1, ...doppelt(2, [[91], [92], [93]])], [[1, 3], [2, 3]])
pruefe('einfache Folgen ohne Treffer hinter Doppelfolgen: offen statt auf 4–6', danach.nr === '1,2,3,4,5,6' && danach.offen === 1, danach)
const davorEinfach = verteilt([...doppelt(1, [[91], [92], [93]]), ...doppelt(2, [[7, 8], [9, 10], [11, 12]])], [[1, 3], [2, 3]])
pruefe('einfache Folgen ohne Treffer vor Doppelfolgen: ihre Staffel zählt anders als unsere, ohne Titel bleibt sie offen', davorEinfach.nr === '7,8,9,10,11,12' && davorEinfach.offen === 0 && davorEinfach.ohneOrt === 3 && !davorEinfach.alle, davorEinfach)
const gleich = verteilt(doppelt(1, Array.from({ length: lang.length }, (_, i) => (i === 3 || i === 5 ? [91 + i, 191 + i] : [91 + i]))), [[1, lang.length]])
pruefe('so viele Folgen wie bei uns: die Zahl gilt trotz „/“', gleich.nr.startsWith('1,2,3,4,5,') && gleich.offen === 0, gleich)
const einSchraeg = verteilt(doppelt(1, [[91], [92, 192], [93]]), [[1, 3]])
pruefe('ein einzelnes „/“ ohne Treffer ist ein Titel, keine Doppelfolge: die Zahl gilt (Archer Staffel 5)', einSchraeg.nr === '1,2,3' && einSchraeg.offen === 0, einSchraeg)
const ohne = verteilt([S1[0]!, S1[1]!, { ...S1[2]!, ohneTitel: true }], [[1, 3]])
pruefe('ein Titel fehlt: nicht in Teilen gezählt', !ohne.alle && !ohne.nr.includes('4'), ohne)
const daneben = verteilt([...S1, ...doppelt(2, [[7, 8], [31, 32], [35, 36]])], [[1, 3], [2, 3]])
const teilFremd = verteilt(doppelt(1, [[1, 2], [3, 91], [92, 93], [7, 8]]), [[1, 4]])
pruefe('ein fremder Teil bekommt keine Nummer, sein Nachbar in derselben Folge schon', teilFremd.nr === '1,2,3,7,8' && teilFremd.offen === 1 && !teilFremd.alle, teilFremd)
const schraeg = blockUrteile(
  [1, 2, 3, 4, 5, 6].map((n) => ({ staffel: 1, folge_nr: n, befund: 'dub', notiz: `Folge ${n}: ${n === 6 ? `${lang[5]!.de} / Zweitname im Test` : lang[n - 1]!.de} — Netflix: Staffel 1` })),
  [{ seq: 1, name: 'Staffel 1', folgen: 6, erste: 1 }], lang).get(1)
pruefe('ein „/“ im Titel macht keine Doppelfolge, wo die ganzen Folgen passen (Evangelion)', schraeg?.sicher === true && schraeg.teilung === undefined, schraeg)
pruefe('Teile quer über unsere Liste: Staffel 2 bleibt offen', daneben.nr === '1,2,3,4,5,6' && daneben.offen === 1, daneben)

/** Dieselbe Prüfung mit deutschen Titeln auf unserer Seite: Anders übersetzt gilt, eine fremde Folge bleibt offen (Wortlaute aus echten Meldungen). */
console.log('\nTitel einer fremden Folge bleiben offen')
const PAARE: Array<[gemeldet: string, de: string | null, en: string | null]> = [
  ['Der verborgene Tempel', 'Der verborgene Tempel', 'The Hidden Temple'],
  ['Das Rennen am Morgen', 'Das Rennen am Morgen', 'The Race'],
  ['Rätselhafter Neuling', 'Der rätselhafte Schulwechsler', null],
  ['Ein Beweis für das, was Du bist', 'Der Selbstbeweis', null],
  ['Der Gumbledex', 'The Gumbledex', 'The Gumbledex'],
  ['Die Tiefseejagd', 'Die Tiefseejagd', 'The Hunt'],
  ['Das Weihnachts-Special', 'Der Extremitäten-Triangulierer', 'The Extremity Triangulator'],
  ['CoComelon zum Mitsingen', 'Unicorn Academy', 'Unicorn Academy'],
  ['Operation: Köder', 'Operation: Robo', 'The Robo Caper'],
]
const paarListe: UnsereFolge[] = [
  ...PAARE.map(([, de, en], i) => ({ nr: i + 1, de, en })),
  ...['Daisho', 'Carnevale', 'Fashionista', 'Luchadora'].map((wort, i) => ({ nr: PAARE.length + 1 + i, de: `Operation: ${wort}`, en: null })),
]
const paarBlock = PAARE.map(([titel], i) => ({ pos: i + 1, titel }))
const offeneStellen = (m: Parameters<typeof ordneBlockZu>[0]) => { const u = ordneBlockZu(m, paarListe, m.length, 0); return u.sicher ? [...(u.offen ?? [])].sort((a, b) => a - b) : u }
const gleichListe = (a: unknown, b: number[]) => JSON.stringify(a) === JSON.stringify(b)
pruefe('andere Übersetzung, gleicher Stamm und nur englisch geführte Folge gelten', gleichListe(offeneStellen(paarBlock.slice(0, 6)), []), offeneStellen(paarBlock.slice(0, 6)))
pruefe('fremder Titel bleibt offen, die englisch geführte Nachbarfolge mit ihm, das Serienwort „Operation“ belegt nichts', gleichListe(offeneStellen(paarBlock), [7, 8, 9]), offeneStellen(paarBlock))
pruefe('mit Versatz verglichen wird unsere Folge an der verschobenen Stelle', fremdeStellen([{ pos: 1, titel: 'Rätselhafter Neuling' }], 2, paarListe).size === 0 && fremdeStellen([{ pos: 1, titel: 'Rätselhafter Neuling' }], 6, paarListe).size === 1)
pruefe('eine Stelle hinter unserer Liste bleibt offen', gleichListe((() => { const u = ordneBlockZu([...paarBlock.slice(0, 2), { pos: 3, titel: 'Die Flucht' }, { pos: 4, titel: 'Die Belagerung' }], paarListe.slice(0, 2), 4, 0); return u.sicher ? [...(u.offen ?? [])] : u })(), [3, 4]))
pruefe('ein Treffer neben einem fremden Titel: Widerspruch statt Zahl', streitig(ordneBlockZu([paarBlock[1]!, paarBlock[6]!].map((m) => ({ ...m })), paarListe, 9, 0)))
probelisten.set(-900001, paarListe)
const mitFremden = verteileMeldungen(paarBlock.map((m) => ({ staffel: 1, folge_nr: m.pos, notiz: `Folge ${m.pos}: ${m.titel} — Netflix: Staffel 1`, befund: 'dub', plattform: 'netflix' })), [{ seq: 1, name: 'Staffel 1', folgen: 9, erste: 1 }], [{ id: -900001, titel: 'Probe', folgen: 13 }])
pruefe('verteilt werden nur die Folgen 1–6, die offenen stehen mit Grund auf der Prüfliste', gleichListe(mitFremden.jeStaffel.get(-900001)?.map((x) => x.folge), [1, 2, 3, 4, 5, 6]) && mitFremden.zuPruefen.some((g) => g.includes('Folge 7, 8, 9')), mitFremden)
probelisten.delete(-900001)

const fixture = readJson<{ cartoons: Record<string, { folgen: CartoonFolge[] }>; anime: Record<string, UnsereFolge[]> }>('pipeline/fixtures/cartoon-folgen-probe.json', { cartoons: {}, anime: {} })
for (const [id, c] of Object.entries(fixture.cartoons)) probelisten.set(Number(id), unsereFolgen(c.folgen))
for (const [id, liste] of Object.entries(fixture.anime)) probelisten.set(Number(id), liste)
pruefe('Fixture: Avatar (-246), Niko (-72898), Great Pretender und Carole & Tuesday liegen vor', probelisten.size === 5, [...probelisten.keys()])

pruefeBloecke('Avatar – Der Herr der Elemente (-246): Netflix Buch 1–3 = 20/20/21 bei 61 Folgen', folgenlisteVon(-246), [20, 20, 21], false)
pruefeBloecke('Niko (-72898): Prime 13 + 10', folgenlisteVon(-72898), [13, 10], false)
pruefeBloecke('Great Pretender (110349): Netflix 14 + 9, je Teil ab 1', folgenlisteVon(110349), [14, 9], false)
pruefeBloecke('Carole & Tuesday (101281): Netflix 12 + 12, durchgezählt', folgenlisteVon(101281), [12, 12], true)
pruefeVerteilung()
pruefeErweiterungsliste()

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlles grün.')
process.exit(fehler ? 1 : 0)
