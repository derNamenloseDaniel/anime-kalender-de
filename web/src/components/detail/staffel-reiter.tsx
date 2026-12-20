import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { LageGrund, LageMitGrund, StaffelLage } from '@shared/logic.ts'
import { formatDate } from '@shared/time.ts'
import { anbieterName } from '@shared/types.ts'
import { useLang, type Translate } from '../../lib/i18n.tsx'
import type { Reiter } from './staffel-reiter-liste.ts'
import { ReiterPfeil, rolleUm, usePfeilLage } from './staffel-pfeile.tsx'
import { useReiterBlase } from './reiter-blase.tsx'

/** Farbe der Abschnittsbox; der gewählte Reiter trägt sie auch und geht so ohne Kante in die Box über. */
export const ABSCHNITT_FARBE = 'border-ak-rand bg-ak-flaeche'

/** Hülle und Leiste der Reiterzeile; die Reihen-Reiter am Antwortkasten (`reihen-reiter.tsx`) teilen sie. */
export const LEISTE_HUELLE = 'relative z-10 -mb-px px-4'
export const LEISTE = 'flex snap-x snap-proximity items-end gap-1 overflow-x-auto pb-px [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

/** Klassen eines Reiters; der gewählte trägt die Farbe seiner Box (`farbe`). */
export function reiterKlassen(gewaehlt: boolean, farbe = ABSCHNITT_FARBE): string {
  const basis = 'relative grid shrink-0 cursor-pointer snap-center place-items-center rounded-t-xl border border-b-0 px-3 text-t3 tabular-nums'
  if (gewaehlt) return `${basis} z-10 -mb-px min-h-[3.25rem] min-w-12 pb-px font-bold text-ak-text ${farbe}`
  return `${basis} min-h-11 min-w-11 border-ak-rand bg-ak-flaeche-2 font-semibold text-ak-leise`
}

/**
 * Reiter eines Teils ohne deutsche Synchro oder noch nicht erschienen: gestrichelter Rand in `ak-sehr-leise` statt der Randfarbe (gewählt auch statt der des
 * Kastens). Der Rand `ak-rand` hielt auf der Reiterfläche 1,27:1 (dunkel) bzw. 1,23:1 (hell), die Striche waren kaum zu sehen; so 4,6:1.
 */
export function gestrichelt(klassen: string): string {
  return [...klassen.split(' ').filter((k) => !/^border-ak-/.test(k)), 'border-dashed', 'border-ak-sehr-leise'].join(' ')
}

/** Strich oben am gewählten Reiter. */
export function Akzentstrich() {
  return <span aria-hidden="true" className="absolute inset-x-3 top-0 h-[3px] rounded-b-full bg-ak-akzent" />
}

/** Marke oben rechts, unabhängig von der Wahl: gefüllter Punkt = läuft, Ring = kommt noch. */
export function LageMarke({ lage }: { lage: StaffelLage }) {
  if (lage === 'ruht') return null
  return <span aria-hidden="true" data-lage={lage} className={`absolute top-1.5 right-1.5 size-2 rounded-full ${lage === 'laeuft' ? 'bg-ak-akzent-text' : 'border-[1.5px] border-ak-akzent-text'}`} />
}

/** Den gewählten Reiter in die Mitte der Zeile rollen; beide kommen als Ref, ohne DOM-Abfrage im Effekt. */
export function zeigeGewaehlten(zeile: HTMLElement | null, reiter: HTMLElement | null): void {
  if (!zeile || !reiter) return
  zeile.scrollLeft = reiter.offsetLeft - (zeile.clientWidth - reiter.offsetWidth) / 2
}

export const LAGE_WORT: Record<StaffelLage, string> = { laeuft: ', läuft', kommt: ', kommt', ruht: '' }

/** Was kommt: „Blu-ray Vol. 2“, „Folge 1 bei Crunchyroll“ oder nur der Anbieter. */
function terminWas(g: LageGrund, t: Translate): string {
  if (g.disc) return g.disc
  const anbieter = anbieterName(g.platform, g.sender)
  return g.episode ? t('detail.reiterFolge', { n: g.episode, anbieter }) : anbieter
}

/** Die Zeile zur Marke: „● = läuft, Folge 6 bei Crunchyroll am 27.11.2026“, „○ = Blu-ray Vol. 2 am 15.01.2027 (≈)“; ohne Marke leer. */
export function lageZeile(m: LageMitGrund, t: Translate): string {
  if (m.lage === 'ruht') return ''
  const g = m.grund
  const datum = g ? `${formatDate(g.date)}${g.estimated ? ' (≈)' : ''}` : ''
  const was = g ? terminWas(g, t) : ''
  if (m.lage === 'laeuft') return g ? t('detail.reiterLaeuftTermin', { was, datum }) : t('detail.reiterLaeuft')
  return g ? t('detail.reiterKommtTermin', { was, datum }) : t('detail.reiterKommt')
}

/** Tooltip eines Reiters: der Titel, darunter die Zeile zur Marke und bei gestricheltem Rand „gestrichelt = …“. */
export function reiterTitel(titel: string, lage: LageMitGrund, t: Translate, ohneSynchro = false, nochNichtErschienen = false, hinweis = ''): string {
  /* Ein noch nicht erschienener Teil trägt nur den Künftig-Zusatz, nie „ohne deutsche Synchro“. */
  const zusatz = nochNichtErschienen ? t('detail.reiterNochNichtErschienen') : ohneSynchro ? t('detail.reiterOhneSynchro') : ''
  return [titel, lageZeile(lage, t), zusatz, hinweis].filter(Boolean).join('\n')
}

/** Pfeiltasten, Pos1 und Ende wählen den Nachbarn bzw. ersten/letzten Reiter (Muster „Tabs“ mit sofortiger Wahl). */
export function naechsterReiter(taste: string, aktiv: number, anzahl: number): number | undefined {
  if (taste === 'ArrowRight') return (aktiv + 1) % anzahl
  if (taste === 'ArrowLeft') return (aktiv - 1 + anzahl) % anzahl
  if (taste === 'Home') return 0
  if (taste === 'End') return anzahl - 1
  return undefined
}

/**
 * Je Staffel ein Reiter mit nur der Nummer, oben an der Abschnittsbox; wischt nativ ohne Scrollbalken, Pfeile nur in Richtung weiterer
 * Reiter. Ein Reiter wählt nur den Abschnitt, er wechselt nie den Titel. `kennung` macht die Ids je Titel eindeutig.
 */
export function ReiterZeile({ reiter, aktiv, kennung, beiWahl }: { reiter: Reiter[]; aktiv: number; kennung: string; beiWahl: (i: number) => void }) {
  const { t } = useLang()
  const zeile = useRef<HTMLDivElement>(null)
  const gewaehlterReiter = useRef<HTMLButtonElement>(null)
  useEffect(() => zeigeGewaehlten(zeile.current, gewaehlterReiter.current), [aktiv])
  const lage = usePfeilLage(zeile, reiter.length)
  const blase = useReiterBlase((i) => (reiter[i] ? reiterTitel(reiter[i].voll ?? `Staffel ${reiter[i].label}`, reiter[i], t, false, false, reiter[i].hinweis) : ''))
  const taste = (e: KeyboardEvent<HTMLDivElement>) => {
    const ziel = naechsterReiter(e.key, aktiv, reiter.length)
    if (ziel === undefined) return
    e.preventDefault()
    beiWahl(ziel)
    zeile.current?.querySelectorAll<HTMLElement>('[role="tab"]')[ziel]?.focus()
  }
  return (
    <div className={LEISTE_HUELLE}>
      <div ref={zeile} role="tablist" aria-label="Staffeln" data-staffel-reiter onKeyDown={taste} className={LEISTE}>
        {reiter.map((r, i) => {
          const gewaehlt = i === aktiv
          return (
            <button
              key={r.nr}
              ref={gewaehlt ? gewaehlterReiter : undefined}
              type="button"
              role="tab"
              id={`${kennung}-reiter-${r.nr}`}
              aria-selected={gewaehlt}
              aria-controls={`${kennung}-abschnitt`}
              tabIndex={gewaehlt ? 0 : -1}
              aria-label={`${r.geplant ? 'Teil' : 'Staffel'} ${r.label}${r.name ? `: ${r.name}` : ''}${LAGE_WORT[r.lage]}${r.geplant ? ', geschätzt' : ''}`}
              {...blase.an(i)}
              onClick={() => beiWahl(i)}
              className={teilKlassen(r.geplant, gewaehlt)}
            >
              {gewaehlt && <Akzentstrich />}
              {r.label}
              <LageMarke lage={r.lage} />
            </button>
          )
        })}
      </div>
      <ReiterPfeil richtung="links" weitere={lage.links} beiKlick={() => rolleUm(zeile.current, 'links')} />
      <ReiterPfeil richtung="rechts" weitere={lage.rechts} beiKlick={() => rolleUm(zeile.current, 'rechts')} />
      {blase.blase}
    </div>
  )
}

/** Klassen eines Staffel-Reiters: ein geplanter Cours-Teil (1.2) trägt den gestrichelten Rand wie ein künftiger Reihenteil. */
export function teilKlassen(geplant: boolean | undefined, gewaehlt: boolean): string {
  return geplant ? gestrichelt(reiterKlassen(gewaehlt)) : reiterKlassen(gewaehlt)
}
