import type { PlatformId, Release, Title } from '@shared/types.ts'
import { ankuendigungOffen, titelSynchroAngekuendigt } from '@shared/ankuendigung.ts'
import { saisonDesTitels } from '@shared/saison-titel.ts'
import { deutscherTermin, gleicheSaison, hatDeutsch, istSerie, saisonVon, saisonZeitraum, type SaisonTag } from '@shared/saison.ts'
import { todayIso } from '@shared/time.ts'
import type { Translate } from './i18n.tsx'

export { anbieterChips, anbieterVon } from '@shared/saison-titel.ts'
export { ersterTermin, hatDeutsch, saisonText, saisonVon, versetzt } from '@shared/saison.ts'

/** Die Titel, die `saison.json` für „Aktuelle“ und den Ausblick mitbringt: Katalogtitel hinter dem Schalter mit bekanntem Japan-Start. */
export interface SaisonKatalogTitel {
  id: number
  titleRomaji?: string
  titleEn?: string
  titleDe?: string
  namensZusatz?: string
  coverImage?: string
  episodes?: number
  /** Japan-Start so genau wie bekannt (`JJJJ-MM-TT`, `JJJJ-MM`, `JJJJ`); fehlt, wenn AniList keinen nennt. */
  jpStart?: string
  /** Die deutsche Fassung ist angekündigt (Anbieter-Lineup), ein Termin fehlt noch. */
  angekuendigt?: boolean
  /** Die Saison laut AniList: gilt vor dem Starttag (ein Start Ende September kann zur Herbst-Saison zählen). */
  jpSeason?: string
  jpYear?: number
  /** Ein belegter deutscher Weg (Tonspur-Beleg oder Erstausgabe mit Synchro); fehlt, wo wir keinen kennen. */
  deutsch?: boolean
  /** Früheste belegte deutsche Folge (`JJJJ-MM-TT`), wo bekannt. */
  deVon?: string
  /** Anbieter der deutschen Fassung. */
  anbieter?: PlatformId[]
}
export interface SaisonDatei {
  /** Titel-Kennung → japanischer Starttag (Hauptbestand, Serien im Fenster Vorjahr bis Ausblick). */
  jp: Record<string, string>
  katalog: SaisonKatalogTitel[]
}

/** Wie weit wir die deutsche Fassung kennen — vom sichersten zum offensten Zustand. */
export type Stufe = 'auf-deutsch' | 'bestaetigt' | 'angekuendigt' | 'termin' | 'ungeklaert' | 'offen'

const STUFEN_RANG: Record<Stufe, number> = { 'auf-deutsch': 0, bestaetigt: 1, angekuendigt: 2, termin: 3, ungeklaert: 4, offen: 5 }

/** Auf Deutsch zuerst, dann angekündigt, „noch offen“ zum Schluss (Daniel, 26.12.2026); das Datum ordnet nur innerhalb einer Stufe. */
export const nachStufe = (a: SaisonZeile, b: SaisonZeile): number => STUFEN_RANG[a.stufe] - STUFEN_RANG[b.stufe]

/**
 * Die Stufe aus unserem Wissensstand (Daniel, 07.10.2026: „deutsch bestätigt oder deutsch angekündigt, je nach Wissensstand"; Tank Chair stand schon im Kalender und war doch „noch offen"):
 * **Ein Termin im Kalender ist ein deutscher Termin** — der Kalender führt nur Veröffentlichungen mit deutscher Fassung (Untertitel allein gehören nicht hinein). Ein abgeleiteter Termin
 * (`geschaetzt`: Simulcast-Datum statt Ankündigung der Synchro) zählt nicht. **Auf Deutsch** = erschienen; **bestätigt** = noch nicht erschienen, Tonspur belegt; **angekündigt** = noch nicht
 * erschienen, Termin ohne Tonspur-Beleg; **Termin** = nur ein abgeleiteter Termin; **ungeklärt** = abgeleiteter Termin schon verstrichen; **offen** = kein Termin.
 */
export function stufeVon(t: Title, termin: { datum: string; geschaetzt: boolean } | undefined, heute: string): Stufe {
  /* Der Anbieter hat eine Synchro angekündigt, ohne Tag: unser Urteil ist „angekündigt“ — ein abgeleiteter Termin (Simulcast) ändert daran nichts (Daniel, 08.10.2026: Black Clover, Apothekerin). */
  const synchroAngekuendigt = titelSynchroAngekuendigt(t)
  if (!termin) return hatDeutsch(t) ? 'bestaetigt' : synchroAngekuendigt ? 'angekuendigt' : 'offen'
  const erschienen = termin.datum <= heute
  if (hatDeutsch(t) || !termin.geschaetzt) return erschienen ? 'auf-deutsch' : hatDeutsch(t) ? 'bestaetigt' : 'angekuendigt'
  return synchroAngekuendigt ? 'angekuendigt' : erschienen ? 'ungeklaert' : 'termin'
}

export interface SaisonZeile {
  /** Ein Titel aus dem Bestand — oder, im Ausblick, ein Katalogtitel hinter dem Schalter. */
  titel?: Title
  katalog?: SaisonKatalogTitel
  id: number
  deutsch: boolean
  stufe: Stufe
  /** Der erste deutsche Termin liegt in der Vergangenheit oder heute. */
  erschienen: boolean
  /** Japan-Start, wo bekannt; `genau` sagt, wie genau (nur im Ausblick gesetzt). */
  jp?: string
  genau?: 'tag' | 'monat' | 'saison' | 'jahr'
  /** Erster deutscher Termin, wo einer belegt oder angekündigt ist; `geschaetzt`, wenn er abgeleitet ist. */
  de?: string
  geschaetzt?: boolean
  /** Start beim Anbieter, dessen Sprache noch offen ist (`ankuendigungOffen`): kein deutscher Termin, die Karte nennt ihn nur, wo sonst keiner steht. */
  start?: string
}

/** Der Start, den die Titelansicht als „deutsche Fassung noch offen“ nennt (JoJo: Steel Ball Run 4–6, 25.06.2027). */
export const offenerStart = (t: Title, stufe: Stufe): string | undefined => (stufe === 'offen' ? ankuendigungOffen(t, 'ohne')?.omuAb : undefined)

/**
 * Die Zeile eines Katalogtitels: „Auf Deutsch“ nur mit belegter deutscher Folge (`deVon`, Tag verstrichen); ein Weg mit Tonbeleg, aber ohne belegte Folge
 * ist „Deutsch bestätigt“ unter „Kommt noch“ (wie im Kern), sonst „angekündigt“ oder „offen“.
 */
export function katalogZeile(k: SaisonKatalogTitel, heute: string): SaisonZeile {
  if (!k.deutsch) return { id: k.id, katalog: k, deutsch: false, stufe: k.angekuendigt ? 'angekuendigt' : 'offen', erschienen: false, jp: k.jpStart }
  const erschienen = k.deVon !== undefined && k.deVon <= heute
  return { id: k.id, katalog: k, deutsch: true, stufe: erschienen ? 'auf-deutsch' : 'bestaetigt', erschienen, jp: k.jpStart, de: k.deVon }
}

/** Ein Titel hinter dem Schalter, von dem wir nur den Japan-Start kennen: Er steht bis zum Ende seiner Saison da, in „Letzte“ nicht mehr (auch nicht mit der Datei vom Vortag). */
const nurJapan = (k: SaisonKatalogTitel): boolean => !k.deutsch && !k.angekuendigt && !k.jpYear

/**
 * **Die Fernseh- und Web-Serien einer Saison** (Daniel, 07.10.2026: Saison-Überblick). Titel mit japanischem Start in dieser Saison, geordnet nach Stufe (`nachStufe`), dann nach
 * erstem deutschen Termin. Dazu die Katalogtitel mit Japan-Start in dieser Saison aus `saison.json`, ohne deutsche Fassung oder Ankündigung ganz unten als „noch offen“. **Ein deutscher Termin allein macht keinen Titel zur
 * Serie der Saison** (07.10.2026: „Afro Samurai", 2007, stand wegen einer Disc-Neuausgabe im März 2027 als Serie des Winters 2027 da) — lieber „noch nichts bekannt" als ein alter Titel als neuer.
 */
export function zeilenDerSaison(
  titles: Title[],
  releasesByTitle: Map<number, Release[]>,
  s: SaisonTag,
  datei: SaisonDatei | undefined,
  heute = todayIso(),
): SaisonZeile[] {
  const vorbei = saisonZeitraum(s)[1] < heute
  const zeilen: SaisonZeile[] = []
  for (const t of titles) {
    if (!istSerie(t.format)) continue
    const jp = datei?.jp[String(t.id)]
    if (!gleicheSaison(saisonDesTitels(t, releasesByTitle.get(t.id), jp, heute), s)) continue
    const termin = deutscherTermin(t, releasesByTitle.get(t.id))
    /* Ein verstrichener, nur abgeleiteter Termin (Simulcast-Tag) ist kein deutscher Erscheinungstag — die Zeile sagt dann „noch kein deutscher Termin“ statt „erschienen am“. */
    const verstrichen = Boolean(termin?.geschaetzt && termin.datum <= heute && !hatDeutsch(t))
    zeilen.push({ id: t.id, titel: t, deutsch: hatDeutsch(t), stufe: stufeVon(t, termin, heute), erschienen: termin !== undefined && termin.datum <= heute && !verstrichen, jp, de: verstrichen ? undefined : termin?.datum, geschaetzt: termin?.geschaetzt })
  }
  {
    const bekannt = new Set(zeilen.map((z) => z.id))
    for (const k of datei?.katalog ?? []) {
      const dabei = k.jpSeason ? k.jpYear === s.jahr && k.jpSeason === s.saison : k.jpStart && gleicheSaison(saisonVon(k.jpStart), s)
      if (dabei && !bekannt.has(k.id) && !(vorbei && nurJapan(k))) zeilen.push(katalogZeile(k, heute))
    }
  }
  return zeilen.sort((a, b) => Number(b.erschienen) - Number(a.erschienen) || nachStufe(a, b) || (a.de ?? a.jp ?? '9').localeCompare(b.de ?? b.jp ?? '9') || a.id - b.id)
}

/**
 * Der Satz über der Liste. „Mit deutscher Fassung oder Ankündigung“ zählt nur solche Serien; die offenen nennt ein zweiter Satz. Anlass: In der Neujahrsnacht
 * trägt die Datei vom Vortag für die neue Saison auch alle Japan-Starts, und aus 3 deutschen oder angekündigten Serien wurden „63 Serien … mit deutscher Fassung“.
 */
export function saisonHinweis(zeilen: SaisonZeile[], reiter: 'jetzt' | 'zuletzt', t: Translate): string {
  const offen = zeilen.filter((z) => z.stufe === 'offen').length
  const n = zeilen.length - offen
  const satz = t(n === 1 ? 'saison.hinweisEins' : reiter === 'jetzt' ? 'saison.hinweisJetzt' : 'saison.hinweisZuletzt', { n, de: zeilen.filter((z) => z.deutsch).length })
  return offen ? `${satz} ${t('saison.hinweisOffen', { n: offen })}` : satz
}
