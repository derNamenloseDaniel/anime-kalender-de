


import { isValidElement, useContext, type ReactNode } from 'react'
import type { Release } from '@shared/types.ts'
import { type Antwort } from './antwort-typ.ts'
import { type Gruppe } from './stream-pillen.ts'
import { BereichKasten } from './bereich-kopf.tsx'
import { alleDeutsch, jeAnbieterEine, teilsDeutsch } from './sammel-pille.tsx'
import { DeutschZeigen, KopfSagtOffen, PillenRaster } from './pille.tsx'

/**
 * Überschrift eines Bereichs. „Weitere Anbieter“ setzt voraus, dass darüber schon einer steht (Daniel, 27.12.2026, Ray Gunn: nur Netflix).
 * `kopfOffen` (`KopfSagtOffen`): Bei angekündigter Synchro nennt die Karte darüber den Anbieter, dort bleiben es „weitere“.
 */
export function bereichText(g: Exclude<Gruppe, 'frei'>, gruppen: (Gruppe | 'sonst')[], kopfOffen: boolean): string {
  return kopfOffen && gruppen.every((x) => x === 'offen') ? 'bereich.offenAllein' : `bereich.${g}`
}

export function KastenPillen({ pillen, mitBereichen, gruppeVon, kostenlosKopf, T }: {
  pillen: ReactNode[]
  mitBereichen: boolean
  gruppeVon: (p: ReactNode) => Gruppe | 'sonst'
  kostenlosKopf: string | undefined
  T: (k: string, v?: Record<string, string | number>) => string
}) {
  const kopfOffen = useContext(KopfSagtOffen)
  return (
    <PillenRaster.Provider value>
      {pillen.length > 0 && (
        <div className="mt-auto shrink-0 border-t border-ak-linie pt-2.5">
          {/*
            Die Pillen brechen um, der Kasten wächst mit: Ein Rollbereich im scrollenden Panel trifft man am Handy kaum, und eine halb
            verdeckte Pille sieht aus wie ein Fehler. Die Mindesthöhe verhindert Sprünge im Regelfall (`check:panel` misst sie).
          */}
          {/* `items-stretch`: Eine Pille ohne zweite Zeile wird so hoch wie ihre Nachbarn (Daniel, 19.09.2026, TOGGO neben RTL+). */}
          <div className="flex flex-col">
            {mitBereichen ? (
              <div className="flex w-full flex-col gap-1.5">
                {/* Jeder Bereich ein Kasten mit Reiter; „Kostenlos“ nur, wo es wirklich etwas umsonst gibt — sonst wäre er eine leere Behauptung. */}
                {(['frei', 'abo', 'kauf', 'tv', 'unbekannt', 'sonst', 'offen'] as const).map((g) => {
                  const teil = jeAnbieterEine(pillen.filter((p) => gruppeVon(p) === g), g)
                  if (!teil.length) return null
                  if (g === 'sonst') return <div key={g} data-bereich={g} className={PILLEN_RASTER}>{uebereinander(teil)}</div>
                  return (
                    <BereichKasten key={g} gruppe={g} text={g === 'frei' ? (kostenlosKopf ?? 'Kostenlos') : T(bereichText(g, pillen.map(gruppeVon), kopfOffen))} hinweis={alleDeutsch(teil) ? T(teil.length > 1 ? 'detail.alleDeutsch' : 'detail.einerDeutsch') : undefined}>
                      <div className={PILLEN_RASTER}><DeutschZeigen.Provider value={teilsDeutsch(teil)}>{uebereinander(teil)}</DeutschZeigen.Provider></div>
                    </BereichKasten>
                  )
                })}
              </div>
            ) : (
              <div className={PILLEN_RASTER}>{uebereinander(jeAnbieterEine(pillen, 'sonst'))}</div>
            )}
          </div>
        </div>
      )}
    </PillenRaster.Provider>
  )
}

export function KastenWegeHinweis({ pillen, wegeHinweis, antwort }: {
  pillen: ReactNode[]
  wegeHinweis: string | undefined
  antwort: Antwort
}) {
  return (
    <>
      {pillen.length === 0 && wegeHinweis && (
        <div className="mt-auto shrink-0 border-t border-ak-linie pt-2.5">
          {/* Beim Kinofilm ist der Satz ein Favoriten-Hinweis und trägt deren Gelb. */}
          <p
            className={[
              'flex min-h-[2.1rem] items-center text-t4',
              antwort.art === 'kino'
                ? 'text-ak-favorit-text'
                : 'text-ak-leise',
            ].join(' ')}
          >
            {wegeHinweis}
          </p>
        </div>
      )}
    </>
  )
}

export function KastenSchnitt({ schnitt }: {
  schnitt: { was: string[]; quellen: string[]; } | undefined
}) {
  return (
    <>
      {schnitt && (
        <details className="mt-1 text-t5 text-ak-warnung-text">
          <summary className="cursor-pointer select-none font-semibold hover:underline">Was geschnitten ist</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {schnitt.was.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p className="mt-1 text-ak-leise">
            Quellen:{' '}
            {schnitt.quellen.map((q, i) => (
              <span key={q}>
                {i > 0 && ' · '}
                <a href={q} target="_blank" rel="noopener noreferrer" className="underline hover:text-ak-text">
                  {new URL(q).hostname.replace(/^www\./, '')}
                </a>
              </span>
            ))}
          </p>
        </details>
      )}
    </>
  )
}

export function KastenFakten({ fakten, anteil }: {
  fakten: { wert: string; was: string; }[] | undefined
  anteil: number | undefined
}) {
  return (
    <>
      {fakten ? (
        /* `mb-1` hält die Beschriftungen von der Trennlinie darunter frei — bei
           „Venus Wars" lag „erschienen / Altersfreigabe / Studio" halb darauf. */
        <div className="mb-1 mt-2 flex gap-4">
          {fakten.map((f) => (
            <span key={f.was} className="flex flex-col ">
              <b className="text-t4 font-bold tabular-nums text-ak-text">
                {f.wert}
              </b>
              <span className="text-t5 text-ak-sehr-leise">{f.was}</span>
            </span>
          ))}
        </div>
      ) : anteil === undefined ? (
        /*
          **Kein Balken, wo es nichts zu messen gibt.**

          Bei „vollständig" war er immer voll, bei „keine Fassung" immer leer —
          in beiden Fällen sagte er dasselbe wie die Zeile darüber. Er bleibt,
          wo er einen echten Zwischenstand zeigt: bei einer laufenden Staffel.
        */
        null
      ) : (
        <div
          className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-ak-flaeche-3"
          aria-hidden="true"
        >
          <span
            className={anteil === 0 ? 'bg-ak-rand' : 'bg-ak-gut'}
            style={{ width: `${anteil === 0 ? 100 : (anteil ?? 100)}%` }}
          />
          {anteil !== undefined && anteil > 0 && anteil < 100 && (
            <span className="bg-ak-gut/25" style={{ width: `${100 - anteil}%` }} />
          )}
        </div>
      )}
    </>
  )
}

/**
 * **Kompaktes Raster** (Daniel, 20.12.2026: „pills verbrauchen viel platz und nutzen nicht kompletten verfügbaren platz“): gleich breite Pillen
 * füllen die Zeile (`repeat(auto-fill, minmax(140px, 1fr))`): im Panel (456 px Innenbreite) drei Spalten, am Handy (316 bis 349 px) zwei.
 * 10 px zwischen den Zeilen lassen dem Eckknopf (ragt 6 px unter die Pille) Platz; das Schild sitzt in der Pille, nicht mehr darüber.
 */
const PILLEN_RASTER = 'grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] items-stretch gap-x-1.5 gap-y-2.5'

/** Eine Pille oder Terminzeile gehört in eine Rasterzelle; alles andere (der Disc-Bereich) füllt die ganze Zeile. */
const istRasterzelle = (p: ReactNode): boolean => isValidElement(p) && ('name' in (p.props as object) || 'release' in (p.props as object))

/** Ein TV-Termin ist eine Karte über die ganze Breite: Termin, Quelle und Knöpfe passen in keine halbe Zelle (Daniel, 27.12.2026, Black Fox). */
const istTvKarte = (p: ReactNode): boolean => isValidElement(p) && (p.props as { release?: Release }).release?.platform === 'tv'

/** Streckt Pille und Link auf die Höhe der Nachbarn. */
const GLEICH_HOCH = '[&>div>:first-child]:self-stretch [&_span:has(>a)]:flex [&_span:has(>a)]:min-w-0 [&_span:has(>a)]:flex-1 [&_span:has(>a)]:self-stretch [&_a]:self-stretch'

/** Frühere Pille über späterer (z-index absteigend): wo sich doch etwas berührt, deckt die vordere ab, nicht umgekehrt. Die Hülle ändert die Pillenbreite nicht (`min-w-0 max-w-full`); `flex` und `self-stretch` machen zwei Pillen einer Reihe gleich hoch (auch mit Tooltip-Hülle um den Link). */
const uebereinander = (pillen: ReactNode[]): ReactNode[] =>
  pillen.map((p, i) => (
    <div key={isValidElement(p) && p.key !== null ? p.key : i} style={{ zIndex: pillen.length - i }} className={`relative flex min-w-0 max-w-full ${istTvKarte(p) ? 'col-span-full' : `${istRasterzelle(p) ? '' : 'col-span-full'} ${GLEICH_HOCH}`}`}>
      {p}
    </div>
  ))
