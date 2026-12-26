/**
 * **Folgentitel je Titel, nachgeladen** (Daniel, 04.10.2026): Nutzer sollen im Panel sehen, welche Folgen es gibt,
 * statt zu aniSearch/MAL oder zu Google zu springen — gerade bei Titeln mit über tausend Folgen.
 *
 * Quelle ist `data/anisearch-folgen.json`, **nach aniSearch-ID abgelegt** (Zuordnung `data/anisearch.json`; ein Eintrag,
 * den sich mehrere Titel teilen, ist ein Bündel und bleibt ohne Liste — die Nummern gälten nur für einen davon)
 * (Nummer, Minuten, deutscher/englischer/japanischer Titel). Je Titel eine kleine Datei
 * `public/data/folgen/<AniList-ID>.json` und ein Verzeichnis `index.json`: Die Oberfläche zeigt den Pfeil nur, wo es
 * eine Datei gibt, und lädt sie erst beim Aufklappen. Ein neues Feld in `titles.json` wäre für alle Besucher, die
 * Datei braucht nur, wer aufklappt (ARCHITEKTUR.md).
 *
 * Dateiform: `{ f: [[nr, titel] oder [nr, titel, min], …], de: [[von, bis], …], min? }`. Sind alle Folgen gleich lang,
 * steht die Minutenzahl einmal in `min` (aniSearch führt sie je Folge; One Piece: 1.173 von 1.173 mit 24). `de` sind die
 * Folgen mit belegter deutscher Synchro: die belegten Bereiche der Wege (`dubRanges` mit `dub: true`) und die Folgen,
 * die laut deutscher Wikipedia-Episodenliste schon im deutschen Fernsehen liefen. `h` sind Handhinweise je Folge
 * (`data/folgen-hinweise.yaml`, z. B. „nie in Deutschland ausgestrahlt"). `zaehlung.json` führt je Titel `[alle, deutsche]`
 * für die Überschrift des Antwortkastens, wo AniList keine Folgenzahl kennt (One Piece); eine dritte Stelle `1` heißt „letzte
 * Staffel offen“, dann ist `alle` keine Gesamtzahl. `s` sind die deutschen Staffelgrenzen
 * innerhalb des Titels, `[[Staffel, von, bis], …]` (nur Pokémon, `data/curated/pokemon-staffeln.yaml`). `wp` ist `[Seite, Adresse]`
 * der de.wikipedia-Episodenliste, wenn Titel von dort stammen (`folgentitel-wikipedia.ts`).
 */
import type { Release, Title } from '../../shared/types.ts'
import { todayIso } from '../../shared/time.ts'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { readJson, writeJson, log, clearDir, ROOT } from '../lib/util.ts'
import { ladeAnisearchAbruf } from '../lib/anisearch-verworfen.ts'
import { OUT } from './grundlagen.ts'
import { hoechsteFolgeJeAnbieter } from './folgen-erschienen-je-weg.ts'
import { ladeTitelQuellen, mitFremdTiteln, type TitelQuellen } from './folgentitel-stufen.ts'
import { englischeTitel, ohneEnglischeTitel } from './folgentitel-englisch.ts'
import { folgenZeilen } from './folgentitel-zeilen.ts'
import { eineZeileJeNummer, ohneGeschaetzteUeberzahl, ohneKeineFolge } from './folgen-nummern.ts'
import { ohneWikiVersatz } from './folgen-wiki-versatz.ts'
import { mitWikiTiteln } from './folgentitel-wikipedia.ts'
import { wikipediaAdresse } from '../lib/wikipedia-sprecher-seite.ts'
import { staffelnAusReleases } from './folgen-staffeln-aus-releases.ts'
import { teileBuendel } from './folgen-buendel.ts'
import { sammelSicht, schreibeFolgenEintrag } from './staffel-folgen-schreiben.ts'
import type { StaffelSammel } from './staffel-titel.ts'
import { coursFeld, coursTatsachen } from '../lib/cours.ts'
import { ladeStaffelGrenzen, letzteFolgen, mitStapelFolgen, offeneStaffeln, staffelFeld, staffelListen, staffelNamen, staffelNamenFeld, zaehleFolgen } from '../lib/pokemon-staffeln.ts'
import { ladeToggoSeiten, toggoStaffelFeld } from './13-1-toggo-seiten.ts'

interface Folge {
  nr: number
  minuten?: number
  de?: string
  en?: string
  ja?: string
  datum?: string
}

type WikiListe = { titel?: Record<string, { seite: string; folgen: { nr: number; dt?: string; ead?: string }[] }> }

/**
 * Nur Folgen, die schon erschienen sind. aniSearch führt auch Ankündigungen (One Piece: 1.200 Einträge, Folge 1.174 bis
 * 1.200 ohne Datum); die deutsche Wikipedia-Liste nennt 1.180 (Daniel, 04.10.2026). Die Obergrenze ist die höchste
 * Nummer mit Datum bis heute oder die höchste Wikipedia-Nummer, je nachdem was größer ist. Ohne ein einziges Datum
 * gilt die Liste, wie sie ist. `endeNummer`: Bei einer abgeschlossenen Serie sind alle Folgen bis zur Folgenzahl erschienen,
 * auch wo aniSearch nur die ersten datiert (Chuck, der schlaue Biber: Datum nur bei Folge 1 von 73).
 */
export function erschieneneFolgen(f: Folge[], wikiHoechste: number, heute: string, endeNummer = 0): Folge[] {
  const gedatet = f.filter((x) => x.datum && x.datum <= heute).map((x) => x.nr)
  // Nur künftige Daten: aniSearch belegt nichts als erschienen, es bleibt die Wikipedia-Grenze.
  const ausAnisearch = gedatet.length ? Math.max(...gedatet) : f.some((x) => x.datum) ? 0 : Math.max(...f.map((x) => x.nr))
  const bis = Math.max(ausAnisearch, wikiHoechste, endeNummer)
  return f.filter((x) => x.nr <= bis)
}

/** Folgenzahl eines abgeschlossenen Titels (Ende vor heute), sonst 0: Bis dahin gelten alle Folgen als erschienen. */
export function endeNummer(t: Title, heute: string): number {
  return t.jpEnd && t.jpEnd < heute ? (t.episodes ?? 0) : 0
}

/** Die höchste Folge, die ein Weg deutsch belegt; 0 ohne Bereich. */
const hoechsteDeutscheFolge = (t: Title): number => Math.max(0, ...(t.streams ?? []).flatMap((s) => (s.dubRanges ?? []).filter((r) => r.dub).map((r) => r.to)))

/** Die Folgen mit belegter deutscher Synchro, als Bereiche. */
export function deutscheFolgen(t: Title, wiki: { nr: number; ead?: string }[] | undefined, heute: string, hoechste: number, erschienenJeAnbieter?: Map<string, number>, versetzt = false): [number, number][] {
  const nummern = new Set<number>()
  /* Wo es eine Wikipedia-Liste gibt, gilt sie bis zu ihrer letzten Nummer; die Wege füllen nur darüber hinaus (Daniel, 04.10.2026: „wikipedia ist mehr vertrauenswürdig", One Piece 492). */
  /* Trägt keine Folge eine deutsche Erstausstrahlung (Gachiakuta, Yashahime), sagt die Liste nichts zur Synchro: dann füllen die Wege auch darunter. */
  const wikiHoechste = wiki?.some((w) => w.ead) ? Math.max(...wiki.map((w) => w.nr)) : 0
  /* Eine über den Versatz belegte Liste zählt auch über unserer Höchstnummer (Horizonte: Wikipedia 136, aniSearch 122). */
  const wikiBis = wikiHoechste <= hoechste || versetzt ? wikiHoechste : 0
  /*
    **Dieselbe Regel wie der Antwortkasten** (Daniel, 04.10.2026: „Alle 12 Folgen auf Deutsch" über einer Liste, in der nur
    Folge 12 eine Flagge trug): Ein Weg mit `dub: true` und **ohne Bereiche** sagt „deutsch auf Serienebene" und deckt alle
    erschienenen Folgen. Nennt ein anderer Weg Bereiche, gelten bei einer noch laufenden Serie nur diese — sie stammen
    aus einer Prüfung je Folge (Kill Blue, 07.09.2026).
  */
  const mitDub = (t.streams ?? []).filter((s) => s.dub === true)
  const abgeschlossen = t.jpEnd ? t.jpEnd < heute : Boolean(t.jpYear && t.jpYear < Number(heute.slice(0, 4)))
  const mitBereichen = mitDub.filter((s) => s.dubRanges?.length)
  const beteiligt = mitBereichen.length && !abgeschlossen ? mitBereichen : mitDub
  for (const s of beteiligt) {
    /* Ein laufender Weg ohne Bereiche deckt nur, was sein Wochenplan schon ausgespielt hat (Beyblade X: 122 statt 128). */
    const bis = Math.min(hoechste, erschienenJeAnbieter?.get(s.platform) ?? hoechste)
    if (!s.dubRanges?.length) for (let n = Math.max(1, wikiBis + 1); n <= bis; n++) nummern.add(n)
    for (const r of s.dubRanges ?? []) if (r.dub) for (let n = Math.max(r.from, wikiBis + 1); n <= r.to; n++) nummern.add(n)
  }
  if (wikiBis) for (const w of wiki!) if (w.ead && w.ead <= heute) nummern.add(w.nr)
  const bereiche: [number, number][] = []
  for (const n of [...nummern].sort((a, b) => a - b)) {
    const letzter = bereiche[bereiche.length - 1]
    if (letzter && letzter[1] === n - 1) letzter[1] = n
    else bereiche.push([n, n])
  }
  return bereiche
}

/** Die Liste ohne Titel, die bei einer unübersetzten Serie nur der englische Titel aus Kitsu/TMDB sind (`folgentitel-englisch.ts`). */
export function ohneUnuebersetzte(t: Title, f: Folge[] | undefined, asFolgen: Folge[], q: TitelQuellen): Folge[] | undefined {
  if (!f) return f
  const asDe = new Set(asFolgen.filter((x) => x.de).map((x) => x.nr))
  return ohneEnglischeTitel(f, asDe, englischeTitel(q.kitsu[String(t.id)], q.tmdbFolgen[String(t.id)], asFolgen))
}

/** Titel ohne Folgenliste, deren Staffeln belegte Termine nennen (Cartoons): Datei nur mit `de` und `s`, ohne `zaehlung.json`-Zeile (der Kopf zählt weiter wie bisher). */
function schreibeAbgeleiteteStaffeln(ordner: string, titel: Title[], releasesJeTitel: Map<number, Release[]>, { heute, uhr }: { heute: string; uhr: Date }, index: number[]): void {
  const mitDatei = new Set(index)
  for (const t of titel) {
    const rs = releasesJeTitel.get(t.id) ?? []
    const s = mitDatei.has(t.id) ? undefined : staffelnAusReleases(t, rs)
    if (!s) continue
    /* Deutsch höchstens bis zum Ende von Staffel 1: die abgeleiteten Staffeln sind angekündigt, ein Weg ohne Bereiche belegt sie nicht. */
    writeJson(`${ordner}/${t.id}.json`, { f: [], de: deutscheFolgen(t, undefined, heute, s[0]![2]!, hoechsteFolgeJeAnbieter(rs, heute, uhr)), s })
    index.push(t.id)
  }
}

/** `ohneListe`: Titel außerhalb des Hauptbestands (Cartoons mit Termin), nur für die abgeleiteten Staffeln. */
export function schreibeFolgenDateien(nachSchnitt: Title[], releasesNachSchnitt: Release[], staffelSammel: StaffelSammel[] = [], ohneListe: Title[] = []): void {
  const { titel, releases } = sammelSicht(nachSchnitt, releasesNachSchnitt, staffelSammel)
  const sammelJeId = new Map(staffelSammel.map((s) => [s.plan.sammel, s]))
  const roh = readJson<Record<string, { folgen?: Folge[] }>>('data/anisearch-folgen.json', {})
  const zuordnung = ladeAnisearchAbruf<{ anisearchId?: number; info?: { episodesEstimated?: boolean } }>()
  const wiki = readJson<WikiListe>('data/wikipedia-folgen.json', {}).titel ?? {}
  const [heute, uhr] = [todayIso(), new Date()]
  /* Quellen der Folgentitel, wo aniSearch keine hat (`folgentitel-stufen.ts`). */
  const quellen = ladeTitelQuellen()
  const hinweise = (yaml.load(readFileSync(resolve(ROOT, 'data/folgen-hinweise.yaml'), 'utf8')) ?? []) as { anilistId: number; folge: number; art: string; text: string }[]
  const jeAsId = new Map<number, number>()
  for (const t of titel) {
    const a = zuordnung[String(t.id)]?.anisearchId
    if (a) jeAsId.set(a, (jeAsId.get(a) ?? 0) + 1)
  }
  /* Die aniSearch-Kennung, die nur diesem Titel gehört; ein geteilter Eintrag ist ein Bündel ohne Liste. */
  const alleinAsId = (t: Title): number | undefined => {
    const a = zuordnung[String(t.id)]?.anisearchId
    return a && jeAsId.get(a) === 1 ? a : undefined
  }
  const geteilt = teileBuendel(titel, (id) => Boolean(zuordnung[String(id)]?.anisearchId), (t) => roh[String(alleinAsId(t))]?.folgen)
  /* Deutsche Staffelgrenzen innerhalb des Titels (`data/curated/pokemon-staffeln.yaml`, `horizonte-staffeln.yaml`). */
  const grenzen = ladeStaffelGrenzen()
  const staffeln = staffelListen(grenzen)
  const namen = staffelNamen(grenzen)
  const toggoSeiten = ladeToggoSeiten()
  const letzte = letzteFolgen(grenzen)
  const offen = offeneStaffeln(grenzen)
  const releasesJeTitel = new Map<number, Release[]>()
  for (const r of releases) releasesJeTitel.set(r.titleId, [...(releasesJeTitel.get(r.titleId) ?? []), r])
  const ordner = `${OUT}/folgen`
  clearDir(ordner)
  const index: number[] = []
  const zaehlung: Record<number, [number, number] | [number, number, 1]> = {}
  let folgenGesamt = 0
  let verschmolzen = 0
  for (const t of titel) {
    const asFolgen = geteilt.get(t.id) ?? roh[String(zuordnung[String(t.id)]?.anisearchId)]?.folgen
    const { folgen: wikiFolgen, versetzt } = ohneWikiVersatz(wiki[String(t.id)]?.folgen, asFolgen)
    const erschienen = geteilt.has(t.id) || alleinAsId(t) ? erschieneneFolgen(asFolgen ?? [], wikiFolgen?.length ? Math.max(...wikiFolgen.map((w) => w.nr)) : 0, heute, endeNummer(t, heute)) : undefined
    const ausAs = erschienen && eineZeileJeNummer(ohneGeschaetzteUeberzahl(ohneKeineFolge(t.id, erschienen), t.episodes, zuordnung[String(t.id)]?.info?.episodesEstimated === true, hoechsteDeutscheFolge(t)))
    verschmolzen += ausAs?.verschmolzen ?? 0
    const fremd = ohneUnuebersetzte(t, mitFremdTiteln(t, ausAs?.folgen, quellen), asFolgen ?? [], quellen)
    const { folgen: f, ergaenzt } = mitWikiTiteln(fremd, wikiFolgen, t.episodes, heute)
    if (!f || f.length < 2) continue
    const minuten = new Set(f.map((x) => x.minuten).filter(Boolean))
    const einheitlich = minuten.size === 1 ? [...minuten][0] : minuten.size === 0 ? t.runtimeMin : undefined
    const deWege = deutscheFolgen(t, wikiFolgen, heute, Math.max(...f.map((x) => x.nr)), hoechsteFolgeJeAnbieter(releasesJeTitel.get(t.id) ?? [], heute, uhr), versetzt)
    /* Titel mit Staffelgrenzen: erschienene Stapel-Termine mit Folgennummer zählen deutsch (Horizonte Staffel 4). */
    const de = letzte.has(t.id) ? mitStapelFolgen(deWege, releasesJeTitel.get(t.id) ?? [], heute) : deWege
    const z = zaehleFolgen(f.map((x) => x.nr), de, letzte.get(t.id))
    const datei = {
      f: folgenZeilen(f, einheitlich),
      de,
      ...(einheitlich ? { min: einheitlich } : {}),
      ...staffelFeld(staffeln, t.id),
      /* CC BY-SA 4.0: Wo Titel aus der Episodenliste stammen, nennt die Folgenliste die Seite. */
      ...(ergaenzt ? { wp: [wiki[String(t.id)]!.seite, wikipediaAdresse(wiki[String(t.id)]!.seite)] } : {}),
      ...coursFeld(coursTatsachen(), staffeln, t.id),
      ...staffelNamenFeld(namen, t.id),
      ...toggoStaffelFeld(toggoSeiten, t.id),
      ...(hinweise.some((h) => h.anilistId === t.id) ? { h: hinweise.filter((h) => h.anilistId === t.id).map((h): [number, string] => [h.folge, h.text]) } : {}),
    }
    schreibeFolgenEintrag(ordner, t.id, datei, offen.has(t.id) ? [...z, 1] : z, sammelJeId.get(t.id), { index, zaehlung })
    folgenGesamt += f.length
  }
  schreibeAbgeleiteteStaffeln(ordner, [...titel, ...ohneListe], releasesJeTitel, { heute, uhr }, index)
  writeJson(`${ordner}/index.json`, index.sort((a, b) => a - b))
  writeJson(`${ordner}/zaehlung.json`, zaehlung)
  log(`${index.length} Folgenlisten geschrieben (${folgenGesamt} Folgen, ${verschmolzen} doppelte Nummern aus aniSearch zusammengeführt)`)
}
