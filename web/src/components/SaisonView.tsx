import '../lib/i18n-spaet.ts' // Texte der nachgeladenen Ansichten
import { useEffect, useMemo, useState } from 'react'
import { todayIso } from '@shared/time.ts'
import { loadJson, type Dataset } from '../lib/data.ts'
import { Ladeplatz } from './Ladeplatz.tsx'
import { useLang, type TranslationKey } from '../lib/i18n.tsx'
import { saisonHinweis, saisonText, saisonVon, versetzt, zeilenDerSaison, type SaisonDatei, type SaisonZeile } from '../lib/saison.ts'
import { SAISON_REITER, type SaisonReiter } from '../lib/router.ts'
import { SaisonAusblick } from './SaisonAusblick.tsx'
import { SaisonKarte } from './SaisonKarte.tsx'

const REITER = { jetzt: 'saison.reiterJetzt', zuletzt: 'saison.reiterZuletzt', ausblick: 'saison.reiterAusblick' } as const

/**
 * **Der Saison-Überblick** (Daniel, 07.10.2026, Anordnung 2 mit Reitern): aktuelle, letzte und nächste Anime-Saison in einer Ansicht — was davon auf Deutsch zu sehen ist,
 * ab wann, und wo. Gerechnet wird im Browser aus den Titeln mit Termin (`data.titles`) und der kleinen Datei `saison.json`. Schon Erschienenes steht getrennt von dem, was noch kommt.
 */
export function SaisonView({ data, favorites, oeffne, reiter, setReiter }: {
  data: Dataset
  favorites: Set<number>
  oeffne: (id: number) => void
  reiter: SaisonReiter
  setReiter: (r: SaisonReiter) => void
}) {
  const { t } = useLang()
  const heute = saisonVon(todayIso())
  const saisons = { jetzt: heute, zuletzt: versetzt(heute, -1), ausblick: versetzt(heute, 1) }
  /** undefined = lädt, null = nicht ladbar (die Ansicht steht dann ohne Datei). */
  const [geladen, setDatei] = useState<SaisonDatei | null>()
  const datei = geladen ?? undefined
  useEffect(() => {
    let aktiv = true
    void loadJson<SaisonDatei>('saison.json').then((d) => aktiv && setDatei(d)).catch(() => aktiv && setDatei(null))
    return () => {
      aktiv = false
    }
  }, [])
  /* Mit der Kopfdatei steht nur die laufende Saison (`data.teil`): „Zuletzt“ und „Ausblick“ warten auf die vollen Dateien, die der Reiterwechsel anfordert (`start-daten.ts`). */
  const wartetAufVoll = data.teil === true && reiter !== 'jetzt'
  const zeilen = useMemo(
    () => (reiter === 'ausblick' || wartetAufVoll ? [] : zeilenDerSaison(data.titles, data.releasesByTitle, saisons[reiter], datei)),
    [data, datei, reiter, wartetAufVoll, heute.jahr, heute.saison], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const erschienen = zeilen.filter((z) => z.erschienen)
  /* „Noch offen“ steht für sich: Unter „Kommt noch“ läse es sich wie eine Zusage. */
  const offen = zeilen.filter((z) => z.stufe === 'offen')
  const kommt = zeilen.filter((z) => !z.erschienen && z.stufe !== 'offen')
  const gruppe = (titel: TranslationKey | undefined, liste: SaisonZeile[]) =>
    liste.length > 0 && (
      <div className="mt-4">
        {titel && <h2 className="mb-2 text-sm font-bold text-ak-leise">{t(titel)} <span className="font-normal">· {liste.length}</span></h2>}
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {liste.map((z) => (
            <SaisonKarte key={z.id} z={z} data={data} favorit={favorites.has(z.id)} oeffne={oeffne} />
          ))}
        </ul>
      </div>
    )
  return (
    <section aria-labelledby="saison-titel" className="mx-auto max-w-6xl px-4 py-5">
      <h1 id="saison-titel" className="text-xl font-extrabold">{t('view.saison')}</h1>
      <div role="tablist" className="mt-3 flex flex-wrap gap-2">
        {SAISON_REITER.map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={r === reiter}
            onClick={() => setReiter(r)}
            className={`ak-tz-reiter cursor-pointer rounded-full border px-4 py-1.5 text-sm ${r === reiter ? 'border-ak-gewaehlt bg-ak-gewaehlt font-bold text-ak-auf-gewaehlt' : 'border-ak-rand text-ak-leise hover:border-ak-leise hover:text-ak-text'}`}
          >
            <span className="font-extrabold">{t(REITER[r])}</span>
            {r !== 'ausblick' && <span className="ml-1.5 font-normal">{saisonText(saisons[r])}</span>}
          </button>
        ))}
      </div>
      {geladen === undefined || wartetAufVoll ? (
        <Ladeplatz />
      ) : reiter === 'ausblick' ? (
        <SaisonAusblick data={data} datei={datei} favorites={favorites} oeffne={oeffne} />
      ) : (
        <>
          <p className="mt-3 text-sm text-ak-leise">{saisonHinweis(zeilen, reiter, t)}</p>
          {zeilen.length === 0 && <p className="mt-6 rounded-lg border border-dashed border-ak-rand p-4 text-sm text-ak-leise">{t('saison.leer', { saison: saisonText(saisons[reiter]) })}</p>}
          {gruppe(kommt.length > 0 && erschienen.length > 0 ? 'saison.erschienen' : undefined, erschienen)}
          {gruppe(erschienen.length > 0 ? 'saison.kommt' : undefined, kommt)}
          {gruppe('saison.offen', offen)}
        </>
      )}
    </section>
  )
}
