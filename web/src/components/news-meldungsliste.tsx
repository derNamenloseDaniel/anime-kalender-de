/** Die aufgeklappten Meldungen eines News-Eintrags, je Meldung eine Zeile mit Quelle und Verlauf. */
import type { NewsEintrag, NewsMeldung } from '@shared/types.ts'
import { istLink, hostVon } from '@shared/quelle.ts'
import { QuellenKnopf } from './beleg-dialog.tsx'
import type { Stand, Verlaeufe } from '../lib/news-verlauf.ts'
import { NEWS_FARBE } from './news-farben.ts'
import { artLabel, newsSatz } from '../lib/news-text.ts'
import { AbgeloestHinweis } from './news-abgeloest.tsx'
import { NachtragText } from './news-nachtrag.tsx'
import { Klapptext } from './klapptext.tsx'
import { VerlaufZeilen } from './news-verlauf.tsx'

export interface NewsMeldungsListeProps {
  e: NewsEintrag
  sortiert: NewsMeldung[]
  oeffne: (titelId: number) => void
  verlaeufe: Verlaeufe
}

export function NewsMeldungsListe({ e, sortiert, oeffne, verlaeufe }: NewsMeldungsListeProps) {
  return (
    <ul className="mb-1.5 ml-10 space-y-0.5 border-l border-ak-linie pl-3">
      {sortiert.map((m, i) => (
        <MeldungZeile
          key={`${m.art}-${m.datum ?? ''}-${m.von ?? ''}-${i}`}
          m={m}
          reihe={e.titel}
          am={e.am}
          oeffne={() => oeffne(m.teilId ?? e.titelId)}
          staende={verlaeufe.vorgaenger.get(m)}
        />
      ))}
    </ul>
  )
}

/**
 * **Eine Meldungszeile** — Art-Pille, Teil-Nennung, Satz und Quelle (29.09.2026 herausgelöst: Die
 * Quellenangabe ließ die Listenfunktion über die Längengrenze wachsen).
 *
 * Die Quelle steht **neben** dem Knopf, nicht darin: Der Knopf öffnet das Detail-Panel, ein Link in
 * ihm wäre ungültiges HTML und ein zweites Ziel im selben Klick.
 */
function MeldungZeile({
  m,
  reihe,
  am,
  oeffne,
  staende,
}: {
  m: NewsMeldung
  reihe: string
  /** Tag des Eintrags — der Satz nennt damit das ältere Quelldatum. */
  am: string
  oeffne: () => void
  staende?: Stand[]
}) {
  return (
    <li>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={oeffne}
          className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 rounded py-1 pr-1 text-left hover:bg-ak-flaeche-2"
        >
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] ${NEWS_FARBE[m.art]}`}>
            {artLabel(m)}
          </span>
          {m.teil && m.teil !== reihe && (
            <span className="min-w-0 shrink truncate rounded border border-ak-rand px-1 py-px text-[11px] font-medium text-ak-leise">
              {m.teil}
            </span>
          )}
          <span
            className={`min-w-0 flex-1 basis-40 text-xs ${
              m.ersetzt || m.zurueckgezogen
                ? 'text-ak-sehr-leise line-through'
                : 'text-ak-leise'
            }`}
          >
            {newsSatz(m, am)}
          </span>
        </button>
        <AbgeloestHinweis m={m} />
        {/* Eine geschätzte Meldung zeigt keine Quelle — die Seite dahinter nennt den Termin nicht. */}
        {!m.geschaetzt && <QuelleKurz m={m} />}
      </div>
      {/* Der Vermerk erscheint **beim Aufklappen** unter der Meldung — in der Übersicht bleibt der
          Satz kurz. */}
      {m.hinweis && <p className="pb-1 pl-2 pr-2 text-[11px] text-ak-sehr-leise">{m.abschnitte?.length ? <NachtragText kurz={m.hinweis} abschnitte={m.abschnitte} /> : <Klapptext text={m.hinweis} />}</p>}
      {staende && <VerlaufZeilen staende={staende} />}
    </li>
  )
}

/**
 * Die Quellen in der einzeiligen Liste: ein Knopf, der das Beleg-Fenster mit allen Quellen öffnet (Hostnamen füllten die Zeile).
 */
function QuelleKurz({ m }: { m: NewsMeldung }) {
  const belege = m.belege?.length ? m.belege : istLink(m.quelle) ? [{ url: m.quelle, name: hostVon(m.quelle) }] : []
  if (!belege.length) return null
  return <QuellenKnopf belege={belege} />
}
