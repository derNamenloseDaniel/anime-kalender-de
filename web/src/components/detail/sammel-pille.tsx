import { Children, cloneElement, createContext, isValidElement, useContext, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import type { Release } from '@shared/types.ts'
import { PLATFORMS } from '@shared/types.ts'
import type { PillenZiel } from '@shared/pillen-ziel.ts'
import { primeUebersicht } from '@shared/prime-uebersicht.ts'
import { AnbieterIcon } from '../../lib/anbieter-icon.tsx'
import { useLang } from '../../lib/i18n.tsx'
import { Tooltip } from '../ui.tsx'
import { kanalTitel } from './kanal-zeile.ts'
import { farbeZuAnbieter } from './pillen.tsx'
import { pilleIstVollDeutsch } from './pille-schild.ts'
import type { Gruppe } from './stream-pillen.ts'

/** Zu welchem Anbieter eine Pille gehört und über welchen Kanal; danach fasst der Kasten zusammen. `id`: Plattform, sonst der Name des Shops. */
export interface PillenAnbieter {
  id: keyof typeof PLATFORMS | (string & {})
  kanal?: string
}

/** Innerhalb einer Sammel-Pille zeichnet sich jede Pille als Option (`PillenOption`); `nurKanal`: der Kopf nennt den Kanal schon. */
export const AlsOption = createContext<{ gruppe: Gruppe | 'sonst'; nurKanal: boolean } | null>(null)

type Angaben = { anbieter?: PillenAnbieter; release?: Release; deutschTeil?: boolean }
const angaben = (p: ReactNode): Angaben => (isValidElement(p) ? (p.props as Angaben) : {})

/** Anbieter einer Pille oder Terminzeile; TV und Kino haben keinen (Sender stehen für sich). */
function anbieterVon(p: ReactNode): PillenAnbieter | undefined {
  const { anbieter, release } = angaben(p)
  if (anbieter) return anbieter
  return release && release.releaseType !== 'disc' && release.platform !== 'tv' && release.platform !== 'kino' ? { id: release.platform, kanal: release.kanal } : undefined
}

/**
 * **Je Bereich eine Pille pro Anbieter** (Daniel, 22.12.2026, Berserk: „pro section soll nur 1 pill pro anbieter stehen, innerhalb der pill
 * zusammengefasst die jeweiligen optionen“). Mehrere Wege desselben Anbieters (Prime-Abo, Kanäle, Staffeln auf eigenen Seiten) werden Optionen
 * einer Sammel-Pille an der Stelle des ersten; ein einzelner Weg bleibt die kompakte Pille.
 */
export function jeAnbieterEine(pillen: ReactNode[], gruppe: Gruppe | 'sonst'): ReactNode[] {
  const je = new Map<string, ReactNode[]>()
  for (const p of pillen) {
    const id = anbieterVon(p)?.id
    if (id) je.set(id, [...(je.get(id) ?? []), p])
  }
  return pillen.flatMap((p): ReactNode[] => {
    const id = anbieterVon(p)?.id
    const gleiche = id ? je.get(id)! : []
    if (gleiche.length < 2) return [p]
    return gleiche[0] === p ? [<SammelPille key={`sammel-${gruppe}-${id}`} id={id!} gruppe={gruppe}>{gleiche}</SammelPille>] : []
  })
}

/** Alles in diesem Bereich auf Deutsch? In einer Sammel-Pille zählt auch ein Weg, dem nur Folgen fehlen, die eine andere Option hat. */
export function alleDeutsch(pillen: ReactNode[]): boolean {
  return pillen.every((p) => {
    const kinder = isValidElement(p) && p.type === SammelPille ? Children.toArray((p.props as { children: ReactNode }).children) : undefined
    return kinder ? kinder.every((k) => pilleIstVollDeutsch(k) || Boolean(angaben(k).deutschTeil)) : pilleIstVollDeutsch(p)
  })
}

function KanalMarke({ kanal, nur }: { kanal: string; nur: boolean }) {
  const { t } = useLang()
  return (
    <Tooltip text={kanalTitel({ platform: 'primevideo', kanaele: [kanal] }, t).join(' ')} seite="oben">
      <span data-kanal={kanal} className="inline-flex min-h-4 items-center rounded-full bg-ak-warnung-grund px-1.5 py-px text-t5 font-bold text-ak-warnung-text">
        {t(nur ? 'detail.kanalNurMit' : 'detail.kanalName', { name: kanal })}
      </span>
    </Tooltip>
  )
}

function SammelPille({ id, gruppe, children }: { id: PillenAnbieter['id']; gruppe: Gruppe | 'sonst'; children: ReactNode }) {
  const kanaele = Children.toArray(children).map((p) => anbieterVon(p)?.kanal)
  const einer = kanaele[0] && kanaele.every((k) => k?.toLowerCase() === kanaele[0]!.toLowerCase()) ? kanaele[0] : undefined
  const plattform = Object.hasOwn(PLATFORMS, id) ? PLATFORMS[id as keyof typeof PLATFORMS] : undefined
  const name = plattform?.name ?? id
  const color = plattform?.color ?? farbeZuAnbieter(id)
  return (
    <div
      data-sammel-pille={id}
      /* Ohne Markenfarbe durchsichtig: eine fehlende Variable machte den ganzen Schatten samt Ring ungültig. */
      style={{ '--marke': color ?? 'transparent' } as CSSProperties}
      className="flex w-full min-w-0 flex-col gap-1 rounded-xl bg-ak-pille p-1.5 pl-2.5 text-ak-text shadow-[inset_0_0_0_1px_var(--pille-ring-wert),inset_3px_0_0_var(--marke)]"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span className="flex shrink-0 items-center" style={{ color }}>
          <AnbieterIcon was={id} />
        </span>
        <span className="text-t4 font-semibold">{name}</span>
        {einer && <KanalMarke kanal={einer} nur />}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-1">
        <AlsOption.Provider value={{ gruppe, nurKanal: Boolean(einer) }}>{children}</AlsOption.Provider>
      </div>
    </div>
  )
}

/** Eine Option in der Sammel-Pille: Kanal oder „Prime-Abo“, Folgen, nächster Teil; der Kalenderknopf nur, wo etwas aussteht. */
export function PillenOption({ name, anbieter, ziel, hinweis, unten, status, stumm, durchgestrichen, eckKnopf, aktion, fuss }: {
  name: ReactNode
  anbieter?: PillenAnbieter
  ziel?: PillenZiel
  hinweis?: ReactNode
  unten?: ReactNode
  status?: ReactNode
  /** Das Schild zeichnet nichts Sichtbares (`schildSichtbar`): ohne Folgen und Kanalmarke trägt die Option dann den Namen, sonst wäre sie leer. */
  stumm?: boolean
  durchgestrichen?: boolean
  eckKnopf?: ReactNode
  aktion?: ReactNode
  fuss?: ReactNode
}) {
  const { t } = useLang()
  const lage = useContext(AlsOption)!
  const href = primeUebersicht(ziel?.url) || undefined
  const kanal = anbieter?.kanal
  const sonstLeer = !unten && (!status || stumm) && <b className="font-semibold text-ak-text">{name}</b>
  const label = kanal
    ? (lage.nurKanal ? sonstLeer : <KanalMarke kanal={kanal} nur={false} />)
    : anbieter?.id === 'primevideo' && lage.gruppe === 'abo'
      ? <b className="font-semibold text-ak-text">{t('detail.primeAbo')}</b>
      : sonstLeer
  const klasse = `flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5 px-2 py-1 text-t5 text-ak-leise ${durchgestrichen ? 'line-through opacity-70' : ''}`
  const inhalt = <>{label}{status}{unten}{!href && !fuss && <span data-link-folgt>{t('detail.linkFolgt')}</span>}</>
  const haupt = href ? <a href={href} target="_blank" rel="noreferrer noopener" className={`${klasse} rounded-lg transition hover:bg-ak-pille-hover`}>{inhalt}</a> : <span className={klasse}>{inhalt}</span>
  return (
    <div data-option={kanal ?? ''} className="relative flex min-w-0 items-center rounded-lg pr-1 ring-1 ring-inset ring-ak-rand">
      {hinweis ? <Tooltip text={hinweis} seite="oben" className="flex min-w-0 flex-1">{haupt}</Tooltip> : haupt}
      {/* In der Zeile statt in der Ecke: ohne Markenfarbe setzt sich der Knopf in den Fluss (`merkenHuelleKlasse`). */}
      {isValidElement(eckKnopf) ? cloneElement(eckKnopf as ReactElement<{ farbe?: string }>, { farbe: undefined }) : eckKnopf}
      {aktion}
      {fuss}
    </div>
  )
}
