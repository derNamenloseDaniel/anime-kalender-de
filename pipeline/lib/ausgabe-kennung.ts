/**
 * **Die Grenze zu den eigenen Kennungen** (Stufe 1, `docs/wissen/konzept-eigene-ids.md`).
 *
 * Die Pipeline und `public/data/` arbeiten intern mit der AniList-Kennung. Beim Bau der Seite
 * (Vite-Plugin `tools/vite-kennungen.ts` beim `vite build`) werden die Dateien in `dist/data/` auf unsere
 * Kennung `ak` umgeschrieben; Web, Worker und Erweiterung kennen nur noch `ak`.
 * Negative Kennungen (Cartoons aus TMDB) bleiben, wie sie sind.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { StaffelGrenzen } from './pokemon-staffeln.ts'
import { synopsenDatei } from '../../shared/synopsis-gruppe.ts'
import type { SynopsisEintrag } from '../bau/13-1-anreichern.ts'
import { fuerAuslieferung } from './handlung-ausliefern.ts'
import { ladeGrenzenDatei, mitVersatz, staffelVersatz } from './staffel-versatz.ts'

/** Die Horizonte-Staffeln neben `kennungen.json` (`curated/horizonte-staffeln.yaml`; fehlt sie in einer Kulisse, kein Versatz). */
const staffelGrenzenNeben = (kennungenPfad: string): StaffelGrenzen[] => ladeGrenzenDatei(join(dirname(kennungenPfad), 'curated', 'horizonte-staffeln.yaml'))

export type AkVon = (anilist: number) => number

/** Eine Zeile von `data/kennungen.json`: `[ak, AniList-Kennung, aniSearch-Kennung, zuAk?]`; `zuAk` nennt den Nachfolger einer zusammengeführten Kennung. */
export type KennungsZeile = [number, number, number, number?]

export function ladeAkVon(kennungenPfad: string): { akVon: AkVon; zeilen: KennungsZeile[] } {
  const roh = JSON.parse(readFileSync(kennungenPfad, 'utf8')) as { titel: KennungsZeile[] }
  /* Eine zusammengeführte Kennung (Dublette, `zuAk`) übersetzt sich in die ihres Nachfolgers: Nichts in der Ausgabe nennt die alte. */
  const karte = new Map(roh.titel.map((z) => [z[1], z[3] ?? z[0]]))
  const akVon: AkVon = (anilist) => {
    if (!Number.isInteger(anilist) || anilist < 0) return anilist
    const ak = karte.get(anilist)
    if (ak === undefined) throw new Error(`Keine Kennung für AniList ${anilist} in data/kennungen.json (tools/kennungen-erzeugen.mjs ausführen)`)
    return ak
  }
  return { akVon, zeilen: roh.titel }
}

const num = (v: unknown, ak: AkVon) => (typeof v === 'number' ? ak(v) : v)

/** Eine Titelzeile: Kennung, Reihenkennung, Adresse (`slug` = Kennung, also `/t/<ak>/`); die AniList-Kennung bleibt als `al` für den Quellenverweis. */
function titel(t: Record<string, unknown>, ak: AkVon): Record<string, unknown> {
  const id = t.id as number
  /* Westliche Titel behalten ihre Kennung; die Reihe eines Films kann die eines Anime sein (Miraculous) und läuft dann auf `ak`. */
  if (typeof id !== 'number' || id < 0) return typeof t.franchiseId === 'number' ? { ...t, franchiseId: ak(t.franchiseId) } : t
  /* Ein Staffel-Titel hat keine eigene AniList-Seite: der Quellenverweis zeigt auf den Sammeltitel (`staffel-titel.ts`). */
  const sammel = (t.staffelTitel as { sammel?: unknown } | undefined)?.sammel
  const neu: Record<string, unknown> = { ...t, id: ak(id), al: typeof sammel === 'number' ? sammel : id }
  if (typeof t.franchiseId === 'number') neu.franchiseId = ak(t.franchiseId)
  if (typeof t.bannerVon === 'number') neu.bannerVon = ak(t.bannerVon)
  if (typeof t.slug === 'string') neu.slug = String(ak(id))
  return neu
}

/** Dünne Titellisten (`shared/titel-rest.ts`): Eine Zeile ohne `slug` bekommt `al` aus ihrem Kern, hier angehängt wäre es doppelt. Eine Liste ohne Hülle (Kachel-Datei aus einem älteren Bau) ist voll. */
function duenneListe(daten: unknown, ak: AkVon): unknown {
  if (Array.isArray(daten)) return daten.map((t: Record<string, unknown>) => titel(t, ak))
  const zeile = (t: Record<string, unknown>) => {
    const neu = titel(t, ak)
    if (!('slug' in t)) delete neu.al
    return neu
  }
  return { ...(daten as object), titel: liste((daten as { titel: unknown }).titel, zeile) }
}

/** Ein Reihenglied: eigene Kennung, `al` für den Quellenverweis, und `remakeVon` (Kennung des Originals) auf `ak`. */
function reihenGlied(m: Record<string, unknown>, ak: AkVon): Record<string, unknown> {
  const neu: Record<string, unknown> = { ...m, id: num(m.id, ak), al: m.id }
  if (typeof m.remakeVon === 'number') neu.remakeVon = ak(m.remakeVon)
  return neu
}

const liste = (v: unknown, f: (x: Record<string, unknown>) => Record<string, unknown>) => (Array.isArray(v) ? v.map(f) : v)

function schluessel(o: unknown, ak: AkVon, wert: (v: unknown) => unknown = (v) => v): Record<string, unknown> {
  const raus: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) raus[String(ak(Number(k)))] = wert(v)
  return raus
}

/** Übersetzt eine Datei von `public/data/` (Name relativ, z. B. `titles.json`); unbekannte Dateien bleiben unverändert. */
export function uebersetzeDatei(name: string, daten: unknown, ak: AkVon): unknown {
  if (name === 'titles-rest.json' || name === 'datenbank-kacheln.json') return duenneListe(daten, ak)
  switch (name) {
    case 'titles.json':
    case 'titles-core.json':
    case 'ohne-synchro.json':
    case 'ohne-synchro-namen.json':
    case 'animationsfilme.json':
      return liste(daten, (t) => titel(t, ak))
    case 'releases.json':
    case 'events.json':
      return liste(daten, (r) => ({ ...r, titleId: num(r.titleId, ak) }))
    /* Die Wochen-Datei trägt Titel, Releases und Termine wie die drei vollen Dateien. */
    case 'woche.json':
    case 'woche-kacheln.json': {
      const w = daten as { titles: unknown; releases: unknown; events: unknown }
      const mitTitelId = (r: Record<string, unknown>) => ({ ...r, titleId: num(r.titleId, ak) })
      return { ...w, titles: liste(w.titles, (t) => titel(t, ak)), releases: liste(w.releases, mitTitelId), events: liste(w.events, mitTitelId) }
    }
    /* Die Kopfdatei der Datenbank: Titel und ihre Releases wie in den vollen Dateien, `gesamt` (Zahlen) und `stand` bleiben. */
    case 'datenbank-kopf.json': {
      const k = daten as { titles: unknown; releases: unknown }
      return { ...k, titles: liste(k.titles, (t) => titel(t, ak)), releases: liste(k.releases, (r) => ({ ...r, titleId: num(r.titleId, ak) })) }
    }
    /* Die Kopfdatei der Saison: Titel und ihre Releases wie in den vollen Dateien, `stand` und `saison` bleiben. */
    case 'saison-kopf.json': {
      const k = daten as { titles: unknown; releases: unknown }
      return { ...k, titles: liste(k.titles, (t) => titel(t, ak)), releases: liste(k.releases, (r) => ({ ...r, titleId: num(r.titleId, ak) })) }
    }
    /* Ausschnitt von events.json und news.json für den Worker: Termine mit `titleId`, „Jetzt auch bei“ mit `id` (Titel- oder Teilkennung wie in news.json). */
    case 'worker-termine.json': {
      const w = daten as { termine: unknown; weitere: unknown }
      return { ...w, termine: liste(w.termine, (r) => ({ ...r, titleId: num(r.titleId, ak) })), weitere: liste(w.weitere, (n) => ({ ...n, id: num(n.id, ak) })) }
    }
    case 'meldungen.json':
      return liste(daten, (m) => ({ ...m, titleId: num(m.titleId, ak) }))
    /* Preisaktionen (`shared/preisaktion.ts`): ohne Übersetzung fände das Panel die Aktion seines Titels nicht. */
    case 'aktionen.json':
      return liste(daten, (a) => ({ ...a, titleIds: Array.isArray(a.titleIds) ? a.titleIds.map((n) => num(n, ak)) : a.titleIds }))
    /* Pool für „Was gucke ich als Nächstes?“: Einstiege tragen die Titelkennung, `reihe` führt Kennung → Kennung des Einstiegs. */
    case 'empfehlung.json': {
      const e = daten as { einstiege: unknown; reihe: Record<string, number> }
      return { ...e, einstiege: liste(e.einstiege, (k) => ({ ...k, id: num(k.id, ak) })), reihe: schluessel(e.reihe, ak, (v) => num(v, ak)) }
    }
    case 'neu-mit-synchro.json':
      return liste(daten, (n) => ({ ...n, ...titel(n, ak) }))
    case 'news.json':
      return liste(daten, (e) => ({
        ...e,
        titelId: num(e.titelId, ak),
        slug: typeof e.slug === 'string' && typeof e.titelId === 'number' ? String(ak(e.titelId)) : e.slug,
        meldungen: liste(e.meldungen, (m) => (typeof m.teilId === 'number' ? { ...m, teilId: ak(m.teilId) } : m)),
      }))
    /* `jp` nach Titelkennung, `katalog` mit eigener Kennung — beide in `ak`, sonst findet die Seite keinen Japan-Starttag (Last Boss Staffel 2, 07.10.2026). */
    case 'saison.json': {
      const s = daten as { jp: Record<string, string>; katalog: Record<string, unknown>[] }
      return { jp: schluessel(s.jp, ak), katalog: liste(s.katalog, (k) => ({ ...k, id: num(k.id, ak) })) }
    }
    case 'saison-ausblick.json':
      return { katalog: liste((daten as { katalog: unknown }).katalog, (k) => ({ ...k, id: num(k.id, ak) })) }
    case 'franchises.json':
      return schluessel(daten, ak, (v) => liste(v, (m) => reihenGlied(m, ak)))
    case 'reihen.json':
      return schluessel(daten, ak, (v) => ({ ...(v as object), f: num((v as { f: number }).f, ak) }))
    case 'synonyme.json':
    case 'kino-zuletzt.json':
    case 'geschichte.json':
    case 'ohne-weg.json':
    case 'folgen/zaehlung.json':
      return schluessel(daten, ak)
    /* Das Verzeichnis der Folgenlisten: Die Seite fragt mit `ak`, ohne Übersetzung fand sie für 1.671 Titel keine Liste und zeigte keinen Folgenpfeil (One Piece, 05.10.2026). */
    case 'folgen/index.json':
      return Array.isArray(daten) ? daten.map((n) => ak(n as number)).sort((a, b) => a - b) : daten
    default:
      /* Sprecher-Gruppen: je Name eine Titelliste, deren `id` auf `ak` läuft (sonst findet die Suche keinen Titelnamen, 08.10.2026). */
      if (name.startsWith('sprecher/')) return schluesselWerte(daten, (l) => liste(l, (e) => ({ ...e, id: num(e.id, ak) })))
      return daten
  }
}

/** Objekt mit unveränderten Schlüsseln, nur die Werte übersetzt. */
function schluesselWerte(o: unknown, wert: (v: unknown) => unknown): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o as Record<string, unknown>).map(([k, v]) => [k, wert(v)]))
}

const lies = (pfad: string) => JSON.parse(readFileSync(pfad, 'utf8')) as unknown
const schreibe = (pfad: string, daten: unknown) => writeFileSync(pfad, JSON.stringify(daten))

/** Teildateien nach Kennung: `synopses/` (ohne die Texte der Quellen), `disc/` (beide neu gruppiert), `folgen/`, `voices/` (je Titel, Dateiname und Inhalt) und `sprecher/` (nur Inhalt). */
function uebersetzeTeildateien(wurzel: string, ak: AkVon): void {
  for (const ordner of ['synopses', 'disc']) {
    const pfad = join(wurzel, ordner)
    if (!existsSync(pfad)) continue
    const gruppen = new Map<string, Record<string, unknown>>()
    for (const datei of readdirSync(pfad)) {
      for (const [k, v] of Object.entries(lies(join(pfad, datei)) as Record<string, unknown>)) {
        const neu = ak(Number(k))
        const gruppe = synopsenDatei(neu)!
        const g = gruppen.get(gruppe) ?? {}
        g[String(neu)] = ordner === 'synopses' ? fuerAuslieferung(v as SynopsisEintrag) : v
        gruppen.set(gruppe, g)
      }
      rmSync(join(pfad, datei))
    }
    for (const [g, inhalt] of gruppen) schreibe(join(pfad, `${g}.json`), inhalt)
  }
  for (const ordner of ['folgen', 'voices', 'sprecher']) {
    const pfad = join(wurzel, ordner)
    if (!existsSync(pfad)) continue
    const neuPfad = join(wurzel, `${ordner}.neu`)
    mkdirSync(neuPfad, { recursive: true })
    for (const datei of readdirSync(pfad)) {
      const id = Number(datei.replace(/\.json$/, ''))
      if (!Number.isInteger(id)) {
        schreibe(join(neuPfad, datei), uebersetzeDatei(`${ordner}/${datei}`, lies(join(pfad, datei)), ak))
        continue
      }
      const inhalt = lies(join(pfad, datei)) as Record<string, unknown>
      if (typeof inhalt.titleId === 'number') inhalt.titleId = ak(inhalt.titleId)
      schreibe(join(neuPfad, `${ak(id)}.json`), inhalt)
    }
    rmSync(pfad, { recursive: true })
    renameSync(neuPfad, pfad)
  }
}

/** Die zusammengeführten Kennungen als `[alt, neu]`: Umleitung der Adresse `/t/<alt>/` und Umschreibung gemerkter Titel (Browser, Worker). */
export function umleitungen(zeilen: KennungsZeile[]): [number, number][] {
  return zeilen.filter((z) => z[3] !== undefined).map((z) => [z[0], z[3]!])
}

/** Schreibt `wurzel` (= `dist/data`) in unseren Kennungen um und legt `ak-umleitung.json` ab (`anilist-ak.json` entfällt seit 11.12.2026: kein Leser mehr). */
export function uebersetzeVerzeichnis(wurzel: string, kennungenPfad: string): { dateien: number } {
  const { akVon, zeilen } = ladeAkVon(kennungenPfad)
  let dateien = 0
  for (const name of readdirSync(wurzel)) {
    if (!name.endsWith('.json')) continue
    const pfad = join(wurzel, name)
    let neu: unknown
    try {
      neu = uebersetzeDatei(name, lies(pfad), akVon)
    } catch (e) {
      throw new Error(`${name}: ${(e as Error).message}`)
    }
    schreibe(pfad, neu)
    dateien++
  }
  uebersetzeTeildateien(wurzel, akVon)
  schreibe(join(wurzel, 'ak-umleitung.json'), [...mitVersatz(umleitungen(zeilen), staffelVersatz(zeilen, staffelGrenzenNeben(kennungenPfad))), ...cartoonUmzug(kennungenPfad, akVon)])
  return { dateien }
}

/**
 * Cartoons, die als Anime geführt werden (`data/cartoon-umzug.json`, `bau/cartoon-zu-anime.ts`), als `[Cartoon-Kennung, ak des Anime]`:
 * Gemerkte Cartoons und die Adresse `#/datenbank?t=<Cartoon>` ziehen damit auf den Anime-Titel um. Die Datei liegt neben `kennungen.json`.
 */
export function cartoonUmzug(kennungenPfad: string, akVon: AkVon): [number, number][] {
  const pfad = join(dirname(kennungenPfad), 'cartoon-umzug.json')
  if (!existsSync(pfad)) return []
  return (lies(pfad) as [number, number][]).map(([cartoon, anime]) => [cartoon, akVon(anime)])
}
