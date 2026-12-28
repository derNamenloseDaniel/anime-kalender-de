import '../lib/i18n-spaet-news.ts' // Texte dieser Ansicht
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { aufmacherAus, gesichterJeTag } from '@shared/news-aufmacher.ts'
import { NEWS_TAGE } from '@shared/news-fenster.ts'
import { addDays, todayIso } from '@shared/time.ts'
import type { NewsEintrag } from '@shared/types.ts'
import { feedUrl, type Dataset } from '../lib/data.ts'
import { istAusgeblendet } from '../lib/ecchi.ts'
import { useLang } from '../lib/i18n.tsx'
import { AELTERE_SCHRITT_TAGE, type NewsGruppe } from '../lib/news-gruppen.ts'
import { datumKurz } from '../lib/news-text.ts'
import { stelleVon, useGemerkteZahl } from '../lib/reiter-stelle.ts'
import { useBildGezeichnet } from '../lib/use-bild-gezeichnet.ts'
import { useKachelBilderFrei } from '../lib/use-kachel-bilder.ts'
import { useNewsAufklappen } from '../lib/use-news-aufklappen.ts'
import { useNewsListe } from '../lib/use-news-liste.ts'
import { useNewsMeldungen } from '../lib/use-news-meldungen.ts'
import { Ladeplatz } from './Ladeplatz.tsx'
import { NewsAufmacher } from './news-aufmacher.tsx'
import { NewsAusgabe } from './news-ausgabe.tsx'
import { NewsFilterKnoepfe } from './news-eintrag.tsx'
import { NewsFavoriten } from './news-favoriten.tsx'
import { NewsBilderFrei } from './news-kachel.tsx'
import { NewsKino, newsSpaetVorab } from './news-spaet-lazy.tsx'
import { PatchnotesKnopf } from './PatchnotesKnopf.tsx'
import { Tooltip } from './ui.tsx'

const KEINE: ReadonlySet<number> = new Set()

/** Die großen Kacheln; ob die übrigen Bilder laden dürfen, sobald die größte zu sehen ist (ohne Kachel sofort). */
function useAufmacher(data: Dataset, meldungen: NewsEintrag[] | null) {
  const heute = todayIso()
  const liste = useMemo(() => aufmacherAus(meldungen ?? [], heute, (id) => istAusgeblendet(data.titleById.get(id))), [meldungen, heute, data])
  const bereich = useRef<HTMLDivElement>(null)
  const gezeichnet = useKachelBilderFrei(bereich, true)
  return { liste, bereich, frei: gezeichnet || (meldungen !== null && !liste.length) }
}

/**
 * Was die Seite zuerst zeigt, und wann der Rest kommt (`news-rest.json`, das Paket `news-spaet.tsx`): sobald das größte Bild zu sehen ist, mit `sofort` (ein Filter) gleich.
 * `daten`: der Datensatz dazu; der volle geht vor.
 */
function useNewsTeile(data: Dataset, aeltere: boolean, sofort: boolean) {
  const { meldungen, erst, daten: ausschnitt, holeRest } = useNewsMeldungen(data, aeltere)
  const daten = (data.teil && ausschnitt) || data
  const { liste: grosse, bereich, frei } = useAufmacher(daten, meldungen)
  const gezeichnet = useBildGezeichnet(bereich, meldungen !== null)
  const weiter = gezeichnet || sofort
  useEffect(() => {
    if (!weiter) return
    void newsSpaetVorab()
    holeRest()
  }, [weiter, holeRest])
  return { meldungen, erst, daten, grosse, bereich, gezeichnet, frei }
}

/**
 * Nur Arten, die wirklich vorkommen (ein leerer Filter ist eine Sackgasse). py-2.5 fängt die 44-px-Trefferfläche (.ak-tz::after) ein, sonst scrollt die Leiste
 * senkrecht; auf dem Handy eine rollbare Reihe statt vier Zeilen Chips.
 */
function Filterleiste(p: Omit<Parameters<typeof NewsFilterKnoepfe>[0], 't'>) {
  const { t } = useLang()
  return (
    <div className="-mx-3 -mt-2.5 mb-0.5 flex gap-1 overflow-x-auto px-3 py-2.5 max-sm:pr-8 max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-32px),transparent)] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      <NewsFilterKnoepfe {...p} t={t} />
    </div>
  )
}

/**
 * **Die News-Seite** (Neubau, Daniel, 27.12.2026: „Masse an News lesbarer für user machen, wichtigstes auf einen blick … mach vorfreude, evtl riesige kacheln“).
 *
 * Zwei Leseweisen auf einer Seite: Oben steht groß, worauf man sich freuen kann (`shared/news-aufmacher.ts`), darunter je Tag eine Ausgabe mit einem Gesicht und
 * Bündeln, deren Überschrift aus dem Zusammenhang kommt (`lib/news-buendel.ts`); die Masse liegt hinter Einklappern, die sagen, was in ihnen steht.
 * Vorbilder und Herleitung: `docs/wissen/news-plan/neubau-der-news-seite-27-12-2026.md`.
 *
 * **Die Sätze entstehen hier und nicht im Bau**, sonst stünde die deutsche Fassung fest in einer Datei.
 */
export function NewsView({ data, favorites = KEINE, oeffne }: { data: Dataset; favorites?: ReadonlySet<number>; oeffne: (titelId: number) => void }): React.JSX.Element {
  const { t } = useLang()
  const [filter, setFilter] = useState<NewsGruppe | null>(null)
  /* Vorn stehen die letzten 14 Tage, Älteres auf Knopfdruck (Daniel, 15.09.2026). Die Filterzähler zählen, was gerade gezeigt wird. */
  const [aeltereTage, zeigeAeltere] = useGemerkteZahl('news-tage', 0)
  const [buendelOffen, setBuendelOffen] = useState<Set<string>>(new Set())
  const grenze = addDays(todayIso(), -NEWS_TAGE - aeltereTage)
  const { meldungen, erst, daten, grosse, bereich, gezeichnet, frei } = useNewsTeile(data, aeltereTage > 0, filter !== null)
  const { verlaeufe, jeArt, tage, aeltereGibtEs } = useNewsListe(daten, meldungen, grenze, filter, erst)
  const { offen, umschalten } = useNewsAufklappen(oeffne)
  const schalteBuendel = (k: string) => setBuendelOffen((alt) => { const neu = new Set(alt); if (!neu.delete(k)) neu.add(k); return neu })
  const gesichter = useMemo(() => (filter ? undefined : gesichterJeTag(tage, new Set(grosse.map((a) => a.e.titelId)))), [grosse, tage, filter])
  /* Zurück im Reiter: gleich alles, damit die gemerkte Stelle (`reiter-stelle.ts`) schon da ist. */
  const [zurueck] = useState(() => stelleVon('news') !== undefined)
  const kino = filter ? null : <NewsKino data={daten} oeffne={oeffne} frei={frei} />

  return (
    <section className="mx-auto w-full max-w-5xl px-3 py-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h1 className="font-display text-[26px] leading-tight font-bold tracking-[-0.02em] text-ak-text sm:text-[34px]">{t(grosse.length ? 'news.titel' : 'news.liste')}</h1>
        <Tooltip text={t('news.rssHint')} seite="unten">
          <a href={feedUrl('news.xml')} className="ak-tz text-xs text-ak-leise underline-offset-2 hover:underline">
            RSS
          </a>
        </Tooltip>
      </div>
      <div ref={bereich}>
        <NewsAufmacher liste={grosse} gezeichnet={gezeichnet} frei={frei} oeffne={oeffne} />
      </div>
      <NewsBilderFrei value={frei}>
        <NewsFavoriten tage={tage} favorites={favorites} offen={offen} umschalten={umschalten} oeffne={oeffne} verlaeufe={verlaeufe} />

        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
          {/* Ohne große Kachel steht „Was sich getan hat“ schon oben. */}
          <h2 className="mb-2 font-display text-t1 font-bold tracking-[-0.01em] text-ak-text">
            {grosse.length > 0 && t('news.liste')} <span className="font-sans text-t4 font-normal text-ak-leise">{t('news.seit', { datum: datumKurz(grenze) })}</span>
          </h2>
          <PatchnotesKnopf stand={data.meta.patchnotesStand} />
        </div>
        {meldungen && meldungen.length > 0 && <Filterleiste setFilter={setFilter} filter={filter} jeArt={jeArt} />}

        {!meldungen && <Ladeplatz />}
        {meldungen && !erst && !tage.length && <p className="text-sm text-ak-leise">{t('news.leer')}</p>}

        {/* Vor der großen Kachel nur die neueste Ausgabe: Alle auf einmal zu zeichnen hielte am Handy ihr Bild auf. */}
        {(frei || zurueck || filter ? tage : tage.slice(0, 1)).map(([tag, alle], i) => (
          <Fragment key={tag}>
            <NewsAusgabe
              tag={tag}
              alle={alle}
              offen={offen}
              buendelOffen={buendelOffen}
              schalteBuendel={schalteBuendel}
              umschalten={umschalten}
              oeffne={oeffne}
              verlaeufe={verlaeufe}
              gesicht={gesichter?.get(tag)}
              filter={filter}
            />
            {/* Das Kino steht zwischen der neuesten Ausgabe und den älteren. */}
            {i === 0 && kino}
          </Fragment>
        ))}
        {!tage.length && kino}
        {erst && filter && <Ladeplatz />}
      </NewsBilderFrei>

      {!erst && aeltereGibtEs && (
        <button
          type="button"
          onClick={() => zeigeAeltere(AELTERE_SCHRITT_TAGE)}
          className="ak-tz mt-1 w-full rounded-lg border border-ak-rand py-2 text-sm text-ak-leise transition hover:bg-ak-flaeche-2"
        >
          {t('news.aeltere', { datum: datumKurz(addDays(grenze, -AELTERE_SCHRITT_TAGE)) })}
        </button>
      )}
    </section>
  )
}
