import type { PlatformId } from './types.ts'

/* Eigene Datei: Der Kalender braucht beim Start nur diese Tabelle, die Regeln in `kanal-anbieter.ts` erst die Titelansicht. */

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
