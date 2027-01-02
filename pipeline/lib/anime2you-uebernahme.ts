/**
 * **Belastbare Claude-Vorschläge als automatischer Termin** (Auftrag anime2you-uebernahme-0512, Daniel 05.12.2026: „Claude entlasten … Autonomie-Ziel“).
 * Der Bestand der Claude-Extraktion (`data/proposals/anime2you-extraktion.json`) speiste bisher keinen Bau; ein Vorschlag wurde erst durch einen
 * Handgriff zum Termin. Hier wird er es von selbst, gekennzeichnet (`automatisch`, `herkunft`, `sources: [Artikel]`) und mit Verlustliste.
 *
 * **Eigener Bauer statt Adapter auf `releasesAus`** (Entscheidung 05.12.2026): `releasesAus` liest Feed-Meldungen (`dates[]`, `dub`, `platforms[]`,
 * Titel aus »Guillemets« der Überschrift), kennt weder Sender noch Uhrzeit noch Disc-Tag je Ausgabe und verwirft Fernsehtermine ausdrücklich. Ein
 * Adapter hätte diese Felder hineinbiegen müssen; der eigene Bauer ist kleiner und nutzt die Bausteine (`zeitplanAusVorschlag`, `cartoonPasstZumTermin`).
 *
 * Jeder Weg ohne Termin wird gezählt (`gezaehlt`, Summe = gelesene Vorschläge) und, wo ein Mensch etwas tun könnte, benannt (`verluste`).
 */
import type { Release, Title } from '../../shared/types.ts'
import { addDays } from '../../shared/time.ts'
import { cartoonPasstZumTermin, autoKennung, quellenName, zeitplanAusVorschlag, type Vorschlag } from './meldungen.ts'
import { unbelastbarGrund } from './anime2you-entwurf.ts'
import { titelNamen } from './titel-name-trifft.ts'
import { slugify } from './util.ts'
import { CLAUDE_SLUG } from './claude-lesung.ts'
import { bandImSatz, bandZusatz, ohneProduktzusatz, volNummer, type OhneProduktzusatz } from './anime2you-produktzusatz.ts'
import { titelUndUntertitel, untertitelBelegt, weicheNamen } from './anime2you-weicher-name.ts'
import { filmKurznamen, filmSchreibweise } from './anime2you-filmname.ts'
import { folgenGleich, streamStaffel } from './anime2you-stream-staffel.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { discNummerImZitat } from './disc-termin.ts'
import { discSerien, discTitel, discZeile, staffelZusatz, type DiscZeile, type Serie } from './anime2you-disc-zeile.ts'
import { meintTeil, teilbereich, teilZahlen, type Teilbereich } from './anime2you-teil.ts'
import { mitFolgenbereich } from './folgenbereich-meldung.ts'

/**
 * Höchstens so viele Termine aus dieser Quelle. Gezählt wird bei jedem Bau der ganze Bestand der letzten 90 Tage, nicht nur der Zufluss: am 27.12.2026 waren es
 * 58, mit den Disc-Zeilen aus N147 65, und die alte Grenze 60 hätte drei sichtbare Termine der ältesten Artikel gestrichen. 120 ist das Doppelte des Bestands und
 * hält weiter auf, dass eine kaputte Extraktion den Kalender flutet. Was darüber liegt, steht mit Grund `riegel` in der Verlustliste und als Warnung im Lauf.
 */
export const HOECHSTENS_JE_LAUF = 120
/** Ein Tag, der mehr als so viele Tage vor dem Artikel liegt, braucht ein Jahr im Zitat (Kaiju No. 8: „07.05.“ im Oktober-Artikel, gemeint 2027). */
export const JAHRESPROBE_TAGE = 60

export type Verlustgrund = 'ohneTitel' | 'mehrdeutig' | 'ohneTeil' | 'tvSerie' | 'ohneAnbieter' | 'handGewinnt' | 'riegel'

export interface Verlust {
  v: GespeicherterVorschlag
  grund: Verlustgrund
  text: string
}

export interface UebernahmeEingabe {
  vorschlaege: GespeicherterVorschlag[]
  titel: Title[]
  cartoons?: Title[]
  vorhanden: Release[]
  heute: string
  /** aniSearch-Synonyme je Titel (`synonymeJeTitel`). */
  synonyme?: Map<number, string[]>
  hoechstens?: number
}

export interface UebernahmeErgebnis {
  releases: Release[]
  /** Der Vorschlag hinter jedem Termin, gleiche Reihenfolge wie `releases` (Stichprobe gegen das Zitat). */
  belege: GespeicherterVorschlag[]
  verluste: Verlust[]
  /** Jeder Weg mit Zahl; die Werte summieren sich zu `gelesen`. */
  gezaehlt: Record<string, number>
}

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')
const ohneSchraegstrich = (url: string): string => url.replace(/\/$/, '')

/** Warum der Vorschlag kein Termin sein darf, bevor irgendein Titel gesucht wird (belastbar wie `anime2you-entwurf.ts`, plus `unsicher` und Jahresprobe). */
export function unbelastbar(v: GespeicherterVorschlag): string | undefined {
  /* Disc: die Ausgabe ist der Beleg, eine deutsche Fassung muss sie nicht nennen; nur reiner Originalton schließt aus. */
  if (v.plattform === 'disc' && v.sprache === 'omu') return 'Disc nur Originalton'
  const grund = unbelastbarGrund(v.plattform === 'disc' ? { ...v, sprache: 'deutsch' } : v)
  if (grund) return grund
  if (v.unsicher) return 'Vorschlag trägt einen Vorbehalt (unsicher)'
  /* Titel und Tag müssen im selben Zitat stehen: „Ab dem 27. November erscheint diese …“ nennt den Titel nicht, er wäre aus dem Artikelumfeld erraten. */
  if (!glatt(v.zitat).includes(glatt(v.titel))) return 'Titel steht nicht im Zitat'
  if (v.datum! < addDays(v.veroeffentlicht, -JAHRESPROBE_TAGE) && !/\b20\d\d\b/.test(v.zitat)) return 'Jahresprobe: Tag liegt weit vor dem Artikel, Jahr nicht im Zitat'
  return undefined
}

/** Der Titel, den der Vorschlag meint: genauer Name (Anime vor Cartoon), sonst `ohneTitel`; mehrere Treffer sind `mehrdeutig`. Nie geraten. */
function zuordnen(name: string, tag: string, index: NamenIndex): Title | 'ohneTitel' | 'mehrdeutig' {
  const z = ohneProduktzusatz(name)
  const direkt = zuordnenMitZusatz(name, z, tag, index.genau)
  if (direkt !== 'ohneTitel') return direkt
  /* Zweite Stufe (`anime2you-weicher-name.ts`): nur wenn der genaue Name nichts fand; Filmnamen ohne Präfix oder „The Movie“. */
  for (const n of z ? [name, z.kopf] : [name]) {
    const weich = zuordnenGenau(n, tag, index.weich)
    if (weich !== 'ohneTitel') return weich
  }
  const tu = titelUndUntertitel(name)
  const kopfTreffer = tu ? zuordnenGenau(tu.kopf, tag, index.genau) : 'ohneTitel'
  if (tu && typeof kopfTreffer !== 'string' && untertitelBelegt(tu.untertitel, kopfTreffer)) return kopfTreffer
  const schreibweise = filmSchreibweise(name)
  return schreibweise ? zuordnenGenau(schreibweise, tag, (index.schreibweise ??= schreibweisen(index.titel))) : 'ohneTitel'
}

/**
 * **Ein Name, den mehrere Titel tragen, meint sie alle, wenn die Zahl „N (komplett)“ im Zitat genau ihre Folgensumme ist** (Die Biene Maja, Artikel 1077491
 * am 09.12.2026: „104 (komplett)“ = 52 der Serie von 1975 + 52 der von 1982, beide AniList-Titel heißen „Die Biene Maja“). Das ist keine Wahl zwischen den
 * Titeln, sondern eine Aussage über beide; nichts wird geraten. Jeder Treffer bekommt seine eigene Folgenzahl. Nur Anime (wie `zuordnenGenau`), jede Folgenzahl
 * muss bekannt sein, und die Summe muss stimmen — sonst bleibt es `mehrdeutig`.
 */
function gleichnamigeKomplett(v: GespeicherterVorschlag, index: NamenIndex): Title[] | undefined {
  const komplett = /^(\d+) \(komplett\)$/.exec(v.folgen ?? '')?.[1]
  const anime = (index.genau.get(glatt(v.titel)) ?? []).filter((t) => t.id > 0)
  if (!komplett || anime.length < 2 || anime.some((t) => !t.episodes)) return undefined
  return anime.reduce((s, t) => s + t.episodes!, 0) === Number(komplett) ? anime : undefined
}

/** Ein Vorschlag, der mehrere gleichnamige Titel meint, wird je Titel einer (mit dessen Folgenzahl); sonst bleibt er wie er ist und `zuordnen` entscheidet. */
function faelleJeTitel(v: GespeicherterVorschlag, index: NamenIndex): { v: GespeicherterVorschlag; vorab?: Title }[] {
  const titel = gleichnamigeKomplett(v, index)
  return titel ? titel.map((t) => ({ v: { ...v, folgen: String(t.episodes) }, vorab: t })) : [{ v }]
}

function zuordnenMitZusatz(name: string, z: OhneProduktzusatz | undefined, tag: string, index: Map<string, Title[]>): Title | 'ohneTitel' | 'mehrdeutig' {
  const direkt = zuordnenGenau(name, tag, index)
  if (direkt !== 'ohneTitel') return direkt
  /* Ausgabe-Zusätze („– Vol. 1 (Limited Edition)“, „– Staffel 2 (Komplettbox)“) gehören nicht zum Namen des Werks (`anime2you-produktzusatz.ts`). */
  if (!z) return 'ohneTitel'
  for (const f of z.staffel && z.staffel > 1 ? [`${z.kopf} Staffel ${z.staffel}`, `${z.kopf} Season ${z.staffel}`] : []) {
    const r = zuordnenGenau(f, tag, index)
    if (r !== 'ohneTitel') return r
  }
  return zuordnenGenau(z.kopf, tag, index)
}

function zuordnenGenau(name: string, tag: string, index: Map<string, Title[]>): Title | 'ohneTitel' | 'mehrdeutig' {
  const alle = (index.get(glatt(name)) ?? []).filter((t) => t.id > 0 || cartoonPasstZumTermin(t, tag))
  const anime = alle.filter((t) => t.id > 0)
  const treffer = anime.length ? anime : alle
  return treffer.length === 1 ? treffer[0]! : treffer.length ? 'mehrdeutig' : 'ohneTitel'
}

/** „Der 28. Film“, „Kinofilm“, „Movie“: ein Film ist ein eigener Titel, nicht die Serie gleichen Namens. */
const FILM_IM_ZITAT = /\b\d{1,2}\.\s*film\b|\bkinofilm\b|\bmovies?\b|\bfilmbox\b|\bfilme\b|\bfilmkollektion\b|\bkinofilme\b/i

/**
 * Nennt das Zitat eine Staffel oder einen Teil, muss der gefundene Titel sie tragen („Spy x Family – Staffel 2“ gehört nicht an den Titel ohne Zahl): ein Termin an
 * der falschen Staffel ist schlimmer als keiner (`reihenTeil`, 14.08.2026). Nur „Staffel 1“ darf an einen Titel ohne Zahl.
 */
function teilPasst(v: Pick<GespeicherterVorschlag, 'titel' | 'zitat'>, t: Title): boolean {
  const imTitel = titelNamen(t).flatMap(teilZahlen)
  if (FILM_IM_ZITAT.test(v.zitat) && t.format !== 'MOVIE') return false
  return teilZahlen(`${v.titel} ${v.zitat}`).every((n) => imTitel.includes(n) || (n === 1 && !imTitel.length))
}

/**
 * Der Titel einer Lesung und ob er die genannte Staffel trägt. Eine Disc-Zeile zählt mit dem Produkt aus dem Zitat (`discZeile`), nicht mit dem ganzen Zitat: in
 * einer Liste gehören die übrigen Staffeln und Filme zu anderen Titeln. Erst wenn das keinen passenden Titel ergibt, sucht `discTitel` in der Reihe.
 */
export function titelUndTeil(v: GespeicherterVorschlag, z: DiscZeile | undefined, tag: string, index: NamenIndex): { t: Title | 'ohneTitel' | 'mehrdeutig'; passt: boolean; zeile?: DiscZeile } {
  const t = zuordnen(z?.name ?? v.titel, tag, index)
  const passt = typeof t !== 'string' && teilPasst(z ? { titel: z.name, zitat: '' } : v, t)
  const zeile = z ?? (passt ? undefined : streamStaffel(v))
  const ausReihe = zeile && !passt ? discTitel(zeile, tag, (index.serien ??= discSerien(index.titel)), index.genau.get(glatt(zeile.kopf)) ?? []) : undefined
  /* Eine Streaming-Staffel braucht zusätzlich dieselbe Folgenzahl: Anbieter zählen Staffeln oft anders (`anime2you-stream-staffel.ts`). */
  return ausReihe && (z || folgenGleich(v, ausReihe)) ? { t: ausReihe, passt: true, zeile } : { t, passt, zeile: z }
}

/** Der genaue Namensindex und der schwächere der zweiten Stufe (nur Filme, `weicheNamen`). */
export interface NamenIndex {
  genau: Map<string, Title[]>
  weich: Map<string, Title[]>
  titel: Title[]
  /** Dritte Stufe, nur Filme, erst beim ersten Bedarf gefüllt (`schreibweisen`). */
  schreibweise?: Map<string, Title[]>
  /** Erst beim ersten Bedarf gefüllt (`discSerien`). */
  serien?: Serie[]
}

function trage(index: Map<string, Title[]>, t: Title, namen: string[]): void {
  for (const n of new Set(namen.map(glatt).filter(Boolean))) index.set(n, [...(index.get(n) ?? []), t])
}

/** Alle Filme unter ihrem Namen ohne Filmnummer und mit einfachen Mitlauten (`filmSchreibweise`). */
function schreibweisen(titel: Title[]): Map<string, Title[]> {
  const index = new Map<string, Title[]>()
  for (const t of titel) if (t.format === 'MOVIE') trage(index, t, titelNamen(t).flatMap((n) => filmSchreibweise(n) ?? []))
  return index
}

export function nameIndex(titel: Title[], synonyme: Map<number, string[]>): NamenIndex {
  const genau = new Map<string, Title[]>()
  const weich = new Map<string, Title[]>()
  const kurz = filmKurznamen(titel)
  for (const t of titel) {
    trage(genau, t, [...titelNamen(t), ...(synonyme.get(t.id) ?? [])])
    trage(weich, t, [...weicheNamen(t), ...(kurz.get(t.id) ?? [])])
  }
  return { genau, weich, titel }
}

const wegSchluessel = (titleId: number, platform: string, sender?: string): string => `${titleId}|${platform}|${platform === 'tv' ? glatt(sender ?? '') : ''}`

function releaseAus(v: GespeicherterVorschlag, t: Title, platform: string, tag: string, heute: string, belegteSlugs: Set<string>, z?: DiscZeile): Release {
  const art = platform === 'disc' ? 'disc' : platform === 'kino' || t.format === 'MOVIE' ? 'movie' : 'batch'
  /* Folgenzahl nur als Zahl aus dem Zitat („52“, „52 (komplett)“); Bereiche („780–877“) und Freitext bleiben ohne Zahl. */
  const folgen = /^(\d+)(?: \(komplett\))?$/.exec(v.folgen ?? '')?.[1]
  const plan = zeitplanAusVorschlag({ articleTitle: v.artikel, dates: [{ iso: tag, context: v.zitat }], folgen: folgen ? Number(folgen) : undefined }, art, tag, t, platform)
  /* Die Ausgabe nennt das Zitat dieses Termins (N-215), nicht die Artikeladresse: ein Artikel trägt oft mehrere Termine. */
  const ausgabe = platform === 'disc' ? discNummerImZitat(v.zitat) : null
  const titelName = t.titleDe ?? t.titleEn ?? t.titleRomaji ?? `#${t.id}`
  const grundSlug = `${CLAUDE_SLUG}${autoKennung(t.id)}-${platform}${platform === 'tv' ? `-${slugify(v.sender ?? '')}` : ''}`
  return {
    slug: platform === 'disc' || belegteSlugs.has(grundSlug) ? `${grundSlug}-${tag}` : grundSlug,
    titleId: t.id,
    name: titelName + staffelZusatz(titelName, z?.staffel) + (platform === 'disc' ? bandZusatz(z?.name ?? v.titel, v.zitat) : ''),
    platform: platform as Release['platform'],
    ...(platform === 'tv' ? { sender: v.sender! } : {}),
    ...(platform === 'primevideo' && v.kanal ? { kanal: v.kanal } : {}),
    ...(platform === 'disc' && v.kauf ? { buyUrl: v.kauf } : {}),
    ...plan,
    /* Ein Stapel ohne Folgenzahl behauptet nie „alle Folgen an diesem Tag“, nur „im Angebot ab“. */
    ...(plan.releaseType === 'batch' && !plan.dateMeaning && !plan.schedule.episodeCount ? { dateMeaning: 'available-from' as const } : {}),
    /* Uhrzeit nur, wo das Zitat sie nennt (`pruefeUhrzeit` hat sie am Zitat geprüft); eine Disc hat keine. */
    schedule: { ...plan.schedule, ...(v.uhrzeit && platform !== 'disc' ? { time: v.uhrzeit } : {}) },
    year: Number(tag.slice(0, 4)),
    herkunft: v.leser ? `Automatisch übernommen aus dem Sammelartikel-Leser (${v.artikel}).` : `Automatisch übernommen aus Claude-Lesung von „${v.artikel}“.`,
    automatisch: true,
    sources: [v.quelle],
    quellen: [{ url: v.quelle, name: quellenName(v.quelle), gesehenAm: heute, sagt: tag, stand: 'aktuell', ...(ausgabe ? { ausgabeHinweis: ausgabe } : {}) }],
  }
}

const KEIN_STREAM = new Set(['tv', 'kino', 'disc'])
/**
 * Ein Handtermin am Artikel gilt für seine Art: Der Joyn-Start von Hand ist nicht die Sendung, die derselbe Artikel meldet (1088431, vier Filme im Januar 2027: die
 * Sendungen auf ProSieben MAXX fielen weg, sobald der Joyn-Start von Hand eingetragen war).
 */
const artikelSchluessel = (titleId: number, platform: string, url: string): string => `${titleId}|${KEIN_STREAM.has(platform) ? platform : 'stream'}|${ohneSchraegstrich(url)}`

/** Die Abgleichs-Mengen gegen `vorhanden`: Weg → Releases, und die Titel, deren Artikeladresse ein Handeintrag schon nennt. */
function bestandsSicht(vorhanden: Release[]) {
  const jeWeg = new Map<string, Release[]>()
  const handArtikel = new Set<string>()
  for (const r of vorhanden) {
    const k = wegSchluessel(r.titleId, r.platform, r.sender)
    jeWeg.set(k, [...(jeWeg.get(k) ?? []), r])
    for (const u of r.sources ?? []) handArtikel.add(artikelSchluessel(r.titleId, r.platform, u))
  }
  return { jeWeg, handArtikel, slugs: new Set(vorhanden.map((r) => r.slug)) }
}

/** Eine zugeordnete Lesung, bevor der Riegel zählt. */
interface Kandidat {
  v: GespeicherterVorschlag
  t: Title
  platform: string
  bereich?: Teilbereich
  z?: DiscZeile
}

const zaehle = (z: Record<string, number>, schluessel: string): void => void (z[schluessel] = (z[schluessel] ?? 0) + 1)

export function uebernahmeAus(e: UebernahmeEingabe): UebernahmeErgebnis {
  const verluste: Verlust[] = []
  const index = nameIndex([...e.titel, ...(e.cartoons ?? [])], e.synonyme ?? new Map())
  const sicht = bestandsSicht(e.vorhanden)
  const neu = new Set<string>()
  const kandidaten: Kandidat[] = []
  /* Neueste Artikel zuerst, dann der frühere Tag: bei gleichem Weg gewinnt der frühere Termin, der spätere (Wiederholung) ist `doppelt`. */
  const geordnet = [...e.vorschlaege].sort((a, b) => b.veroeffentlicht.localeCompare(a.veroeffentlicht) || a.artikelId.localeCompare(b.artikelId) || (a.datum ?? '').localeCompare(b.datum ?? ''))
  /* „gelesen“ zählt die Fälle: ein Vorschlag, der mehrere gleichnamige Titel meint, ist je Titel einer (`faelleJeTitel`). */
  const faelle = geordnet.flatMap((v) => faelleJeTitel(v, index))
  const gezaehlt: Record<string, number> = { gelesen: faelle.length }
  for (const { v, vorab } of faelle) {
    const grund = unbelastbar(v)
    if (grund) {
      zaehle(gezaehlt, `unbelastbar: ${grund}`)
      continue
    }
    const tag = v.datum!
    const verlust = (g: Verlustgrund, text: string): void => void (zaehle(gezaehlt, g), verluste.push({ v, grund: g, text }))
    const { t, passt, zeile: z } = vorab ? { t: vorab, passt: teilPasst(v, vorab) } : titelUndTeil(v, discZeile(v), tag, index)
    if (typeof t === 'string') {
      verlust(t, t === 'ohneTitel' ? 'Kein Titel im Bestand mit genau diesem Namen (neuer Titel bekommt keinen Termin)' : 'Der Name passt zu mehreren Titeln: keiner wird geraten')
      continue
    }
    /* Der Titel trägt die Staffel nicht, das Zitat nennt aber ihre Folgen („Folge 284 bis 348“): dann gilt der Bereich (`anime2you-teil.ts`). */
    const bereich = passt ? undefined : teilbereich(v, t, e.titel)
    if (!passt && !bereich) {
      verlust('ohneTeil', 'Das Zitat nennt eine Staffel oder einen Teil, den der Titel nicht trägt: keiner wird geraten')
      continue
    }
    const platform = v.plattform
    if (!platform || platform === 'unbekannt') {
      verlust('ohneAnbieter', 'Anbieter nicht im Datenmodell')
      continue
    }
    if (platform === 'tv' && t.format !== 'MOVIE') {
      verlust('tvSerie', 'Fernsehserie: Sendetakt nicht belegt, den Weg übernimmt das tv.de-Programm')
      continue
    }
    const vorher = (sicht.jeWeg.get(wegSchluessel(t.id, platform, v.sender ?? undefined)) ?? []).filter((r) => !bereich || meintTeil(r, bereich, tag))
    const gleichTag = vorher.some((r) => r.schedule.firstEpisodeDate === tag)
    const handAndererTag = platform !== 'disc' && vorher.find((r) => !r.automatisch && r.schedule.firstEpisodeDate !== tag)
    /* Ein Band („Vol. 2“) ist eine Ausgabe: je Band gilt der Tag des neuesten Artikels (er kommt zuerst), der ältere Tag desselben Bands ist überholt. Ohne erkennbaren Band gilt der Tag. */
    const band = platform === 'disc' ? (volNummer(z?.name ?? v.titel) ?? (z ? undefined : bandImSatz(v.zitat))) : undefined
    const k = `${wegSchluessel(t.id, platform, v.sender ?? undefined)}${platform === 'disc' ? `|${band !== undefined ? `vol${band}` : tag}` : ''}${bereich ? `|ab${bereich.von}` : ''}`
    if (gleichTag || sicht.handArtikel.has(artikelSchluessel(t.id, platform, v.quelle)) || (platform !== 'disc' && vorher.some((r) => r.automatisch))) {
      zaehle(gezaehlt, 'schonBelegt')
      /* Der neueste Artikel eines Bands ist schon belegt: ein älterer Tag desselben Bands darf nicht an seine Stelle rücken. */
      if (band !== undefined) neu.add(k)
      continue
    }
    if (handAndererTag) {
      verlust('handGewinnt', `Handeintrag ${handAndererTag.slug} nennt ${handAndererTag.schedule.firstEpisodeDate}, die Lesung ${tag}: der Handeintrag gewinnt`)
      continue
    }
    if (neu.has(k)) {
      zaehle(gezaehlt, 'doppelt')
      continue
    }
    neu.add(k)
    kandidaten.push({ v, t, platform, bereich, z })
  }
  const releases: Release[] = []
  for (const [i, { v, t, platform, bereich, z }] of kandidaten.entries()) {
    if (i >= (e.hoechstens ?? HOECHSTENS_JE_LAUF)) {
      zaehle(gezaehlt, 'riegel')
      verluste.push({ v, grund: 'riegel', text: `Höchstens ${e.hoechstens ?? HOECHSTENS_JE_LAUF} Termine je Lauf aus dieser Quelle` })
      continue
    }
    const grund = releaseAus(v, t, platform, v.datum!, e.heute, sicht.slugs, z)
    const r = bereich ? { ...mitFolgenbereich(grund, { folgenBereich: bereich }), name: `${grund.name} – ${bereich.wort} ${bereich.teil}` } : grund
    sicht.slugs.add(r.slug)
    releases.push(r)
  }
  gezaehlt.uebernommen = releases.length
  return { releases, belege: kandidaten.slice(0, releases.length).map((k) => k.v), verluste, gezaehlt }
}

/** Die Zusage der Lesung als Feed-Meldung, damit `autoReleaseWidersprueche` auch diese Termine gegen ihre Quelle prüft (Sprachzusage, Wochentakt). */
export const alsMeldung = (v: GespeicherterVorschlag): Vorschlag => ({
  articleTitle: v.artikel,
  articleUrl: v.quelle,
  publishedAt: v.veroeffentlicht,
  dates: v.datum ? [{ iso: v.datum, context: v.zitat }] : [],
  ...(v.sprache.startsWith('deutsch') ? { dub: 'zugesagt' } : {}),
})

/** Der Riegel streicht die ältesten Termine, auch solche, die schon auf der Seite stehen: darum eine Warnung, nicht nur die Zahl im Protokoll. */
export const riegelWarnung = (z: Record<string, number>): string | undefined =>
  z.riegel ? `${z.riegel} Termine aus Claude-Vorschlägen am Riegel gestrichen (höchstens ${HOECHSTENS_JE_LAUF}): Extraktion prüfen oder HOECHSTENS_JE_LAUF anheben` : undefined

/** Eine Zeile für das Bauprotokoll: Zahl der Termine und der Verluste mit Gründen. */
export const uebernahmeZeile = (z: Record<string, number>): string =>
  `${z.uebernommen ?? 0} Termine aus Claude-Vorschlägen übernommen, ${(z.gelesen ?? 0) - (z.uebernommen ?? 0)} nicht (von ${z.gelesen ?? 0} gelesen): ` +
  Object.entries(z)
    .filter(([k]) => k !== 'gelesen' && k !== 'uebernommen')
    .map(([k, n]) => `${k} ${n}`)
    .join(', ')
