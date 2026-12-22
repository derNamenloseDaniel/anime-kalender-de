/**
 * **Leser-Aussagen (`data/proposals/aussagen.json`) neben den Claude-Vorschlägen** (Scheibe 3 des Auftrags „Anime2You automatisch lesen“, 05.12.2026,
 * `daniel-zum-abarbeiten/berichte/2026-12/anime2you-automatisch-2026-12-05.md`). Der Leser (`aussagen-anime2you.ts`, `aussagen-tabellen.ts`) liest Sammelartikel
 * ohne Claude. Jede Aussage wird gegen Claudes Vorschläge desselben Artikels, Titels und Tags gestellt (`schattenLauf`). In den Bau gehen nur die
 * Aussagearten in `SCHARFE_ARTEN` (`leserFuerBau`): gleiche Riegel wie Claude-Vorschläge, gleiche Kennzeichnung, `sources` mit der Artikeladresse.
 * `ANIME2YOU_LESER_SCHARF=0` schaltet auch sie ab. Artikel nur aus scharfen Arten liest Claude nicht mehr (`anime2you-weiche.ts`).
 *
 * Belastbar ist nur ein **genannter** Tag. „Ab sofort“ (`tag-der-meldung`), Monatsangaben, OmU-Starts und der aus der Kalenderwoche abgeleitete
 * Tag des TV-Guides (`abgeleitet-kw`) sind nie ein Termin; jede solche Aussage wird mit Grund gezählt.
 */
import type { Aussage, AussageArt } from './aussagen.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { deutschTerminOffen } from './deutsch-termin-offen.ts'

export const LESER_DATEI = 'data/proposals/anime2you-leser-schatten.json'
export const SCHALTER = 'ANIME2YOU_LESER_SCHARF'
/** Ziel der Abnahme: Abweichungsquote unter 3 % an 14 Tagen in Folge. */
export const GRENZE_QUOTE = 0.03
export const ABNAHME_TAGE = 14
/** Unter so vielen verglichenen Paaren sagt eine Quote nichts. */
export const MIN_PAARE = 20
/** Fälle je Lauf im Protokoll; die Zähler bleiben vollständig, `faelleGekappt` nennt den Rest. */
export const FAELLE_JE_LAUF = 60
export const TAGE_IM_PROTOKOLL = 30

/** Ein Eintrag von `aussagen.json`, soweit er hier gebraucht wird. */
export interface LeserEintrag {
  ergebnis: Aussage & { zuordnung?: { vorbehalt?: string } }
}

/**
 * Die Aussagearten, die ohne Claude gelten: mindestens 30 Fälle seit dem 05.12.2026 ohne einen Fehler, am Artikeltext geprüft (22.12.2026, Zahlen je Art in
 * `docs/wissen/quellen/leser-aussagen-scharf-je-art-22-12.md`). `start` bleibt im Schatten: Der Leser stempelt den Anbieter der Überschrift auf jeden Titel
 * („Streaming-Guide … bei Netflix und Co.“) und nimmt bei „(+ Dub)“ den Tag der Untertitelfassung als deutschen Start.
 */
export const SCHARFE_ARTEN: ReadonlySet<AussageArt> = new Set<AussageArt>(['disc'])
const KEINE_ART: ReadonlySet<AussageArt> = new Set()

/** Die scharfen Arten dieses Laufs: `SCHARFE_ARTEN`, mit `ANIME2YOU_LESER_SCHARF=0` (auch „nein“, „false“, „aus“) keine. */
export const leserScharf = (env: Record<string, string | undefined> = process.env): ReadonlySet<AussageArt> => (/^(0|nein|false|aus)$/i.test(env[SCHALTER] ?? '') ? KEINE_ART : SCHARFE_ARTEN)

/** Zählt die Aussage in diesem Lauf wie eine Claude-Lesung? */
export const istScharf = (a: Aussage, arten: ReadonlySet<AussageArt>): boolean => arten.has(a.art)

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')
const artikelNr = (url: string): string | undefined => /\/news\/(\d+)/.exec(url)?.[1]
const istTag = (s: string | undefined): s is string => /^\d{4}-\d\d-\d\d$/.test(s ?? '')
const ARTEN: Record<string, GespeicherterVorschlag['art'] | undefined> = { start: 'start', disc: 'disc', tv: 'start' }

/** „Arte (Komplettbox) 29.01. Blu-ray“ → „Arte (Komplettbox)“. */
const NAME_VOR_TAG = /^([^\n]+?)\s+\d{1,2}\.\d{1,2}\./

/** Der Vorschlag hinter einer Leser-Aussage, oder warum es keinen geben darf (gezählt). */
export function leserVorschlag(a: Aussage & { zuordnung?: { vorbehalt?: string } }, ohneTag = false): { v: GespeicherterVorschlag } | { grund: string } {
  if (!a.quelle.leser.startsWith('anime2you')) return { grund: 'Leser nicht Anime2You' }
  const id = artikelNr(a.quelle.url)
  const art = ARTEN[a.art]
  if (!id) return { grund: 'Adresse ohne Artikelnummer' }
  if (!art) return { grund: `Art ${a.art} ist kein Termin` }
  const tagOk = istTag(a.datum) && a.datumBedeutung === 'genannt'
  /* Der Synchro-Beleg (`ohneTag`) braucht keinen Tag, nur die Aussage; ein nicht genannter Tag bleibt dann leer, nie geraten. */
  if (!tagOk && !ohneTag) return { grund: istTag(a.datum) ? `Tag nicht genannt (${a.datumBedeutung ?? 'ohne Bedeutung'})` : 'kein genauer Tag' }
  const plattform = a.art === 'disc' ? 'disc' : a.art === 'tv' ? 'tv' : a.plattformen.length === 1 ? a.plattformen[0] : undefined
  if (!plattform) return { grund: 'Anbieter nicht eindeutig' }
  if (a.art === 'tv' && !a.sender) return { grund: 'Fernsehen ohne Sender' }
  /* Eine Ausgabe heißt wie in der Tabelle („Infinite Stratos – Staffel 2 (Komplettbox)“): Staffel und Band entscheiden, an welchem Titel der Termin hängt. */
  const titel = (a.art === 'disc' ? NAME_VOR_TAG.exec(a.zitat)?.[1] : undefined) ?? a.titel
  const zeit = a.zeit && a.zitat.includes(a.zeit) && a.art !== 'disc' ? a.zeit : null
  return {
    v: {
      titel,
      zitat: a.zitat,
      art,
      sprache: a.deutsch === 'ja' ? 'deutsch' : a.deutsch === 'nein' ? 'omu' : 'unklar',
      plattform: plattform as GespeicherterVorschlag['plattform'],
      datum: tagOk ? a.datum! : null,
      uhrzeit: zeit,
      anbieter: null,
      sender: a.sender ?? null,
      wochentage: null,
      folgen: a.folgen ? String(a.folgen) : null,
      unsicher: a.zuordnung?.vorbehalt ?? null,
      wochentag: null,
      warnungen: [],
      artikelId: id,
      artikel: `Anime2You-Artikel ${id}`,
      quelle: a.quelle.url,
      veroeffentlicht: a.quelle.veroeffentlicht,
      gelesenAm: a.quelle.veroeffentlicht,
      leser: true,
    },
  }
}

/** Gleicher Artikel, gleicher Titel (der eine darf den Zusatz „Staffel 2“ tragen, der andere nicht). */
function titelGleich(a: string, b: string): boolean {
  const [x, y] = [glatt(a), glatt(b)]
  return x.length > 0 && y.length > 0 && (x === y || x.startsWith(y) || y.startsWith(x))
}

/** „Vol. 2“, „Staffel 2“, „Box 1“ → Zähler je Wort. */
const ausgabeNummern = (s: string): Map<string, string> => new Map([...s.matchAll(/\b(vol|staffel|box)\.?\s*(\d{1,2})\b/gi)].map((m) => [m[1]!.toLowerCase(), String(Number(m[2]))]))

/** Zwei Disc-Zeilen mit verschiedener Band- oder Staffelnummer sind zwei Ausgaben, kein Widerspruch (Sakamoto Days Vol. 1 gegen Vol. 2, Artikel 1087082). */
function gleicheAusgabe(a: Aussage, c: GespeicherterVorschlag): boolean {
  if (a.art !== 'disc' && a.art !== 'disc-verschoben') return true
  const claudes = ausgabeNummern(c.titel)
  return [...ausgabeNummern(`${a.titel} ${a.zusatz ?? ''}`)].every(([wort, n]) => (claudes.get(wort) ?? n) === n)
}

const plattformPasst = (a: Aussage, c: GespeicherterVorschlag): boolean => !c.plattform || !a.plattformen.length || a.plattformen.includes(c.plattform) || (a.art === 'disc' && c.plattform === 'disc') || (a.art === 'tv' && c.plattform === 'tv')

/** Claudes Gegenstück: derselbe Tag, sonst derselbe Weg an einem anderen Tag; ohne Tag der Aussage der erste vom selben Weg. */
export function gegenstueck(a: Aussage, claude: GespeicherterVorschlag[]): GespeicherterVorschlag | undefined {
  const id = artikelNr(a.quelle.url)
  const alle = claude.filter((c) => c.artikelId === id && titelGleich(c.titel, a.titel) && gleicheAusgabe(a, c))
  return (istTag(a.datum) ? alle.find((c) => c.datum === a.datum && plattformPasst(a, c)) : undefined) ?? alle.find((c) => plattformPasst(a, c))
}

/** Die Felder, in denen Leser und Claude beide etwas sagen und verschieden sagen. */
export function abweichungen(a: Aussage, c: GespeicherterVorschlag): string[] {
  const felder: string[] = []
  if (istTag(a.datum) && istTag(c.datum ?? undefined) && a.datum !== c.datum) felder.push('datum')
  if (a.plattformen.length && c.plattform && !a.plattformen.includes(c.plattform) && a.art === 'start') felder.push('plattform')
  if (a.zeit && c.uhrzeit && a.zeit !== c.uhrzeit) felder.push('uhrzeit')
  const l = a.deutsch === 'ja' ? 'ja' : a.deutsch === 'nein' ? 'nein' : undefined
  const k = c.sprache.startsWith('deutsch') ? 'ja' : c.sprache === 'omu' ? 'nein' : undefined
  if (l && k && l !== k) felder.push('deutsch')
  if (a.art === 'tv' && a.sender && c.sender && glatt(a.sender) !== glatt(c.sender)) felder.push('sender')
  return felder
}

export interface LeserFall {
  art: 'abweichend' | 'nurLeser' | 'nurClaude'
  titel: string
  artikel: string
  tag?: string
  felder?: string[]
}

export interface LeserLauf {
  am: string
  leser: number
  verglichen: number
  gleich: number
  abweichend: number
  nurLeser: number
  nurClaude: number
  /** `abweichend / verglichen`; null unter `MIN_PAARE` Paaren. */
  quote: number | null
  /** Leser-Aussagen, die scharf ein Termin-Kandidat wären, und wie viele davon Claude widersprechen. */
  belastbar: number
  widerspruch: number
  deutschJa: number
  ausgelassen: Record<string, number>
  faelle: LeserFall[]
  faelleGekappt: number
}

const zaehle = (z: Record<string, number>, k: string): void => void (z[k] = (z[k] ?? 0) + 1)

/** Eine Zeile Schattenprotokoll: jede Leser-Aussage gegen Claude, dazu Claudes Termin-Vorschläge der Artikel, die der Leser kennt, ohne Gegenstück. */
export function schattenLauf(am: string, aussagen: Aussage[], vorschlaege: GespeicherterVorschlag[]): LeserLauf {
  /* Artikel, die die Weiche dem Leser überlassen hat, tragen seine eigenen Zeilen: ein Vergleich mit sich selbst wäre immer „gleich“. */
  const ohneClaude = new Set(vorschlaege.filter((v) => v.leser).map((v) => v.artikelId))
  const claude = vorschlaege.filter((v) => !v.leser)
  const anime2you = aussagen.filter((a) => a.quelle.leser.startsWith('anime2you') && !ohneClaude.has(artikelNr(a.quelle.url) ?? ''))
  const lauf: LeserLauf = { am, leser: anime2you.length, verglichen: 0, gleich: 0, abweichend: 0, nurLeser: 0, nurClaude: 0, quote: null, belastbar: 0, widerspruch: 0, deutschJa: 0, ausgelassen: {}, faelle: [], faelleGekappt: 0 }
  const fall = (f: LeserFall): void => void (lauf.faelle.length < FAELLE_JE_LAUF ? lauf.faelle.push(f) : lauf.faelleGekappt++)
  const benutzt = new Set<GespeicherterVorschlag>()
  for (const a of anime2you) {
    const nr = artikelNr(a.quelle.url) ?? a.quelle.url
    const ok = leserVorschlag(a)
    if ('grund' in ok) zaehle(lauf.ausgelassen, ok.grund)
    else lauf.belastbar++
    if (a.deutsch === 'ja') lauf.deutschJa++
    const c = gegenstueck(a, claude)
    if (!c) {
      lauf.nurLeser++
      fall({ art: 'nurLeser', titel: a.titel, artikel: nr, ...(a.datum ? { tag: a.datum } : {}) })
      continue
    }
    benutzt.add(c)
    lauf.verglichen++
    const felder = abweichungen(a, c)
    if (!felder.length) {
      lauf.gleich++
      continue
    }
    lauf.abweichend++
    if (!('grund' in ok)) lauf.widerspruch++
    fall({ art: 'abweichend', titel: a.titel, artikel: nr, ...(a.datum ? { tag: a.datum } : {}), felder })
  }
  const artikel = new Set(anime2you.map((a) => artikelNr(a.quelle.url)))
  for (const c of claude.filter((c) => ['start', 'disc'].includes(c.art) && artikel.has(c.artikelId) && !benutzt.has(c))) {
    lauf.nurClaude++
    fall({ art: 'nurClaude', titel: c.titel, artikel: c.artikelId, ...(c.datum ? { tag: c.datum } : {}) })
  }
  lauf.quote = lauf.verglichen >= MIN_PAARE ? Math.round((lauf.abweichend / lauf.verglichen) * 10000) / 10000 : null
  return lauf
}

export interface LeserBau {
  /** Belastbare Leser-Vorschläge, zu denen Claude nichts sagt. */
  neu: GespeicherterVorschlag[]
  /** Claudes Vorschläge, die ein Leser-Widerspruch aus dem Bau nimmt. */
  gesperrt: Set<GespeicherterVorschlag>
  /** Zeilen für `nicht-zugeordnet.json`. */
  widersprueche: { leser: GespeicherterVorschlag; claude: GespeicherterVorschlag; felder: string[] }[]
  gezaehlt: Record<string, number>
}

/**
 * Was die Leser-Aussagen der scharfen Arten zum Bau beitragen (die übrigen zählt `leserSchatten`): Sagt Claude dasselbe, zählt nur Claudes Vorschlag (`leserDoppelt`, genau ein Termin); sagt Claude
 * Abweichendes, entsteht kein Termin und beide Vorschläge bleiben draußen (`widerspruch`); sagt Claude nichts, geht der Leser-Vorschlag in die Übernahme (`leserNeu`).
 */
export function leserFuerBau(aussagen: Aussage[], claude: GespeicherterVorschlag[], arten: ReadonlySet<AussageArt> = SCHARFE_ARTEN): LeserBau {
  const erg: LeserBau = { neu: [], gesperrt: new Set(), widersprueche: [], gezaehlt: {} }
  for (const a of aussagen.filter((x) => x.quelle.leser.startsWith('anime2you'))) {
    if (!istScharf(a, arten)) {
      zaehle(erg.gezaehlt, `leserSchatten: ${a.art}`)
      continue
    }
    const ok = leserVorschlag(a)
    if ('grund' in ok) {
      zaehle(erg.gezaehlt, `leserAusgelassen: ${ok.grund}`)
      continue
    }
    const c = gegenstueck(a, claude)
    if (!c) {
      zaehle(erg.gezaehlt, 'leserNeu')
      erg.neu.push(ok.v)
      continue
    }
    const felder = abweichungen(a, c)
    if (!felder.length) {
      zaehle(erg.gezaehlt, 'leserDoppelt')
      continue
    }
    zaehle(erg.gezaehlt, 'widerspruch')
    erg.gesperrt.add(c)
    erg.widersprueche.push({ leser: ok.v, claude: c, felder })
  }
  return erg
}

/**
 * Leser-Aussagen mit `deutsch: ja` für den Synchro-Beleg (`synchro-beleg-abgabe.ts`): nur Starts mit eindeutigem Anbieter, zu denen Claude nichts sagt
 * (sagt er etwas, gilt seine Zeile). `anzahl` zählt jede solche Aussage, scharf oder nicht; `vorschlaege` hat nur, wer scharf ist.
 */
export function leserBelegAussagen(aussagen: Aussage[], claude: GespeicherterVorschlag[], scharf: boolean): { vorschlaege: GespeicherterVorschlag[]; anzahl: number } {
  const kandidaten = aussagen
    .filter((a) => a.quelle.leser.startsWith('anime2you') && a.deutsch === 'ja' && a.art === 'start' && !gegenstueck(a, claude) && !deutschTerminOffen(a.zitat))
    .flatMap((a) => {
      const ok = leserVorschlag(a, true)
      return 'v' in ok ? [ok.v] : []
    })
  return { vorschlaege: scharf ? kandidaten : [], anzahl: kandidaten.length }
}

/** Die Eingabe der Beleg-Abgabe (`gibSynchroBelegeAb`, Option `leser`): die Aussagen seit `frisch` (einschließlich) und der Schalter; Einträge ohne Ergebnis fallen weg. */
export function leserFuerAbgabe(roh: { aussagen?: LeserEintrag[] } | undefined, frisch: string, scharf: boolean = leserScharf().has('start')): { aussagen: Aussage[]; scharf: boolean } {
  const liste = Array.isArray(roh?.aussagen) ? roh!.aussagen : []
  return { aussagen: liste.flatMap((e) => (e?.ergebnis?.quelle && e.ergebnis.quelle.veroeffentlicht >= frisch ? [e.ergebnis] : [])), scharf }
}

export interface LeserProtokoll {
  format: 1
  hinweis: string
  /** Aufeinanderfolgende Tage (bis heute) mit Quote unter `GRENZE_QUOTE`; bei `ABNAHME_TAGE` ist die Abnahme erfüllt. */
  tageUnterGrenze: number
  abnahmeErfuellt: boolean
  laeufe: LeserLauf[]
}

const HINWEIS = `Schattenprotokoll der Leser-Aussagen gegen Claude (scharf: ${[...SCHARFE_ARTEN].join(', ')}; ${SCHALTER}=0 schaltet ab). Quote = abweichend / verglichen (Paare mit Gegenstück bei Claude); Abnahme: Quote < ${GRENZE_QUOTE * 100} % an ${ABNAHME_TAGE} Tagen in Folge bei mindestens ${MIN_PAARE} Paaren. Ein Lauf je Tag, der letzte des Tages gilt.`

/** Die Zeile des Tages ins Protokoll (ersetzt eine frühere desselben Tages), ältere als `TAGE_IM_PROTOKOLL` Tage entfallen. */
export function ergaenzeProtokoll(alt: Partial<LeserProtokoll> | null, lauf: LeserLauf): LeserProtokoll {
  const laeufe = [...(alt?.laeufe ?? []).filter((l) => l.am !== lauf.am), lauf].sort((x, y) => x.am.localeCompare(y.am)).slice(-TAGE_IM_PROTOKOLL)
  let reihe = 0
  for (const l of [...laeufe].reverse()) {
    if (l.quote === null || l.quote >= GRENZE_QUOTE) break
    reihe++
  }
  return { format: 1, hinweis: HINWEIS, tageUnterGrenze: reihe, abnahmeErfuellt: reihe >= ABNAHME_TAGE, laeufe }
}

/** Eine Zeile für das Bauprotokoll. */
export const leserZeile = (l: LeserLauf, arten: ReadonlySet<AussageArt>): string =>
  `Leser ${arten.size ? `SCHARF für ${[...arten].join(', ')}` : 'im Schatten'}: ${l.leser} Aussagen, ${l.verglichen} gegen Claude verglichen (gleich ${l.gleich}, abweichend ${l.abweichend}, Quote ${l.quote === null ? 'offen' : `${(l.quote * 100).toFixed(1)} %`}), nur Leser ${l.nurLeser}, nur Claude ${l.nurClaude}, als Termin belastbar ${l.belastbar} (Widerspruch ${l.widerspruch}), deutsch ja ${l.deutschJa}`
