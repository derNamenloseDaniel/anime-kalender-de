/**
 * Welcher Teil einer Reihe ist gemeint? Liest Staffel- und Filmangaben aus einer Überschrift (`teilAusUeberschrift`) und sucht
 * den passenden Titel der Reihe (`reihenTeil`) — oder gibt auf. Ausgelagert aus `meldungen.ts` (N-440, 17.12.2026), wortgleich.
 */
import type { Title } from '../../shared/types.ts'
import { nachJahrUndId } from '../../shared/titles.ts'
import { ordneTeilHinweis, teilHinweis } from './teil-hinweis.ts'
import { filmGenreZusatz } from './film-genre-zusatz.ts'

const ORDINALZAHLEN: Record<string, number> = {
  erste: 1,
  ersten: 1,
  zweite: 2,
  zweiten: 2,
  dritte: 3,
  dritten: 3,
  vierte: 4,
  vierten: 4,
  fünfte: 5,
  fünften: 5,
  sechste: 6,
  sechsten: 6,
  siebte: 7,
  siebten: 7,
  achte: 8,
  achten: 8,
  neunte: 9,
  neunten: 9,
  zehnte: 10,
  zehnten: 10,
}

/**
 * Liest aus einer Überschrift, um welchen Teil einer Reihe es geht.
 *
 * Anime2You schreibt „Zweite Staffel von »The Dangers in My Heart«" oder „Design
 * der Blu-ray-Box der vierten »Rent-A-Girlfriend«-Staffel". Der Titel in den
 * Guillemets ist in beiden Fällen der der **ersten** Staffel — wer nur ihn
 * ausliest, hängt den Termin der zweiten oder vierten Staffel an die erste.
 *
 * Genau das ist beim ersten Lauf am 14.08.2026 passiert: Drei von fünf
 * automatisch übernommenen Terminen saßen an der falschen Staffel.
 *
 * `art` unterscheidet Staffel von Film, weil „der zweite Film" auf eine andere
 * Liste zeigt als „die zweite Staffel".
 */
export function teilAusUeberschrift(
  text: string,
): { nummer?: number; art: 'staffel' | 'film' } | undefined {
  const wort = /\b(erste[nr]?|zweite[nr]?|dritte[nr]?|vierte[nr]?|fünfte[nr]?|sechste[nr]?|siebte[nr]?|achte[nr]?|neunte[nr]?|zehnte[nr]?)\b/i
  const ziffer = /\b(\d{1,2})\.\s*(staffel|season)|staffel\s*(\d{1,2})\b/i
  const istFilm = /\bfilm\b|-film(?!box)|\bmovie\b|\bkinostart\b/i.test(text)
  const istStaffel = /\bstaffel\b|\bseason\b/i.test(text)
  if (!istFilm && !istStaffel) return undefined

  const z = ziffer.exec(text)
  if (z) return { nummer: Number(z[1] ?? z[3]), art: 'staffel' }
  const w = wort.exec(text)
  const nummer = w ? ORDINALZAHLEN[w[1].toLowerCase().replace(/[nr]$/, '')] : undefined
  return { nummer, art: istFilm ? 'film' : 'staffel' }
}

/**
 * **Eine Basis über mehrere Staffeln zählt nicht über die Franchise** (Boruto war nicht „Naruto Shippuden – Staffel 4“, Zexal nicht „Yu-Gi-Oh! –
 * Staffel 5“, 16.11.2026): AniList führt Naruto (220), Shippuden (500) und Yu-Gi-Oh! (224) als einen Eintrag über viele Staffeln, daneben
 * Nachfolger und Spin-offs. Die Staffel des Artikels ist dann ein Abschnitt dieses Eintrags, nicht der N-te Titel der Franchise. Längste Staffel:
 * zwei Cours; Serien mit eigenen Staffel-Einträgen (Minami-ke, je 13) zählen weiter.
 */
const LAENGSTE_STAFFEL = 26

/**
 * Sucht den gemeinten Teil einer Reihe — oder gibt auf.
 *
 * Aufgeben ist hier die richtige Antwort und keine Schwäche: Ein Termin an der
 * falschen Staffel ist schlimmer als kein Termin, weil er aussieht, als hätte
 * ihn jemand geprüft. Was hier durchfällt, erscheint als Meldung mit Zitat und
 * Quelle — der Leser sieht die Information trotzdem.
 */
export function reihenTeil(basis: Title, alle: Title[], text: string): Title | undefined {
  const teil = teilAusUeberschrift(text)
  if (!teil) {
    // Part-/Cour-/Filmbox-Hinweis ohne Staffel-Wort: nur per Name, sonst verwerfen.
    const hinweis = teilHinweis(text)
    // Ohne Hinweis meint die Überschrift den Titel selbst.
    return hinweis ? ordneTeilHinweis(hinweis, basis, alle) : basis
  }
  if (!teil.nummer) return teil.art === 'film' && filmGenreZusatz(basis, text) ? basis : undefined

  const reihe = basis.franchiseId ?? basis.id
  const inReihe = alle.filter((t) => (t.franchiseId ?? t.id) === reihe)

  /**
   * **Zuerst am Namen suchen, erst dann zählen.**
   *
   * Die Zählung über die Liste der TV-Einträge geht schief, sobald unsere
   * Staffelaufteilung nicht der des Artikels entspricht — und das ist der
   * Normalfall. Bei Re:ZERO führen wir „Season 2 Part 2" als eigenen Eintrag;
   * die vierte Position unserer Liste ist deshalb Staffel 3, und eine Meldung
   * über Staffel 4 landete am falschen Titel.
   *
   * Trägt ein Titel die Zahl im Namen — „Staffel 4", „Season 4" —, ist das die
   * verlässliche Auskunft. Sie kommt aus derselben Quelle wie der Artikel und
   * nicht aus unserer Sortierung.
   */
  if (teil.art === 'staffel') {
    // Doppelte Rückstriche sind Pflicht: In einem Template-Literal wäre ein
    // einfaches \\b ein Backspace-Zeichen statt einer Wortgrenze, und die
    // Suche träfe nie. Genau daran scheiterte der erste Anlauf (15.08.2026).
    const imNamen = new RegExp(`(staffel|season)\\s*0*${teil.nummer}\\b`, 'i')
    const treffer = inReihe.filter((t) =>
      [t.titleDe, t.titleEn, t.titleRomaji].some((n) => n && imNamen.test(n)),
    )
    if (treffer.length === 1) return treffer[0]
    if (treffer.length > 1) return undefined
    if ((basis.episodes ?? 0) > LAENGSTE_STAFFEL) return teil.nummer === 1 ? basis : undefined
  }

  const mitglieder = inReihe
    /**
     * „Staffel" heißt `TV`, nicht „alles außer Film". Specials und OVAs stehen
     * chronologisch zwischen den Staffeln und verschieben die Zählung: Beim
     * ersten Lauf landete „Zweite Staffel von The Dangers in My Heart" auf dem
     * Special, weil das 2023 zwischen S1 und S2 erschien.
     */
    .filter((t) => (teil.art === 'film' ? t.format === 'MOVIE' : t.format === 'TV'))
    .sort(nachJahrUndId)

  // „Erste Staffel" bei einer Reihe, die wir gar nicht als Reihe kennen, ist
  // trotzdem eindeutig — sie meint den Titel selbst.
  if (mitglieder.length < 2) return teil.nummer === 1 ? basis : undefined
  /* Staffel N ≥ 2 einer benannten Serie liegt nicht vor ihr: Die Zählung vom Reihenanfang träfe sonst eine ältere Serie (Neuauflage 2024 → „Spice and Wolf II“ von 2009). */
  if (teil.art === 'staffel' && teil.nummer >= 2 && mitglieder.findIndex((t) => t.id === basis.id) > teil.nummer - 1) return undefined
  /* Staffel 1 des benannten Titels ist der Titel selbst, auch wenn ältere Reihenmitglieder davor liegen (Neuauflage 2024 → nicht die Serie von 2008). */
  if (teil.art === 'staffel' && teil.nummer === 1 && mitglieder.findIndex((t) => t.id === basis.id) > 0) return basis
  return mitglieder[teil.nummer - 1]
}
