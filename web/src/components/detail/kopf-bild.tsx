import type { Titelart } from '@shared/titelart.ts'
import { ArtStreifen } from './art-zeichen.tsx'
import { bannerBild } from '../../lib/banner-bild.ts'
import { kopfBildFertig } from '../../lib/kopf-bild-signal.ts'

/**
 * Das Bild im Panel-Kopf (Variante B, 12.10.2026). Ohne Banner (962 Titel, `listen/luecken/banner.md`) trägt das Cover selbst den Grund:
 * unscharf, einmalig auf diesem einen Element — sonst nirgends im Panel ein `filter` oder `backdrop-filter`.
 * Seit N-442 (17.12.2026) ein `<img>` statt CSS-Hintergrund: Der Browser fragt es mit hohem Vorrang und in Handybreite (`w780`) an;
 * `object-cover` mit `50% 30%` schneidet wie vorher `background-size: cover` mit `background-position: 50% 30%`. Der Kasten hat
 * feste Höhe (`buehne.tsx`), das Bild liegt absolut darin: kein Layoutsprung. Geladen oder gescheitert gibt es die großen Dateien frei.
 */
const PANEL_GRUND = 'to-ak-flaeche'

export function KopfGrund({ banner, cover }: { banner: string | undefined; cover: string | undefined }) {
  const unscharf = !banner
  /* Ohne Banner und Cover (4 von 3864 Titeln, 17.12.2026) gibt die Frist von `nachKopfBild` die Dateien frei. */
  const bild = banner ? bannerBild(banner) : { src: cover }
  return (
    <>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute ${unscharf ? 'inset-[-24px] scale-[1.15] opacity-90 [filter:blur(22px)_saturate(1.1)]' : 'inset-0'}`}
      >
        {bild.src && (
          <img
            data-kopfbild
            {...bild}
            alt=""
            fetchPriority="high"
            onLoad={kopfBildFertig}
            onError={kopfBildFertig}
            className="size-full object-cover object-[50%_30%]"
          />
        )}
      </div>
      {unscharf && <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[rgba(8,12,18,.28)]" />}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-transparent ${PANEL_GRUND}`} />
    </>
  )
}

const POSTER =
  'pointer-events-auto h-[180px] w-[120px] shrink-0 rounded-xl object-cover shadow-[0_8px_24px_rgba(0,0,0,.35)] ring-2 ring-ak-flaeche min-[512px]:h-[210px] min-[512px]:w-[140px]'

/** Das ganze Cover, unbeschnitten, als Karte; ragt in das Banner (der Kopf legt sie dorthin). Unten darauf der Streifen mit der Art. */
export function Posterkarte({ bild, art, onClick }: { bild: string | undefined; art?: Titelart; onClick: (e: { target: EventTarget }) => void }) {
  return (
    <div className="relative h-fit w-fit self-start">
      {bild ? (
        <img data-poster src={bild} alt="" width={120} height={180} decoding="async" onClick={onClick} className={`${POSTER} block cursor-zoom-in`} />
      ) : (
        <div data-poster aria-hidden="true" className={`${POSTER} bg-ak-flaeche-2`} />
      )}
      {art && <ArtStreifen art={art} />}
    </div>
  )
}

/** Der einzige Knopf auf dem Bild: rund, 44 px, oben rechts. */
export function SchliessenKnopf({ onClose, label }: { onClose: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={label}
      className="absolute right-2 top-2 z-[3] grid size-11 cursor-pointer place-items-center rounded-full bg-[rgba(8,12,18,.72)] text-white transition hover:bg-[rgba(8,12,18,.88)]"
    >
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  )
}
