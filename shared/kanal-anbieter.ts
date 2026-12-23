import type { PlatformId, StreamLink } from './types.ts'

/* Als Erweiterung hier statt in `types.ts`, die an der Dateigrenze steht (wie `im-angebot.ts`). */
declare module './types.ts' {
  interface StreamLink {
    /** Die jüngste Prüfung dieser Prime-Seite nennt „Prime“ unter den Abos (`bau/13-1-prime-kanal-abos.ts`); fehlt das Feld, ist es nicht belegt. */
    imPrimeAbo?: true
  }
}

/**
 * **Kanal → Anbieter: Prime-Video-Kanäle, deren Bestand der Anbieter selbst führt** (11.10.2026,
 * Daniel: „die echte Webseite führt den Prime-Kanal“). Schlüssel ist `kanal` klein geschrieben.
 * Beleg je Eintrag: der Kanalname in Amazons Meldung und die Anbieter-Domain des eigenen Weges
 * (crunchyroll.com, animationdigitalnetwork.com); `PLATFORM_LABEL['primevideo-channel-…']` in
 * `shared/mappings-anbieter.ts` führt dieselben Kanäle. Aniverse und RTL+ fehlen hier, weil im Bestand (11.10.2026) kein eigener
 * Weg da war, aus dem ein Ja käme — nicht, weil ihnen eine Webseite fehlt: RTL+ hat eine (plus.rtl.de); Aniverse hat keine
 * (`OHNE_EIGENE_SEITE`). Neuer Kanal erst mit eigenem Weg des Anbieters und Domain-Beleg.
 */
const KANAL_ANBIETER: Record<string, PlatformId> = {
  crunchyroll: 'crunchyroll',
  adn: 'adn',
}

/** Die Plattform, deren Bestand der Prime-Kanal führt; ohne Eintrag (Aniverse, RTL+ …) `undefined`. */
export const anbieterDesKanals = (kanal: string | undefined): PlatformId | undefined => {
  const schluessel = (kanal ?? '').toLowerCase()
  return Object.hasOwn(KANAL_ANBIETER, schluessel) ? KANAL_ANBIETER[schluessel] : undefined // nur eigene Einträge: „constructor“, „__proto__“ … sind kein Kanal
}

/** Der Anbieter-Weg desselben Titels (Crunchyroll, ADN), dessen belegtes Ja einen Prime-Kanal-Weg trägt; `entferntAm` markiert einen Weg, der nur noch als Vermerk steht. */
export function anbieterWegMitJa(s: Pick<StreamLink, 'platform' | 'kanal'>, streams: StreamLink[]): StreamLink | undefined {
  const plattform = s.platform === 'primevideo' ? anbieterDesKanals(s.kanal) : undefined
  return plattform ? streams.find((q) => q.platform === plattform && q.dub === true && !q.entferntAm) : undefined // dub-lesart: irgendwie – jeder Weg mit Ja zählt (Menge/Weiche), auch ein abgeleiteter
}

/**
 * Belegt der Anbieter-Weg desselben Titels sein Ja selbst (weder abgeleitet noch nur JustWatch-Hinweis)? Dann gilt der Prime-Kanal als so deutsch
 * wie der Anbieter: Annahme nach Daniels Regel (Anbieter belegt → Prime-Kanal desselben Anbieters, 13.10./27.11.2026), kein eigener Beleg der
 * Kanal-Tonspur. Ein JustWatch-Nein an der Kanal-Seite schlägt sie schon im Bau (`kanalErbtVomAnbieter`: kein Erbe, kein „Deutsch“).
 */
export function anbieterBelegtKanal(s: Partial<Pick<StreamLink, 'platform' | 'kanal'>>, streams: StreamLink[]): boolean {
  const plattform = s.platform === 'primevideo' ? anbieterDesKanals(s.kanal) : undefined
  return plattform !== undefined && streams.some((q) => q.platform === plattform && q.dub === true && !q.dubAbgeleitet && !q.dubHintOnly && !q.entferntAm)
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
