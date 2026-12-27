import { titelSchluessel } from './zuordnung.ts'
import { type Staffeleintrag } from './folgenbereiche.ts'

/** Die Felder eines Titels der Prüfliste, die die Staffelreihenfolge braucht. */
export interface PruefTitelStaffel {
  id: number
  titleDe?: string
  titleEn?: string
  episodes?: number
  jpYear?: number
  jpSeason?: string
  format?: string
}

export interface Pruefung {
  id: number
  plattform: string
  url: string
  sprachen: string | null
  befund: 'dub' | 'kein_dub' | 'weg'
  titel: string | null
  folgen: number | null
  folge_nr: number | null
  staffel: number | null
  staffeln: string | null
  serientitel: string | null
  notiz: string | null
  /* Der Teil der Anbieter-Liste, den dieser Eintrag meint — siehe DubCheck. */
  teil_von: number | null
  teil_bis: number | null
  gemeldet_am: string
  /**
   * **Welche Seite angesehen wurde — nicht, welcher Auftrag gemeint war.**
   *
   * Der Worker liefert das Feld seit Migration 021; hier stand es nicht, und
   * damit fehlte es auch in der Gruppierung. Zwei Ausgaben unter einer
   * Suchadresse wurden dadurch zu einem Beleg (Death Note: Relight,
   * 09.09.2026).
   */
  seiten_kennung?: string | null
  /** Der Titel der Folge: der Anker, den Nummern nicht ersetzen (Netflix zählt die Haikyu!!-OVA als Folge 26; Migration 028). */
  folge?: string | null
  /** Die Adresse der Seite, auf der die Meldung entstand (Migration 066); `null` bei Meldungen davor. */
  seiten_adresse?: string | null
  titel_id?: number | null
  /** Netflix ohne Staffel, über den Folgentitel an `titel_id` gebunden (`netflix-ohne-staffel-wege.ts`): eigene Gruppe, nur dieser Titel. */
  ankerTitel?: boolean
}

/**
 * **Eine Suchadresse trägt den Titel, mit dem wir sie gebaut haben.**
 *
 * Unsere Prüfliste erzeugt Prime-Suchen als
 * `https://www.amazon.de/s?k=<Titel>&i=instant-video`. Der Titel steht dort im
 * Klartext, und er stammt aus **unserem** Bestand — nicht von Amazon. Wer ihn
 * zurückliest und im Bestand genau einen Treffer findet, hat keine Ähnlichkeit
 * geraten, sondern die Adresse gelesen.
 *
 * Das schließt eine Lücke, die der Namensabgleich nicht schließen kann: Die
 * Erweiterung meldet den Titel, den **Amazon** anzeigt. Bei „Code Geass: Akito
 * the Exiled - The Wyvern Arrives" führen wir „… - Der zerrissene Wyvern", der
 * Name trifft also nicht — die Adresse dagegen nennt genau unseren englischen
 * Titel. Am 31.08.2026 lagen 17 solcher Meldungen im Briefkasten, jede mit
 * eindeutigem Vorschlag und keine zugeordnet.
 *
 * `mitTeilnummer()` hängt an mehrteilige Titel „— Teil N" an; das fällt beim
 * zweiten Versuch weg.
 */
export function ausSuchadresse(nachTitel: Map<string, number[]>, url: string): number[] {
  if (!URL.canParse(url)) return []
  const begriff = new URL(url).searchParams.get('k')
  if (!begriff) return []
  const versuche = [begriff, begriff.replace(/\s+[—–-]\s+Teil\s+\d+\s*$/i, '')]
  for (const v of versuche) {
    const treffer = [...new Set(nachTitel.get(titelSchluessel(v)) ?? [])]
    if (treffer.length === 1) return treffer
  }
  return []
}

/**
 * Die Staffeln hinter einer Anbieteradresse, in Ausstrahlungsreihenfolge.
 *
 * Die Reihenfolge entscheidet über jede Zuordnung: Rechnet sie falsch, landet
 * ein Befund an der falschen Staffel und sieht dabei aus wie geprüft. Sortiert
 * wird deshalb nach japanischer Erstausstrahlung, nicht nach AniList-Kennung —
 * die steigt zwar meistens mit der Zeit, aber eben nur meistens.
 */
const JAHRESZEIT: Record<string, number> = { WINTER: 0, SPRING: 1, SUMMER: 2, FALL: 3 }

export function staffelnDerAdresse(liste: PruefTitelStaffel[], ids: number[]): Staffeleintrag[] {
  /*
    **Bei einem einzigen Titel braucht es keine Folgenzahl.**

    Die Zahl dient dazu, durchgezählte Meldungen auf mehrere Staffeln zu
    verteilen. Hängt nur einer an der Adresse, gibt es nichts zu verteilen —
    der Befund gehört ihm.

    Ohne diese Ausnahme fiel „Beyblade X" durch: AniList führt für den Titel
    keine Folgenzahl, damit blieb die Staffelliste leer, und die Zuordnung
    verweigerte sich. 86 Meldungen aus Daniels Durchgang lagen daraufhin im
    Briefkasten fest (26.08.2026). Vierzehn weitere Titel mit Verweis haben
    dieselbe Lücke.

    Die Folgenzahl kommt dann von der Meldung selbst: Der Anbieter hat gerade
    gezählt, wie viele es sind.
  */
  const einTitel = ids.length === 1
  const alle = ids
    .map((id) => liste.find((x) => x.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t?.episodes) || (einTitel && Boolean(t)))
  /**
   * OVAs und Specials zählen nicht als eigene Staffeln.
   *
   * Der Anbieter rechnet sie als Folgen der Staffel mit: Netflix meldet für
   * HAIKYU!! vier Staffeln zu 26, 26, 11 und 27 Folgen, unsere Einträge an
   * derselben Adresse sind 25, **1**, 25, **1** — die beiden Einsen sind OVAs.
   * Der Reihe nach gepaart ergibt das Unsinn, und die Zuordnung verweigerte
   * sich zu Recht (22.08.2026). Ohne sie stimmt die Reihenfolge.
   *
   * Ein Titel, an dessen Adresse **nur** Filme hängen, bleibt unberührt.
   */
  /**
   * **Sie zählen nicht als Staffeln — deshalb müssen sie hier bleiben.**
   *
   * Der Absatz darüber stimmt in der Beobachtung und irrte im Schluss: Weil der
   * Anbieter OVAs als Folgen seiner Staffeln mitrechnet, gehören sie in die
   * Rechnung — nicht aus ihr heraus. Sie zu entfernen machte aus „Netflix zählt
   * 26, wir 25" ein unlösbares Rätsel, statt es zu beantworten (die 26. ist die
   * OVA).
   *
   * `ordneNachStaffelliste()` verteilt seit dem 10.09.2026 kumulativ und
   * braucht dafür **alle** Einträge in ihrer Reihenfolge. Geht die Verteilung
   * nicht auf, fällt es dort auf die alten Wege zurück — ohne diese Liste fiel
   * es auf einen falschen.
   *
   * Filme bleiben draußen, wo Serien danebenstehen: Ein Film ist keine Folge
   * einer Staffel, und seine Eins würde die Rechnung um eins verschieben.
   */
  const ohneFilme = alle.filter(
    (t) => t.format !== 'MOVIE' || !alle.some((x) => x.format === 'TV' || x.format === 'ONA'),
  )
  return ohneFilme
    .sort((a, b) => {
      const jahr = (a.jpYear ?? 0) - (b.jpYear ?? 0)
      if (jahr) return jahr
      return (JAHRESZEIT[a.jpSeason ?? ''] ?? 0) - (JAHRESZEIT[b.jpSeason ?? ''] ?? 0)
    })
    .map((t) => ({
      id: t.id,
      titel: t.titleDe ?? t.titleEn ?? String(t.id),
      /* Bei einem einzigen Titel ist die Zahl ohne Belang — siehe oben. */
      folgen: (t.episodes ?? Number.MAX_SAFE_INTEGER) as number,
    }))
}

export function ausgabenart(text: string): 'OVA' | 'SPECIAL' | null {
  const t = text.toLowerCase()
  if (/\bova\b|\boav\b/.test(t)) return 'OVA'
  if (/\bspecial|\bsonderfolge|\bsonderbeitrag/.test(t)) return 'SPECIAL'
  return null
}

/**
 * Ein staffelgenaues Disney+-Nein („Staffel 2 führt Disney+ nicht“, Erweiterung seit 04.12.2026) bildet eine eigene Gruppe.
 *
 * Disney+ gruppiert sonst alle Meldungen einer Adresse. Läge das Nein zu Staffel 2 bei den Folgen der Staffel 1, trüge die
 * Gruppe zwei Titelkennungen, `wegGiltGanzerAdresse` ließe das Nein bei zwei Titeln an der Adresse nicht gelten, und die
 * offene Staffel bliebe offen (Iruma-kun Staffel 2, My Hero Academia Staffel 3). Als eigene Gruppe trägt sie genau eine
 * Kennung: Das Nein gilt für diesen einen Titel (`available: false`), Staffel 1 bleibt unberührt. Das ganze-Titel-Nein
 * („nichts da?“) trägt keine Staffel und bleibt bei den übrigen Meldungen seiner Adresse.
 */
export const istDisneyStaffelNein = (p: { plattform: string; befund: string; staffel: number | null; titel_id?: number | null }): boolean =>
  p.plattform === 'disneyplus' && p.befund === 'weg' && typeof p.staffel === 'number' && p.titel_id != null

/** Der Gruppenschlüssel einer Meldung in `fetch-pruefungen.ts`: Anbieter, Adresse, Seitenkennung; bei Netflix und beim Disney+-Staffel-Nein zusätzlich die Staffel. */
export function gruppenSchluessel(p: { plattform: string; url: string; seiten_kennung?: string | null; befund: string; staffel: number | null; titel_id?: number | null; ankerTitel?: boolean }): string {
  if (p.ankerTitel) return `${p.plattform}\u0000${p.url}\u0000T${p.titel_id}`
  const staffelTeil = (p.plattform === 'netflix' && typeof p.staffel === 'number') || istDisneyStaffelNein(p) ? `\u0000S${p.staffel}` : ''
  return `${p.plattform}\u0000${p.url}\u0000${p.seiten_kennung ?? ''}${staffelTeil}`
}

/** Ein Titel der Prüfliste (`ladePruefTitel`), wie der Abholer ihn braucht. */
export interface ListenTitel extends PruefTitelStaffel {
  titleRomaji?: string
  /** Die Reihe, zu der der Titel gehört — der Bau rechnet sie aus den AniList-Relationen aus. */
  franchiseId?: number
  streams?: Array<{ platform: string; url: string; seite?: string }>
  /** Westlicher Film (`pruef-filme.ts`): Er bekommt eine Meldung nur über seine Adresse, nie über den Namen. */
  westfilm?: true
}
