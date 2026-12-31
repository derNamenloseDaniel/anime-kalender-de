/**
 * **Anime2You-Sammelartikel → Aussagen.** Liest beide Formen, die `lib/sammelartikel.ts` (Stand
 * 08.10.2026) nur zur Hälfte kennt:
 *
 *   1. Oktober: »The Ramparts of Ice« – Staffel 2 (Simulcast)      ← Kopf mit Tag (Monatsartikel)
 *   »Aoashi« – Staffel 2                                             ← Kopf ohne Tag („Ab sofort verfügbar:")
 *   Start: 3. Oktober 2026 · Sprache: … · Stream: … · Hinweis: …     ← Felder darunter
 *   Ab 12.10.: »BLEACH: Fade to Black« (Dub + Sub)                   ← Kurzliste ohne Felder
 *
 * Ein Kopf ohne Felder zählt nur, wenn er einen Tag oder eine Sprachangabe in Klammern trägt (die
 * Kurzliste); die reine Namensliste am Anfang des Artikels wiederholt nur, was unten ausführlich steht.
 */
import { anbieterAus, datumAus, konfidenz, zaehle, zeitenAus, type Aussage, type Deutsch, type Verwerfungen } from './aussagen.ts'
import { deutschTerminOffen } from './deutsch-termin-offen.ts'
import { aussagenAusTabellen, senderAusUeberschrift } from './aussagen-tabellen.ts'

const KOPF =
  /^(?:(?:Ab\s+)?(?:(\d{1,2}\.\s*(?:[A-Za-zÄÖÜäöü]+|\d{1,2}\.)(?:\s*\d{4})?)|Ab sofort|(?:Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)):\s*)?»(.+?)«\s*(?:[–-]\s*([^()]+?))?\s*(?:\(([^()]+)\))?\s*$/
const FELD = /^(Start|Simulcast|Episoden|Sprache|Stream|Hinweis|Synchro-Termin|Laufzeit|Sendezeit|Verfügbar ab|Verfügbar bis):\s*(.+)$/
/** Eine Zeile, die wie ein Feld aussieht („Folgen: 12"), aber keins der gelesenen ist — gezählt statt still übergangen. */
const FREMDES_FELD = /^[A-ZÄÖÜ][\wäöüß ]{1,24}:\s+\S/
/** Abschnittsüberschrift, unter der Köpfe ohne Tag den Tag der Meldung meinen. */
const SOFORT = /^Ab sofort\b.*:$/i
/** Eine Abschnittsüberschrift („Neue Katalogtitel:", „Bald auf AKIBA PASS TV:") — „Handlung:" ist keine. */
const ABSCHNITT = /^[^»]{0,60}:$/
const istAbschnitt = (z: string) => ABSCHNITT.test(z) && !/^Handlung:?$/i.test(z) && !FELD.test(z)

interface Block {
  kopf: string
  titel: string
  zusatz?: string
  klammer?: string
  tagImKopf?: string
  sofortImKopf: boolean
  felder: [string, string][]
  handlung: string[]
  unterSofort: boolean
}

function bloecke(zeilen: string[], zaehler?: Verwerfungen): Block[] {
  const raus: Block[] = []
  let unterSofort = false
  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i]!
    if (SOFORT.test(z)) unterSofort = true
    else if (istAbschnitt(z)) unterSofort = false
    const k = KOPF.exec(z)
    if (!k) continue
    const b: Block = {
      kopf: z, titel: k[2]!.trim(), zusatz: k[3]?.trim() || undefined, klammer: k[4]?.trim(),
      tagImKopf: k[1], sofortImKopf: /^Ab sofort:/i.test(z), felder: [], handlung: [], unterSofort,
    }
    let inHandlung = false
    for (let j = i + 1; j < zeilen.length && !KOPF.test(zeilen[j]!) && !istAbschnitt(zeilen[j]!); j++) {
      const f = FELD.exec(zeilen[j]!)
      if (f) { b.felder.push([f[1]!, f[2]!]); inHandlung = false; continue }
      if (/^Handlung:?$/i.test(zeilen[j]!)) { inHandlung = true; continue }
      if (inHandlung && !/^©/.test(zeilen[j]!)) b.handlung.push(zeilen[j]!)
      else if (!inHandlung && FREMDES_FELD.test(zeilen[j]!)) zaehle(zaehler, 'block-feld-nicht-gelesen')
    }
    raus.push(b)
  }
  return raus
}

function deutschAus(b: Block): { deutsch: Deutsch; grund: string } {
  const sprache = b.felder.find(([f]) => f === 'Sprache')?.[1]
  const hinweis = b.felder.filter(([f]) => f === 'Hinweis').map(([, v]) => v).join(' ')
  if (/Synchronisation angekündigt/i.test(hinweis)) return { deutsch: 'angekuendigt', grund: 'Hinweis: Synchronisation angekündigt' }
  /* Anime2Yous Spiegel des Crunchyroll-Synchro-Artikels: „Sprache: Deutsch" plus „Termin der deutschen Synchronfassung noch offen" — eine Zusage, kein Start. */
  if (deutschTerminOffen(hinweis)) return { deutsch: 'angekuendigt', grund: `Hinweis: ${hinweis}` }
  /* „Synchro-Termin: noch offen“ neben „Sprache: Deutsch, Japanisch (UT)“ (1037014, Hell Mode): dieselbe Zusage ohne Tag. */
  const termin = b.felder.find(([f]) => f === 'Synchro-Termin')?.join(': ')
  if (termin && deutschTerminOffen(termin)) return { deutsch: 'angekuendigt', grund: termin }
  /* „Sprache: Japanisch (UT), Deutsch (Termin offen)“ (1086054): dieselbe Zusage ohne Tag. */
  if (sprache && deutschTerminOffen(sprache)) return { deutsch: 'angekuendigt', grund: `Sprache: ${sprache}` }
  /* Kopfzeile nur „(OmU)“: neu ist die Untertitelfassung, „Sprache: Deutsch, …“ meint den schon vorhandenen Ton (Conan, 1070797 und 1082980). */
  if (/^\s*OmU\s*$/i.test(b.klammer ?? '')) return { deutsch: 'nein', grund: `(${b.klammer}) im Kopf` }
  if (sprache) return /\bDeutsch\b/.test(sprache) ? { deutsch: 'ja', grund: `Sprache: ${sprache}` } : { deutsch: 'nein', grund: `Sprache: ${sprache}` }
  if (b.klammer) {
    if (/\b(Dub|Synchro)\b/i.test(b.klammer)) return { deutsch: 'ja', grund: `(${b.klammer})` }
    if (/\bSub\b/i.test(b.klammer)) return { deutsch: 'nein', grund: `(${b.klammer})` }
  }
  return { deutsch: 'unklar', grund: 'keine Sprachangabe' }
}

interface ArtikelInfo { url: string; veroeffentlicht: string; anbieter?: string; kanal?: string; sender?: string }

const feld = (b: Block, name: string) => b.felder.find(([f]) => f === name)?.[1]

/** Die Stream-Zeile: bekannte Anbieter als `PlatformId`, unbekannte („JustWatch TV") wörtlich in `anbieterText` — nichts fällt still weg. */
function streamAus(b: Block, artikel: ArtikelInfo, z?: Verwerfungen): { plattformen: string[]; kanal?: string; anbieterText?: string } {
  const gelesen: NonNullable<ReturnType<typeof anbieterAus>>[] = []
  const fremd: string[] = []
  for (const s of (feld(b, 'Stream') ?? '').split(/,\s*/).map((x) => x.trim()).filter(Boolean)) {
    if (/noch nicht verfügbar/i.test(s)) { zaehle(z, 'stream-noch-nicht-verfuegbar'); continue }
    const x = anbieterAus(s)
    if (x) gelesen.push(x)
    else { fremd.push(s); zaehle(z, 'stream-anbieter-ohne-plattform') }
  }
  const kanal = gelesen.find((x) => x.kanal)?.kanal ?? artikel.kanal
  return {
    plattformen: [...new Set([...gelesen.map((x) => x.platform), artikel.anbieter].filter((p): p is string => Boolean(p)))],
    ...(kanal ? { kanal } : {}),
    ...(fremd.length ? { anbieterText: fremd.join(', ') } : {}),
  }
}

function aussageAus(b: Block, artikel: ArtikelInfo, z?: Verwerfungen): Aussage {
  const gruende: string[] = []
  const { deutsch, grund } = deutschAus(b)
  gruende.push(grund)
  const start = feld(b, 'Start')
  const sendezeit = feld(b, 'Sendezeit')
  const verfuegbarAb = feld(b, 'Verfügbar ab')
  const tagText = start ?? sendezeit ?? verfuegbarAb ?? b.tagImKopf
  let datum = tagText ? datumAus(tagText, artikel.veroeffentlicht) : undefined
  if (tagText && !datum) zaehle(z, 'block-datum-nicht-lesbar')
  /* „Start: 26. September 2026 (OmU)": der Tag gehört der Untertitelfassung, nicht der Synchro. */
  const omu = Boolean(start && (/\(OmU\)/i.test(start) || deutschTerminOffen(feld(b, 'Sprache') ?? '')))
  let datumBedeutung: Aussage['datumBedeutung'] = datum ? (omu ? 'omu-start' : 'genannt') : undefined
  if (!datum && (b.sofortImKopf || b.unterSofort)) {
    datum = artikel.veroeffentlicht.slice(0, 10)
    datumBedeutung = 'tag-der-meldung'
  }
  const bisText = feld(b, 'Verfügbar bis')
  const bis = bisText ? datumAus(bisText, artikel.veroeffentlicht, true) : undefined
  if (bisText && !bis) zaehle(z, 'verfuegbar-bis-nicht-lesbar')
  const stream = streamAus(b, artikel, z)
  const simulcast = feld(b, 'Simulcast')
  const episoden = feld(b, 'Episoden')
  const komplett = episoden ? /(\d+)\s*\(komplett\)/.exec(episoden) : null
  const fernsehen = Boolean(sendezeit)
  if (fernsehen && !artikel.sender) zaehle(z, 'sendezeit-ohne-sender')
  const art: Aussage['art'] = fernsehen ? 'tv' : deutsch === 'angekuendigt' && !datum ? 'synchro-angekuendigt' : omu ? 'omu-start' : 'start'
  if (omu) gruende.push('Tag ist der OmU-Start')
  const a: Aussage = {
    quelle: { url: artikel.url, veroeffentlicht: artikel.veroeffentlicht, leser: 'anime2you-sammel' },
    titel: b.titel,
    ...(b.zusatz ? { zusatz: b.zusatz } : {}),
    art,
    plattformen: fernsehen ? ['tv', ...stream.plattformen.filter((p) => p !== 'tv')] : stream.plattformen,
    ...(stream.kanal ? { kanal: stream.kanal } : {}),
    ...(stream.anbieterText ? { anbieterText: stream.anbieterText } : {}),
    ...(fernsehen && artikel.sender ? { sender: artikel.sender } : {}),
    ...(datum ? { datum, datumBedeutung } : {}),
    ...(bis ? { bis } : {}),
    deutsch,
    ...(simulcast || /simulcast|wöchentlich/i.test(b.klammer ?? '') ? { woechentlich: true } : {}),
    ...zeitenAus(simulcast ?? sendezeit ?? verfuegbarAb ?? ''),
    ...(komplett ? { folgen: Number(komplett[1]) } : {}),
    ...(b.handlung.length ? { inhalt: b.handlung.join(' ') } : {}),
    konfidenz: 0,
    gruende,
    zitat: [b.kopf, ...b.felder.map(([f, v]) => `${f}: ${v}`)].join('\n'),
  }
  a.konfidenz = konfidenz(a, gruende)
  return a
}

/** Anbieter aus der Überschrift („aniverse kündigt …", „Netflix: Alle …"). */
export function anbieterDerUeberschrift(ueberschrift: string): { anbieter?: string; kanal?: string } {
  for (const name of ['prime video', 'aniverse', 'netflix', 'crunchyroll', 'disney+', 'adn', 'joyn', 'rtl+', 'wow', 'pluto tv']) {
    /* Nur als ganzes Wort: „adn" steckt auch in „Madness", „wow" in „Wowow". Buchstaben und Ziffern davor oder dahinter sperren, das Pluszeichen gehört zum Namen. */
    if (new RegExp(`(?<![\\p{L}\\p{N}])${name.replace('+', '\\+')}(?![\\p{L}\\p{N}])`, 'iu').test(ueberschrift)) {
      const x = anbieterAus(name)!
      return { anbieter: x.platform, ...(x.kanal ? { kanal: x.kanal } : {}) }
    }
  }
  return {}
}

/**
 * Alle Aussagen eines Artikels. Derselbe Titel kann im Artikel zweimal stehen (Kurzliste und ausführlich);
 * die ausführliche Fassung gewinnt, Tag und Sprache der Kurzliste bleiben, wo sie unten fehlen.
 */
export function aussagenAusAnime2You(
  zeilen: string[],
  artikel: { url: string; veroeffentlicht: string; ueberschrift: string },
  z?: Verwerfungen,
): Aussage[] {
  const kopf = { ...anbieterDerUeberschrift(artikel.ueberschrift), sender: senderAusUeberschrift(artikel.ueberschrift) }
  const nachTitel = new Map<string, { aussage: Aussage; felder: number }>()
  for (const b of bloecke(zeilen, z)) {
    if (!b.felder.length && !b.tagImKopf && !b.klammer && !b.sofortImKopf) { zaehle(z, 'block-ohne-felder-und-tag'); continue }
    const a = aussageAus(b, { url: artikel.url, veroeffentlicht: artikel.veroeffentlicht, ...kopf }, z)
    const schluessel = `${a.titel.toLowerCase()}|${(a.zusatz ?? '').toLowerCase()}`
    const alt = nachTitel.get(schluessel)
    if (!alt) { nachTitel.set(schluessel, { aussage: a, felder: b.felder.length }); continue }
    const [reich, arm] = b.felder.length > alt.felder ? [a, alt.aussage] : [alt.aussage, a]
    if (!reich.datum && arm.datum) Object.assign(reich, { datum: arm.datum, datumBedeutung: arm.datumBedeutung })
    reich.gruende = []
    if (reich.deutsch === 'unklar' && arm.deutsch !== 'unklar') reich.deutsch = arm.deutsch
    /* Kurzliste „(+ Dub)“ gegen „Deutsch (Termin offen)“ ist kein Widerspruch: beides sagt die deutsche Fassung zu, der Block genauer. */
    /* Kurzliste „(Dub + Sub)" gegen Block „Sprache: Japanisch (UT)" (ADN Oktober 2026, Madoka Film 1): der Artikel widerspricht sich — das bleibt unklar, nicht entschieden. */
    else if (arm.deutsch !== 'unklar' && arm.deutsch !== reich.deutsch && !(reich.deutsch === 'angekuendigt' && arm.deutsch === 'ja')) {
      reich.deutsch = 'unklar'
      reich.gruende.push(`Artikel widerspricht sich: ${alt.aussage.gruende[0]} gegen ${a.gruende[0]}`)
    }
    reich.zitat = [...new Set([alt.aussage.zitat, a.zitat])].join('\n')
    reich.konfidenz = konfidenz(reich, reich.gruende)
    nachTitel.set(schluessel, { aussage: reich, felder: Math.max(b.felder.length, alt.felder) })
  }
  return [...[...nachTitel.values()].map((x) => x.aussage), ...aussagenAusTabellen(zeilen, artikel, z)]
}
