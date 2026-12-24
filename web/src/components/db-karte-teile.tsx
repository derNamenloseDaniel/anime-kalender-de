/** Teile der Datenbank-Kachel: Cover mit Marken und Knöpfen, Textblock mit Status und Plattform. */

import { CoverStreifen } from './cover-streifen.tsx'
import type { PlatformId, ReleaseStatus, Title } from '@shared/types.ts'
import { useLang, type Translate } from '../lib/i18n.tsx'
import { kuerzungsHinweis } from '../lib/titel-bei-kuerzung.ts'
import { FskBadge, Tooltip, FavoriteStar, HideEye, ShareIcon, StatusBadge, PlatformBadge } from './ui.tsx'
import { kachelCover, kachelBildPlan, type KachelBildPlan } from '../lib/kachel-bild.ts'
import { titelSynchroAngekuendigt } from '@shared/ankuendigung.ts'
import { erscheintErst } from '@shared/logic.ts'
import { TrefferName, FundstellenZeichen } from './Suchtreffer.tsx'
import { anzeigeName } from '@shared/titles.ts'

const KNOPF_GRUND = 'flex flex-col items-center rounded-full bg-[rgba(13,15,20,.72)] p-0.5 text-ak-text ak-immer-dunkel'
const ERST_BEIM_ZEIGEN = 'transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0'

export function KartenText({ main, t, keinDub, favorite, statusZeigen, status, staffel, platform }: {
  main: Title
  t: Translate
  keinDub: boolean
  favorite: boolean
  statusZeigen: boolean
  status: ReleaseStatus
  staffel: string | undefined
  platform: PlatformId | undefined
}) {
  return (
    <>
      <span className="flex items-start gap-0.5">
        <span className="line-clamp-2 text-[13px] font-medium leading-snug text-ak-text" {...kuerzungsHinweis(anzeigeName(main))}>
          <TrefferName text={anzeigeName(main)} schluessel={String(main.id)} />
        </span>
        <FundstellenZeichen text={anzeigeName(main)} schluessel={String(main.id)} />
      </span>
      <span className="text-[11px] text-ak-leise">
        {main.jpYear ?? '—'}
        {main.episodes ? ` · ${t('db.episodes', { count: main.episodes })}` : ''}
      </span>
      <span className="mt-auto flex flex-wrap items-center gap-1">
        {keinDub ? (
          /*
            Kein Status, keine Plattform — beides gibt es nicht, und
            „Termin unbekannt" wäre die falsche Auskunft: Unbekannt
            ist nicht der Termin, sondern ob es je eine Synchro gibt.
            Stattdessen steht hier, wozu die Kachel da ist.
          */
          <span
            className={[
              'text-[11px] leading-snug',
              favorite ? 'font-medium text-ak-favorit-text' : 'text-ak-leise',
            ].join(' ')}
          >
            {favorite ? t('db.noDubWatched') : t('db.noDubWatch')}
          </span>
        ) : (
          <>
            {statusZeigen && <StatusBadge status={status} small />}
            {staffel && <StaffelMarke staffel={staffel} />}
            {platform && <PlatformBadge platform={platform} small />}
          </>
        )}
      </span>
    </>
  )
}

/** „Staffel 2" unter „Läuft jetzt", wo kein Startdatum danebensteht. */
function StaffelMarke({ staffel }: { staffel: string }) {
  return <span className="text-[11px] font-semibold leading-none text-ak-leise">{staffel}</span>
}

export function KartenCover({ main, keinDub, members, t, today, favorite, onToggleFavorite, onToggleHidden, teilbar, share, copiedSlug, grouped, bildPlan, abzeichen, angekuendigtOhneTermin }: {
  main: Title
  keinDub: boolean
  members: Title[]
  t: Translate
  today: string
  favorite: boolean
  onToggleFavorite: (id: number) => void
  onToggleHidden: (id: number) => void
  teilbar: string
  share: (ziel: string, title: string) => Promise<void>
  copiedSlug: string | undefined
  grouped: boolean
  /** Wann das Cover lädt (`kachel-bild.ts`); ohne Angabe: lazy, mit Quelle. */
  bildPlan?: KachelBildPlan
  /** Unter „Demnächst“: Datum groß, Staffel klein darüber, unten links. */
  abzeichen?: { haupt: string; klein?: string }
  /** Unter „Ohne Termin“: der Streifen sagt „Synchro angekündigt“, die Marke oben links entfällt. */
  angekuendigtOhneTermin?: boolean
}) {
  const plan = bildPlan ?? kachelBildPlan(undefined, true)
  return (
    <>
      {main.coverImage && (
        <img
          {...(plan.mitQuelle ? kachelCover(main.coverImage) : {})}
          data-kachel-bild=""
          alt=""
          loading={plan.loading}
          fetchPriority={plan.fetchPriority}
          className={[
            'h-full w-full object-cover transition group-hover:scale-105',
            // Entsättigt statt blass: Ein blasses Bild sieht nach
            // Ladefehler aus, ein graues nach Absicht. Beim Zeigen
            // kommt die Farbe zurück — dann schaut jemand genau hin.
            keinDub ? 'opacity-80 grayscale group-hover:opacity-100 group-hover:grayscale-0' : '',
          ].join(' ')}
        />
      )}
      {/*
        **Ein Cartoon sagt, dass er einer ist.**

        Daniel wollte sie sichtbar haben, nicht versteckt — aber
        ununterscheidbar sollen sie auch nicht sein: Die Seite
        verspricht Anime, und „Avatar" ist keiner im Sinne der
        Datenbanken. Die Marke steht oben, damit sie nicht mit dem
        „ohne Synchro"-Band unten kollidiert; beides zugleich kommt
        vor.
      */}
      <LinkeMarken main={main} angekuendigt={!angekuendigtOhneTermin && keinDub && members.some(titelSynchroAngekuendigt)} />
      <UntererStapel keinDub={keinDub} members={members} t={t} today={today} abzeichen={abzeichen} angekuendigtOhneTermin={angekuendigtOhneTermin} />
      <KartenKnoepfe
        favorite={favorite}
        onToggleFavorite={() => onToggleFavorite(main.id)}
        onToggleHidden={() => onToggleHidden(main.id)}
        onShare={() => share(teilbar, main.titleDe ?? main.titleEn ?? main.titleRomaji ?? '')}
        copied={copiedSlug === teilbar}
      />
      {grouped && members.length > 1 && (
        /*
          Über den Balken statt darauf: Der Hinweis „keine deutsche
          Synchro" läuft über die volle Breite am unteren Rand. Ohne
          das Ausweichen läge die Staffelzahl mitten darin, sobald
          eine Reihe ohne Synchro gebündelt wird — und das tut sie,
          seit der Katalog die Beziehungen mitbringt.
        */
        <span
          className={[
            'absolute right-1 rounded ak-immer-dunkel bg-ak-grund/70 px-1.5 py-0.5 text-[11px] font-semibold text-ak-text',
            keinDub ? 'bottom-7' : 'bottom-1',
          ].join(' ')}
        >
          {t('db.seasons', { count: members.length })}
        </span>
      )}
    </>
  )
}

/** Der Stapel am unteren Rand des Covers: das Abzeichen sitzt immer über dem Streifen, auch wenn der zweizeilig wird. */
function UntererStapel({ keinDub, members, t, today, abzeichen, angekuendigtOhneTermin }: {
  keinDub: boolean
  members: Title[]
  t: Translate
  today: string
  abzeichen?: { haupt: string; klein?: string }
  angekuendigtOhneTermin?: boolean
}) {
  if (!keinDub && !abzeichen) return null
  const streifen = angekuendigtOhneTermin ? 'db.synchroAngekuendigtStreifen' : members.every((m) => erscheintErst(m, today)) ? 'geplant.marke' : 'db.noDubBadge'
  return (
    <span className="absolute inset-x-0 bottom-0 flex flex-col items-start">
      {abzeichen && <Abzeichen {...abzeichen} />}
      {keinDub && (
        <CoverStreifen className="ak-immer-dunkel w-full bg-ak-grund/80 text-[11px] font-semibold text-ak-text backdrop-blur-[1px]">
          {t(streifen)}
        </CoverStreifen>
      )}
    </span>
  )
}

/** Das Abzeichen im Cover: dunkler Grund wie die Uhrzeit-Marke der Wochenkachel, lesbar auf jedem Bild in beiden Themen. */
function Abzeichen({ haupt, klein }: { haupt: string; klein?: string }) {
  return (
    <span data-abzeichen="" className="ak-immer-dunkel mb-1 ml-1 flex max-w-[calc(100%-0.5rem)] flex-col items-start rounded-md bg-[rgba(13,15,20,.85)] px-1.5 py-1 leading-tight tabular-nums text-ak-text">
      {klein && <span className="max-w-full truncate text-[11px] font-semibold">{klein}</span>}
      <span className="max-w-full truncate text-sm font-bold">{haupt}</span>
    </span>
  )
}

/** Marken oben links auf dem Cover: die FSK (eine Angabe, steht immer), darunter ein Cartoon-Hinweis — untereinander, nie nebeneinander. */
function LinkeMarken({ main, angekuendigt }: { main: Title; angekuendigt: boolean }) {
  const { t } = useLang()
  if (main.fsk === undefined && !main.westlich && !angekuendigt) return null
  return (
    <span className="absolute left-1 top-1 flex flex-col items-start gap-1">
      {main.fsk !== undefined && (
        <span onClick={(e) => e.stopPropagation()}>
          <FskBadge fsk={main.fsk} quelle={main.fskQuelle} small />
        </span>
      )}
      {main.westlich && (
        <span className="rounded ak-immer-dunkel bg-ak-rand/90 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ak-text backdrop-blur-[1px]">
          <Tooltip text={t('db.westlichHinweis')} eigenerFokus>
            {t('db.westlich')}
          </Tooltip>
        </span>
      )}
      {angekuendigt && (
        <span className="rounded bg-ak-info-grund px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-ak-info-text ring-1 ring-ak-info/40">
          <Tooltip text={t('antwort.synchroAngekuendigt')} eigenerFokus>
            {t('db.angekuendigt')}
          </Tooltip>
        </span>
      )}
    </span>
  )
}

/**
 * Die Bedienung steht oben rechts immer an derselben Stelle; die FSK-Marke sitzt links (`LinkeMarken`) und schiebt sie nicht mehr.
 *
 * Stern, Auge und Teilen erscheinen wie in der Wochen-Kachel erst beim
 * Zeigen oder per Tastatur — vorher lag ein dunkler Streifen auf jedem Cover, im hellen Thema am auffälligsten.
 * Ein gesetzter Stern bleibt sichtbar. Der Stern ist auf jedem Gerät ein Knopf (28 px, kein zusätzlicher
 * Treffer-Wrapper); Auge und Teilen gibt es auf dem Handy (unter `sm`) im Panel, nicht auf dem Bild.
 */
function KartenKnoepfe({ favorite, onToggleFavorite, onToggleHidden, onShare, copied }: {
  favorite: boolean
  onToggleFavorite: () => void
  onToggleHidden: () => void
  onShare?: () => void
  copied: boolean
}) {
  return (
    <span className="ak-tz-spalte absolute right-1 top-1 flex flex-col items-end gap-1" onClick={(e) => e.stopPropagation()}>
      <span className={`${KNOPF_GRUND} ${favorite ? '' : ERST_BEIM_ZEIGEN}`}>
        <FavoriteStar active={favorite} onToggle={onToggleFavorite} grosseFlaeche />
      </span>
      <span className={`${KNOPF_GRUND} hidden sm:flex ${ERST_BEIM_ZEIGEN}`}>
        <HideEye hidden={false} onToggle={onToggleHidden} />
        {onShare && <ShareIcon onShare={onShare} copied={copied} />}
      </span>
    </span>
  )
}
