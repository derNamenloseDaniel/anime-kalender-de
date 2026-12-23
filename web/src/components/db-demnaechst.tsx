import type { ReactNode } from 'react'
import { useLang, type TranslationKey } from '../lib/i18n.tsx'
import { BEREICHE, type Bereich } from '../lib/db-demnaechst.ts'
import type { ListenEintrag, ListenZahlen } from '../lib/db-liste.ts'

const BEREICH_TEXT: Record<Bereich, TranslationKey> = {
  stream: 'db.bereichStream',
  kino: 'db.bereichKino',
  disc: 'db.bereichDisc',
  tv: 'db.bereichTv',
  offen: 'db.bereichOffen',
  angekuendigt: 'db.bereichOhneTermin',
}

/** Spalten, die ein Bereich belegt: kurze teilen sich eine Reihe, volle nehmen die ganze Breite (Raster: 2, sm 3, lg 5, xl 6 Spalten). */
export function spanne(anzahl: number): string {
  if (anzahl === 1) return 'col-span-1'
  if (anzahl === 2) return 'col-span-2'
  if (anzahl === 3) return 'col-span-2 sm:col-span-3'
  if (anzahl === 4) return 'col-span-2 sm:col-span-3 lg:col-span-4'
  if (anzahl === 5) return 'col-span-2 sm:col-span-3 lg:col-span-5'
  return 'col-span-full'
}

/**
 * „Demnächst“ in Bereichen (Variante B, Issue 7902): je Bereich eine Überschrift und eine Liste. `eintraege` ist, was die Seite davon zeigt,
 * `zahlen` zählt die ganze Liste: so bleibt die Breite gleich, wenn der Rest nachkommt. `dense` rückt eine einzelne Kachel neben den nächsten
 * kurzen Bereich; die Lesereihenfolge bleibt die feste.
 */
export function DemnaechstBereiche({ eintraege, zahlen, karte }: { eintraege: ListenEintrag[]; zahlen: ListenZahlen; karte: (e: ListenEintrag, n: number) => ReactNode }) {
  const { t } = useLang()
  return (
    <div className="col-span-full grid grid-flow-row-dense grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
      {BEREICHE.map((bereich) => {
        const eigene = eintraege.flatMap((e, n) => (e.bereich === bereich ? [{ e, n }] : []))
        if (!eigene.length) return null
        const zahl = zahlen[bereich] ?? eigene.length
        return (
          <section key={bereich} data-bereich={bereich} className={`grid grid-cols-subgrid grid-rows-[auto_1fr] gap-y-2 ${spanne(zahl)}`}>
            <h3 className="col-span-full border-t border-ak-linie pt-1.5 text-[13px] font-semibold text-ak-text">
              {t(BEREICH_TEXT[bereich])} <span className="font-normal text-ak-leise">· {zahl.toLocaleString('de-DE')}</span>
            </h3>
            <ul className="col-span-full grid grid-cols-subgrid gap-y-3">
              {eigene.map(({ e, n }) => (
                <li key={e.main.id} className="grid min-w-0">
                  {karte(e, n)}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
