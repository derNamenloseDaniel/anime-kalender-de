import { log, readJson, writeJson } from '../lib/util.ts'
import type { Release, Title } from '../../shared/types.ts'
import { istSerie, saisonVon, saisonZeitraum, versetzt, type SaisonTag } from '../../shared/saison.ts'
import { todayIso } from '../../shared/time.ts'
import { spaetesterTag } from '../lib/start-tag.ts'
import { OUT, mitAnkuendigung } from './grundlagen.ts'
import { katalogAusBestand, releasesNachTitel } from './saison-deutsch.ts'

/** Was beide Saison-Dateien brauchen; `ohneSynchro` und `kern` sind die gebauten Dateien, `heute` der Bautag. */
export interface SaisonEingabe {
  titles: Iterable<Title>
  releases: Release[]
  ohneSynchro: Title[]
  kern: ReadonlySet<number>
  heute: string
}

/** Die Eingabe des echten Baus: `ohne-synchro.json` und `titles-core.json` stehen schon. */
export function schreibeSaisonDatei(titles: Map<number, Title>, releases: Release[]): void {
  const { saison, ausblick } = baueSaisonDateien({
    titles: titles.values(),
    releases,
    ohneSynchro: readJson<Title[]>(`${OUT}/ohne-synchro.json`, []),
    kern: new Set(readJson<{ id: number }[]>(`${OUT}/titles-core.json`, []).map((t) => t.id)),
    heute: todayIso(),
  })
  writeJson(`${OUT}/saison.json`, saison)
  writeJson(`${OUT}/saison-ausblick.json`, ausblick)
  log(`saison.json: ${Object.keys(saison.jp).length} Serien mit Japan-Start, ${saison.katalog.length} Titel außerhalb des Kerns`)
  log(`saison-ausblick.json: ${ausblick.katalog.length} Serien nach der laufenden Saison (${ausblick.katalog.filter((k) => !k.jpStart).length} ohne Datum)`)
}

/** Beide Dateien aus einem Bestand, ohne Platte und ohne Uhr: Prüfungen stellen `heute` selbst (Jahreswechsel). */
export function baueSaisonDateien(e: SaisonEingabe) {
  const alle = [...e.titles]
  const heute = saisonVon(e.heute)
  const saison = saisonDatei({ ...e, titles: alle }, heute)
  const ausblick = ausblickDatei(e.ohneSynchro, heute, new Set(saison.katalog.map((k) => k.id)), alle.filter((t) => !e.kern.has(t.id)))
  return { saison, ausblick }
}

/**
 * **`saison.json` für den Saison-Überblick** (Daniel, 07.10.2026): der japanische Starttag der Serien im Fenster „letzte bis nächste Saison" (`jp`, nur Hauptbestand —
 * ausgeliefert wird er sonst nicht) und die angekündigten Serien der nächsten Saison, die hinter dem Schalter liegen (`katalog`, ohne Deutsch). Die Ansicht
 * lädt die Datei erst beim Öffnen; sie ist wenige Kilobyte groß, die große Katalogdatei bleibt zu.
 */
function saisonDatei({ titles, releases, ohneSynchro, kern }: SaisonEingabe & { titles: Title[] }, heute: SaisonTag) {
  const [von] = saisonZeitraum(versetzt(heute, -1))
  const [naechsteVon, bis] = saisonZeitraum(versetzt(heute, 1))
  const imFenster = titles.filter((t) => istSerie(t.format) && t.jpStartTag && t.jpStartTag >= von && t.jpStartTag <= bis)
  const jp: Record<string, string> = {}
  for (const t of imFenster) jp[String(t.id)] = t.jpStartTag!
  const katalog = ohneSynchro
    .filter((t) => istSerie(t.format) && t.jpStart && /^\d{4}-\d{2}-\d{2}$/.test(t.jpStart) && t.jpStart >= naechsteVon && t.jpStart <= bis)
    .map((t) => ({ id: t.id, titleRomaji: t.titleRomaji, titleEn: t.titleEn, titleDe: t.titleDe, coverImage: t.coverImage, episodes: t.episodes, jpStart: t.jpStart! }))
  /* Serien des Fensters, die nicht im Kern-Datensatz stehen (Ankündigung ohne Termin): ohne sie fehlt etwa eine laufende Staffel 2 in der Liste ihrer Saison. */
  const nachTitel = releasesNachTitel(releases)
  const ausBestand = imFenster.filter((t) => !kern.has(t.id)).map((t) => katalogAusBestand(t, nachTitel.get(t.id)))
  return { jp, katalog: [...ausBestand, ...katalog] }
}

/**
 * **`saison-ausblick.json`** (Daniel, 09.10.2026): alle Serien ohne Synchro, die nach der laufenden Saison starten — mit Japan-Start so genau, wie AniList ihn kennt
 * (`JJJJ-MM-TT`, `JJJJ-MM`, `JJJJ`), und die ohne jedes Datum. Liegt neben `saison.json`, damit nur der Reiter „Ausblick" die rund 70 KB lädt. Titel, die schon in
 * `saison.json` stehen (Tag in der nächsten Saison), fehlen hier. Dazu die Serien des Hauptbestands, die nicht im Kern stehen (kein Release; „Im Angebot seit“-Titel stehen seit 13.10.2026 darin, `13-7-angebot-termine.ts`), mit Jahr und Saison:
 * die Seite rechnet nur auf dem Kern, ohne sie fiele etwa „Devil May Cry: Staffel 2“ (Jahr 2026, keine Saison) aus dem Ausblick.
 */
function ausblickDatei(ohneSynchro: Title[], heute: SaisonTag, schonDrin: Set<number>, ausserKern: Title[]) {
  const [, ende] = saisonZeitraum(heute)
  const katalog = ohneSynchro
    .filter((t) => istSerie(t.format) && !schonDrin.has(t.id))
    .filter((t) => (t.jpStart ? /^\d{4}(-\d{2}(-\d{2})?)?$/.test(t.jpStart) && spaetesterTag(t.jpStart) > ende : t.jpStatus === 'NOT_YET_RELEASED'))
    .map((t) => ({ id: t.id, titleRomaji: t.titleRomaji, titleEn: t.titleEn, titleDe: t.titleDe, coverImage: t.jpStart ? t.coverImage : undefined, episodes: t.episodes, jpStart: t.jpStart }))
  const ausBestand = ausserKern
    .filter((t) => istSerie(t.format) && !schonDrin.has(t.id) && t.jpYear && (t.jpSeason ? saisonZeitraum({ jahr: t.jpYear, saison: t.jpSeason as SaisonTag['saison'] })[0] > ende : t.jpYear >= heute.jahr))
    .map((t) => ({ id: t.id, titleRomaji: t.titleRomaji, titleEn: t.titleEn, titleDe: t.titleDe, coverImage: t.coverImage, episodes: t.episodes, jpStart: t.jpStartTag, jpSeason: t.jpSeason, jpYear: t.jpYear, ...(mitAnkuendigung(t).ankuendigung?.synchro === 'angekuendigt' ? { angekuendigt: true } : {}) }))
  return { katalog: [...ausBestand, ...katalog] }
}
