import type { Release, Title } from '@shared/types.ts'
import { saisonDesTitels } from '@shared/saison-titel.ts'
import { deutscherTermin, istSerie, saisonVon, saisonZeitraum, versetzt, type SaisonTag } from '@shared/saison.ts'
import { hatDeutsch, katalogZeile, nachStufe, offenerStart, stufeVon, type SaisonDatei, type SaisonKatalogTitel, type SaisonZeile } from './saison.ts'

/** Eine Gruppe des Ausblicks: eine Saison, ein Jahr ohne bekannte Saison oder „ohne Termin". */
export interface AusblickGruppe {
  schluessel: string
  saison?: SaisonTag
  jahr?: number
  zeilen: SaisonZeile[]
}

/** Die Rangfolge innerhalb einer Stufe: erst der genaue Tag in Japan, dann der Monat, dann Saison und Jahr; ohne Japan-Start ordnet der deutsche Termin. */
const GENAU_RANG = { tag: 0, monat: 1, saison: 2, jahr: 3 } as const

/** Wie genau ein Japan-Start bekannt ist; die Gruppe sagt Saison und Jahr, die Karte nur, was darüber hinausgeht. */
function genauigkeit(jpStart: string | undefined): SaisonZeile['genau'] {
  return jpStart?.length === 10 ? 'tag' : jpStart?.length === 7 ? 'monat' : 'jahr'
}

const sortSchluessel = (z: SaisonZeile): string => `${GENAU_RANG[z.genau ?? 'jahr']}${z.jp ?? z.de ?? '9'}`

/**
 * **Der Ausblick** (Daniel, 09.10.2026): alle Serien, die nach der laufenden Saison starten, nach Saison geordnet — Japan-Start so genau, wie wir ihn kennen
 * (Tag, Monat, Saison, Jahr), deutscher Termin nur, wo einer belegt oder angekündigt ist. Nichts fällt weg: Titel ohne Saison stehen unter ihrem Jahr,
 * Titel ohne jedes Datum in der letzten Gruppe; ein schon erschienener Titel ohne Saison gehört zur Saison seines Starts (`saisonDesTitels`). Quellen: Titel des Hauptbestands (`titles`), `saison.json` (`datei`) und `saison-ausblick.json` (`ausblick`).
 */
export function ausblickGruppen(
  titles: Title[],
  releasesByTitle: Map<number, Release[]>,
  datei: SaisonDatei | undefined,
  ausblick: SaisonKatalogTitel[] | undefined,
  heute: string,
): AusblickGruppe[] {
  const jetzt = saisonVon(heute)
  const nach = saisonZeitraum(jetzt)[1]
  /* Ohne Saison gilt das Jahr, solange noch die letzte Saison darin liegt: Vier westliche Serien von 2026 fielen sonst am 01.01. heraus. */
  const abJahr = versetzt(jetzt, -1).jahr
  const saisonen = new Map<string, AusblickGruppe>()
  const jahre = new Map<number, AusblickGruppe>()
  const ohne: AusblickGruppe = { schluessel: 'ohne', zeilen: [] }
  /* Eine Saison bis zur laufenden gehört zu „Aktuelle“ und „Letzte“ und steht deshalb nicht im Ausblick. */
  const ablegen = (z: SaisonZeile, saison: SaisonTag | undefined, jahr: number | undefined) => {
    if (saison && saisonZeitraum(saison)[0] > nach) {
      const schluessel = saisonZeitraum(saison)[0]
      if (!saisonen.has(schluessel)) saisonen.set(schluessel, { schluessel, saison, zeilen: [] })
      saisonen.get(schluessel)!.zeilen.push(z)
    } else if (!saison && jahr !== undefined) {
      if (!jahre.has(jahr)) jahre.set(jahr, { schluessel: String(jahr), jahr, zeilen: [] })
      jahre.get(jahr)!.zeilen.push(z)
    } else if (!saison && jahr === undefined) ohne.zeilen.push(z)
  }
  const bekannt = new Set<number>()
  for (const t of titles) {
    if (!istSerie(t.format) || !t.jpYear) continue
    const jp = datei?.jp[String(t.id)]
    const saison = saisonDesTitels(t, releasesByTitle.get(t.id), jp, heute)
    if (saison ? saisonZeitraum(saison)[0] <= nach : t.jpYear < abJahr) continue
    const termin = deutscherTermin(t, releasesByTitle.get(t.id))
    bekannt.add(t.id)
    const stufe = stufeVon(t, termin, heute)
    ablegen({ id: t.id, titel: t, deutsch: hatDeutsch(t), stufe, start: offenerStart(t, stufe), erschienen: false, jp, genau: jp ? 'tag' : saison ? 'saison' : 'jahr', de: termin?.datum, geschaetzt: termin?.geschaetzt }, saison, t.jpYear)
  }
  for (const k of [...(datei?.katalog ?? []), ...(ausblick ?? [])]) {
    if (bekannt.has(k.id)) continue
    bekannt.add(k.id)
    const zeile: SaisonZeile = { ...katalogZeile(k, heute), erschienen: false, genau: genauigkeit(k.jpStart) }
    if (k.jpSeason && k.jpYear) ablegen(zeile, { jahr: k.jpYear, saison: k.jpSeason as SaisonTag['saison'] }, k.jpYear)
    else if (!k.jpStart) ablegen(zeile, undefined, k.jpYear)
    else if (k.jpStart.length === 4) ablegen(zeile, undefined, Number(k.jpStart))
    else ablegen(zeile, saisonVon(k.jpStart.length === 7 ? `${k.jpStart}-01` : k.jpStart), undefined)
  }
  const reihe = (g: AusblickGruppe): AusblickGruppe => ({ ...g, zeilen: g.zeilen.sort((a, b) => nachStufe(a, b) || sortSchluessel(a).localeCompare(sortSchluessel(b)) || a.id - b.id) })
  const nachSchluessel = (a: AusblickGruppe, b: AusblickGruppe) => a.schluessel.localeCompare(b.schluessel)
  return [...[...saisonen.values()].sort(nachSchluessel), ...[...jahre.values()].sort(nachSchluessel), ...(ohne.zeilen.length > 0 ? [ohne] : [])].map(reihe)
}
