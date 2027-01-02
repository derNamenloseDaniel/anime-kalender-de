import { Children, cloneElement, createContext, isValidElement, useContext, useId, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import type { Release, StreamLink } from '@shared/types.ts'
import { PLATFORMS } from '@shared/types.ts'
import { seitenKern } from '@shared/adresse-kern.ts'
import type { PillenZiel } from '@shared/pillen-ziel.ts'
import { primeUebersicht } from '@shared/prime-uebersicht.ts'
import { AnbieterIcon } from '../../lib/anbieter-icon.tsx'
import { useLang } from '../../lib/i18n.tsx'
import { Tooltip } from '../ui.tsx'
import { kanaeleVon, zugangTitel } from './kanal-zeile.ts'
import { hinweisMitKopf } from './nummernluecke-hinweis.tsx'
import { farbeZuAnbieter } from './pillen.tsx'
import { terminZiel, wegZiel } from './pillen-ziel.ts'
import { istVollDeutsch, pilleIstVollDeutsch } from './pille-schild.ts'
import { hatZugang, PrimeZugaenge, type PillenAnbieter } from './prime-zugaenge.tsx'
import type { Gruppe } from './stream-pillen.ts'
import { falteTeile, type Folgen, type TeilAngabe } from './teile-falten.ts'
import { TeileKlappe, type Schild } from './teile-klappe.tsx'

/** Innerhalb einer Sammel-Pille zeichnet sich jede Pille als Zeile (`PillenOption`) im Knopf ihrer Seite. */
export const AlsOption = createContext<{ gruppe: Gruppe | 'sonst' } | null>(null)

interface Angaben {
  anbieter?: PillenAnbieter
  release?: Release
  /** Der nächste Teil eines Wegs (`NaechsterTeil`): er steht auf dessen Seite. */
  s?: StreamLink
  deutschTeil?: boolean
  folgen?: Folgen
  ziel?: PillenZiel
  unten?: ReactNode
  status?: ReactNode
  titel?: string
  titelKopf?: ReactNode
  eckKnopf?: ReactNode
  aktion?: ReactNode
  fuss?: ReactNode
}
const angaben = (p: ReactNode): Angaben => (isValidElement(p) ? (p.props as Angaben) : {})

/** Anbieter einer Pille oder Terminzeile; TV und Kino haben keinen (Sender stehen für sich). */
function anbieterVon(p: ReactNode): PillenAnbieter | undefined {
  const { anbieter, release } = angaben(p)
  if (anbieter) return anbieter
  return release && release.releaseType !== 'disc' && release.platform !== 'tv' && release.platform !== 'kino' ? { id: release.platform, kanal: release.kanal } : undefined
}

/** Wohin eine Pille oder Terminzeile führt; ohne Titelseite `undefined`. */
function adresseVon(p: ReactNode): string | undefined {
  const { ziel, release, s } = angaben(p)
  return (release ? terminZiel(release) : s ? wegZiel(s.platform, s.url) : ziel)?.url
}

/** Trägt der Weg etwas, das nur an ihm stehen kann (eigener Knopf, Fußzeile, Termin, gestalteter Text oder Hinweis)? */
const hatEigenes = (a: Angaben): boolean => Boolean(a.release || a.s || a.eckKnopf || a.aktion || a.fuss || a.titelKopf || (a.unten && typeof a.unten !== 'string'))

/**
 * Woran zwei Wege derselben Seite als dieselbe Auskunft zu erkennen sind: gleiche Folgen, gleiches Schild. Mit eigenem Knopf, eigener Fußzeile oder
 * gestaltetem Text oder Hinweis bleibt ein Weg für sich (`undefined`).
 */
function auskunft(p: ReactNode): string | undefined {
  const a = angaben(p)
  const seite = adresseVon(p)
  if (!seite || hatEigenes(a)) return undefined
  return JSON.stringify([seitenKern(seite), a.unten, isValidElement(a.status) ? a.status.props : null, Boolean(a.anbieter?.kauf)])
}

/** Fasst Wege mit derselben Seite und derselben Auskunft zu einem zusammen, der alle ihre Zugänge nennt (DRAMAtical Murder: Aniverse und Crunchyroll). */
function gleicheAuskunftEinmal(pillen: ReactNode[]): ReactNode[] {
  const je = new Map<string, ReactNode[]>()
  for (const [i, p] of pillen.entries()) {
    const k = auskunft(p) ?? `eigen-${i}`
    je.set(k, [...(je.get(k) ?? []), p])
  }
  return [...je.values()].map((gleiche) => {
    if (gleiche.length < 2) return gleiche[0]
    const alle = gleiche.map((p) => anbieterVon(p)!)
    const anbieter: PillenAnbieter = { ...alle[0]!, kanal: undefined, kanaele: alle.flatMap(kanaeleVon), imPrimeAbo: alle.some((a) => a.imPrimeAbo) }
    return cloneElement(gleiche[0] as ReactElement<Angaben>, { anbieter })
  })
}

/**
 * **Je Bereich eine Pille pro Anbieter** (Daniel, 22.12.2026, Berserk: „pro section soll nur 1 pill pro anbieter stehen, innerhalb der pill
 * zusammengefasst die jeweiligen optionen“). Sagen alle Wege dasselbe und führen auf dieselbe Seite, bleibt die kompakte Pille.
 */
export function jeAnbieterEine(pillen: ReactNode[], gruppe: Gruppe | 'sonst'): ReactNode[] {
  const je = new Map<string, ReactNode[]>()
  for (const p of pillen) {
    const id = anbieterVon(p)?.id
    if (id) je.set(id, [...(je.get(id) ?? []), p])
  }
  return pillen.flatMap((p): ReactNode[] => {
    const id = anbieterVon(p)?.id
    const alle = id ? je.get(id)! : []
    if (alle.length < 2) return [p]
    if (alle[0] !== p) return []
    const wege = gleicheAuskunftEinmal(alle)
    return wege.length < 2 ? wege : [<SammelPille key={`sammel-${gruppe}-${id}`} id={id!} gruppe={gruppe}>{wege}</SammelPille>]
  })
}

/** Die Wege einer Sammel-Pille, sonst die Pille selbst. */
const wegeDarin = (p: ReactNode): ReactNode[] => (isValidElement(p) && p.type === SammelPille ? Children.toArray((p.props as { children: ReactNode }).children) : [p])

/** Alles in diesem Bereich auf Deutsch? In einer Sammel-Pille zählt auch ein Weg, dem nur Folgen fehlen, die ein anderer hat. */
export function alleDeutsch(pillen: ReactNode[]): boolean {
  return pillen.every((p) => {
    const wege = wegeDarin(p)
    return wege.every((k) => pilleIstVollDeutsch(k) || (wege.length > 1 && Boolean(angaben(k).deutschTeil)))
  })
}

/** Ein Teil auf Deutsch, ein Teil offen: Dann sagt es der Kopf nicht für alle, und die deutschen Wege (auch mit nur einem Teil der Folgen) tragen ihr Schild selbst. */
export const teilsDeutsch = (pillen: ReactNode[]): boolean =>
  !alleDeutsch(pillen) && pillen.flatMap(wegeDarin).some((k) => pilleIstVollDeutsch(k) || Boolean(angaben(k).deutschTeil))

/** Die Wege je Seite, in der Reihenfolge der ersten Nennung; ein Weg ohne Adresse steht für sich. „In Prime enthalten“ kommt zuerst. */
function jeSeite(wege: ReactNode[]): ReactNode[][] {
  const je = new Map<string, ReactNode[]>()
  for (const [i, p] of wege.entries()) {
    const seite = adresseVon(p)
    const k = seite ? seitenKern(seite) : `ohne-${i}`
    je.set(k, [...(je.get(k) ?? []), p])
  }
  const rang = (s: ReactNode[]): number => (s.some((p) => anbieterVon(p)?.imPrimeAbo) ? 0 : 1)
  return [...je.values()].sort((a, b) => rang(a) - rang(b))
}

/** Das Schild einer Pille; die Blase „ab …“ (`AbBlase`) hat keine `art`. */
const schildVon = (a: Angaben): Schild | undefined => (isValidElement(a.status) ? (a.status as Schild) : undefined)

/** Was ein Weg zur Zeile über den eingeklappten Teilen beiträgt; `undefined` bei einer Seite, die sichtbar bleibt (ohne belegte Folgen, geschätzt, mit etwas Eigenem). */
function teilAngabe(p: ReactNode): TeilAngabe | undefined {
  const a = angaben(p)
  const art = schildVon(a)?.props.art
  if (!a.folgen || !art || !adresseVon(p) || hatEigenes(a) || String(a.unten ?? '').startsWith('≈')) return undefined
  const { imPrimeAbo, kauf } = a.anbieter ?? {}
  return { folgen: a.folgen, gruppe: JSON.stringify([Boolean(imPrimeAbo), kanaeleVon(a.anbieter).sort(), Boolean(kauf), istVollDeutsch(art) ? 'deutsch' : art]) }
}

const SEITEN_RASTER = 'grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-1.5'

/** Die Knöpfe einer Sammel-Pille, je Seite einer; viele Teile klappen unter eine Zeile ein (`falteTeile`). */
function Seiten({ wege, mitKauf }: { wege: ReactNode[]; mitKauf: boolean }) {
  const seiten = jeSeite(wege)
  const gefaltet = falteTeile(seiten, teilAngabe)
  const knoepfe = (liste: ReactNode[][]): ReactNode[] => liste.map((s, i) => <SeitenKnopf key={i} wege={s} />)
  if (!gefaltet) return <div className={SEITEN_RASTER}>{knoepfe(seiten)}</div>
  const { teile, rest, zeilen } = gefaltet
  return (
    <>
      {/* Mit dem Schlüssel klappt der nächste Titel im selben Panel wieder zu. */}
      <TeileKlappe key={adresseVon(teile[0]![0])} mitKauf={mitKauf} raster={SEITEN_RASTER} zeilen={zeilen.map(({ weg, folgen, anzahl }) => ({ anbieter: anbieterVon(weg), schild: schildVon(angaben(weg))!, folgen, anzahl }))}>
        {knoepfe(teile)}
      </TeileKlappe>
      {rest.length > 0 && <div className={SEITEN_RASTER}>{knoepfe(rest)}</div>}
    </>
  )
}

function SammelPille({ id, gruppe, children }: { id: PillenAnbieter['id']; gruppe: Gruppe | 'sonst'; children: ReactNode }) {
  const plattform = Object.hasOwn(PLATFORMS, id) ? PLATFORMS[id as keyof typeof PLATFORMS] : undefined
  const color = plattform?.color ?? farbeZuAnbieter(id)
  return (
    <div
      data-pille
      data-sammel-pille={id}
      /* Ohne Markenfarbe durchsichtig: eine fehlende Variable machte den ganzen Schatten samt Ring ungültig. */
      style={{ '--marke': color ?? 'transparent' } as CSSProperties}
      className="flex w-full min-w-0 flex-col gap-1.5 rounded-xl bg-ak-pille p-1.5 pl-2.5 text-ak-text shadow-[inset_0_0_0_1px_var(--pille-ring-wert),inset_3px_0_0_var(--marke)]"
    >
      <div className="flex min-w-0 items-center gap-x-1.5">
        <span className="flex shrink-0 items-center" style={{ color }}>
          <AnbieterIcon was={id} />
        </span>
        <span className="text-t4 font-semibold">{plattform?.name ?? id}</span>
      </div>
      <AlsOption.Provider value={{ gruppe }}>
        <Seiten wege={Children.toArray(children)} mitKauf={gruppe !== 'kauf'} />
      </AlsOption.Provider>
    </div>
  )
}

/** Der Pfeil sagt: Dieser Kasten führt zur Seite des Anbieters. */
function Absprung() {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0 text-ak-leise" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 2.5h5.5V8M9.2 2.8L2.8 9.2" />
    </svg>
  )
}

/**
 * **Eine Seite des Anbieters, ein Knopf** (Daniel, 23.12.2026, DRAMAtical Murder: „wenn ein klick zum selben ziel führt sollte das auch
 * zusammengefasst werden“). Der Link liegt über der ganzen Fläche, die Wege stehen als Zeilen darin; Kalenderknöpfe liegen über dem Link.
 */
function SeitenKnopf({ wege }: { wege: ReactNode[] }) {
  const { t } = useLang()
  const id = useId()
  const href = primeUebersicht(adresseVon(wege[0])) || undefined
  const text = [...new Set(wege.flatMap((p) => [angaben(p).titel, ...zugangTitel(anbieterVon(p), t)]).filter(Boolean))].join('\n')
  const koepfe = wege.flatMap((p) => angaben(p).titelKopf ?? [])
  const hinweis = hinweisMitKopf(koepfe.length ? Children.toArray(koepfe) : undefined, text || undefined)
  const link = href && <a href={href} target="_blank" rel="noreferrer noopener" aria-labelledby={id} className="absolute inset-0 rounded-lg" />
  return (
    <div data-seite className={`relative flex min-h-11 min-w-0 items-center gap-1 rounded-lg px-2 py-1.5 ring-1 ring-inset ring-ak-rand ${href ? 'transition hover:bg-ak-pille-hover' : ''}`}>
      {link && (hinweis ? <Tooltip text={hinweis} seite="oben" className="!absolute inset-0 [&>span]:!static">{link}</Tooltip> : link)}
      <div id={id} className="flex min-w-0 flex-1 flex-col gap-1">{wege}</div>
      {href && <Absprung />}
    </div>
  )
}

/** Ein Weg als Zeile im Knopf seiner Seite: Zugänge, Folgen, nächster Teil; der Kalenderknopf nur, wo etwas aussteht. */
export function PillenOption({ name, anbieter, ziel, unten, status, stumm, durchgestrichen, eckKnopf, aktion, fuss }: {
  name: ReactNode
  anbieter?: PillenAnbieter
  ziel?: PillenZiel
  unten?: ReactNode
  status?: ReactNode
  /** Das Schild zeichnet nichts Sichtbares (`schildSichtbar`): ohne Folgen und Zugang trägt die Zeile dann den Namen, sonst wäre sie leer. */
  stumm?: boolean
  durchgestrichen?: boolean
  eckKnopf?: ReactNode
  aktion?: ReactNode
  fuss?: ReactNode
}) {
  const { t } = useLang()
  const mitKauf = useContext(AlsOption)!.gruppe !== 'kauf'
  const leer = !hatZugang(anbieter, mitKauf) && !unten && (!status || stumm)
  /* In der Zeile statt in der Ecke: ohne Markenfarbe setzt sich der Knopf in den Fluss (`merkenHuelleKlasse`). */
  const knopf = isValidElement(eckKnopf) ? cloneElement(eckKnopf as ReactElement<{ farbe?: string }>, { farbe: undefined }) : eckKnopf
  return (
    <div data-option={anbieter?.kanal ?? ''} className="flex min-w-0 items-center gap-1">
      <span className={`flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-t5 text-ak-leise ${durchgestrichen ? 'line-through opacity-70' : ''}`}>
        <PrimeZugaenge anbieter={anbieter} mitKauf={mitKauf} />
        {leer && <b className="font-semibold text-ak-text">{name}</b>}
        {status}
        {unten}
        {!ziel?.url && !fuss && <span data-link-folgt>{t('detail.linkFolgt')}</span>}
      </span>
      {(knopf || aktion || fuss) && <span className="relative z-10 flex shrink-0 items-center">{knopf}{aktion}{fuss}</span>}
    </div>
  )
}
