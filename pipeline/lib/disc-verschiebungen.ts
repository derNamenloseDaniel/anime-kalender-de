/**
 * Anime2You-Sammelartikel „25 Blu-ray-Termine … verschoben": je Zeile Titel, alter und neuer Tag.
 *
 * Die Handeinträge in `data/curated/disc-*.yaml` stammen aus denselben Artikeln (Monatsübersicht)
 * und tragen deren Namen — ein Name ist hier also eine Kennung, keine Ähnlichkeit. Übernommen
 * wird trotzdem nur, wenn unser Termin in der Kette der Verschiebungen steht; sonst kennt eine
 * andere Quelle etwas, das diese Tabelle nicht weiß. Heißt unser Eintrag anders als die Zeile
 * („Sailor Moon S" gegen „Sailor Moon – Staffel 3"), entscheidet die Staffelnummer, bei durchgezählten
 * Bänden der Name ohne Teil (`disc-verschiebungen-staffel.ts`). Hintergrund: docs/wissen/quellen.md,
 * „Disc-Verschiebungen aus Anime2You".
 */
import type { Quelle, Release, Title } from '../../shared/types.ts'
import { addDays } from '../../shared/time.ts'
import { istKalenderTag, jahrOhneAngabe } from './kalender-tag.ts'
import { quellenName } from './meldungen.ts'
import { reihenIndex, staffelKette, teilKette } from './disc-verschiebungen-staffel.ts'
import { titelnamenKetten } from './disc-verschiebungen-titelname.ts'
import { buyUrlNachVerschiebung, type DiscIndex } from './disc-ean.ts'
import { veroeffentlichungstage } from './disc-anisearch-datum.ts'

export interface Verschiebung {
  /** Wie im Artikel, samt Ausgabe in Klammern. */
  titel: string
  alt: string
  neu: string
  /** Produktseite und Verlag der Zeile (`disc-zeilen-zusatz.ts`): nur für Ausgaben gebraucht, die der Kalender noch nicht führt. */
  kauf?: string
  verlag?: string
}

/** Der Vorschlag, wie ihn `scrape-anime2you.ts` speichert — nur, was hier gebraucht wird. */
export interface VerschiebungsArtikel {
  articleUrl: string
  publishedAt: string
  verschiebungen?: Verschiebung[]
}

/** Überschriften der Sammelartikel: „30 Blu-ray-Termine von Crunchyroll und AniMoon verschoben". */
export const SAMMELARTIKEL = /termine\b.*\bverschoben/i

const ENTITAETEN: Record<string, string> = { amp: '&', nbsp: ' ', quot: '"' }
function klartext(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&(\w+);/g, (m, n: string) => ENTITAETEN[n] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * „dd.mm." zum ISO-Tag. Die Tabellen nennen kein Jahr: Ein alter Tag liegt höchstens ein halbes Jahr
 * (`spielraum` Tage) vor dem Artikel, sonst im Folgejahr; den neuen Tag bestimmt `neuerTag` vom alten aus.
 * „18.12.“ in einem Januar-Artikel ist der vergangene Dezember (`jahrOhneAngabe`), sonst fände die Verschiebung ihren Termin nicht.
 */
function tagZuIso(ddmm: string, am: string, spielraum: number): string | undefined {
  const m = /^(\d\d)\.(\d\d)\.$/.exec(ddmm)
  if (!m) return undefined
  const jahr = jahrOhneAngabe(Number(m[2]), am)
  const iso = `${jahr}-${m[2]}-${m[1]}`
  const tag = iso < addDays(am, -spielraum) ? `${jahr + 1}${iso.slice(4)}` : iso
  /* Erst nach dem Jahreswechsel prüfen: Ein 29.02. gilt im Folgejahr oder gar nicht. */
  return istKalenderTag(Number(tag.slice(0, 4)), Number(m[2]), Number(m[1])) ? tag : undefined
}

/**
 * Der neue Tag einer Zeile: der erste „dd.mm." am oder nach dem alten Tag. Er darf vor dem Artikel liegen — ein Händler
 * meldet oft erst, wenn der verschobene Tag schon da ist („11.12." → „18.12." im Artikel vom 19.12.2026); ihn dann ins
 * Folgejahr zu rücken, hätte A New Dawn auf den 18.12.2027 gesetzt.
 */
function neuerTag(ddmm: string, alt: string): string | undefined {
  const m = /^(\d\d)\.(\d\d)\.$/.exec(ddmm)
  if (!m) return undefined
  const jahr = Number(alt.slice(0, 4))
  const imJahr = `${jahr}-${m[2]}-${m[1]}`
  const tag = imJahr < alt ? `${jahr + 1}-${m[2]}-${m[1]}` : imJahr
  return istKalenderTag(Number(tag.slice(0, 4)), Number(m[2]), Number(m[1])) ? tag : undefined
}

/** Ein Termin wird höchstens so viele Tage vorgezogen; darüber hinaus gilt „früher im Jahr" als Folgejahr. */
const VORGEZOGEN_TAGE = 92

/**
 * Ein vorgezogener Termin („07.05." → „05.03."): Ohne Jahr gelesen liegt er mehr als ein halbes Jahr später — entweder weil der alte Tag ins
 * Vorjahr gerutscht ist (Kaiju No. 8, 06.11.2026: 07.05.2026 statt 2027) oder der neue ins Jahr darauf. Liegen beide Tage kurz hintereinander
 * in einem Jahr und der neue nicht vor dem Artikel, ist das gemeint.
 */
function vorgezogen(v: { alt: string; neu: string }, am: string): { alt: string; neu: string } {
  const jahr = Number(v.alt.slice(0, 4)) + (v.alt < am ? 1 : 0)
  const alt = `${jahr}${v.alt.slice(4)}`
  const neu = `${jahr}${v.neu.slice(4)}`
  const gueltig = [alt, neu].every((t) => istKalenderTag(jahr, Number(t.slice(5, 7)), Number(t.slice(8))))
  return gueltig && neu < alt && neu >= am && neu >= addDays(alt, -VORGEZOGEN_TAGE) ? { alt, neu } : v
}

/** Liest alle Tabellenzeilen „Titel | Alt | Neu" eines Sammelartikels. */
export function leseVerschiebungstabelle(html: string, am: string): Verschiebung[] {
  const zeilen: Verschiebung[] = []
  for (const tr of html.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
    const zellen = [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((m) => klartext(m[1]!))
    if (zellen.length < 3) continue
    const alt = tagZuIso(zellen[1]!, am, 183)
    const neu = alt ? neuerTag(zellen[2]!, alt) : undefined
    if (alt && neu && zellen[0]) zeilen.push({ titel: zellen[0], ...vorgezogen({ alt, neu }, am) })
  }
  return zeilen
}

/** Vergleichsform eines Namens: ohne Ausgabe in Klammern, ohne Satzzeichen, „&" = „and", „No.8" = „No. 8". */
export function discSchluessel(name: string): string {
  return name
    .replace(/\s*\([^)]*\)\s*$/, '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/&/g, 'and')
    .replace(/\bno\.(?=\d)/g, 'no. ')
    .replace(/[^a-z0-9äöüß'.]+/g, ' ')
    .trim()
}

interface Kettenglied {
  alt: string
  neu: string
  url: string
  /** Tag des Artikels, der die Verschiebung nennt. */
  am: string
}

/** Je Name alle Verschiebungen, älteste zuerst. */
function ketten(artikel: VerschiebungsArtikel[]): Map<string, Kettenglied[]> {
  const nachName = new Map<string, Kettenglied[]>()
  for (const a of [...artikel].sort((x, y) => x.publishedAt.localeCompare(y.publishedAt)))
    for (const v of a.verschiebungen ?? []) {
      const k = discSchluessel(v.titel)
      nachName.set(k, [...(nachName.get(k) ?? []), { alt: v.alt, neu: v.neu, url: a.articleUrl, am: a.publishedAt }])
    }
  return nachName
}

/** Die Belege nach der Verschiebung: jeder Artikel der Kette mit seinem Tag, nur der letzte gilt. */
function belege(r: Release, kette: Kettenglied[], heute: string): Quelle[] {
  const ziel = kette.at(-1)!.neu
  const grund = `Termin verschoben auf: ${ziel}`
  const bisher: Quelle[] = (r.quellen ?? r.sources.map((url) => ({ url, name: quellenName(url), gesehenAm: heute, sagt: r.schedule.firstEpisodeDate })))
    .map((q) => (q.sagt === ziel ? q : { ...q, stand: 'ueberholt' as const, grund }))
  const neu = kette.map((g, i): Quelle => ({
    url: g.url,
    name: quellenName(g.url),
    gesehenAm: heute,
    sagt: g.neu,
    ...(i === kette.length - 1 ? { stand: 'aktuell' as const } : { stand: 'ueberholt' as const, grund }),
  }))
  const urls = new Set(neu.map((q) => q.url))
  return [...bisher.filter((q) => !urls.has(q.url)), ...neu]
}

/**
 * Der Handeintrag trägt den neuen Tag schon: Ankündigungen, die vor dem ersten Artikel der Kette erschienen sind,
 * nannten noch den alten Tag und sind überholt (mit diesem Tag, nichts gelöscht). `undefined`, wenn es keine gibt.
 */
function alteAnkuendigungen(r: Release, kette: Kettenglied[], artikel: VerschiebungsArtikel[], heute: string): Quelle[] | undefined {
  const erster = kette[0]!
  const ziel = kette.at(-1)!.neu
  /* Zurückverlegt: Die Kette endet, wo sie begann. Die Ankündigungen davor nennen den geltenden Tag. */
  if (erster.alt === ziel) return undefined
  const ohneStrich = (u: string): string => u.replace(/\/$/, '')
  const am = veroeffentlichungstage(artikel)
  const bisher: Quelle[] = r.quellen ?? r.sources.map((url) => ({ url, name: quellenName(url), gesehenAm: heute, sagt: r.schedule.firstEpisodeDate }))
  // Fehlt der Artikel im Vorschlagsbestand, gilt der Tag, den die Quelle selbst trägt.
  const alt = (q: Quelle): boolean => (am.get(ohneStrich(q.url)) ?? q.veroeffentlichtAm ?? '9999') < erster.am
  if (!bisher.some(alt)) return undefined
  const grund = `Termin verschoben auf: ${ziel}`
  return bisher.map((q) => (alt(q) ? { ...q, sagt: erster.alt, stand: 'ueberholt' as const, grund } : q))
}

/**
 * Der Tag passt schon (Handeintrag, aniSearch): Der jüngste Artikel der Kette, der ihn nennt, gehört trotzdem zu den Quellen des
 * Termins, sonst kann er nicht Beleg der Meldung sein. `undefined`, wenn das Release ihn schon führt; die übrigen Quellen bleiben.
 */
function mitArtikelZumTag(r: Release, kette: Kettenglied[], heute: string): { sources: string[]; quellen: Quelle[] } | undefined {
  const { url, neu } = kette.at(-1)!
  const ohneStrich = (u: string): string => u.replace(/\/$/, '')
  const bisher: Quelle[] = r.quellen ?? r.sources.map((u) => ({ url: u, name: quellenName(u), gesehenAm: heute, stand: 'aktuell' }))
  if ([...r.sources, ...bisher.map((q) => q.url)].some((u) => ohneStrich(u) === ohneStrich(url))) return undefined
  return { sources: [...r.sources, url], quellen: [...bisher, { url, name: quellenName(url), gesehenAm: heute, sagt: neu, stand: 'aktuell' }] }
}

/**
 * Zieht Disc-Termine nach, die ein Sammelartikel verschoben hat. Ersetzt die betroffenen Releases
 * im Array und gibt zurück, was sich geändert hat.
 */
export function verschiebungenAnwenden(
  releases: Release[],
  artikel: VerschiebungsArtikel[],
  heute: string,
  titel: Map<number, Title>,
  discIndex?: DiscIndex,
): { name: string; von: string; nach: string }[] {
  const nachName = ketten(artikel)
  const reihen = reihenIndex(titel.values())
  const discNamen = new Set(releases.filter((r) => r.releaseType === 'disc').map((r) => discSchluessel(r.name)))
  const geaendert: { name: string; von: string; nach: string }[] = []
  const discs = releases.filter((r) => r.releaseType === 'disc')
  const eigene = new Map(discs.map((r) => {
    const name = discSchluessel(r.name)
    return [r, nachName.get(name) ?? staffelKette(name, titel.get(r.titleId), nachName, reihen) ?? teilKette(name, nachName, discNamen)]
  }))
  const ueberTitel = titelnamenKetten(discs, titel, nachName, new Set(discs.filter((r) => eigene.get(r))), discSchluessel)
  releases.forEach((r, i) => {
    const kette = eigene.get(r) ?? ueberTitel.get(r)
    const von = r.schedule.firstEpisodeDate
    if (!kette || !von) return
    const nach = kette.at(-1)!.neu
    if (von === nach) {
      const quellen = alteAnkuendigungen(r, kette, artikel, heute)
      const stand = quellen ? { ...r, quellen } : r
      const dazu = mitArtikelZumTag(stand, kette, heute)
      if (quellen || dazu) releases[i] = { ...stand, ...dazu }
      return
    }
    if (!kette.some((g) => g.alt === von || g.neu === von)) return
    const sources = [...new Set([...r.sources, ...kette.map((g) => g.url)])]
    const buyUrl = discIndex ? buyUrlNachVerschiebung(r.buyUrl, r.titleId, nach, discIndex) : r.buyUrl
    // Ankündigungen vor der Kette nannten den alten Tag der Kette, nicht den bisher angezeigten.
    const vorKette = alteAnkuendigungen(r, kette, artikel, heute)
    releases[i] = { ...r, ...(buyUrl ? { buyUrl } : {}), schedule: { ...r.schedule, firstEpisodeDate: nach }, year: Number(nach.slice(0, 4)), sources, quellen: belege(vorKette ? { ...r, quellen: vorKette } : r, kette, heute) }
    geaendert.push({ name: r.name, von, nach })
  })
  return geaendert
}

/** Ein Sammelartikel, dessen Abruf keine Tabelle lieferte, wird höchstens so viele Tage ab Veröffentlichung erneut geholt … */
export const NACHHOL_TAGE = 7
/** … höchstens so oft insgesamt (der erste Abruf zählt mit) … */
export const NACHHOL_VERSUCHE = 8
/** … die ersten Versuche in jedem Lauf (die Seite bekommt ihre Tabelle oft binnen Stunden), danach höchstens einer je Tag. */
export const NACHHOL_SOFORT = 3

/** Nachholzustand eines Sammelartikels im Vorschlag (`data/proposals/anime2you.json`). */
export interface VerschiebungsStand {
  publishedAt: string
  verschiebungen?: unknown[]
  /** Abrufe, die keine Zeile lieferten; fehlt bei einer alten leeren Liste (= ein Versuch). */
  verschiebungenVersuche?: number
  verschiebungenGelesen?: string
  /** Die Zeilen tragen Produktseite und Verlag, soweit die Seite sie nennt; Tabellen von vor dem 28.12.2026 haben das Feld nicht. */
  verschiebungenMitZusatz?: boolean
}

/** Eine ältere Tabelle ohne Produktseiten wird einmal nachgelesen, solange der Artikel höchstens so alt ist. */
export const ZUSATZ_TAGE = 90

/**
 * Muss die Tabelle (wieder) geholt werden? Ohne gespeicherte Liste immer; mit Zeilen nie; mit **leerer** Liste (Seite noch ohne
 * Tabelle) nur innerhalb von `NACHHOL_TAGE`, unter `NACHHOL_VERSUCHE` und nach `NACHHOL_SOFORT` Versuchen höchstens einmal je Tag.
 */
export function verschiebungenFaellig(p: VerschiebungsStand, heute: string): boolean {
  if (!p.verschiebungen) return true
  if (p.verschiebungen.length) return !p.verschiebungenMitZusatz && p.publishedAt >= addDays(heute, -ZUSATZ_TAGE)
  const versuche = p.verschiebungenVersuche ?? 1
  if (p.publishedAt < addDays(heute, -NACHHOL_TAGE) || versuche >= NACHHOL_VERSUCHE) return false
  return versuche < NACHHOL_SOFORT || (p.verschiebungenGelesen ?? '') < heute
}
