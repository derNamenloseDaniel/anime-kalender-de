import type { ComponentProps, ReactNode } from 'react'
import type { Title } from '@shared/types.ts'
import { DbGruppenKopf, DbRaster } from '../../src/components/db-bedienung.tsx'
import { DbKarte, type DbKarteProps } from '../../src/components/db-karte.tsx'
import type { Dataset } from '../../src/lib/data.ts'
import { abzeichenVon, datumKurz } from '../../src/lib/db-demnaechst.ts'
import type { ListenEintrag } from '../../src/lib/db-liste.ts'
import { istOhneBelegteSynchro } from '../../src/lib/titel-sortierung.ts'
import { ZEILEN_NAME, baldListe, zaehleKarten, zeilenAus, type Zeile } from './demnaechst-lanes-art.ts'

/**
 * Mockup `demnaechst-lanes`. Gebaut ist Variante B (Issue 7902): sie zeigt das echte Raster der Seite. Nachgebaut bleiben nur die
 * verworfenen Entwürfe A und C (Zeilen mit eigenem Abzeichen über der echten Karte).
 */
export type Variante = 'A' | 'B' | 'C'

/** Was jede Karte gleich bekommt (alles außer Titel, Gruppe und Termin). */
export type KartenRahmen = Omit<DbKarteProps, 'main' | 'members' | 'gruppe' | 'ab' | 'titelId' | 'staffel' | 'bildPlan' | 'demnaechst'>

/** Dieselben Spalten wie das Kachelraster der Seite (`DbRaster`). */
const RASTER = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6'
/** Dunkler Grund wie die Uhrzeit-Marke der Wochenkachel: lesbar auf jedem Cover, in beiden Themen. */
const DUNKEL = 'ak-immer-dunkel bg-[rgba(13,15,20,.85)] text-ak-text'

interface AbzeichenProps {
  haupt: string
  klein?: string
  /** Abstand vom unteren Rand des Covers (über dem Streifen „keine deutsche Synchro“ höher). */
  hoch: string
}

/** A: eine Pille unten links, Staffel leichter, Datum fett; bricht bei schmaler Karte in zwei Zeilen. */
function Pille({ haupt, klein, hoch }: AbzeichenProps) {
  return (
    <span data-abzeichen="pille" className={`absolute left-1 ${hoch} flex max-w-[calc(100%-0.5rem)] flex-wrap gap-x-1.5 rounded-md px-1.5 py-0.5 text-xs tabular-nums ${DUNKEL}`}>
      {klein && <span className="whitespace-nowrap font-medium">{klein}</span>}
      <span className="whitespace-nowrap font-bold">{haupt}</span>
    </span>
  )
}

/** C: eine Leiste über die ganze Breite, Staffel links, Datum rechts. */
function Leiste({ haupt, klein, hoch }: AbzeichenProps) {
  return (
    <span data-abzeichen="leiste" className={`absolute inset-x-0 ${hoch === 'bottom-1' ? 'bottom-0' : hoch} flex items-baseline justify-between gap-2 px-2 py-1 text-xs tabular-nums ${DUNKEL}`}>
      <span className="min-w-0 truncate font-medium">{klein}</span>
      <span className="whitespace-nowrap font-bold">{haupt}</span>
    </span>
  )
}

const ABZEICHEN: Record<'A' | 'C', (p: AbzeichenProps) => ReactNode> = { A: Pille, C: Leiste }

/** Die Zeile sagt „angekündigt“ schon: Die Karte wiederholt es nicht („keine Information zweimal“). */
const ohneAnkuendigung = (t: Title): Title => ({ ...t, ankuendigung: undefined, synchroAnkuendigung: undefined })

/** A und C: die echte Karte ohne eigenes Abzeichen, darüber das des Entwurfs. */
function ZeilenKarte({ eintrag, variante, rahmen }: { eintrag: ListenEintrag; variante: 'A' | 'C'; rahmen: KartenRahmen }) {
  /* Die Marke „angekündigt“ liest die Karte aus `members`. */
  const members = eintrag.bereich === 'angekuendigt' ? eintrag.members.map(ohneAnkuendigung) : eintrag.members
  const karte = <DbKarte main={eintrag.main} members={members} gruppe="bald" titelId={eintrag.titelId} {...rahmen} />
  const abzeichen = abzeichenVon(eintrag, rahmen.today)
  if (!abzeichen || members.some((m) => rahmen.hidden.has(m.id))) return karte
  const Abzeichen = ABZEICHEN[variante]
  return (
    <div data-zeilen-karte={eintrag.bereich} className="relative grid min-w-0">
      {karte}
      {/* Genau über dem Cover (Rahmen 1 px, Seitenverhältnis 2:3); Klicks gehen an die Karte darunter. */}
      <span className="pointer-events-none absolute inset-x-px top-px aspect-[2/3] overflow-hidden rounded-t-xl">
        <Abzeichen {...abzeichen} hoch={members.every(istOhneBelegteSynchro) ? 'bottom-7' : 'bottom-1'} />
      </span>
    </div>
  )
}

function ZeilenKopf({ zeile }: { zeile: Zeile }) {
  return (
    <h3 data-zeilen-kopf={zeile.art} className="col-span-full text-[13px] font-semibold text-ak-text">
      {ZEILEN_NAME[zeile.art]} <span className="font-normal text-ak-leise">· {zeile.eintraege.length}</span>
    </h3>
  )
}

/** C: Die Überschrift ist selbst eine Kachel im Raster; auch eine Zeile mit einer Karte füllt so zwei Felder. */
function KopfKachel({ zeile, today }: { zeile: Zeile; today: string }) {
  const erster = zeile.eintraege.find((e) => e.ab)?.ab
  return (
    <h3 data-zeilen-kopf={zeile.art} className="flex flex-col justify-end gap-1 rounded-xl border border-dashed border-ak-rand bg-ak-flaeche-2 p-3">
      <span className="text-lg font-bold leading-tight text-ak-text">{ZEILEN_NAME[zeile.art]}</span>
      <span className="text-xs font-normal text-ak-leise">
        {zeile.eintraege.length} Titel{erster ? ` · ab ${datumKurz(erster, today)}` : ''}
      </span>
    </h3>
  )
}

/** A und C: „Demnächst“ in Zeilen; die Gruppenüberschrift ist die der Seite. */
function Zeilen({ variante, zeilen, rahmen }: { variante: 'A' | 'C'; zeilen: Zeile[]; rahmen: KartenRahmen }) {
  if (!zeilen.length) return null
  const karten = (z: Zeile) => z.eintraege.map((e) => <ZeilenKarte key={e.titelId} eintrag={e} variante={variante} rahmen={rahmen} />)
  return (
    <section data-zeilen={variante} className="flex flex-col gap-3">
      <div className="grid"><DbGruppenKopf art="bald" zahl={zaehleKarten(zeilen)} /></div>
      {variante === 'A' && zeilen.map((z) => (
        <div key={z.art} className={RASTER}><ZeilenKopf zeile={z} />{karten(z)}</div>
      ))}
      {variante === 'C' && (
        <div className={RASTER}>
          {zeilen.map((z) => (
            <div key={z.art} className="contents"><KopfKachel zeile={z} today={rahmen.today} />{karten(z)}</div>
          ))}
        </div>
      )}
    </section>
  )
}

const LEER = new Set<number>()
const nichts = () => {}

/** Der Rahmen einer Karte im Ausschnitt `entwurf`: nichts gemerkt, nichts ausgeblendet; ein Klick meldet den Titel an `oeffne` (ohne Angabe tut er nichts). */
export const entwurfRahmen = (data: Dataset, today: string, oeffne: (id: number) => void = nichts): KartenRahmen => ({
  data, today, grouped: true, favorites: LEER, hidden: LEER, onToggleFavorite: nichts, onToggleHidden: nichts, onOpenTitle: oeffne, share: async () => {}, copiedSlug: undefined,
})

/** Ausschnitt `entwurf` (getrennt vom Laden, damit ein Render-Test es ohne Browser sieht). B und „Vorher“ sind der Stand der Seite. */
export function DemnaechstAnsicht({ variante, data, titel, today, oeffne }: { variante: Variante; data: Dataset; titel: Title[]; today: string; oeffne?: (id: number) => void }) {
  const { liste, zahlen } = baldListe(titel, data.releasesByTitle, today)
  const rahmen = entwurfRahmen(data, today, oeffne)
  return (
    <div className="p-4">
      {variante === 'B' ? <DbRaster liste={liste} zahlen={zahlen} {...rahmen} /> : <Zeilen variante={variante} zeilen={zeilenAus(liste)} rahmen={rahmen} />}
    </div>
  )
}

/** Ausschnitt `kachel`, A und C: das Raster der Seite, nur „Demnächst“ ist durch die Zeilen des Entwurfs ersetzt. B ist das echte `DbRaster`. */
export function rasterMitZeilen(variante: 'A' | 'C') {
  return function RasterMitZeilen({ liste, zahlen, ...rahmen }: ComponentProps<typeof DbRaster>) {
    const von = liste.findIndex((e) => e.bereich)
    if (von < 0) return <DbRaster liste={liste} zahlen={zahlen} {...rahmen} />
    const bald = liste.filter((e) => e.bereich)
    const davor = liste.slice(0, von)
    const danach = liste.slice(von + bald.length)
    return (
      <div className="flex flex-col gap-3">
        {davor.length > 0 && <DbRaster liste={davor} zahlen={zahlen} {...rahmen} />}
        <Zeilen variante={variante} zeilen={zeilenAus(bald)} rahmen={rahmen} />
        {danach.length > 0 && <DbRaster liste={danach} zahlen={zahlen} {...rahmen} />}
      </div>
    )
  }
}
