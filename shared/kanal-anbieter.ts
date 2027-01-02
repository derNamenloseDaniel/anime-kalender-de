import type { PlatformId, StreamLink } from './types.ts'
import { anbieterDesKanals } from './kanal-tabelle.ts'

export { anbieterDesKanals }

/* Als Erweiterung hier statt in `types.ts`, die an der Dateigrenze steht (wie `im-angebot.ts`). */
declare module './types.ts' {
  interface StreamLink {
    /** Die jüngste Prüfung dieser Prime-Seite nennt „Prime“ unter den Abos (`bau/13-1-prime-kanal-abos.ts`); fehlt das Feld, ist es nicht belegt. */
    imPrimeAbo?: true
  }
}

export type KanalWeg = { platform?: string } & Partial<Pick<StreamLink, 'kanal' | 'kanaele' | 'imPrimeAbo'>>

/**
 * Die Anbieter hinter den Kanälen eines Prime-Wegs, in der Reihenfolge des Wegs. Eine Seite mit mehreren Kanälen („RTL+, Crunchyroll“: Spy × Family)
 * nennt sie in `kanaele`; jeder davon ist ein eigener Zugang zur selben Seite. Führt die Seite auch Prime selbst (`imPrimeAbo`), steht der Weg für Prime,
 * und ein Kanal sagt nichts über ihn.
 */
export function anbieterDerKanaele(s: KanalWeg): PlatformId[] {
  if (s.platform !== 'primevideo') return []
  const namen = s.kanal ? [s.kanal] : s.imPrimeAbo ? [] : (s.kanaele ?? [])
  return namen.flatMap((k) => anbieterDesKanals(k) ?? [])
}

/** Der Anbieter-Weg desselben Titels (Crunchyroll, ADN, RTL+), dessen belegtes Ja einen Prime-Kanal-Weg trägt; `entferntAm` markiert einen Weg, der nur noch als Vermerk steht. */
export function anbieterWegMitJa(s: KanalWeg, streams: StreamLink[]): StreamLink | undefined {
  const plattformen = anbieterDerKanaele(s)
  return streams.find((q) => plattformen.includes(q.platform) && q.dub === true && !q.entferntAm) // dub-lesart: irgendwie – jeder Weg mit Ja zählt (Menge/Weiche), auch ein abgeleiteter
}

/**
 * Belegt der Anbieter-Weg desselben Titels sein Ja selbst (weder abgeleitet noch nur JustWatch-Hinweis)? Dann gilt der Prime-Kanal als so deutsch
 * wie der Anbieter: Annahme nach Daniels Regel (Anbieter belegt → Prime-Kanal desselben Anbieters, 13.10./27.11.2026), kein eigener Beleg der
 * Kanal-Tonspur. Ein JustWatch-Nein an der Kanal-Seite schlägt sie schon im Bau (`kanalErbtVomAnbieter`: kein Erbe, kein „Deutsch“).
 */
export function anbieterBelegtKanal(s: KanalWeg, streams: StreamLink[]): boolean {
  const plattformen = anbieterDerKanaele(s)
  return streams.some((q) => plattformen.includes(q.platform) && q.dub === true && !q.dubAbgeleitet && !q.dubHintOnly && !q.entferntAm)
}

/**
 * Die Wege, deren Ja der Bau vom Anbieter übernommen hat (`kanalErbtVomAnbieter`). Nur im Prozess des Baus, nie in den Dateien: Die Nachrichten
 * kennen so ein geerbtes Ja und melden es nicht als weiteren Anbieter (der Titel läuft dort seit Langem), ohne dass ein Feld in `titles.json` steht.
 */
export const geerbteWege = new WeakSet<StreamLink>()

/**
 * **Anbieter, die es nur als Prime-Kanal gibt, ohne eigene Webseite** (Daniel, 20.12.2026: „mir ist nur aniverse bekannt was bei prime ohne
 * webseite existiert“). Ihr Weg bekommt keine eigene Pille; der Bau macht ihn zum Kanal der Prime-Pille (`bau/aniverse-wird-kanal.ts`).
 * Feste Liste, nur mit Beleg erweitern; Anbieter mit eigener Seite (Crunchyroll, ADN, RTL+, Joyn …) gehören nie hierher.
 */
const OHNE_EIGENE_SEITE: ReadonlySet<PlatformId> = new Set<PlatformId>(['aniverse'])

/** Gibt es den Anbieter nur als Prime-Kanal, ohne eigene Webseite? */
export const hatKeineEigeneSeite = (plattform: PlatformId): boolean => OHNE_EIGENE_SEITE.has(plattform)
