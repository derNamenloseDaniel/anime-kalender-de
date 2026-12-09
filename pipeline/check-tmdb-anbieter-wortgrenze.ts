/**
 * TMDB-/JustWatch-Anbietername → unsere Plattform (`providerToPlatform`, 09.12.2026): Die Zuordnung sah nur nach einem Teilwort
 * („includes('rtl')“, „includes('wow')“) und ordnete so fremde Anbieter einer Plattform zu. Sie gilt jetzt nur für ein ganzes Wort
 * (Buchstaben oder Ziffern davor oder dahinter sperren, wie bei `anbieterDerUeberschrift`); „WOW“ gilt nur als ganzer Name, weil
 * „WOW Presents Plus“ ein anderer Dienst ist. Dreimal im Code: `bau/titel-hilfen.ts` (der Bau), `lib/tmdb-titel-lookup.ts`
 * und `lib/tmdb.ts`; alle drei müssen dieselbe Antwort geben. Läuft in `check:logic`, kein Netz, kein Bestand.
 *
 * Die richtigen Namen und ihre Zuordnung stammen aus dem Bestand (`data/tmdb-titles.json`, `data/justwatch-audio.json`, Stand 09.12.2026)
 * und sind die Antwort des Codes vor der Änderung: nichts davon darf sich ändern.
 */
import type { PlatformId } from '../shared/types.ts'
import { providerToPlatform as ausBau } from './bau/titel-hilfen.ts'
import { providerToPlatform as ausLookup } from './lib/tmdb-titel-lookup.ts'
import { providerToPlatform as ausTmdb } from './lib/tmdb.ts'

let fehler = 0

const FAELLE: { rolle: string; name: string; soll: PlatformId | undefined }[] = [
  // Richtige Namen je Plattform (Bestand): bleiben gleich. Amazon-Kanäle sind bewusst Prime (Adresse führt zu amazon.de), außer Crunchyroll.
  { rolle: 'richtig', name: 'Netflix', soll: 'netflix' },
  { rolle: 'richtig', name: 'Netflix Standard with Ads', soll: 'netflix' },
  { rolle: 'richtig', name: 'Netflix Kids', soll: 'netflix' },
  { rolle: 'richtig', name: 'Crunchyroll', soll: 'crunchyroll' },
  { rolle: 'richtig', name: 'Crunchyroll Amazon Channel', soll: 'crunchyroll' },
  { rolle: 'richtig', name: 'Amazon Prime Video', soll: 'primevideo' },
  { rolle: 'richtig', name: 'Amazon Prime Video with Ads', soll: 'primevideo' },
  { rolle: 'richtig', name: 'Amazon Video', soll: 'primevideo' },
  { rolle: 'richtig', name: 'Aniverse Amazon Channel', soll: 'primevideo' },
  { rolle: 'richtig', name: 'RTL+ Max Amazon Channel', soll: 'primevideo' },
  { rolle: 'richtig', name: 'Disney Plus', soll: 'disneyplus' },
  { rolle: 'richtig', name: 'Disney+', soll: 'disneyplus' },
  { rolle: 'richtig', name: 'Animation Digital Network', soll: 'adn' },
  { rolle: 'richtig', name: 'ADN', soll: 'adn' },
  { rolle: 'richtig', name: 'WOW', soll: 'wow' },
  { rolle: 'richtig', name: 'Wow', soll: 'wow' },
  { rolle: 'richtig', name: 'Joyn', soll: 'joyn' },
  { rolle: 'richtig', name: 'Joyn Plus', soll: 'joyn' },
  { rolle: 'richtig', name: 'RTL+', soll: 'rtlplus' },
  { rolle: 'richtig', name: 'RTL Plus', soll: 'rtlplus' },
  { rolle: 'richtig', name: 'Aniverse', soll: 'aniverse' },
  { rolle: 'richtig', name: 'Prime Video', soll: 'primevideo' },
  { rolle: 'richtig', name: 'Amazon Prime Video Free with Ads', soll: 'primevideo' },
  { rolle: 'richtig', name: 'WOW ', soll: 'wow' },
  { rolle: 'richtig', name: 'ZDF Select Amazon Channel ', soll: 'primevideo' },
  // Falsche Treffer (Teilwort mitten in einem anderen Namen): keine Plattform.
  { rolle: 'falsch', name: 'WOW Presents Plus', soll: undefined },
  { rolle: 'falsch', name: 'Wowow Kino', soll: undefined },
  { rolle: 'falsch', name: 'Artlife Kino', soll: undefined },
  { rolle: 'falsch', name: 'Kartlight TV', soll: undefined },
  { rolle: 'falsch', name: 'RTL2 Pop', soll: undefined },
  { rolle: 'falsch', name: 'Madness TV', soll: undefined },
  { rolle: 'falsch', name: 'Radnor Play', soll: undefined },
  { rolle: 'falsch', name: 'Amazonas Play', soll: undefined },
  { rolle: 'falsch', name: 'Disneyland Play', soll: undefined },
  { rolle: 'falsch', name: 'Rejoyn TV', soll: undefined },
  { rolle: 'falsch', name: 'Joynt Kino', soll: undefined },
  { rolle: 'falsch', name: 'Unnetflix', soll: undefined },
  { rolle: 'falsch', name: 'Crunchyrolls', soll: undefined },
  { rolle: 'falsch', name: 'Daniverse', soll: undefined },
  { rolle: 'falsch', name: 'Aniverse2 TV', soll: undefined },
  { rolle: 'falsch', name: 'Imprime Videos', soll: undefined },
  { rolle: 'falsch', name: 'Reanimation Digital Network', soll: undefined },
  { rolle: 'falsch', name: 'Animation Digital Networks', soll: undefined },
  // Unbekannte Namen (Bestand): keine Plattform.
  { rolle: 'unbekannt', name: 'Apple TV Store', soll: undefined },
  { rolle: 'unbekannt', name: 'Sky Go', soll: undefined },
  { rolle: 'unbekannt', name: 'Videoload', soll: undefined },
  { rolle: 'unbekannt', name: 'Pluto TV', soll: undefined },
]

for (const [quelle, f] of [
  ['bau/titel-hilfen', ausBau],
  ['lib/tmdb-titel-lookup', ausLookup],
  ['lib/tmdb', ausTmdb],
] as const) {
  for (const fall of FAELLE) {
    const ist = f(fall.name)
    if (ist === fall.soll) continue
    fehler++
    console.error(`FEHLER: ${quelle} (${fall.rolle}) „${fall.name}“ → ${String(ist)}, erwartet ${String(fall.soll)}`)
  }
}

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log(`check-tmdb-anbieter-wortgrenze: ${FAELLE.length} Fälle × 3 Kopien ok`)
