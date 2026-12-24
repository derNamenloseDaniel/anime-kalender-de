/**
 * Bestandsteil zum Falten der Cartoon-Wege: An jedem Cartoon gehen beim Falten im Panel (`sortiereNachZugang`) keine Folgen verloren, jedes
 * Rohstück trägt die Aussage seiner Pille (Haken-Art gleich, Bereiche vereinigt), und die Zeile jeder Teil-Pille (`streamZeilen`, Aufrufer von
 * `teilAngaben`) nennt ihre Folgen genau einmal („Fg. 2–11“ oder „Flg. 2–11“, nie beide) und die Staffel, wo der Ausschnitt Staffeln trifft.
 * Fängt die Aufrufer, die `check-cartoon-wege-falten.ts` nicht sieht. Läuft in `check:bestand`.
 *
 * Kein Fall hängt an einem einzelnen echten Titel (23.12.2026): Bis dahin musste Om Nom Stories eine Zeile mit „Flg.“ haben. TMDB zählte in
 * Staffel 6 eine Folge weniger als JustWatch, der Bau verteilte den Weg darum nicht mehr (`waehleStaffeln`), und der Tageslauf blieb rot liegen.
 * Die Zeilen werden an allen Cartoons geprüft und an zwei Kunstfällen, die auch ohne passenden Titel im Bestand laufen.
 */
import type { ReactElement } from 'react'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import { todayIso } from '../shared/time.ts'
import { readJson } from './lib/util.ts'
import { melde } from './lib/quarantaene.ts'
import type { Release, StreamLink, Title } from '../shared/types.ts'

const cartoonsRoh = readJson<Title[] | null>('public/data/cartoons.json', null)
const cartoons = cartoonsRoh ?? []
const pillenVon = (title: Title): StreamLink[] => sortiereNachZugang({ title }).flatMap((g) => g.plattformen)
let fehler = 0
function pruefe(ok: boolean, text: string): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${text}`)
}
pruefe(cartoonsRoh !== null && cartoons.length > 0, 'public/data/cartoons.json fehlt oder ist leer: nichts zu prüfen')

interface Zeile {
  unten: string
  titel: string
}

/** Unterzeile und Tooltip jeder Stream-Pille, wie sie das Panel zusammensetzt (echte Texte, ohne Termine); die Anbieter-Pillen stehen vorn, in der Reihenfolge von `pillenVon`. */
function zeilenTexte(title: Title): Zeile[] {
  const t = translate
  const releases: Release[] = []
  const heute = todayIso()
  const zeilen = streamZeilen({
    sortiertNachZugang: sortiereNachZugang({ title }),
    title,
    t,
    today: heute,
    folgenAngabeFuer: folgenAuskunft({ releases, title, t, releaseJePlattform: new Map(), today: heute }),
    dubZeilen: () => [],
    releaseJePlattform: new Map(),
    streamReleases: [],
    releases,
    tvVorbei: [],
  }) as ReactElement<{ name: unknown; unten?: string; titel?: string }>[]
  return zeilen.filter((z) => z.props.name !== undefined).map((z) => ({ unten: z.props.unten ?? '', titel: z.props.titel ?? '' }))
}

/** Die Folgen, die die Teilwege eines Titels je Anbieter und Zugang abdecken (Adressen zusammen: `sortiereNachZugang` legt gleiche Wege zusammen). */
function abgedeckt(wege: StreamLink[]): Map<string, Set<number>> {
  const je = new Map<string, Set<number>>()
  for (const w of wege) {
    if (!w.teilBereich) continue
    const schluessel = `${w.platform}|${w.zugang ?? 'abo'}`
    const menge = je.get(schluessel) ?? new Set<number>()
    for (let f = w.teilBereich.von; f <= w.teilBereich.bis; f++) menge.add(f)
    je.set(schluessel, menge)
  }
  return je
}

/** Eigenes Orakel der Aussage einer Pille (bewusst nicht `aussage` aus wege-falten.ts): Urteil, Quelle, Haken-Art (dub ja/nein; die Bereiche werden vereinigt), Zugang, Kanal, Entfernung, Teilung. */
const aussageVon = (w: StreamLink) =>
  JSON.stringify([w.dub, w.dubQuelle, w.dubHintOnly, w.dubRanges === undefined ? null : [...new Set(w.dubRanges.map((r) => String(r.dub)))].sort().join(), w.zugang, w.kanal, w.entferntAm, w.sharedWith])

const umfasst = (pille: StreamLink, roh: StreamLink) =>
  pille.platform === roh.platform && pille.teilBereich !== undefined && roh.teilBereich !== undefined &&
  pille.teilBereich.von <= roh.teilBereich.von && roh.teilBereich.bis <= pille.teilBereich.bis

const schliessenAn = (a: StreamLink, b: StreamLink) =>
  a.platform === b.platform && a.url === b.url && a.teilBereich !== undefined && b.teilBereich !== undefined &&
  a.teilBereich.bis + 1 === b.teilBereich.von && aussageVon(a) === aussageVon(b)

/** Folgen je Anbieter und Zugang: keine geht beim Falten verloren, keine kommt hinzu. */
function pruefeAbdeckung(t: Title, gezeigt: StreamLink[]): void {
  const gefaltet = abgedeckt(gezeigt)
  for (const [weg, folgen] of abgedeckt(t.streams ?? [])) {
    const zeigt = gefaltet.get(weg)
    pruefe(zeigt?.size === folgen.size && [...folgen].every((f) => zeigt.has(f)), `${t.id} ${weg}: Folgen ${folgen.size} im Datensatz, ${zeigt?.size ?? 0} in den Pillen`)
  }
}

/** Jedes Rohstück trägt dieselbe Aussage wie eine Pille, die es abdeckt (verschiedene Belege bleiben getrennt); jede Pille hat eine Adresse des Anbieters. */
function pruefeAussagen(t: Title, gezeigt: StreamLink[]): void {
  const roh = (t.streams ?? []).filter((w) => w.teilBereich)
  for (const r of roh) {
    const decken = gezeigt.filter((p) => umfasst(p, r))
    pruefe(decken.some((p) => aussageVon(p) === aussageVon(r)), `${t.id} ${r.platform} Folgen ${r.teilBereich?.von}–${r.teilBereich?.bis}: keine Pille mit derselben Aussage`)
  }
  const adressen = new Set((t.streams ?? []).map((w) => `${w.platform}|${w.url}`))
  for (const p of gezeigt) pruefe(adressen.has(`${p.platform}|${p.url}`), `${t.id} ${p.platform}: Adresse „${p.url}“ der Pille steht nicht im Datensatz`)
}

const vorkommen = (text: string, muster: string) => text.match(new RegExp(muster, 'g'))?.length ?? 0

/** Eigenes Orakel (bewusst nicht `staffelSpanne`): die Staffeln, deren Grenzen der Ausschnitt genau trifft, als Text „3“ oder „1–2“. */
function staffelSoll(title: Title, teil: { von: number; bis: number }): string | undefined {
  const staffeln = title.staffeln ?? []
  const enden = staffeln.map((_, i) => staffeln.slice(0, i + 1).reduce((n, s) => n + s.folgen, 0))
  const erste = [0, ...enden].indexOf(teil.von - 1)
  const letzte = enden.indexOf(teil.bis)
  if (erste < 0 || letzte < erste) return undefined
  return erste === letzte ? `${staffeln[erste]!.nr}` : `${staffeln[erste]!.nr}–${staffeln[letzte]!.nr}`
}

/** Wie viele Zeilen `pruefeZeile` wirklich gesehen hat (Bestand und Kunstfälle); steht in der Ergebniszeile. */
let zeilenGeprueft = 0

/** Die Zeile einer Teil-Pille: Folgen genau einmal, Staffel genau dort, wo der Ausschnitt eine trifft, der Ausschnitt als Satz nur im Tooltip. */
function pruefeZeile(t: Title, teil: { von: number; bis: number }, z: Zeile | undefined, wo: string): void {
  zeilenGeprueft++
  const einzeln = teil.von === teil.bis
  const bereich = einzeln ? `${teil.von}` : `${teil.von}–${teil.bis}`
  const unten = z?.unten ?? ''
  pruefe(vorkommen(unten, `Fl?g\\. ${bereich}(?![\\d–])`) === 1, `${wo}: Folgen ${bereich} nicht genau einmal in „${unten}“`)
  const staffel = staffelSoll(t, teil)
  pruefe(vorkommen(unten, 'Staffel \\d') === (staffel ? 1 : 0), `${wo}: ${staffel ? `Staffel ${staffel} nicht genau einmal` : 'Staffel ohne Staffelgrenze'} in „${unten}“`)
  if (staffel) pruefe(vorkommen(unten, `Staffel ${staffel}(?![\\d–])`) === 1, `${wo}: Staffel ${staffel} fehlt in „${unten}“`)
  pruefe(!unten.includes('Dieser Eintrag'), `${wo}: Tooltip-Text in der Unterzeile „${unten}“`)
  const satz = `Dieser Eintrag umfasst dort die ${einzeln ? `Folge ${teil.von}` : `Folgen ${teil.von} bis ${teil.bis}`}`
  pruefe((z?.titel ?? '').split('\n').includes(satz), `${wo}: Tooltip nennt den Ausschnitt nicht: „${z?.titel}“`)
}

/**
 * Alle Eigenschaften an einem Titel: nichts geht verloren, nichts Faltbares bleibt getrennt, nichts Verschiedenes wird vermengt, jede Teil-Pille
 * nennt ihren Ausschnitt. Rückgabe: die Zeilen der Teil-Pillen.
 */
function pruefeTitel(t: Title): Zeile[] {
  const gezeigt = pillenVon(t)
  pruefeAbdeckung(t, gezeigt)
  pruefeAussagen(t, gezeigt)
  pruefe(!gezeigt.some((a) => gezeigt.some((b) => schliessenAn(a, b))), `${t.id}: zwei Pillen, die zusammengehören`)
  if (!gezeigt.some((s) => s.teilBereich)) return []
  const zeilen = zeilenTexte(t)
  gezeigt.forEach((s, i) => {
    if (s.teilBereich) pruefeZeile(t, s.teilBereich, zeilen[i], `${t.id} ${s.platform}`)
  })
  return zeilen.filter((_, i) => gezeigt[i]?.teilBereich)
}

/** Ein Cartoon des Bestands: Verletzt er eine Eigenschaft, trägt er eine Marke, und nur sein neuer Stand bleibt draußen (Kunstfälle sind keine Titel). */
function pruefeBestandstitel(t: Title): Zeile[] {
  const vorher = fehler
  const zeilen = pruefeTitel(t)
  if (fehler > vorher) melde(t.id, 'cartoon-wege-falten', 'Folgen, Aussage oder Zeile einer Pille stimmt nicht mit dem Datensatz überein')
  return zeilen
}

const teilweg = (platform: StreamLink['platform'], von: number, bis: number, extra: Partial<StreamLink> = {}): StreamLink =>
  ({ platform, url: `https://${platform}.invalid/serie`, teilBereich: { von, bis }, ...extra })
const haken = (von: number, bis: number, dub: boolean): StreamLink => teilweg('netflix', von, bis, { dub, dubRanges: [{ from: von, to: bis, dub }] })
const staffeln = (...folgen: number[]) => folgen.map((n, i) => ({ nr: i + 1, folgen: n }))
const JW: Partial<StreamLink> = { dubQuelle: 'justwatch', dubStand: '2026-12-14', dubHintOnly: true }

/** Kunstfälle in der Form der beiden Anlassfälle, Zeilen wörtlich: Wege ohne Haken mit JustWatch-Hinweis in der Mitte (Om Nom Stories; dazu Ausschnitte, die keine Staffel treffen) und Wege mit Haken (Jack, der Monsterschreck). */
const KUNSTFAELLE: { titel: Partial<Title>; zeilen: string[] }[] = [
  {
    titel: {
      id: -900001,
      episodes: 49,
      staffeln: staffeln(11, 10, 8, 10, 10),
      staffelnQuelle: 'justwatch',
      streams: [teilweg('disneyplus', 1, 11), teilweg('disneyplus', 12, 21), teilweg('disneyplus', 22, 29, JW), teilweg('disneyplus', 30, 39), teilweg('disneyplus', 40, 49), teilweg('rtlplus', 5, 9), teilweg('rtlplus', 11, 11)],
    },
    zeilen: ['Staffel 1–2 · Flg. 1–21', 'JustWatch-Stand 14.12.2026 · Staffel 3 · Flg. 22–29', 'Staffel 4–5 · Flg. 30–49', 'Flg. 5–9', 'Flg. 11'],
  },
  {
    titel: {
      id: -900002,
      episodes: 31,
      staffeln: staffeln(1, 10, 10, 10),
      staffelnQuelle: 'handbeleg',
      streams: [haken(1, 1, true), haken(2, 11, false), haken(12, 21, true), haken(22, 31, true)],
    },
    zeilen: ['Fg. 1 · Staffel 1', 'Staffel 2 · Flg. 2–11', 'Fg. 12–31 · Staffel 3–4'],
  },
]

/** Die Kunstfälle laufen durch dieselben Eigenschaften und zeigen genau die erwarteten Unterzeilen, also auch genau so viele Pillen. Rückgabe: ihre Zahl. */
function pruefeKunstfaelle(): number {
  for (const k of KUNSTFAELLE) {
    const unten = pruefeTitel(k.titel as Title).map((z) => z.unten)
    pruefe(unten.join('\n') === k.zeilen.join('\n'), `Kunstfall ${k.titel.id}: Zeilen „${unten.join('“, „')}“ statt „${k.zeilen.join('“, „')}“`)
  }
  return KUNSTFAELLE.length
}

/** Alle Cartoons; die Zahl der gefundenen Fälle steht im Lauf-Log, fehlt eine Form ganz, sagt es eine Warnung. */
function pruefeAlleCartoons(): void {
  const jeTitel = cartoons.map(pruefeBestandstitel).filter((zeilen) => zeilen.length)
  const alle = jeTitel.flat()
  const flg = alle.filter((z) => z.unten.includes('Flg.')).length
  console.log(`Cartoon-Wege falten (Bestand): ${jeTitel.length} Cartoons mit Teilweg, Zeilen: ${flg} mit „Flg.“, ${alle.length - flg} mit „Fg.“`)
  for (const [form, anzahl] of [['„Flg.“', flg], ['„Fg.“', alle.length - flg]] as const)
    if (anzahl === 0) console.log(`⚠ WARNUNG Cartoon-Wege falten (Bestand): kein Cartoon mit einer Zeile ${form} im Bestand, geprüft nur am Kunstfall`)
}

pruefeAlleCartoons()
const kunstfaelle = pruefeKunstfaelle()
console.log(`Cartoon-Wege falten (Bestand): dazu ${kunstfaelle} Kunstfälle, zusammen ${zeilenGeprueft} Zeilen geprüft`)

if (fehler) {
  console.log(`VERSTÖSSE: ${fehler}`)
  process.exit(1)
}
console.log('Cartoon-Wege falten (Bestand): Zusicherungen erfüllt')
console.log('VERSTÖSSE: 0')
