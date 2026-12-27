import '../lib/i18n-spaet-news.ts' // Texte dieser Ansicht
import { useCallback, useState } from 'react'
import { NEWS_TAGE } from '@shared/news-fenster.ts'
import { feedUrl, type Dataset } from '../lib/data.ts'
import { useLang } from '../lib/i18n.tsx'
import { datumKurz } from '../lib/news-text.ts'
import { todayIso, addDays } from '@shared/time.ts'
import { KinoKarussell } from './news-kino.tsx'
import { Tooltip } from './ui.tsx'
import { PatchnotesKnopf } from './PatchnotesKnopf.tsx'
import { useGemerkteZahl } from '../lib/reiter-stelle.ts'
import { AELTERE_SCHRITT_TAGE, type NewsGruppe } from '../lib/news-gruppen.ts'
import { NewsFilterKnoepfe } from './news-eintrag.tsx'
import { NewsBilderFrei } from './news-kachel.tsx'
import { NewsTag } from './news-tag.tsx'
import { useNewsListe } from '../lib/use-news-liste.ts'
import { useNewsMeldungen } from '../lib/use-news-meldungen.ts'
import { useNewsAufklappen } from '../lib/use-news-aufklappen.ts'
import { Ladeplatz } from './Ladeplatz.tsx'


/**
 * **Was sich getan hat — ein Anime, ein Tag, eine Zeile.**
 *
 * Daniel am 12.09.2026: „pro tag max 1 eintrag je anime - alle infos zu diesem
 * anime (neue folgen, disc release, ankündigung zu weiteren folgen/staffeln,
 * etc.) müssen unter diesem anime gebündelt aufgelistet sein. und die übersicht
 * muss noch kompakter, damit man nicht so viel scrollen muss. interaktion für
 * mehr details, pills oder sonstige darstellungsweise für übersicht."
 *
 * ## Woher der Aufbau kommt
 *
 * Zehn Listen dieser Art gemessen (Zeilenhöhe und Schriftgrößen im Browser
 * abgelesen, nicht geschätzt): Sentry 119 px, Discourse 88 px, LiveChart
 * 80–92 px, GitHub 64–71 px, Wikipedias erweiterte Letzte Änderungen 22 px.
 * Zwei Befunde tragen diesen Entwurf:
 *
 * 1. **Keine dieser Listen mischt beliebig viele Ereignisarten in eine Zeile.**
 *    Wer feste Arten hat, nimmt Spalten (Sentry: Events/Users; Discourse:
 *    Antworten/Aufrufe); wer wechselnde hat, nimmt Chips. Unsere Arten
 *    schwanken je Tag — also Chips.
 * 2. **Der Zähler ist der Aufklapper** (Wikipedia „3 Änderungen", incident.io
 *    „6 components ⌄"). Aufgeklappt wird **inline**: Der Kontext bleibt stehen,
 *    die Scrollposition auch, und auf einem Touchgerät braucht es keinen
 *    Hover-Zustand, den es dort nicht gibt.
 *
 * Übernommen ist deshalb Sentrys Zeilenaufbau (Bild, zwei Textgrößen, Chips
 * rechts) mit Wikipedias Aufklapper. Gegenüber der ersten Fassung — eine Zeile
 * je Meldung, 58 px — kostet ein Titel mit drei Meldungen an einem Tag jetzt
 * eine Zeile statt drei.
 *
 * **Die Sätze entstehen hier und nicht im Bau**, sonst stünde die deutsche
 * Fassung fest in einer Datei. Kurz in der Übersicht, ausführlich beim
 * Aufklappen: Die Übersicht beantwortet „ist etwas passiert", das Detail
 * „was genau".
 */
export function NewsView({ data, oeffne }: { data: Dataset; oeffne: (titelId: number) => void }): React.JSX.Element {
  const { t } = useLang()
  const [filter, setFilter] = useState<NewsGruppe | null>(null)
  /*
    **Vorn stehen die letzten 14 Tage, Älteres auf Knopfdruck** (Daniel,
    15.09.2026: „news seite auf letzte 14 tage beschränken und für ältere news
    einen button ‚ältere News' anbieten"). Die Filterzähler zählen, was gerade
    gezeigt wird — sonst stünde „Disc 12" über einer Liste mit drei.
  */
  const [aeltereTage, zeigeAeltere] = useGemerkteZahl('news-tage', 0)
  const [gleichOffen, setGleichOffen] = useState<Set<string>>(new Set())
  const grenze = addDays(todayIso(), -NEWS_TAGE - aeltereTage)
  const [bilderFrei, setBilderFrei] = useState(false)
  const beiFrei = useCallback(() => setBilderFrei(true), [])

  const meldungen = useNewsMeldungen(data, aeltereTage > 0)
  const { verlaeufe, jeArt, tage, aeltereGibtEs } = useNewsListe(data, meldungen, grenze, filter)
  const { offen, umschalten } = useNewsAufklappen(oeffne)

  return (
    <section className="mx-auto w-full max-w-5xl px-3 py-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h1 className="text-lg font-semibold text-ak-text">
          {t('news.titel')} <span className="text-xs font-normal text-ak-leise">· {t('news.seit', { datum: datumKurz(grenze) })}</span>
        </h1>
        <Tooltip text={t('news.rssHint')} seite="unten">
          <a href={feedUrl('news.xml')} className="ak-tz text-xs text-ak-leise underline-offset-2 hover:underline">
            RSS
          </a>
        </Tooltip>
      </div>
      <PatchnotesKnopf stand={data.meta.patchnotesStand} />
      <KinoKarussell data={data} oeffne={oeffne} beiFrei={beiFrei} />

      {/* Filterleiste: nur Arten, die wirklich vorkommen (ein leerer Filter ist eine Sackgasse). py-2.5 fängt die 44-px-Trefferfläche (.ak-tz::after) ein, sonst scrollt die Leiste senkrecht; auf dem Handy eine rollbare Reihe statt vier Zeilen Chips. */}
      {meldungen && meldungen.length > 0 && (
        <div className="-mx-3 -mt-2.5 mb-0.5 flex gap-1 overflow-x-auto px-3 py-2.5 max-sm:pr-8 max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-32px),transparent)] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          <NewsFilterKnoepfe setFilter={setFilter} filter={filter} t={t} jeArt={jeArt} />
        </div>
      )}

      {!meldungen && <Ladeplatz />}
      {meldungen && !tage.length && <p className="text-sm text-ak-leise">{t('news.leer')}</p>}

      <NewsBilderFrei value={bilderFrei}>
        {tage.map(([tag, alle]) => (
          <NewsTag
            key={tag}
            tag={tag}
            alle={alle}
            offen={offen}
            gleichOffen={gleichOffen.has(tag)}
            schalteGleich={() => setGleichOffen((alt) => { const neu = new Set(alt); if (!neu.delete(tag)) neu.add(tag); return neu })}
            umschalten={umschalten}
            oeffne={oeffne}
            verlaeufe={verlaeufe}
          />
        ))}
      </NewsBilderFrei>

      {aeltereGibtEs && (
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
