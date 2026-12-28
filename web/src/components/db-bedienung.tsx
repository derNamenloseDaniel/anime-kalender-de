import { Fragment, useRef, useState, type ReactNode } from 'react'
import { useLang, type TranslationKey } from '../lib/i18n.tsx'
import type { RelevanzArt } from '../lib/db-relevanz.ts'
import type { DbSort } from '../lib/router.ts'
import { DbKopfzeile } from './db-kopfzeile.tsx'
import type { DbKarteProps } from './db-karte.tsx'
import { DbKarteGemerkt as DbKarte } from './db-karte-gemerkt.tsx'
import type { ListenEintrag, ListenZahlen } from '../lib/db-liste.ts'
import { DemnaechstBereiche } from './db-demnaechst.tsx'
import { EcchiHinweis } from './EcchiHinweis.tsx'
import { kachelBildPlan } from '../lib/kachel-bild.ts'
import { useKachelBilderFrei } from '../lib/use-kachel-bilder.ts'
import { stelleVon } from '../lib/reiter-stelle.ts'

/** Zählzeile links, Sortierung rechts. */
export function DbZaehlzeile({ ergebnisse, mitSynchro, suche, sort, onSortChange, hinweis }: {
  ergebnisse: number
  mitSynchro: number
  suche: string
  sort: DbSort
  onSortChange: (next: DbSort) => void
  /** Der Hinweis auf Treffer ohne Synchro: steht in derselben Zeile hinter der Zählung. */
  hinweis?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ak-leise">
      {hinweis ? (
        <span className="min-w-0 text-sm leading-7">
          <span className="inline-flex align-middle"><DbKopfzeile ergebnisse={ergebnisse} mitSynchro={mitSynchro} suche={suche} /></span>{' '}
          {hinweis}
        </span>
      ) : (
        <DbKopfzeile ergebnisse={ergebnisse} mitSynchro={mitSynchro} suche={suche} />
      )}
      <DbSortWahl sort={sort} onChange={onSortChange} suche={!!suche.trim()} />
    </div>
  )
}

const GRUPPEN_TEXT: Record<RelevanzArt, { schluessel: TranslationKey; farbe: string }> = {
  laeuft: { schluessel: 'db.gruppeLaeuft', farbe: 'text-ak-gut-text' },
  bald: { schluessel: 'db.gruppeBald', farbe: 'text-ak-info-text' },
  erschienen: { schluessel: 'db.gruppeErschienen', farbe: 'text-ak-leise' },
  unbekannt: { schluessel: 'db.gruppeUnbekannt', farbe: 'text-ak-leise' },
}

/** Überschrift einer Gruppe in der Relevanz-Ansicht; sie trägt den Status, den die Kachel dann nicht wiederholt. */
export function DbGruppenKopf({ art, zahl }: { art: RelevanzArt; zahl: number }) {
  const { t } = useLang()
  const g = GRUPPEN_TEXT[art]
  return (
    <h2 className={`col-span-full mt-2 border-b border-ak-linie pb-1 text-sm font-semibold first:mt-0 ${g.farbe}`}>
      {t(g.schluessel)} <span className="font-normal text-ak-leise">· {zahl.toLocaleString('de-DE')}</span>
    </h2>
  )
}

/** Die Sortierwahl über dem Raster; „Relevanz" ist die Vorgabe (mit Suche: Treffergüte, sonst Gruppen). */
export function DbSortWahl({ sort, onChange, suche, kompakt }: { sort: DbSort; onChange: (next: DbSort) => void; suche: boolean; kompakt?: boolean }) {
  const { t } = useLang()
  return (
    <label className="ak-tz-feld ml-auto flex cursor-pointer items-center gap-2">
      <span className="hidden sm:inline">{t('db.sort')}</span>
      <select
        value={sort}
        aria-label={t('db.sort')}
        onChange={(e) => onChange(e.target.value as DbSort)}
        className={['cursor-pointer border border-ak-rand bg-ak-flaeche px-2 py-1 text-sm', kompakt ? 'h-11 w-28 rounded-full' : 'rounded-md'].filter(Boolean).join(' ')}
      >
        <option value="relevanz">{t(suche ? 'db.sortRelevanz' : 'db.sortRelevanzGruppen')}</option>
        <option value="titel">{t('db.sortTitle')}</option>
        <option value="jahr">{t('db.sortYear')}</option>
        <option value="score">{t('db.sortScore')}</option>
      </select>
    </label>
  )
}

/**
 * Kein Treffer: Die Zählzeile sagt schon „0 Ergebnisse für …" — hier steht nur, was jetzt helfen kann. Leise, ohne
 * Signalfarbe; der Schalter für den Bestand ohne Synchro als Knopf, weil er der häufigste Grund für eine leere Liste ist.
 * Passt ein ausgeblendeter Ecchi-Titel (`versteckt`), steht nur das da: Die Schreibweise stimmt dann schon.
 */
export function DbLeer({ versteckt, ohneSynchro, onOhneSynchro }: { versteckt: number; ohneSynchro: boolean; onOhneSynchro: () => void }) {
  const { t } = useLang()
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-ak-rand px-6 py-10 text-center">
      {versteckt ? <EcchiHinweis anzahl={versteckt} /> : <p className="text-sm text-ak-leise">{t('db.leerTipps')}</p>}
      {!versteckt && !ohneSynchro && (
        <button
          type="button"
          onClick={onOhneSynchro}
          className="cursor-pointer rounded-full border border-ak-rand px-4 py-2 text-sm font-semibold text-ak-text transition hover:border-ak-leise hover:bg-ak-flaeche-2"
        >
          {t('db.leerOhneSynchro')}
        </button>
      )}
    </div>
  )
}

/** „N weitere anzeigen" unter dem Raster. */
export function MehrKnopf({ schritt, rest, onClick }: { schritt: number; rest: number; onClick: () => void }) {
  const { t } = useLang()
  return (
    <button
      type="button"
      onClick={onClick}
      className="ak-tz mx-auto cursor-pointer rounded-lg border border-ak-rand px-4 py-2 text-sm font-medium text-ak-leise transition hover:bg-ak-flaeche-2"
    >
      {t('db.more', { count: Math.min(schritt, rest) })}
      <span className="ml-2 text-xs text-ak-leise">{t('db.remaining', { count: rest })}</span>
    </button>
  )
}

/** Das Kachelraster der Datenbank, in der Relevanz-Ansicht mit Gruppenüberschriften; „Demnächst“ teilt sich in Bereiche. */
export function DbRaster({ liste, zahlen, platz, ...rest }: Omit<DbKarteProps, 'main' | 'members' | 'gruppe' | 'ab' | 'titelId' | 'staffel' | 'bildPlan' | 'demnaechst' | 'nr'> & {
  liste: ListenEintrag[]
  zahlen: ListenZahlen
  /** Höhe der Karten, die bei der Rückkehr erst nach dem ersten Bild kommen (`usePlatzhalter`). */
  platz?: Map<number, number>
}) {
  const wurzel = useRef<HTMLDivElement>(null)
  /* Wer zurückkommt, steht vielleicht tief in der Liste: Dort warteten die Bilder sonst bis zur Frist auf die ersten Kacheln, die niemand sieht. */
  const [zurueck] = useState(() => stelleVon('datenbank') !== undefined)
  const bilderFrei = useKachelBilderFrei(wurzel) || zurueck
  const karte = ({ main, members, art, ab, titelId, staffel, bereich, auchDisc, zeitraum }: ListenEintrag, i: number) => platz?.has(i) ? <div aria-hidden="true" data-karte={i} style={{ height: platz.get(i) }} className="rounded-xl border border-ak-rand bg-ak-flaeche" /> : (
    <DbKarte nr={i} main={main} members={members} gruppe={art} ab={ab} titelId={titelId} staffel={staffel} demnaechst={bereich && { bereich, auchDisc, zeitraum }} bildPlan={kachelBildPlan(i, bilderFrei)} {...rest} />
  )
  /* Die Kacheln mit Bereich stehen am Stück (`ordneListe`): die erste zeichnet den ganzen Block. */
  const bald = liste.filter((e) => e.bereich)
  const erste = liste.findIndex((e) => e.bereich)
  return (
    <div ref={wurzel} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
      {liste.map((e, i) => {
        if (e.bereich && i !== erste) return null
        return (
          <Fragment key={`${e.art ?? ''}-${e.main.id}`}>
            {e.art && e.art !== liste[i - 1]?.art && <DbGruppenKopf art={e.art} zahl={zahlen[e.art] ?? 0} />}
            {e.bereich ? <DemnaechstBereiche eintraege={bald} zahlen={zahlen} karte={(x, n) => karte(x, erste + n)} /> : karte(e, i)}
          </Fragment>
        )
      })}
    </div>
  )
}
