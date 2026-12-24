/**
 * **„Synchro angekündigt" als Meldung** (Daniel, 03.10.2026, an „Dragon Ball Super: Beerus").
 *
 * `data/ankuendigungen.yaml` führt Simulcasts, die Crunchyroll vor dem deutschen Start nennt („OmU: 11.10.",
 * „DE: TBA"). Sie sind kein Kalendertermin — aber eine Nachricht mit Quelle: dass eine Synchro angekündigt ist. Die Meldung steht
 * am Tag der Quelle (`stand`), nicht am Tag, an dem der Start liegt. Nennt die Quelle nur den Monat („JJJJ-MM",
 * PSYREN), steht der Monat in der Meldung: „Synchro angekündigt" hat seinen Beleg auch ohne Starttag (10.10.2026).
 *
 * „Synchro angekündigt" ist eine eigene Aussage mit eigenem Tag und gilt immer (Daniel, 26.10.2026). Eine Zeile mit offener Synchro
 * gibt keine Meldung: Sie wäre eine Aussage über Untertitel allein, und die Seite führt nur deutsche Fassungen (26.11.2026).
 * **Ausnahme (Daniel, 06.12.2026, JoJo Steel Ball Run):** Hat eine frühere Staffel derselben Reihe deutschen Ton belegt und liegt der Start
 * höchstens 60 Tage zurück, gibt auch `offen` eine Meldung („deutsche Fassung noch nicht angekündigt“, `omu: 'synchro-offen-reihe'`).
 */
import { PLATFORMS, type NewsEintrag, type NewsMeldung, type Release, type Title } from '../../shared/types.ts'
import { hostVon } from '../../shared/quelle.ts'
import { hatDeutsch } from '../../shared/saison.ts'
import { todayIso } from '../../shared/time.ts'
import { ankuendigungFrisch } from '../../shared/ankuendigung.ts'
import { ANILIST_COVER_BASIS } from '../../shared/mappings.ts'
import { readJson, slugify } from './util.ts'
import { ankuendigungenLaden, type Ankuendigung } from './ankuendigungen.ts'

let geladen: Map<number, Ankuendigung> | undefined

export function omuMeldungen(
  titles: Iterable<Title>,
  _releases: Release[],
  ankuendigungen: Map<number, Ankuendigung> = (geladen ??= ankuendigungenLaden(process.cwd())),
  heute?: string, // Tag der 60-Tage-Frist für „offen“ bei belegter Reihe; ohne Angabe der Tag der Uhr (wie in baueNews)
): (NewsMeldung & { schluessel: string; fallback: string; titel: Title })[] {
  const raus: (NewsMeldung & { schluessel: string; fallback: string; titel: Title })[] = []
  const alle = [...titles]
  for (const t of alle) {
    const a = t.ankuendigung ?? ankuendigungen.get(t.id)
    if (!a) continue
    /* „keine Synchro angekündigt“ allein ist eine Aussage über Untertitel: nicht für Besucher (26.11.2026) — außer die Reihe hat deutschen Ton belegt und der Start ist nicht länger als 60 Tage her (06.12.2026). */
    const reihe = a.synchro === 'offen' && ankuendigungFrisch(a.omuAb, heute ?? todayIso()) && (a.erwartet !== undefined || fruehereStaffelMitDeutsch(t, alle))
    if (a.synchro !== 'angekuendigt' && !reihe) continue
    raus.push({
      schluessel: `omu:${t.id}:${a.platform}:${a.omuAb}${reihe ? (a.erwartet ? ':erwartet' : ':reihe') : ''}`,
      fallback: a.stand,
      art: 'angekuendigt',
      titel: t,
      platform: a.platform,
      datum: a.omuAb,
      quelle: a.quellen[0],
      belege: [...a.quellen.map((url) => ({ url, name: hostVon(url) })), ...(reihe && a.erwartet ? [{ url: a.erwartet.beleg, name: `Vorstaffel bei ${PLATFORMS[a.platform]?.name ?? a.platform}` }] : [])],
      omu: reihe ? (a.erwartet ? 'synchro-erwartet' : 'synchro-offen-reihe') : 'synchro-angekuendigt',
    })
  }
  return raus
}

/**
 * **Sprachwort einer Termin-Meldung** (24.12.2026, JoJo 4th–6th STAGE): Trägt der Termin „Synchro offen“ bzw. „erwartet“ und belegt am Titel nichts
 * die deutsche Fassung, sagt die Meldung dasselbe wie die Ankündigung (`omu`): Seite, Feed und Mail lesen es schon. Folgt dem Termin (`haltFelderFest`).
 */
export function terminSprachWort(r: Pick<Release, 'sprache'>, t: Title): Pick<NewsMeldung, 'omu'> {
  if ((r.sprache !== 'offen' && r.sprache !== 'erwartet') || hatDeutsch(t)) return {}
  return { omu: r.sprache === 'erwartet' ? 'synchro-erwartet' : 'synchro-offen-reihe' }
}

type Start = Pick<Title, 'jpStart' | 'jpYear'>
const startJahr = (t: Start): number | undefined => t.jpYear ?? (t.jpStart ? Number(t.jpStart.slice(0, 4)) : undefined)

/** Begann `u` vor `t`? Mit beiden Starttagen zählt der Tag, sonst nur das Jahr (gleiches Jahr ohne Tage ist nicht früher); ohne Angabe nie. */
export function begannVor(u: Start, t: Start): boolean {
  if (u.jpStart && t.jpStart) return u.jpStart < t.jpStart
  const [ju, jt] = [startJahr(u), startJahr(t)]
  return ju !== undefined && jt !== undefined && ju < jt
}

/**
 * Hat eine **frühere** Staffel derselben Reihe (`franchiseId`) deutschen Ton belegt (`hatDeutsch`: Weg mit Tonspur-Beleg, Erstausgabe, Sprecher)?
 * Nur dann ist „deutsche Fassung noch nicht angekündigt“ eine Nachricht (Daniel, 06.12.2026, JoJo Steel Ball Run 4th–6th Stage nach Stage 1–3).
 * Ohne Start an einer der beiden Staffeln gilt sie nicht als früher.
 */
export function fruehereStaffelMitDeutsch(t: Pick<Title, 'id' | 'franchiseId' | 'jpStart' | 'jpYear'>, alle: readonly Title[]): boolean {
  if (t.franchiseId === undefined) return false
  return alle.some((u) => u.id !== t.id && u.franchiseId === t.franchiseId && begannVor(u, t) && hatDeutsch(u))
}

/**
 * **Katalogtitel mit angekündigtem Start oder angekündigter Synchro ohne Tag** (Beerus, Sekiro: nur in `ohne-synchro.json`).
 * Die Meldung braucht Name, Cover und Kennung; Cover und Anbieter-Liste werden hier nachgerüstet. Gelesen wird
 * die Datei, die der Bau kurz vorher geschrieben hat.
 */
export function omuTitelAusKatalog(out: string): Title[] {
  return readJson<Title[]>(`${out}/ohne-synchro.json`, [])
    .filter((t) => t.ankuendigung ?? t.synchroAnkuendigung)
    .map((t) => ({
      ...t,
      streams: t.streams ?? [],
      slug: t.slug ?? `${slugify(t.titleEn ?? t.titleRomaji ?? String(t.id))}-${t.id}`,
      coverImage: t.coverImage && !t.coverImage.startsWith('http') ? ANILIST_COVER_BASIS + t.coverImage : t.coverImage,
    }))
}

/** Meldungen „Start mit Untertiteln, keine Synchro angekündigt“ erreichen keinen Besucher; ein Eintrag ohne Meldung fällt weg (`shared/nur-deutsch.ts`). */
export function ohneUntertitelMeldungen(eintraege: NewsEintrag[]): NewsEintrag[] {
  return eintraege
    .map((e) => ({ ...e, meldungen: e.meldungen.filter((m) => m.omu !== 'synchro-offen') }))
    .filter((e) => e.meldungen.length > 0)
}
