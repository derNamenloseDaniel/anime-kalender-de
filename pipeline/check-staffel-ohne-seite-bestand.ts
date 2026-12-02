/**
 * Bestandsprüfer (24.11.2026, The Mighty Nein Staffel 2): Jede angekündigte weitere Staffel hat eine eigene Seite. Ein künftiges Release, dessen
 * erste Folge hinter der Folgenzahl seines Titels liegt, hängt sonst als bloßer Termin an der Seite der ersten Staffel (`staffelnOhneSeite`):
 * Seite, News-Meldung und Sprachhinweis stehen dann an der falschen Staffel.
 *
 * Grenze: Erkannt wird nur ein Release mit `schedule.firstEpisodeNumber` an einem Titel mit bekannter `episodes`-Zahl; eine weitere Staffel
 * ohne Folgennummer bleibt unsichtbar (24.11.2026: 0 Fälle).
 *
 * Ratsche: `BEKANNT` nennt die Fälle, die es noch gibt, mit Grund. Ein neuer Fall ist rot; ein Eintrag, der kein Fall mehr ist, ist ebenfalls
 * rot (er muss gestrichen werden, die Liste darf nur sinken).
 */
import { existsSync, readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import type { StaffelZeile } from '../shared/staffel-folge.ts'
import { todayIso } from '../shared/time.ts'
import { abweichungVonBekannt, bestandUrteil, ohneReiter, staffelnOhneSeite } from './lib/staffel-ohne-seite.ts'
import { melde } from './lib/quarantaene.ts'
import { ladeStaffelGrenzen } from './lib/pokemon-staffeln.ts'

/** Release-Slug → Grund. Leer seit 02.12.2026: Mighty Nein Staffel 2 hat ihren Reiter (`folgen-staffeln-aus-releases.ts`). */
const BEKANNT: ReadonlyMap<string, string> = new Map()

const lies = <T>(datei: string, schluessel: string): T[] => {
  const roh = JSON.parse(readFileSync(`public/data/${datei}`, 'utf8')) as T[] | Record<string, T[]>
  return Array.isArray(roh) ? roh : (roh[schluessel] ?? [])
}

/** Kennung → `s` der Detaildatei, für die Titel, die eine Datei mit Staffelgrenzen haben. */
const leseStaffelnJeTitel = (ids: number[]): Map<number, StaffelZeile[]> =>
  new Map(ids.flatMap((id) => {
    const datei = `public/data/folgen/${id}.json`
    const s = existsSync(datei) ? (JSON.parse(readFileSync(datei, 'utf8')) as { s?: StaffelZeile[] }).s : undefined
    return s?.length ? [[id, s] as const] : []
  }))

const titel = lies<Title>('titles-core.json', 'titles')
const releases = lies<Release>('releases.json', 'releases')
if (!titel.length || !releases.length) {
  console.error(`FEHLER: ${titel.length} Titel, ${releases.length} Releases gelesen`)
  process.exit(1)
}
const heute = todayIso()
const alle = staffelnOhneSeite(titel, releases, heute)
const staffelnJeTitel = leseStaffelnJeTitel([...new Set(alle.map((f) => f.titleId))])
const faelle = staffelnOhneSeite(titel, releases, heute, new Set([...ladeStaffelGrenzen().map((g) => g.anilistId), ...staffelnJeTitel.keys()]))
const { rot: urteilRot, meldungen } = bestandUrteil(faelle, BEKANNT)
for (const m of meldungen) console.error(m)
// Eigener Zähler (02.12.2026): auch ein Titel mit Staffelgrenzen braucht den Reiter der angekündigten Staffel in seiner Detaildatei.
const ohne = ohneReiter(alle, staffelnJeTitel)
for (const f of ohne) console.error(`FEHLER: ${f.titel} (${f.titleId}): Release ${f.slug} beginnt mit Folge ${f.ab}, aber die Detaildatei hat keinen Staffel-Reiter ab dieser Folge`)
const rot = urteilRot || ohne.length > 0
// Titelmarke: der Bestandsbau stellt nur die betroffenen Titel zurück statt den ganzen Bau zu sperren.
const { neu } = abweichungVonBekannt(faelle, BEKANNT)
for (const f of faelle.filter((f) => neu.includes(f.slug))) melde(f.titleId, 'staffel-ohne-seite', `Release ${f.slug} ohne eigene Staffel-Seite`)
if (rot) process.exit(1)
console.log(`check-staffel-ohne-seite-bestand: ok (${titel.length} Titel, ${releases.length} Releases, ${faelle.length} Staffeln ohne Seite, alle in BEKANNT; ${ohne.length} Releases ohne Staffel-Reiter)`)
