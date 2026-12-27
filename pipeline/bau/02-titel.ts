import { type Title, type DubConfidence } from '../../shared/types.ts'
import { titleFromMedia, isoDate, isoDatumGenau } from './titel-hilfen.ts'
import { type AniListMedia } from '../lib/anilist.ts'
import { ANISEARCH_ID_BASIS, ergaenzeAnisearchTitel } from './anisearch-titel.ts'
import { ergaenzeEigeneTitel } from './eigene-titel.ts'
import { anisearchCoverAusCache } from '../lib/anisearch-cover.ts'
import { entferneSammeltitel, freizugebendeSeiten } from './mal-teilung.ts'
import { haengeAnkuendigungAn } from './ankuendigung-an-titel.ts'
import { holeTraegerGeplanterSynchro } from './anisearch-traeger-geplant.ts'
import { holeVertonteAusKatalog } from './vertont-aus-katalog.ts'
import { holeGemeldeteAusKatalog, type ZuletztGebaut } from './gemeldet-aus-katalog.ts'
import { holeZugesagteAusKatalog, type Kuratiert } from './zugesagt-aus-katalog.ts'
import { log, ROOT } from '../lib/util.ts'
import { hentaiGrund, hentaiLautAniSearch } from '../lib/hentai.ts'
import { anisearchBruecke } from '../lib/anisearch-katalog-ids.ts'
import { bereiteAb18Vor } from './ab18.ts'
import { malAlsZeile } from '../lib/ab18-bild.ts'
import { alle as anisearchEintraege } from './anisearch-titel.ts'

/** Die AniList-Kennungen, die eine Quelle als Hentai führt (`lib/hentai.ts`), mit Zählung je Quelle im Protokoll. */
function sammleHentai(medien: (AniListMedia | undefined)[]): Set<number> {
  const laut = hentaiLautAniSearch()
  const bruecke = anisearchBruecke()
  const gruende = new Map<number, 'AniList' | 'aniSearch'>()
  for (const m of medien) {
    const grund = m?.id ? hentaiGrund(m, laut, Number(bruecke.get(String(m.id))) || undefined) : undefined
    if (grund) gruende.set(m!.id, grund)
  }
  const nach = (g: string) => [...gruende.values()].filter((x) => x === g).length
  log(`Hentai ausgelassen: ${gruende.size} AniList-Titel (${nach('AniList')} nach AniList-Genre, ${nach('aniSearch')} nur nach aniSearch)`)
  return new Set(gruende.keys())
}

export function baueTitel({ byMal, confidenceRaw, byAniId, zuletzt, ...kuratiert }: {
  byMal: Record<string, AniListMedia>
  confidenceRaw: Record<string, DubConfidence>
  byAniId: Record<string, AniListMedia>
  /** Der zuletzt gebaute Bestand (`zuletztGebaut`); der Bau gibt ihn mit (`baueTitelGemessen`), Prüfungen ohne Bestand lassen ihn weg. */
  zuletzt?: () => ZuletztGebaut
} & Kuratiert) {
  const titles = new Map<number, Title>()
  /**
   * Beginn der japanischen Ausstrahlung, nur für den Bau.
   *
   * Bewusst **nicht** in `Title`: Das Feld beantwortet genau eine Frage im
   * Build („lief das in Japan schon?") und wäre in `titles.json` bei 2.750
   * Einträgen Ladelast ohne Gegenwert — die Oberfläche zeigt das japanische
   * Startdatum nirgends.
   */
  const jpStart = new Map<number, string>()
  /** Dasselbe, aber nur so genau wie die Quelle — für die Reihenliste im Panel (siehe `isoDatumGenau`). */
  const jpStartAnzeige = new Map<number, string>()

  const hentai = sammleHentai([...Object.values(byMal), ...Object.values(byAniId)])

  const zeilen = malAlsZeile(anisearchEintraege())
  /* Ab 18 und schon als aniSearch-Zeile da: die Zeile bleibt das Werk (`malAlsZeile`). */
  const alsZeile = new Set(Object.values(byMal).flatMap((m) => (m?.isAdult && m.idMal && zeilen.has(m.idMal) && !byAniId[m.id] ? [m.id] : [])))

  for (const [malId, media] of Object.entries(byMal)) {
    if (!media?.id || hentai.has(media.id) || alsZeile.has(media.id)) continue
    const confidence = confidenceRaw[malId] ?? 'low'
    titles.set(media.id, titleFromMedia(media, confidence))
    const start = isoDate(media.startDate)
    if (start) jpStart.set(media.id, start)
    const genau = isoDatumGenau(media.startDate)
    if (genau) jpStartAnzeige.set(media.id, genau)
  }

  // Kuratierte Titel können auf AniList-Einträge zeigen, die nicht über MyDubList kamen.
  for (const media of Object.values(byAniId)) {
    if (!media?.id || titles.has(media.id) || hentai.has(media.id)) continue
    const confidence = media.idMal ? (confidenceRaw[media.idMal] ?? 'normal') : 'normal'
    titles.set(media.id, titleFromMedia(media, confidence))
    const start = isoDate(media.startDate)
    if (start) jpStart.set(media.id, start)
    const genau = isoDatumGenau(media.startDate)
    if (genau) jpStartAnzeige.set(media.id, genau)
  }
  bereiteAb18Vor([...Object.values(byMal), ...Object.values(byAniId)].filter((m) => !hentai.has(m?.id ?? 0) && !alsZeile.has(m?.id ?? 0)))
  holeTraegerGeplanterSynchro(titles, jpStart, jpStartAnzeige)
  /* Alle Träger-Schritte vor den eigenen aniSearch-Zeilen: Eine Seite, deren Träger im Bestand steht, bekommt keine. */
  holeVertonteAusKatalog(titles, jpStart, jpStartAnzeige, Object.values(byMal).filter((m) => m?.id))
  if (zuletzt) {
    const stand = zuletzt()
    holeGemeldeteAusKatalog(titles, jpStart, jpStartAnzeige, stand)
    holeZugesagteAusKatalog(titles, jpStart, jpStartAnzeige, stand, kuratiert)
  }
  ergaenzeAnisearchTitel(titles, jpStart, jpStartAnzeige, freizugebendeSeiten(titles))
  ergaenzeEigeneTitel(titles)
  entferneSammeltitel(titles, jpStart, jpStartAnzeige)
  /* Ein aniSearch-Titel ohne Plakat bekommt das AniList-Cover seiner MAL-Kennung (Kennung des Titels bleibt). */
  for (const [id, cover] of anisearchCoverAusCache(ANISEARCH_ID_BASIS)) {
    const t = titles.get(id)
    if (t && !t.coverImage) t.coverImage = cover
  }
  haengeAnkuendigungAn(titles, jpStart, jpStartAnzeige, ROOT)
  return { titles, jpStart, jpStartAnzeige }
}
