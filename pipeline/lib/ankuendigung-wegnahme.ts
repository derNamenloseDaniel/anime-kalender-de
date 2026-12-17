import type { Title } from '../../shared/types.ts'
import { frischAngekuendigt } from '../bau/ohne-beleg.ts'

/**
 * **Eine frische Synchro-Ankündigung darf keinen gebauten Titel aus `titles.json` nehmen** (N-431 und N-451, 17.12.2026: sechs Einträge
 * `synchro: angekuendigt` ließen sechs Titel verschwinden, keine Prüfung wurde rot, aufgefallen ist es erst im Bau-Vergleich). Der Weg:
 * Der Eintrag macht den Sammelartikel-Termin zum bloßen Start (`sammelTagIstNurStart`, `lib/meldungen.ts`), der Titel verliert sein
 * letztes Release, und `verschiebeHinterToggle` (`bau/hinter-toggle.ts`) schiebt ihn wegen des künftigen japanischen Starts hinter den Toggle;
 * der Verlust-Riegel zählte Verschobene bisher nie als Verlust.
 *
 * Gemeldet wird jeder Titel, der (1) im bisherigen `titles.json` stand, (2) jetzt fehlt, (3) einen frischen Eintrag mit `angekuendigt`
 * in `data/ankuendigungen.yaml` trägt und (4) nicht gewollt fehlt: `ausgenommen` sind die Mengen, die der Riegel selbst als gewollt fehlend zählt
 * (zurückgestellte Titel der Quarantäne, umgezogene und aufgegangene Kennungen); sie nimmt nicht der Eintrag weg. Ein Feld, das das Entfernen begründet, gibt es nicht: der Fund bleibt eine Meldung, der Eintrag geht zurück.
 * Rückgabe: je Titel eine Zeile für `brichAbBeiWiderspruch`, nach Kennung geordnet.
 */
export function ankuendigungNimmtTitelWeg(
  vorher: readonly number[],
  jetzt: ReadonlySet<number>,
  verschoben: readonly Title[],
  ankuendigungen: ReadonlyMap<number, NonNullable<Title['ankuendigung']>>,
  heuteIso: string,
  ausgenommen: ReadonlySet<number>,
): string[] {
  const vorherSet = new Set(vorher)
  const hinten = new Map(verschoben.map((t) => [t.id, t]))
  return [...ankuendigungen]
    .filter(([id, a]) => vorherSet.has(id) && !jetzt.has(id) && !ausgenommen.has(id) && frischAngekuendigt({ ankuendigung: a } as Title, heuteIso))
    .sort(([a], [b]) => a - b)
    .map(([id]) => {
      const t = hinten.get(id)
      const name = t ? (t.titleEn ?? t.titleRomaji ?? '') : ''
      const wo = t ? 'hinter dem Toggle „ohne deutsche Synchro“' : 'nirgends mehr'
      return `Ankündigung ${id}${name ? ` „${name}“` : ''}: stand in titles.json und fehlt jetzt (${wo}); data/ankuendigungen.yaml nennt die Synchro „angekuendigt“, der Eintrag nimmt den Titel weg (Eintrag zurücknehmen)`
    })
}
