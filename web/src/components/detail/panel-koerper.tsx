import type { FranchiseMember, Release, Title } from '@shared/types.ts'
import { useLang, type Translate } from '../../lib/i18n.tsx'
import type { NewsletterVerbindung } from '../../lib/newsletterSync.ts'
import { Quellenuebersicht } from '../Quellenuebersicht.tsx'
import { legendeDerZeilen } from './legende-zeilen.ts'
import { KinoBanner } from './kino.tsx'
import { VoiceCast, AehnlicheTitel } from './weitere.tsx'
import { EckdatenAbschnitt, HandlungAbschnitt, TermineAbschnitt } from './abschnitte.tsx'
import { ReihenListe } from './reihen-liste.tsx'
import { AntwortBereichOderNichts } from './kasten-leer.tsx'
import { UnterDerAntwort } from './unter-der-antwort.tsx'
import { SchlagworteAbschnitt } from './Schlagworte.tsx'
import type { Plot } from './plot.ts'
import type { usePanelAntwort } from './panel-antwort.ts'
import type { useReiheZustand } from './panel-reihe-zustand.ts'
import type { useReihenWechsel, useDiscAusgaben } from './panel-laden.ts'
import type { usePanelSynopse } from './panel-synopse.ts'
import { KEYWORD_PREVIEW } from './hilfen.tsx'
import { fragtKinoZuletzt } from './kino-zuletzt.ts'
import { WegeKommen } from './jw-ohne-adresse.tsx'
import { ruheKlasse, usePanelRuhe } from './panel-ruhe.ts'
import type { DetailPanelProps } from './panel-props.ts'

interface PanelKoerperProps extends Pick<DetailPanelProps, 'data' | 'favorites' | 'onToggleFavorite' | 'onFilterBy' | 'onOpenTitle'> {
  title: Title
  today: string
  jetzt: Date
  releases: Release[]
  verbindung: NewsletterVerbindung
  /** Alles, was `usePanelAntwort` aus Titel und Terminen ableitet. */
  a: ReturnType<typeof usePanelAntwort>
  discAusgaben: ReturnType<typeof useDiscAusgaben>
  discZuerst: boolean
  plot: Plot | undefined
  asZiel: string | undefined
  /** Angaben zur Handlung und Aufklapp-Zustände (Schlagworte, Genres). */
  s: ReturnType<typeof usePanelSynopse>
  reihenTeile: FranchiseMember[]
  reihenName: string
  reihe: ReturnType<typeof useReiheZustand>
  wechsel: ReturnType<typeof useReihenWechsel>
}

/** Die Zeichen der Anbieterzeilen („≈“, „laut JustWatch“) stehen unter „Woher diese Angaben stammen“, nicht im Antwortkasten. */
function legendeVon(p: PanelKoerperProps, t: Translate): string | undefined {
  return legendeDerZeilen({ sortiert: p.a.sortiertNachZugang, title: p.title, releases: p.releases, folgenAngabeFuer: p.a.folgenAngabeFuer, t })
}

/** Alles unter der Bühne des Detail-Panels: Antwortkasten, Handlung, Reihe, Termine, Eckdaten, Quellen. */
export function PanelKoerper(p: PanelKoerperProps) {
  const { t } = useLang()
  const ruhe = usePanelRuhe(p.title, fragtKinoZuletzt(p.a.antwort))
  const { title, today, jetzt, releases, favorites, verbindung, onToggleFavorite, a } = p
  return (
    <div className="relative flex flex-col gap-3 px-4 pb-8">
      {/* Antwortzeile: erster Block nach der Bühne; der Kino-Banner trägt die Auskunft, dann schweigt der Kasten (design-regeln/detail-panel-reihenfolge-der-abschnitte-und-ihre-gruende-23.md, „Detail-Panel“). */}
      {title && a.kinoRelease && <KinoBanner release={a.kinoRelease} title={title} today={today} t={t as never} />}
      <WegeKommen.Provider value={ruhe === 'offen'}>
        <AntwortBereichOderNichts
          antwort={a.antwort}
          sortiertNachZugang={a.sortiertNachZugang}
          ohneSprachbeleg={a.ohneSprachbeleg}
          streamReleases={a.streamReleases}
          terminReleases={a.terminReleases}
          title={title}
          t={t}
          today={today}
          jetzt={jetzt}
          wegeHinweis={a.wegeHinweis}
          tvVorbei={a.tvVorbei}
          kastenNotiz={a.kastenNotiz}
          folgenLuecke={a.folgenLuecke}
          verbindung={verbindung}
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
          folgenAngabeFuer={a.folgenAngabeFuer}
          dubZeilen={a.dubZeilen}
          releaseJePlattform={a.releaseJePlattform}
          releases={releases}
          discAusgaben={p.discAusgaben}
          discReleases={a.discReleases}
          discZuerst={p.discZuerst}
        />
      </WegeKommen.Provider>
      <UnterDerAntwort
        data={p.data}
        title={title}
        antwort={a.antwort}
        favorites={favorites}
        ruhe={ruhe}
        handlung={<HandlungAbschnitt plot={p.plot} t={t} />}
        reihe={
          <ReihenListe
            reihenTeile={p.reihenTeile}
            t={t}
            reihenName={p.reihenName}
            title={title}
            favorites={favorites}
            wechsleZu={p.wechsel.wechsleZu}
            reihenSchluessel={p.reihe.reihenSchluessel}
            reiheSuche={p.reihe.reiheSuche}
            setReiheSuche={p.reihe.setReiheSuche}
            titleById={p.data.titleById}
          />
        }
      />
      {/* Reihenfolge der Abschnitte und ihre Gründe (Bedingungsblöcke sichtbar schließen, Termine nur bei Bevorstehendem): design-regeln/detail-panel-reihenfolge-der-abschnitte-und-ihre-gruende-23.md, „Detail-Panel“. */}
      <div className={ruheKlasse(ruhe, 'alles')}>
        <UnterDerReihe {...p} />
      </div>
    </div>
  )
}

/** Die Abschnitte unter der Reihe: Meldungen, Eckdaten, Stimmen, Schlagworte, Ähnliche, Quellen. */
function UnterDerReihe(p: PanelKoerperProps) {
  const { t, tGenre, tKeyword } = useLang()
  const { title, releases, onFilterBy, s } = p
  const keywords = s.allKeywords ? title.keywords : title.keywords.slice(0, KEYWORD_PREVIEW)
  return (
    <>
      <TermineAbschnitt releases={releases} title={title} />
      <EckdatenAbschnitt
        title={title}
        t={t}
        genresOffen={s.genresOffen}
        onFilterBy={onFilterBy}
        tGenre={tGenre}
        setGenresOffen={s.setGenresOffen}
      />
      {title.hasVoices && <VoiceCast titleId={title.id} />}
      <SchlagworteAbschnitt
        title={title}
        t={t}
        keywords={keywords}
        onFilterBy={onFilterBy}
        tKeyword={tKeyword}
        setAllKeywords={s.setAllKeywords}
        allKeywords={s.allKeywords}
      />
      <AehnlicheTitel title={title} data={p.data} onOpenTitle={p.onOpenTitle} />
      <Quellenuebersicht title={title} releases={releases} asZiel={p.asZiel} legende={legendeVon(p, t)} />
    </>
  )
}
