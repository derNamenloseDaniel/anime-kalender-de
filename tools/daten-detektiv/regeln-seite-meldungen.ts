/**
 * Seiten-Detektiv: Regeln zu Daniels Meldungen vom 22.12.2026 (Issue 7764, Abschnitt 22). Jede Regel liest die gerenderte Oberfläche (`VerpasstKarte`,
 * Antwortkasten über `seite-kasten.ts`) und hält sie gegen eine zweite Auskunft der Seite. Befunde und Grenzen: `docs/wissen/daten-detektiv/seiten-detektiv-meldungen.md`.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Fortschritt } from '../../web/src/components/detail/fortschritt.tsx'
import { wegZiel } from '../../web/src/components/detail/pillen-ziel.ts'
import { termineDesWegs } from '../../web/src/components/detail/weg-termine.ts'
import { VerpasstKarte } from '../../web/src/components/verpasst/VerpasstKarte.tsx'
import type { Dataset } from '../../web/src/lib/data.ts'
import { neuesteErschienen } from '../../web/src/lib/gesehen.ts'
import { translate } from '../../web/src/lib/i18n.tsx'
import { ordneVerpasst, type VerpasstEintrag } from '../../web/src/lib/verpasst.ts'
import { deutscheBereicheDerWege } from '../../shared/folgen-flagge.ts'
import { merkbareTermine } from '../../shared/logic.ts'
import { primeUebersicht } from '../../shared/prime-uebersicht.ts'
import type { StreamLink, Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import { folgenDesKastens } from './regeln-seite-panel.ts'
import { jeTitel, tagUndUhr, type SeitenBestand as Bestand } from './seite-hilfen.ts'
import { ausstehende, hoechstensAngaben, kastenVon, type Bereich, type KastenSicht, type Option } from './seite-kasten.ts'
import { sichtVon } from './seite-sicht.ts'

const fund = (t: Title, schluessel: string, text: string): Treffer => ({ schluessel, text: `${titelName(t)}${text}`, ort: `/t/${t.slug}/` })
const nichts = (): void => undefined

/** Eine Karte aus „Verpasst?“ als HTML; die Regel nimmt sie als Parameter, damit der Test den alten Fehler einspielen kann. */
export type KartenHtml = (e: VerpasstEintrag, t: Title) => string

export const karteVon = (b: Bestand): KartenHtml => {
  const data = { titleById: new Map(b.titles.map((t) => [t.id, t])) } as Dataset
  return (e) => renderToStaticMarkup(h(VerpasstKarte, { e, data, jahr: b.heute.slice(0, 4), oeffne: nichts, gesehen: nichts }))
}

/** Die Zahl hinter „von …“ auf der Karte („von 7 erschienenen“, „von 12“); `undefined` ohne Marke (Film, Kino, Fernsehen, Handel). */
export function bezugAufKarte(html: string): number | undefined {
  for (const [, text] of html.matchAll(/>([^<>]+)</g)) {
    const n = /\d+/.exec(text!)?.[0]
    if (n && [translate('verpasst.vonGesamt', { n }), translate('verpasst.vonErschienen', { n })].includes(text!)) return Number(n)
  }
  return undefined
}

/**
 * DD-44: Die Karte im Reiter „Verpasst?“ zählt gegen eine andere Zahl als der Antwortkasten des Titels (Black Clover Staffel 2: „von 13“ bei „7 von 13
 * Folgen erschienen“). Gerechnet, als wäre jeder Titel Favorit und nichts gesehen: Die Bezugszahl hängt nicht davon ab.
 */
export function verpasstGegenPanel(b: Bestand, karte: KartenHtml = karteVon(b)): Regel {
  const s = sichtVon(b)
  const { heute, uhr } = tagUndUhr(s.jetzt)
  const je = new Map(b.titles.map((t) => [t.id, t]))
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const e of ordneVerpasst(s.events, new Set(je.keys()), {}, heute, uhr)) {
    const t = je.get(e.titelId)!
    const bezug = bezugAufKarte(karte(e, t))
    const panel = folgenDesKastens(s.antwortVon(t))
    if (bezug === undefined || panel === undefined) continue
    geprueft++
    if (bezug !== panel) treffer.push(fund(t, String(t.id), `: Karte in „Verpasst?“ zählt „von ${bezug}“, das Panel nennt ${panel} Folgen`))
  }
  return regel('DD-44', '„Verpasst?“ zählt gegen eine andere Zahl als das Panel', 'Favorit sieht einen falschen Rückstand', geprueft, treffer)
}

/** Bereiche, in denen ein Anbieter nur einmal stehen soll (Daniel, 22.12.2026, Berserk: „pro section soll nur 1 pill pro anbieter stehen“). */
const EINMAL: readonly Bereich['gruppe'][] = ['abo', 'kauf']
const bereichName = (g: Bereich['gruppe']): string => translate(g === 'kauf' ? 'bereich.kauf' : 'bereich.abo')
const zielText = (o: Option): string => o.href?.replace(/^https?:\/\//, '').slice(0, 80) ?? 'ohne Link'

/** TMDBs Übersicht nennt mehrere Anbieter auf einer Seite; sie ist keine Seite des Anbieters. */
const ZIEL_UEBERSICHT = /themoviedb\.org/

/** Knöpfe desselben Anbieters mit derselben Adresse im ganzen Kasten (Daniel, 23.12.2026, DRAMAtical Murder: drei Knöpfe, eine Prime-Seite). */
function gleichesZiel(t: Title, bereiche: Bereich[]): Treffer[] {
  const je = new Map<string, { name: string; ziel: string; anzahl: number }>()
  for (const a of bereiche.flatMap((x) => x.angaben)) for (const o of a.optionen) {
    if (!o.href || ZIEL_UEBERSICHT.test(o.href)) continue
    const k = `${a.anbieter}|${o.href}`
    je.set(k, { name: a.name, ziel: zielText(o), anzahl: (je.get(k)?.anzahl ?? 0) + 1 })
  }
  return [...je].filter(([, z]) => z.anzahl > 1).map(([k, z]) => fund(t, `${t.id}|ziel|${k}`, `: ${z.anzahl} Knöpfe von „${z.name}“ führen zur selben Seite (${z.ziel})`))
}

/** DD-45: Derselbe Anbieter (gleiches Zeichen, sonst gleicher Name) steht im Bereich „Abo“ oder „Kauf / Leihe“ in mehreren Pillen, oder zwei seiner Knöpfe führen zur selben Seite. */
export function anbieterMehrfach(b: Bestand, kasten: KastenSicht = kastenVon(b)): Regel {
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    if (hoechstensAngaben(b, t) < 2) continue
    const bereiche = kasten(t)
    treffer.push(...gleichesZiel(t, bereiche))
    for (const { gruppe, angaben } of bereiche) {
      if (!EINMAL.includes(gruppe) || angaben.length < 2) continue
      geprueft++
      for (const anbieter of new Set(angaben.map((a) => a.anbieter))) {
        const gleiche = angaben.filter((a) => a.anbieter === anbieter)
        if (gleiche.length < 2) continue
        const pillen = gleiche.map((a) => `„${a.name}“ (${a.optionen.map(zielText).join(', ')})`)
        treffer.push(fund(t, `${t.id}|${gruppe}|${anbieter}`, `: ${gleiche.length} Pillen desselben Anbieters unter „${bereichName(gruppe)}“: ${pillen.join(' und ')}`))
      }
    }
  }
  return regel('DD-45', 'Derselbe Anbieter steht mehrfach in einem Bereich', 'Besucher vergleicht zwei gleich aussehende Pillen und sieht nicht, was sie unterscheidet', geprueft, treffer)
}

/** Der Bereich, in dem ein Weg nach seiner Zugangsart steht; ohne Sprachbeleg steht er unter „Weitere Anbieter“ (`offen`). */
const imBereich = (w: StreamLink, gruppe: Bereich['gruppe']): boolean => {
  const art = w.zugang ?? 'abo'
  return gruppe === 'offen' || gruppe === (art === 'kostenlos' ? 'frei' : art)
}

/** Die Wege des Titels, zu denen eine Option führt: gleiche Adresse im selben Bereich (eine Terminzeile im Abo kann auf die Seite eines Kauf-Wegs zeigen). */
const wegeDerOption = (t: Title, gruppe: Bereich['gruppe'], o: Option): StreamLink[] =>
  (t.streams ?? []).filter((w) => imBereich(w, gruppe) && primeUebersicht(wegZiel(w.platform, w.url)?.url) === o.href)

/**
 * DD-46: Eine Pille trägt den Kalenderknopf, obwohl an genau ihrem Weg nichts aussteht (Berserk: Knopf an beiden Kauf-Wegen, der Termin gehört zum
 * Aniverse-Kanal). Welche Termine zu einem Weg gehören, sagt `termineDesWegs`. Terminzeilen ohne Weg zählen nicht: Dort ist der Termin die Zeile selbst.
 */
export function kalenderknopfOhneTermin(b: Bestand, kasten: KastenSicht = kastenVon(b)): Regel {
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    const offen = ausstehende(b, t)
    if (!offen.length) continue
    for (const { gruppe, angaben } of kasten(t)) for (const a of angaben) for (const o of a.optionen) {
      const wege = o.kalenderknopf ? wegeDerOption(t, gruppe, o) : []
      if (!wege.length) continue
      geprueft++
      if (wege.some((w) => termineDesWegs(w, offen).length)) continue
      const anderswo = offen.map((r) => `${merkbareTermine(r, b.heute)[0]!.date} (${r.slug})`).join(', ')
      treffer.push(fund(t, `${t.id}|${gruppe}|${wege[0]!.url}`, `: Kalenderknopf an ${a.name} (${zielText(o)}), dort steht nichts aus; nächster Termin des Titels: ${anderswo}`))
    }
  }
  return regel('DD-46', 'Kalenderknopf an einem Weg ohne künftigen Termin', 'Besucher trägt sich einen Termin ein, an dem dort nichts erscheint', geprueft, treffer)
}

/** Das Feld „gesehen bis“ eines Favoriten als HTML, leer ohne Feld. */
export type FeldHtml = (t: Title) => string

const feldVon = (b: Bestand): FeldHtml => {
  const s = sichtVon(b)
  const data = { events: s.events, releasesByTitle: jeTitel(s.releases) } as Pick<Dataset, 'events' | 'releasesByTitle'> as Dataset
  return (t) => renderToStaticMarkup(h(Fortschritt, { data, title: s.panelTitel(t), antwort: s.antwortVon(t) }))
}

/** Bis zu welcher Folge sich etwas eintragen lässt; `ganz` beim Häkchen (Film, Einzelfolge), `undefined` ohne Feld. */
export function hoechstwertImFeld(html: string): number | 'ganz' | undefined {
  if (html.includes('type="checkbox"')) return 'ganz'
  const max = / max="(\d+)"/.exec(html)?.[1]
  return max ? Number(max) : undefined
}

/** Zeigt das Panel eine deutsche Fassung: Der Kasten nennt deutsche Folgen oder einen deutschen Film, oder eine sichtbare Pille führt zu einem Weg mit deutschem Ton. */
function zeigtDeutsch(b: Bestand, t: Title, kasten: KastenSicht): boolean {
  const antwort = sichtVon(b).antwortVon(t)
  if (folgenDesKastens(antwort) || (antwort?.art === 'film' && antwort.hatSynchro)) return true
  if (!(t.streams ?? []).some((w) => w.dub === true)) return false
  return kasten(t).some(({ gruppe, angaben }) => angaben.some((a) => a.optionen.some((o) => wegeDerOption(t, gruppe, o).some((w) => w.dub === true))))
}

/**
 * DD-47: „Gesehen bis“ fehlt einem Favoriten, obwohl das Panel eine deutsche Fassung zeigt (Bright: Samurai Soul), endet vor der höchsten deutschen Folge
 * (Bereiche der Pillen, Kalender; höchstens die Gesamtzahl) oder geht über die Gesamtzahl des Titels hinaus. Ein Häkchen steht für das ganze Werk.
 */
export function gesehenBisFalsch(b: Bestand, feld: FeldHtml = feldVon(b), kasten: KastenSicht = kastenVon(b)): Regel {
  const s = sichtVon(b)
  const { heute, uhr } = tagUndUhr(s.jetzt)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    const bis = hoechstwertImFeld(feld(t))
    if (bis === undefined && !zeigtDeutsch(b, t, kasten)) continue
    geprueft++
    if (bis === undefined) treffer.push(fund(t, `${t.id}|fehlt`, ': auf Deutsch verfügbar, aber als Favorit ohne „gesehen bis“'))
    if (typeof bis !== 'number') continue
    const hoechste = Math.max(neuesteErschienen(s.events, t.id, heute, uhr), ...deutscheBereicheDerWege(s.panelTitel(t)).map((r) => r.to))
    const gesamt = t.episodes ?? Infinity
    if (bis < Math.min(hoechste, gesamt)) treffer.push(fund(t, `${t.id}|unter`, `: „gesehen bis“ endet bei ${bis}, auf Deutsch gibt es Folge ${Math.min(hoechste, gesamt)}`))
    if (bis > gesamt) treffer.push(fund(t, `${t.id}|ueber`, `: „gesehen bis“ geht bis ${bis}, der Titel hat ${gesamt} Folgen`))
  }
  return regel('DD-47', '„Gesehen bis“ fehlt oder endet bei der falschen Folge', 'Favorit kann seinen Stand nicht oder nur falsch eintragen', geprueft, treffer)
}
