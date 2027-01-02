/**
 * **Schon abgehakte Meldungen noch einmal lesen** (27.12.2026, Die Simpsons).
 *
 * Bei drei Disney+-Serien lagen die Staffeln beim Übernehmen übereinander (`cartoon-je-staffel.ts`); der Lauf hakte die Meldungen ab, und
 * der Briefkasten gibt sie nicht mehr heraus. `?alle=1` führt sie weiter, denselben Auszug liest der Bestandslauf ohnehin (`fetch-urteile.ts`,
 * `fetch-anbieter-roh.ts`). Hier kommen die Meldungen dieser Adressen einmal zu den offenen dazu, statt dass jemand 800 Folgen neu misst.
 *
 * Es endet von selbst: Sobald ein Beleg des Titels über `bis` hinausreicht, keine Folgenbereiche braucht oder seine Staffeln nennt
 * (`staffelnGemessen`), wird nichts mehr nachgelesen. Geschrieben oder abgehakt wird dafür nichts.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ladeYaml } from './lauf-speicher.ts'
import { log, ROOT, warn } from './util.ts'

export interface Nachlesefall {
  id: number
  url: string
  /** Bis zu dieser Folge reicht der falsche Beleg: die längste Staffel. */
  bis: number
}

export const NACHLESEN: readonly Nachlesefall[] = [
  { id: -456, url: 'https://www.disneyplus.com/browse/entity-cac75c8f-a9e2-4d95-ac73-1cf1cc7b9568', bis: 25 },
  { id: -615, url: 'https://www.disneyplus.com/browse/entity-85bf4cc1-cd8b-4469-ad87-7289217a0b74', bis: 20 },
  { id: -4429, url: 'https://www.disneyplus.com/browse/entity-9b99ec64-b8a9-4b08-8fa4-3614583c5706', bis: 39 },
]

interface Beleg {
  anilistId?: number
  platform?: string
  dubRanges?: { to: number }[]
  staffelnGemessen?: number[]
}

/** Die Fälle, deren Beleg noch der falsche ist. Ohne Beleg gibt es nichts zu berichtigen. */
export function offeneNachlesefaelle(belege: readonly Beleg[], faelle: readonly Nachlesefall[] = NACHLESEN): Nachlesefall[] {
  return faelle.filter((f) => {
    const eigene = belege.filter((b) => b.anilistId === f.id && b.platform === 'disneyplus')
    return eigene.length > 0 && eigene.every((b) => !b.staffelnGemessen?.length && Boolean(b.dubRanges?.length) && b.dubRanges!.every((r) => r.to <= f.bis))
  })
}

function ladeBelege(wurzel: string): Beleg[] {
  const datei = resolve(wurzel, 'data/dub-confirmed.yaml')
  const roh = existsSync(datei) ? ladeYaml(readFileSync(datei, 'utf8')) : null
  return Array.isArray(roh) ? (roh as Beleg[]) : []
}

interface Meldung {
  id: number
  url: string
  nachgelesen?: true
}

interface Seite {
  pruefungen: Meldung[]
  weiter?: number | null
}

/** Alle Meldungen des Briefkastens zu `urls`, seitenweise; `null` bei einer Störung. */
async function leseAlle(adresse: string, token: string, urls: Pick<ReadonlySet<string>, 'has'>): Promise<Meldung[] | null> {
  const aus: Meldung[] = []
  let nach: number | null = 0
  while (nach !== null) {
    const r: Response = await fetch(`${adresse}?alle=1&nach=${nach}`, { headers: { Authorization: `Bearer ${token}` } })
    if (!r.ok) return null
    const { pruefungen, weiter } = (await r.json()) as Seite
    aus.push(...pruefungen.filter((m) => urls.has(m.url)))
    /* Nur vorwärts: Eine Antwort, die auf der Stelle tritt, darf den Lauf nicht festhalten. */
    nach = weiter && weiter > nach ? weiter : null
  }
  return aus
}

/** Die offenen Meldungen, ergänzt um die nachgelesenen (`nachgelesen: true`); bei einer Störung bleibt es bei den offenen. */
export async function mitNachgelesenen<T extends Meldung>(offene: T[], adresse: string, token: string, wurzel = ROOT): Promise<T[]> {
  const faelle = offeneNachlesefaelle(ladeBelege(wurzel))
  if (!faelle.length) return offene
  const alle = await leseAlle(adresse, token, new Set(faelle.map((f) => f.url)))
  if (!alle) {
    warn(`Meldungen nachlesen: Briefkasten antwortet nicht — ${faelle.map((f) => f.id).join(', ')} bleiben für den nächsten Lauf`)
    return offene
  }
  const da = new Set(offene.map((m) => m.id))
  const neu = alle.filter((m) => !da.has(m.id))
  const melde = neu.length ? log : warn
  melde(`Meldungen nachlesen: ${neu.length} schon abgehakte Meldungen zu ${faelle.map((f) => f.id).join(', ')} noch einmal gelesen`)
  return [...offene, ...neu.map((m) => ({ ...m, nachgelesen: true as const }) as T)]
}

/** Nachgelesene Meldungen sind längst abgehakt: ihre Kennungen gehen nicht noch einmal an den Worker. */
export function ohneNachgelesene(erledigt: Set<number>, meldungen: readonly Meldung[]): Set<number> {
  for (const m of meldungen) if (m.nachgelesen) erledigt.delete(m.id)
  return erledigt
}

type ArchivZeile = Meldung & { plattform: string }

/**
 * **Jede Meldung einer Adresse, auch die abgehakte** (`anbieterstaffeln-reihe.ts`): Die Staffelliste des Anbieters steht nur
 * über alle zusammen fest. Gelesen wird einmal je Lauf und erst bei Bedarf. Wie der offene Stapel liegt der Auszug für das
 * Eingrenzen daneben (`MELDUNGEN_SICHERN`/`MELDUNGEN_ANTWORT`, Endung `.alle`); Zurückgestelltes (`MELDUNGEN_OHNE`) zählt nicht.
 * `null`: Störung, dann wird nichts zugeordnet. Statt der Adresse geht eine Bedingung (Teile einer Serie auf eigenen Seiten, 02.01.2027).
 */
export function meldungsArchiv(adresse: string, token: string): (plattform: string, welche: string | ((m: ArchivZeile) => boolean)) => Promise<ArchivZeile[] | null> {
  let stapel: Promise<ArchivZeile[] | null> | undefined
  const lies = async (): Promise<ArchivZeile[] | null> => {
    const nachspiel = process.env.MELDUNGEN_ANTWORT
    const sichern = process.env.MELDUNGEN_SICHERN
    const ohneDatei = process.env.MELDUNGEN_OHNE
    let alle: ArchivZeile[] | null
    if (nachspiel) alle = existsSync(`${nachspiel}.alle`) ? (JSON.parse(readFileSync(`${nachspiel}.alle`, 'utf8')) as ArchivZeile[]) : null
    else {
      const gelesen = (await leseAlle(adresse, token, { has: () => true })) as ArchivZeile[] | null
      alle = gelesen?.filter((m) => m.plattform === 'primevideo' || m.plattform === 'disneyplus') ?? null
      if (alle && sichern) writeFileSync(`${sichern}.alle`, JSON.stringify(alle))
    }
    if (!alle) warn('Meldungsarchiv nicht lesbar: Anbieterstaffeln bleiben für den nächsten Lauf offen')
    if (!alle || !ohneDatei) return alle
    const ohne = new Set(JSON.parse(readFileSync(ohneDatei, 'utf8')) as number[])
    return alle.filter((m) => !ohne.has(m.id))
  }
  return async (plattform, welche) => {
    stapel ??= lies()
    return (await stapel)?.filter((m) => m.plattform === plattform && (typeof welche === 'string' ? m.url === welche : welche(m))) ?? null
  }
}
