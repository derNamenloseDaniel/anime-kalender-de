import { log, readJson, writeJson } from '../lib/util.ts'
import type { Release, Title } from '../../shared/types.ts'
import { gleicheSaison, istSerie, saisonVon, saisonZeitraum, versetzt, type SaisonTag } from '../../shared/saison.ts'
import { todayIso } from '../../shared/time.ts'
import { spaetesterTag } from '../lib/start-tag.ts'
import { titelSynchroAngekuendigt } from '../../shared/ankuendigung.ts'
import { OUT } from './grundlagen.ts'
import { eintragAusBestand, releasesNachTitel, saisonEintrag } from './saison-deutsch.ts'
import { fortsetzungsName, stammNamen } from './saison-namen.ts'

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

/** Wie ein Titel des Hauptbestands und einer hinter dem Schalter zum Eintrag wird. */
interface Form {
  bestand: (t: Title) => ReturnType<typeof eintragAusBestand>
  ohneSynchro: (t: Title) => ReturnType<typeof saisonEintrag>
}

/** Beide Dateien aus einem Bestand, ohne Platte und ohne Uhr: Prüfungen stellen `heute` selbst (Jahreswechsel). */
export function baueSaisonDateien(e: SaisonEingabe) {
  const alle = [...e.titles]
  const heute = saisonVon(e.heute)
  const namen = stammNamen([...alle, ...e.ohneSynchro])
  const nachTitel = releasesNachTitel(e.releases)
  const form: Form = {
    bestand: (t) => eintragAusBestand(t, nachTitel.get(t.id), fortsetzungsName(t, namen)),
    ohneSynchro: (t) => saisonEintrag(t, t.jpStart, fortsetzungsName(t, namen)),
  }
  const saison = saisonDatei({ ...e, titles: alle }, heute, form)
  const ausblick = ausblickDatei(e.ohneSynchro, heute, new Set(saison.katalog.map((k) => k.id)), alle.filter((t) => !e.kern.has(t.id)), form)
  return { saison, ausblick }
}

/**
 * Steht eine Serie hinter dem Schalter in `saison.json`? Bis zum Ende ihrer Saison jede, deren Monat in Japan bekannt ist, danach noch eine Saison lang („Letzte“), wenn ihre
 * Synchro angekündigt ist. Bis 28.12.2026 zählte nur die nächste Saison: Am ersten Tag der neuen wären alle offenen Serien aus allen Reitern gefallen.
 */
function imKatalog(t: Title, heute: SaisonTag): boolean {
  if (!t.jpStart) return false
  /* Ein bloßes Jahr hat keine Saison und passt zu keiner. */
  const saison = saisonVon(t.jpStart)
  const erlaubt = [heute, versetzt(heute, 1), ...(titelSynchroAngekuendigt(t) ? [versetzt(heute, -1)] : [])]
  return erlaubt.some((s) => gleicheSaison(saison, s))
}

/**
 * **`saison.json` für den Saison-Überblick** (Daniel, 07.10.2026): der japanische Starttag der Serien im Fenster „letzte bis nächste Saison" (`jp`, nur Hauptbestand —
 * ausgeliefert wird er sonst nicht) und die Serien der laufenden und der nächsten Saison, die hinter dem Schalter liegen (`katalog`, ohne Deutsch; `imKatalog`). Die Ansicht
 * lädt die Datei erst beim Öffnen; sie ist wenige Kilobyte groß, die große Katalogdatei bleibt zu.
 */
function saisonDatei({ titles, ohneSynchro, kern }: SaisonEingabe & { titles: Title[] }, heute: SaisonTag, form: Form) {
  const [von] = saisonZeitraum(versetzt(heute, -1))
  const [, bis] = saisonZeitraum(versetzt(heute, 1))
  const imFenster = titles.filter((t) => istSerie(t.format) && t.jpStartTag && t.jpStartTag >= von && t.jpStartTag <= bis)
  const jp: Record<string, string> = {}
  /* Ohne Saison laut AniList entscheidet der Japan-Tag (`saisonDesTitels`), auch noch, wenn er vor dem Fenster liegt. */
  const nurTag = titles.filter((t) => istSerie(t.format) && !t.jpSeason && t.jpStartTag && t.jpStartTag < von && t.jpStartTag >= `${heute.jahr - 1}-01-01`)
  for (const t of [...imFenster, ...nurTag]) jp[String(t.id)] = t.jpStartTag!
  const katalog = ohneSynchro
    .filter((t) => istSerie(t.format) && imKatalog(t, heute))
    .map(form.ohneSynchro)
  /* Serien des Fensters, die nicht im Kern-Datensatz stehen (Ankündigung ohne Termin): ohne sie fehlt etwa eine laufende Staffel 2 in der Liste ihrer Saison. */
  const ausBestand = imFenster.filter((t) => !kern.has(t.id)).map(form.bestand)
  return { jp, katalog: [...ausBestand, ...katalog] }
}

/**
 * **`saison-ausblick.json`** (Daniel, 09.10.2026): alle Serien ohne Synchro, die nach der laufenden Saison starten — mit Japan-Start so genau, wie AniList ihn kennt
 * (`JJJJ-MM-TT`, `JJJJ-MM`, `JJJJ`), und die ohne jedes Datum. Liegt neben `saison.json`, damit nur der Reiter „Ausblick" die rund 70 KB lädt. Titel, die schon in
 * `saison.json` stehen (Tag oder Monat in der nächsten Saison), fehlen hier. Dazu die Serien des Hauptbestands, die nicht im Kern stehen (kein Release; „Im Angebot seit“-Titel stehen seit 13.10.2026 darin, `13-7-angebot-termine.ts`), mit Jahr und Saison:
 * die Seite rechnet nur auf dem Kern, ohne sie fiele etwa „Devil May Cry: Staffel 2“ (Jahr 2026, keine Saison) aus dem Ausblick.
 */
function ausblickDatei(ohneSynchro: Title[], heute: SaisonTag, schonDrin: Set<number>, ausserKern: Title[], form: Form) {
  const [, ende] = saisonZeitraum(heute)
  const katalog = ohneSynchro
    .filter((t) => istSerie(t.format) && !schonDrin.has(t.id))
    .filter((t) => (t.jpStart ? /^\d{4}(-\d{2}(-\d{2})?)?$/.test(t.jpStart) && spaetesterTag(t.jpStart) > ende : t.jpStatus === 'NOT_YET_RELEASED'))
    .map(form.ohneSynchro)
  const ausBestand = ausserKern
    .filter((t) => istSerie(t.format) && !schonDrin.has(t.id) && t.jpYear && (t.jpSeason ? saisonZeitraum({ jahr: t.jpYear, saison: t.jpSeason as SaisonTag['saison'] })[0] > ende : t.jpYear >= versetzt(heute, -1).jahr))
    .map(form.bestand)
  return { katalog: [...ausBestand, ...katalog] }
}
