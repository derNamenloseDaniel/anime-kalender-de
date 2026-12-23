import { beiBannerKlick, beiCoverKlick, CoverMaximieren, coverVorwaermen } from './cover-max.tsx'
import { anzeigeName } from '@shared/titles.ts'
import { titelartVon } from '@shared/titelart.ts'
import { ArtMarke } from './art-zeichen.tsx'
import { TrailerKino } from './kino.tsx'
import { fskAngabeVon, metaVon, unterzeileVon } from './kopf-texte.ts'
import { Tooltip } from '../ui.tsx'
import { WeitereTitel } from './weitere.tsx'
import { Flaggen } from './flaggen.tsx'
import type { Verweis } from './verweise.ts'
import { PanelAktionen } from './aktionen.tsx'
import { KopfGrund, Posterkarte, SchliessenKnopf } from './kopf-bild.tsx'
import { type Title, type FranchiseMember, type Release } from '@shared/types.ts'
import type { Translate } from '../../lib/i18n.tsx'

/**
 * **Der Kopf: Banner mit Posterkarte** (Daniel, 12.10.2026, Variante B): das Banner oben (200 px, am Rechner 240; ohne Banner das
 * unscharfe Cover), darauf ✕ und die Flaggen; darunter das ganze Poster als Karte, die in das Banner ragt, und der Name daneben.
 * Merken, Teilen, Ausblenden stehen als Reihe darunter. Ein Klick aufs Banner öffnet das Banner, einer aufs Poster das Cover groß.
 */
export function PanelBuehne({ reihenName, teilName, reihenTeile, buehnenBild, grossBild, title, onToggleHidden, favorites, onToggleFavorite, onClose, t, folgenImKasten, eigenerTeil, kinoRelease, asZiel, weitereVerweise }: {
  reihenName: string
  teilName: string
  reihenTeile: FranchiseMember[]
  buehnenBild: string | undefined
  grossBild?: [string, number, number]
  title: Title
  onToggleHidden: (id: number) => void
  favorites: Set<number>
  onToggleFavorite: (id: number) => void
  onClose: () => void
  t: Translate
  folgenImKasten: boolean
  eigenerTeil: FranchiseMember | undefined
  kinoRelease: Release | undefined
  asZiel?: string
  /** aniSearch-Absprünge der anderen Teile einer Anbieter-Staffel (`weitereAnisearchVerweise`). */
  weitereVerweise?: Verweis[]
}) {
  const teil = reihenTeile.length > 1 && teilName !== reihenName ? teilName : undefined
  const unter = unterzeileVon(title, teil, folgenImKasten, t)
  const fsk = fskAngabeVon(title, t)
  const meta = metaVon(title, eigenerTeil, t)
  const art = titelartVon(title)
  return (
    <>
      <div
        data-kopf
        className="relative h-[200px] shrink-0 cursor-zoom-in overflow-hidden bg-ak-flaeche-2 min-[512px]:h-[240px]"
        onClick={beiBannerKlick}
        onPointerEnter={coverVorwaermen}
        onTouchStart={coverVorwaermen}
      >
        <KopfGrund banner={title.bannerImage} cover={buehnenBild} />
        <SchliessenKnopf onClose={onClose} label={t('detail.close')} />
        <Flaggen title={title} ziel={asZiel} t={t} weitere={weitereVerweise} />
      </div>
      <CoverMaximieren bild={buehnenBild} banner={title.bannerImage} gross={grossBild} titel={anzeigeName(title)} />
      <div data-kopfblock className="pointer-events-none relative z-10 -mt-[72px] grid shrink-0 grid-cols-[120px_1fr] gap-3 px-4 pb-3 min-[512px]:-mt-[84px] min-[512px]:grid-cols-[140px_1fr]">
        <Posterkarte bild={buehnenBild} onClick={beiCoverKlick} />
        <div className="min-w-0 pt-[72px] min-[512px]:pt-[84px] [&>*]:pointer-events-auto">
          {art && <ArtMarke art={art} />}
          <Tooltip text={reihenName} seite="unten" fuellend ohneTabHalt>
            <h2 className="line-clamp-2 min-w-0 text-t1 font-bold text-ak-text">
              {reihenName}
            </h2>
          </Tooltip>
          {(unter || fsk) && (
            <p className="mt-1 text-t3 text-ak-leise">
              {unter}
              {unter && fsk ? ' · ' : ''}
              {/* Wirksame Fläche 24 px (WCAG 2.5.8): darunter steht erst die Metazeile, kein anderes Ziel im 24-px-Kreis. */}
              {fsk && (fsk.hinweis ? <Tooltip text={fsk.hinweis} unterstrichen>{fsk.text}</Tooltip> : fsk.text)}
            </p>
          )}
          <div className="mt-1 text-t4 text-ak-leise">
            {meta ? `${meta} · ` : ''}
            <WeitereTitel title={title} />
          </div>
        </div>
      </div>
      <PanelAktionen
        title={title}
        favorites={favorites}
        onToggleFavorite={onToggleFavorite}
        onToggleHidden={onToggleHidden}
        t={t}
        trailer={(title.trailer || kinoRelease) && <TrailerKino trailer={title.trailer} titel={anzeigeName(title)} />}
      />
    </>
  )
}
