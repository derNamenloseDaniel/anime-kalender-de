import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ladeYaml } from './lauf-speicher.ts'
import { ROOT } from './util.ts'
import { neinWiedervorlage, type DeutscheQuelle, type NeinBeleg, type NeinFall } from '../../shared/nein-wiedervorlage.ts'
import type { Release } from '../../shared/types.ts'
import { ladeAnkuendigungsAnlaesse } from './nein-anlass-ankuendigung.ts'
import type { JwDateiAngebot } from './jw-eintrag.ts'

/** Ein vom Bau entfernter Verweis (`data/verweise-entfernt.json`), soweit die Wiedervorlage ihn liest. */
export interface EntfernterEintrag {
  titleId: number
  plattform: string
  url?: string
  entferntAm?: string | null
}

/** Je Titel und Anbieter die Adresse des zuletzt entfernten Verweises; die Adresse trägt, wohin die Erweiterung gehen soll. */
export function adresseJeWeg(entfernt: EntfernterEintrag[]): Map<string, string> {
  const jeWeg = new Map<string, string>()
  const alt = [...entfernt].sort((a, b) => String(a.entferntAm ?? '').localeCompare(String(b.entferntAm ?? '')))
  for (const e of alt) if (e.url) jeWeg.set(`${e.titleId}|${e.plattform}`, e.url)
  return jeWeg
}

/** Ein Eintrag aus `data/justwatch-audio.json` (JustWatch DE), soweit hier gelesen. */
type JustwatchBefund = { angebote?: Partial<Pick<JwDateiAngebot, 'anbieter'>>[] }

/** JustWatchs Anbietername je Plattform, deren Gebiets-Nein eine deutsche Quelle braucht (`istGebietsNein`). */
const JW_ANBIETER: Record<string, string> = { disneyplus: 'Disney Plus' }

/**
 * Deutsche Quelle für ein Gebiets-Nein: JustWatch DE führt den Titel beim Anbieter, gleich mit welchem Ton (13.12.2026).
 * Anbieter-News kennt der Bau nicht je Titel; sie bringen den Titel über einen Termin (Kachel) zurück.
 */
export function deutscheQuelleAusJustwatch(jw: Record<string, JustwatchBefund | undefined>): DeutscheQuelle {
  return (titleId, platform) => {
    const name = JW_ANBIETER[platform]
    return Boolean(name && (jw[String(titleId)]?.angebote ?? []).some((a) => a?.anbieter === name))
  }
}

function lies<T>(wurzel: string, pfad: string, leer: T, lader: (text: string) => T): T {
  const voll = resolve(wurzel, pfad)
  return existsSync(voll) ? lader(readFileSync(voll, 'utf8')) : leer
}

/**
 * Die Nein, die jetzt neu gemessen werden sollen, aus den Dateien unter `wurzel`: Handbelege, Termine, Ankündigungen und das Gedächtnis
 * der entfernten Verweise, dazu JustWatch DE als deutsche Quelle für Gebiets-Nein. Nennt der Beleg keine Adresse, trägt der entfernte Verweis die seine.
 */
export function ladeNeinFaelle(wurzel = ROOT, jetzt = new Date()): NeinFall[] {
  const belege = lies<NeinBeleg[]>(wurzel, 'data/dub-confirmed.yaml', [], (t) => (ladeYaml(t) as NeinBeleg[] | undefined) ?? [])
  const releases = lies<Release[]>(wurzel, 'public/data/releases.json', [], (t) => JSON.parse(t))
  const entfernt = lies<{ verweise?: EntfernterEintrag[] }>(wurzel, 'data/verweise-entfernt.json', {}, (t) => JSON.parse(t))
  const adressen = adresseJeWeg(entfernt.verweise ?? [])
  const jw = lies<Record<string, JustwatchBefund>>(wurzel, 'data/justwatch-audio.json', {}, (t) => JSON.parse(t))
  return neinWiedervorlage(belege, releases, jetzt, ladeAnkuendigungsAnlaesse(wurzel), deutscheQuelleAusJustwatch(jw)).map((f) => {
    const url = f.url ?? adressen.get(`${f.titleId}|${f.platform}`)
    return url ? { ...f, url } : f
  })
}
