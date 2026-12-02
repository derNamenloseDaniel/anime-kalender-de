/**
 * **„Deutsche Synchro angekündigt“ ohne Tag als Meldung** (02.12.2026, Petals of Reincarnation: KSM nannte am 02.08.2026 Synchro und „2027“).
 * Eine Meldung am Tag der Quelle (`stand`), ohne `datum`: der Zeitraum steht wörtlich im Satz, ein Termin entsteht nicht.
 * Quelle der Aussagen: `data/synchro-ankuendigungen.yaml` (`synchro-ankuendigungen.ts`).
 */
import type { NewsMeldung, Title } from '../../shared/types.ts'
import { hostVon } from '../../shared/quelle.ts'
import { synchroAnkuendigungenLaden, type SynchroEintrag } from './synchro-ankuendigungen.ts'

let geladen: SynchroEintrag[] | undefined

export function synchroOhneTagMeldungen(
  titles: Iterable<Title>,
  eintraege: SynchroEintrag[] = (geladen ??= synchroAnkuendigungenLaden(process.cwd()).eintraege),
): (NewsMeldung & { schluessel: string; fallback: string; titel: Title })[] {
  const nachId = new Map<number, Title>()
  for (const t of titles) nachId.set(t.id, t)
  return eintraege.flatMap((e) => {
    const t = nachId.get(e.anilistId)
    if (!t) return []
    return [
      {
        schluessel: `synchro-ohne-tag:${e.anilistId}:${e.quelle}`,
        fallback: e.stand,
        art: 'angekuendigt' as const,
        titel: t,
        anbieter: e.anbieter,
        ...(e.ausgabe ? { ausgabe: e.ausgabe } : {}),
        ...(e.zeitraum ? { zeitraum: e.zeitraum } : {}),
        quelle: e.quelle,
        belege: [{ url: e.quelle, name: hostVon(e.quelle) }],
        omu: 'synchro-angekuendigt' as const,
      },
    ]
  })
}
