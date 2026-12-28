import type { Release, Title } from '@shared/types.ts'
import { anzeigeName } from '@shared/titles.ts'
import type { Dataset } from '../lib/data.ts'
import { kuerzungsHinweis } from '../lib/titel-bei-kuerzung.ts'
import { emptyLists, type FilterLists } from '../lib/filters.ts'
import { kartenPlattform } from '../lib/karten-plattform.ts'
import { useLang } from '../lib/i18n.tsx'
import { statusDerKachel, ueberschriftSagtStatus, type RelevanzArt } from '../lib/db-relevanz.ts'
import { istOhneBelegteSynchro } from '../lib/titel-sortierung.ts'
import { teilenZiel } from '@shared/teilen.ts'
import { HideEye } from './ui.tsx'
import { KartenCover, KartenText } from './db-karte-teile.tsx'
import type { KachelBildPlan } from '../lib/kachel-bild.ts'
import { abzeichenVon, terminPlattform, type Bereich } from '../lib/db-demnaechst.ts'

export interface DbKarteProps {
  main: Title
  members: Title[]
  data: Dataset
  /** Die Ausschlüsse der Filter: die Kachel zeigt nur Wege, die sie nicht trifft. */
  ausgeschlossen?: FilterLists
  today: string
  grouped: boolean
  favorites: Set<number>
  hidden: Set<number>
  onToggleFavorite: (id: number) => void
  onToggleHidden: (id: number) => void
  onOpenTitle: (id: number) => void
  share: (slug: string, title: string) => Promise<void>
  copiedSlug: string | undefined
  /** Unter welcher Gruppenüberschrift die Kachel steht (Relevanz-Ansicht), und ab wann es die deutsche Fassung gibt (Abzeichen unter „Demnächst“). */
  gruppe?: RelevanzArt
  ab?: string
  /** Die Staffel, die die Kachel meint: sie wird geöffnet (sonst `main`), `staffel` ist ihre Beschriftung („Staffel 2"). */
  titelId?: number
  staffel?: string
  /** Unter „Demnächst“: der Bereich der Kachel (Abzeichen im Cover statt Pille „ab …“, Anbieter zum gezeigten Termin). */
  demnaechst?: { bereich: Bereich; auchDisc?: boolean; zeitraum?: string }
  /** Wann das Cover der Kachel lädt (die ersten Kacheln der Liste sofort, späte erst nach den ersten Bildern); ohne Angabe: lazy. */
  bildPlan?: KachelBildPlan
  /** Stelle in der Liste, steht als `data-karte` am Element: daran misst `karten-platz.ts` die Höhe. */
  nr?: number
}

interface AusgeblendeteKarteProps {
  main: Title
  nr?: number
  onToggleHidden: (id: number) => void
}

function AusgeblendeteKarte({ main, nr, onToggleHidden }: AusgeblendeteKarteProps) {
  return (
    <div data-karte={nr} className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ak-rand bg-ak-grund p-3 text-center">
      <span className="line-clamp-3 text-xs italic text-ak-sehr-leise" {...kuerzungsHinweis(anzeigeName(main))}>{anzeigeName(main)}</span>
      <HideEye hidden onToggle={() => onToggleHidden(main.id)} />
    </div>
  )
}

/** Der Anbieter der Kachel; unter „Demnächst“ der zum gezeigten Termin, sonst wie bisher. Die Ausschlüsse der Filter gelten in beiden Fällen. */
function plattformDerKachel(main: Title, releases: Release[], ausgeschlossen: FilterLists | undefined, termin?: { bereich: Bereich; ab: string | undefined; today: string }) {
  const frei = (r: Release) => !ausgeschlossen || kartenPlattform(main, [r], ausgeschlossen) === r.platform
  return (
    (termin && terminPlattform(releases, termin.ab, termin.bereich, termin.today, frei)) ??
    (ausgeschlossen && kartenPlattform(main, releases, ausgeschlossen)) ??
    kartenPlattform(main, releases, emptyLists())
  )
}

function kartenKlassen(keinDub: boolean, favorite: boolean): string {
  return [
    'group flex cursor-pointer flex-col overflow-hidden rounded-xl text-left transition',
    keinDub ? 'border border-dashed' : 'border',
    favorite
      ? 'border-ak-favorit/70 shadow-[0_0_0_1px_color-mix(in_srgb,var(--ak-favorit)_30%,transparent)]'
      : keinDub
        ? 'border-ak-sehr-leise/60 hover:border-ak-leise'
        : 'border-ak-rand hover:border-ak-leise',
    keinDub ? 'bg-ak-grund hover:shadow-md' : 'bg-ak-flaeche hover:shadow-lg',
    'has-[.ak-oeffnen:focus-visible]:outline-2 has-[.ak-oeffnen:focus-visible]:outline-offset-2 has-[.ak-oeffnen:focus-visible]:outline-ak-fokus',
  ].join(' ')
}

/** Eine Kachel der Datenbank (oder, ausgeblendet, ihr Platzhalter). */
export function DbKarte({ main, members, data, today, grouped, favorites, hidden, onToggleFavorite, onToggleHidden, onOpenTitle, share, copiedSlug, gruppe, ab, titelId, staffel, ausgeschlossen, bildPlan, demnaechst, nr }: DbKarteProps) {
  const { t } = useLang()
  const releases = members.flatMap((m) => data.releasesByTitle.get(m.id) ?? [])
  const status = statusDerKachel(members, data.releasesByTitle, today)
  /* Unter „Ohne Termin“ sagt die Überschrift auch „Termin unbekannt“ schon. */
  const statusZeigen = demnaechst?.bereich !== 'angekuendigt' && (!gruppe || !ueberschriftSagtStatus(gruppe, status))
  const favorite = members.some((m) => favorites.has(m.id))
  // Eine Reihe gilt als ausgeblendet, sobald eine ihrer Staffeln es ist —
  // sonst käme das Cover über den Umweg der Fortsetzung doch wieder.
  const isHidden = members.some((m) => hidden.has(m.id))
  const platform = plattformDerKachel(main, releases, ausgeschlossen, demnaechst && { bereich: demnaechst.bereich, ab, today })
  const abzeichen = demnaechst && abzeichenVon({ ...demnaechst, ab, staffel }, today)
  /**
   * Ein Titel ohne belegte deutsche Synchro. Er sieht bewusst anders
   * aus als der gepflegte Bestand: gestrichelter Rahmen, entsättigtes
   * Cover, eigene Kennzeichnung. Wer die Liste überfliegt, soll die
   * beiden Sorten nicht verwechseln können (Daniel, 13.08.2026:
   * „prevent confusion by making it obvious through styling").
   *
   * Der Stern bleibt trotzdem da — er ist der einzige Grund, warum
   * diese Titel überhaupt angezeigt werden.
   *
   * **`every`, nicht nur `main`:** Eine Reihe kann die Grenze
   * überschreiten — Serie mit Synchro, ein Special ohne. Solange
   * irgendein Teil eine deutsche Fassung hat, ist die Kachel ein
   * normaler Eintrag; die Lücke steht dann in der Staffelliste des
   * Detail-Panels, wo sie hingehört.
   */
  const keinDub = members.every(istOhneBelegteSynchro)
  const teilbar = teilenZiel(main)

  if (isHidden) return <AusgeblendeteKarte main={main} nr={nr} onToggleHidden={onToggleHidden} />

  return (
    /* Kein Knopf aus Knöpfen: wie die Kalenderkarte (EventCard, 18.09.2026). */
    <div data-karte={nr} onClick={() => onOpenTitle(titelId ?? main.id)} className={kartenKlassen(keinDub, favorite)}>
      <button
        type="button"
        className="ak-oeffnen sr-only"
        onClick={(e) => {
          e.stopPropagation()
          onOpenTitle(titelId ?? main.id)
        }}
      >
        {t('card.details', { titel: anzeigeName(main) })}
      </button>
      <div className="relative aspect-[2/3] overflow-hidden bg-ak-flaeche-2">
        <KartenCover
          main={main}
          keinDub={keinDub}
          members={members}
          t={t}
          today={today}
          favorite={favorite}
          onToggleFavorite={onToggleFavorite}
          onToggleHidden={onToggleHidden}
          teilbar={teilbar}
          share={share}
          copiedSlug={copiedSlug}
          grouped={grouped}
          bildPlan={bildPlan}
          abzeichen={abzeichen}
          angekuendigtOhneTermin={demnaechst?.bereich === 'angekuendigt'}
        />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-2">
        <KartenText
          main={main}
          t={t}
          keinDub={keinDub}
          favorite={favorite}
          statusZeigen={statusZeigen}
          status={status}
          staffel={demnaechst ? undefined : staffel}
          platform={platform}
        />
      </div>
    </div>
  )
}
