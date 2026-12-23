import type { ComponentProps, ReactNode } from 'react'
import { erscheintErst } from '@shared/logic.ts'
import type { Title } from '@shared/types.ts'
import { DbGruppenKopf, DbRaster } from '../../src/components/db-bedienung.tsx'
import { DbKarte, type DbKarteProps } from '../../src/components/db-karte.tsx'
import type { Dataset } from '../../src/lib/data.ts'
import type { ListenEintrag } from '../../src/lib/db-liste.ts'
import { groupByFranchise } from '../../src/lib/db-gruppen.ts'
import { gruppiereNachRelevanz } from '../../src/lib/db-relevanz.ts'
import { useLang } from '../../src/lib/i18n.tsx'
import { istOhneBelegteSynchro } from '../../src/lib/titel-sortierung.ts'
import { ZEILEN_NAME, abzeichenVon, angekuendigteOhneTermin, bildeZeilen, datumKurz, teileInZeilen, zaehleKarten, type Zeile, type ZeilenEintrag } from './demnaechst-lanes-art.ts'

/** Mockup `demnaechst-lanes`: die Zeilen je Erscheinungsart und das Abzeichen im Cover. Die Karte selbst ist die echte `DbKarte`. */
export type Variante = 'A' | 'B' | 'C'

/** Was jede Karte gleich bekommt (alles außer Titel, Gruppe und Termin). */
export type KartenRahmen = Omit<DbKarteProps, 'main' | 'members' | 'gruppe' | 'ab' | 'titelId' | 'staffel' | 'bildPlan'>

/** Dieselben Spalten wie das Kachelraster der Seite (`DbRaster`). */
const RASTER = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6'
/** Dunkler Grund wie die Uhrzeit-Marke der Wochenkachel: lesbar auf jedem Cover, in beiden Themen. */
const DUNKEL = 'ak-immer-dunkel bg-[rgba(13,15,20,.85)] text-ak-text'
interface AbzeichenProps {
  haupt: string
  klein?: string
}

/** A: eine Pille unten links, Staffel leichter, Datum fett; bricht bei schmaler Karte in zwei Zeilen. */
function Pille({ haupt, klein }: AbzeichenProps) {
  return (
    <span data-abzeichen="pille" className={`mb-1 ml-1 flex max-w-[calc(100%-0.5rem)] flex-wrap gap-x-1.5 rounded-md px-1.5 py-0.5 text-xs tabular-nums ${DUNKEL}`}>
      {klein && <span className="whitespace-nowrap font-medium">{klein}</span>}
      <span className="whitespace-nowrap font-bold">{haupt}</span>
    </span>
  )
}

/** B: ein Blatt unten links, das Datum groß, die Staffel klein darüber. */
function Blatt({ haupt, klein }: AbzeichenProps) {
  return (
    <span data-abzeichen="blatt" className={`mb-1 ml-1 flex max-w-[calc(100%-0.5rem)] flex-col items-start rounded-md px-1.5 py-1 leading-tight tabular-nums ${DUNKEL}`}>
      {klein && <span className="max-w-full truncate text-[11px] font-semibold">{klein}</span>}
      <span className="max-w-full truncate text-sm font-bold">{haupt}</span>
    </span>
  )
}

/** C: eine Leiste über die ganze Breite, Staffel links, Datum rechts; sie schließt bündig an die Unterkante des Covers bzw. an den Streifen an. */
function Leiste({ haupt, klein }: AbzeichenProps) {
  return (
    <span data-abzeichen="leiste" className={`flex items-baseline justify-between gap-2 self-stretch px-2 py-1 text-xs tabular-nums ${DUNKEL}`}>
      <span className="min-w-0 truncate font-medium">{klein}</span>
      <span className="whitespace-nowrap font-bold">{haupt}</span>
    </span>
  )
}

const ABZEICHEN: Record<Variante, (p: AbzeichenProps) => ReactNode> = { A: Pille, B: Blatt, C: Leiste }

/** Die Zeile sagt „angekündigt“ schon: Die Karte wiederholt es nicht („keine Information zweimal“). */
const ohneAnkuendigung = (t: Title): Title => ({ ...t, ankuendigung: undefined, synchroAnkuendigung: undefined })

/**
 * Platzhalter in der Höhe des Streifens „keine deutsche Synchro“ der Karte (`KartenCover`): dieselben Klassen und derselbe Text, also dieselbe
 * Zeilenzahl bei jeder Kartenbreite. Unsichtbar und ohne Textknoten (der Text kommt per `::before` aus `data-`), damit ihn niemand doppelt liest.
 */
function StreifenPlatz({ members, today }: { members: Title[]; today: string }) {
  const { t } = useLang()
  const text = t(members.every((m) => erscheintErst(m, today)) ? 'geplant.marke' : 'db.noDubBadge')
  return <span aria-hidden="true" data-streifen-platz={text} className="invisible self-stretch px-1.5 py-1 text-center text-[11px] font-semibold uppercase tracking-wide before:content-[attr(data-streifen-platz)]" />
}

/**
 * Die echte Karte, darüber das Abzeichen im Cover. Die Pille „ab 11.10.“ unter dem Titel entfällt (`ab` und `staffel` bleiben leer).
 * Das Abzeichen sitzt unten links: Oben links stehen FSK, Cartoon-Hinweis und „angekündigt“, oben rechts die Knöpfe.
 * Trägt die Karte den Streifen „keine deutsche Synchro“, steht das Abzeichen genau darüber, wie hoch der Streifen auch ist (`StreifenPlatz`).
 */
export function ZeilenKarte({ eintrag, variante, rahmen }: { eintrag: ZeilenEintrag; variante: Variante; rahmen: KartenRahmen }) {
  const angekuendigt = eintrag.art === 'angekuendigt'
  /* Die Marke „angekündigt“ liest die Karte aus `members`. */
  const members = angekuendigt ? eintrag.gruppe.members.map(ohneAnkuendigung) : eintrag.gruppe.members
  const karte = <DbKarte main={eintrag.gruppe.main} members={members} gruppe="bald" titelId={eintrag.titelId} {...rahmen} />
  const abzeichen = abzeichenVon(eintrag, rahmen.today)
  if (!abzeichen || members.some((m) => rahmen.hidden.has(m.id))) return karte
  const Abzeichen = ABZEICHEN[variante]
  return (
    <div data-zeilen-karte={eintrag.art} className="relative grid min-w-0">
      {karte}
      {/* Genau über dem Cover (Rahmen 1 px, Seitenverhältnis 2:3), von unten gefüllt; Klicks gehen an die Karte darunter. */}
      <span className="pointer-events-none absolute inset-x-px top-px flex aspect-[2/3] flex-col items-start justify-end overflow-hidden rounded-t-xl">
        <Abzeichen {...abzeichen} />
        {members.every(istOhneBelegteSynchro) && <StreifenPlatz members={members} today={rahmen.today} />}
      </span>
    </div>
  )
}
function ZeilenKopf({ zeile, klasse = '' }: { zeile: Zeile; klasse?: string }) {
  return (
    <h3 data-zeilen-kopf={zeile.art} className={`col-span-full text-[13px] font-semibold text-ak-text ${klasse}`}>
      {ZEILEN_NAME[zeile.art]} <span className="font-normal text-ak-leise">· {zeile.eintraege.length}</span>
    </h3>
  )
}

/** B: Spalten, die eine Zeile belegt; kurze Zeilen stehen nebeneinander, volle nehmen die ganze Reihe. */
function spanne(anzahl: number): string {
  if (anzahl === 1) return 'col-span-1'
  if (anzahl === 2) return 'col-span-2'
  if (anzahl === 3) return 'col-span-2 sm:col-span-3'
  if (anzahl === 4) return 'col-span-2 sm:col-span-3 lg:col-span-4'
  if (anzahl === 5) return 'col-span-2 sm:col-span-3 lg:col-span-5'
  return 'col-span-full'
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

/** „Demnächst“ in Zeilen je Erscheinungsart; die Gruppenüberschrift ist die der Seite. */
export function Zeilen({ variante, zeilen, rahmen }: { variante: Variante; zeilen: Zeile[]; rahmen: KartenRahmen }) {
  if (!zeilen.length) return null
  const karten = (z: Zeile) => z.eintraege.map((e) => <ZeilenKarte key={e.titelId} eintrag={e} variante={variante} rahmen={rahmen} />)
  return (
    <section data-zeilen={variante} className="flex flex-col gap-3">
      <div className="grid"><DbGruppenKopf art="bald" zahl={zaehleKarten(zeilen)} /></div>
      {variante === 'A' && zeilen.map((z) => (
        <div key={z.art} className={RASTER}><ZeilenKopf zeile={z} />{karten(z)}</div>
      ))}
      {variante === 'B' && (
        /* `dense`: Eine einzelne Karte rückt neben die nächste kurze Zeile (Stream neben Fernsehen), statt allein in ihrer Reihe zu stehen. */
        <div className={`${RASTER} grid-flow-row-dense gap-y-4`}>
          {zeilen.map((z) => (
            <div key={z.art} className={`grid grid-cols-subgrid content-start gap-y-2 ${spanne(z.eintraege.length)}`}>
              <ZeilenKopf zeile={z} klasse="border-t border-ak-linie pt-1.5" />
              {karten(z)}
            </div>
          ))}
        </div>
      )}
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

/** Der Rahmen einer Karte im Ausschnitt `entwurf`: ohne Angabe nichts gemerkt, nichts ausgeblendet, Klick und Stern tun nichts; `mehr` überschreibt (Panel öffnen, merken). */
export const entwurfRahmen = (data: Dataset, today: string, mehr: Partial<KartenRahmen> = {}): KartenRahmen => ({
  data, today, grouped: true, favorites: LEER, hidden: LEER, onToggleFavorite: nichts, onToggleHidden: nichts, onOpenTitle: nichts, share: async () => {}, copiedSlug: undefined, ...mehr,
})

/** Nachher im Ausschnitt `entwurf` (getrennt vom Laden, damit ein Render-Test es ohne Browser sieht). */
export function DemnaechstAnsicht({ variante, data, titel, today, rahmen }: { variante: Variante; data: Dataset; titel: Title[]; today: string; rahmen?: Partial<KartenRahmen> }) {
  return (
    <div className="p-4">
      <Zeilen variante={variante} zeilen={bildeZeilen(titel, data.releasesByTitle, today)} rahmen={entwurfRahmen(data, today, rahmen)} />
    </div>
  )
}

/**
 * Vorher: das echte Raster der Seite mit denselben Karten. Was heute unter „Demnächst“ steht, trägt die Pille „ab …“;
 * die angekündigten ohne Termin stehen heute unter „Ohne bekannten Termin“ (dort zwischen allen Titeln ohne Termin, hier nur sie).
 */
export function DemnaechstVorher({ data, titel, today, rahmen }: { data: Dataset; titel: Title[]; today: string; rahmen?: Partial<KartenRahmen> }) {
  const bald = gruppiereNachRelevanz(groupByFranchise(titel), data.releasesByTitle, today).find((g) => g.art === 'bald')?.eintraege ?? []
  const offen = angekuendigteOhneTermin(titel, data.releasesByTitle, today)
  const liste: ListenEintrag[] = [
    ...bald.map((e) => ({ ...e.gruppe, art: 'bald' as const, ab: e.ab, titelId: e.titelId, staffel: e.staffel })),
    ...offen.map((e) => ({ ...e.gruppe, art: 'unbekannt' as const, titelId: e.titelId })),
  ]
  return (
    <div className="p-4">
      <DbRaster liste={liste} zahlen={{ bald: bald.length, unbekannt: offen.length }} {...entwurfRahmen(data, today, rahmen)} />
    </div>
  )
}

/**
 * Ausschnitt `kachel`: das Raster der Seite, nur „Demnächst“ ist durch die Zeilen ersetzt; alles davor und danach zeichnet das echte `DbRaster`.
 * Unter „Ohne Termin“ ziehen nur Karten um, die das Raster schon zeigt (eine angekündigte Staffel in einer zusammengefassten Reihe bleibt in
 * deren Karte); sie stehen dann nicht noch einmal unter „Ohne bekannten Termin“.
 */
export function rasterMitZeilen(variante: Variante) {
  return function RasterMitZeilen({ liste, zahlen, ...rahmen }: ComponentProps<typeof DbRaster>) {
    const von = liste.findIndex((e) => e.art === 'bald')
    if (von < 0) return <DbRaster liste={liste} zahlen={zahlen} {...rahmen} />
    const bald = liste.filter((e) => e.art === 'bald')
    const einzelne = liste.filter((e) => e.art === 'unbekannt' && e.members.length === 1).map((e) => e.main)
    const offen = angekuendigteOhneTermin(einzelne, rahmen.data.releasesByTitle, rahmen.today)
    const schonOben = new Set(offen.map((e) => e.titelId))
    const davor = liste.slice(0, von)
    const danach = liste.slice(von + bald.length).filter((e) => !(e.members.length === 1 && schonOben.has(e.main.id)))
    const zeilen = teileInZeilen(bald.map((e) => ({ gruppe: { main: e.main, members: e.members }, ab: e.ab, titelId: e.titelId, staffel: e.staffel })), offen, rahmen.data.releasesByTitle, rahmen.today)
    return (
      <div className="flex flex-col gap-3">
        {davor.length > 0 && <DbRaster liste={davor} zahlen={zahlen} {...rahmen} />}
        <Zeilen variante={variante} zeilen={zeilen} rahmen={rahmen} />
        {danach.length > 0 && <DbRaster liste={danach} zahlen={zahlen} {...rahmen} />}
      </div>
    )
  }
}
