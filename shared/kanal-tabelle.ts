import type { PlatformId } from './types.ts'

/* Eigene Datei: Der Kalender braucht beim Start nur diese Tabelle, die Regeln in `kanal-anbieter.ts` erst die Titelansicht. */

/**
 * **Kanal → Anbieter: Prime-Video-Kanäle, deren Bestand der Anbieter selbst führt** (11.10.2026,
 * Daniel: „die echte Webseite führt den Prime-Kanal“). Schlüssel ist `kanal` klein geschrieben.
 * Beleg je Eintrag: der Kanalname in Amazons Meldung und die Anbieter-Domain des eigenen Weges
 * (crunchyroll.com, animationdigitalnetwork.com); `PLATFORM_LABEL['primevideo-channel-…']` in
 * `shared/mappings-anbieter.ts` führt dieselben Kanäle. RTL+ (plus.rtl.de) seit 01.01.2027: An elf Filmen sagen RTL+ und die Prime-Seite
 * seines Kanals unabhängig dasselbe (`docs/wissen/datensatz/rtl-plus-kanal-bei-amazon-01-01-2027.md`). Aniverse fehlt: keine eigene Seite
 * (`OHNE_EIGENE_SEITE`). Neuer Kanal erst mit eigenem Weg des Anbieters, Domain-Beleg und so einer Messung.
 */
const KANAL_ANBIETER: Record<string, PlatformId> = {
  crunchyroll: 'crunchyroll',
  adn: 'adn',
  'rtl+': 'rtlplus',
}

/** Die Plattform, deren Bestand der Prime-Kanal führt; ohne Eintrag (Aniverse …) `undefined`. */
export const anbieterDesKanals = (kanal: string | undefined): PlatformId | undefined => {
  const schluessel = (kanal ?? '').toLowerCase()
  return Object.hasOwn(KANAL_ANBIETER, schluessel) ? KANAL_ANBIETER[schluessel] : undefined // nur eigene Einträge: „constructor“, „__proto__“ … sind kein Kanal
}
