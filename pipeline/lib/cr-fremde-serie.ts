/**
 * **Trägt eine Crunchyroll-Serie den Namen eines anderen unserer Titel?** (23.12.2026)
 *
 * Die Suche `tools/cr-kennungen-suchen.mjs` nahm den Treffer mit den meisten gemeinsamen Wörtern. Führt Crunchyroll das Werk in Deutschland nicht,
 * ist das eine fremde Serie: „Steins;Gate“ bekam „Steins;Gate 0“, „Record of Lodoss War“ bekam „Record of Grancrest War“, und die Seite zeigte
 * deren deutschen Ton. 22 der 144 gesuchten Kennungen waren so.
 *
 * **Fremd heißt beides zugleich:** Der Name ist genau der eines anderen Titels, und er sagt etwas, das in keinem Namen unseres Titels steht
 * („0“, „Grancrest“). Der Name der Reihe an einer späteren Staffel („Natsume's Book of Friends“ an Staffel 2) ist deshalb nicht fremd, ebenso
 * wenig ein Name, den keiner unserer Titel führt: Dort wird nichts behauptet.
 *
 * Ohne Typen, die Node nicht wegstreichen kann: `tools/*.mjs` lädt diese Datei direkt.
 */
export interface Benannt {
  id: number
  titleDe?: string | null
  titleEn?: string | null
  titleRomaji?: string | null
  /** Weitere Namen dieses Titels; sie entlasten ihn nur und machen keinen anderen fremd. */
  synonyme?: string[]
}

/** Wörter, die keinen Titel vom anderen unterscheiden. */
const FUELL = new Set(['the', 'a', 'an', 'of', 'and', 'to', 'no', 'der', 'die', 'das', 'und', 'season', 'staffel', 'part', 'cour', 'tv', 'german', 'dub', 'deutsch'])

/** Eine Jahreszahl trennt nur Ausgaben desselben Werks („Fruits Basket (2019)“). */
const JAHR = /^(19|20)\d\d$/

/** Die tragenden Wörter eines Namens; „(DE) “ davor ist Crunchyrolls Ausgabe, kein Name. */
export function namensWoerter(name: string | null | undefined): string[] {
  const roh = (name ?? '')
    .replace(/^\(DE\)\s*/, '')
    .normalize('NFKD')
    .replace(/[\p{M}'’]/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
  return [...new Set(roh.filter((w) => w && !FUELL.has(w) && !JAHR.test(w)))]
}

const schluessel = (woerter: string[]): string => [...woerter].sort().join(' ')
const hauptnamen = (t: Benannt): string[] => [t.titleDe, t.titleEn, t.titleRomaji].filter((n): n is string => Boolean(n))

/** Alle Titel unter ihren tragenden Wörtern. */
export type Namensverzeichnis = Map<string, Benannt[]>

export function namensverzeichnis(titel: Iterable<Benannt>): Namensverzeichnis {
  const aus: Namensverzeichnis = new Map()
  for (const t of titel) {
    for (const k of new Set(hauptnamen(t).map((n) => schluessel(namensWoerter(n))))) {
      if (k) aus.set(k, [...(aus.get(k) ?? []), t])
    }
  }
  return aus
}

/** Steht jedes tragende Wort des Namens in einem Namen dieses Titels? */
function sagtNichtsNeues(woerter: string[], unser: Benannt): boolean {
  return [...hauptnamen(unser), ...(unser.synonyme ?? [])].some((n) => {
    const eigene = new Set(namensWoerter(n))
    return woerter.every((w) => eigene.has(w))
  })
}

/** Der andere Titel, dessen Namen diese Serie (oder dieser Block) trägt; `undefined`, wenn der Name zu unserem passt oder keinem gehört. */
export function fremderTitel(name: string | null | undefined, unser: Benannt, verzeichnis: Namensverzeichnis): Benannt | undefined {
  const woerter = namensWoerter(name)
  if (!woerter.length || sagtNichtsNeues(woerter, unser)) return undefined
  return verzeichnis.get(schluessel(woerter))?.find((t) => t.id !== unser.id)
}

/** Ein Block, der nur „OVA“, „OADs“ oder „Specials“ heißt. */
const SONDERBLOCK = /^\s*(ovas?|oads?|specials?)\s*(\(.*\))?\s*$/i

/** Ein Block einer Serie, soweit hier gebraucht. */
export interface Block {
  name?: string
  deutsch?: number
}

/**
 * Gehören alle deutschen Blöcke dieser Serie anderen Titeln, und keiner ihrer Blöcke uns? Dann sagt ihr deutscher Ton nichts über unseren.
 *
 * Steins;Gate: Die Serie `GYWE7W5GY` führt in Deutschland „Steins;Gate 0“ und „OVA“, das Original nicht. Nur für Serien (TV, ONA): Filme und
 * Sonderfolgen stehen oft als Folge in einem Block mit anderem Namen. Mindestens ein Block muss den Namen eines anderen Titels tragen, auch
 * wenn der selbst gerade keine deutsche Folge führt (Abruf vom 30.11.2026: „Steins;Gate 0“ leer, „OVA“ deutsch).
 */
export function nurFremdeBloecke(bloecke: readonly Block[] | undefined, unser: Benannt & { format?: string | null }, verzeichnis: Namensverzeichnis): boolean {
  if (unser.format !== 'TV' && unser.format !== 'ONA') return false
  const alle = bloecke ?? []
  if (alle.some((b) => namensWoerter(b.name).length > 0 && sagtNichtsNeues(namensWoerter(b.name), unser))) return false
  const fremd = alle.filter((b) => fremderTitel(b.name, unser, verzeichnis))
  return fremd.length > 0 && alle.every((b) => !b.deutsch || fremd.includes(b) || SONDERBLOCK.test(b.name ?? ''))
}

/** Eine Serie aus `data/crunchyroll-dub.json`, soweit hier gebraucht. */
export interface SerieMitFolgen {
  staffeln?: { name?: string; deutscheFolgen?: { guid?: string }[] }[]
}

/** Der Block je Folgenkennung (`/watch/<Kennung>`), aus allen gespeicherten Abrufen. */
export function blockJeFolge(serien: readonly SerieMitFolgen[]): Map<string, string> {
  const aus = new Map<string, string>()
  for (const b of serien.flatMap((s) => s.staffeln ?? [])) {
    for (const f of b.deutscheFolgen ?? []) if (f.guid && b.name) aus.set(f.guid, b.name)
  }
  return aus
}

/** Führt diese Folgenadresse in einen Block, der einem anderen Titel gehört? Unbekannte Folgen und Serienseiten sind nie fremd. */
export function fremdeFolge(url: string | undefined, unser: Benannt, block: ReadonlyMap<string, string>, verzeichnis: Namensverzeichnis): Benannt | undefined {
  const folge = /crunchyroll\.com\/(?:[a-z-]+\/)?watch\/([A-Z0-9]+)/.exec(url ?? '')?.[1]
  return folge ? fremderTitel(block.get(folge), unser, verzeichnis) : undefined
}
