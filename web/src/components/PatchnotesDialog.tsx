import '../lib/i18n-spaet.ts' // Texte der nachgeladenen Ansichten
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Patchnote } from '@shared/patchnotes.ts'
import { addDays, todayIso } from '@shared/time.ts'
import { useEscape } from '../lib/escape.ts'
import { ladePatchnotes, teileNachFassung } from '../lib/patchnotes.ts'
import { PatchNeuladenKasten } from './PatchNeuladenKasten.tsx'
import { PT } from '../lib/patchnotes-texte.ts'
import { PatchFilter, PatchKopf, PatchTagBlock, SCHLIESS_MS, fokusfalle, useWischen } from './patchnotes-teile.tsx'
import { anzahlZeilen, tageVon, type Filter } from '../lib/patchnotes-tage.ts'
import { useFlaechenHinweis } from './hinweis-flaeche.tsx'
import '../patchnotes.css'

/**
 * Dialog „Neu auf der Webseite“ (Richtung A „Patch-Banner“, Daniel 09.10.2026): Desktop zentriert, Handy als Bottom-Sheet.
 * Der Code und die Liste kommen erst beim Klick auf den Knopf (`PatchnotesKnopf`); im Start steht davon nichts.
 */
export default function PatchnotesDialog({ laden, beiZu }: { laden: Promise<Patchnote[]>; beiZu: () => void }) {
  const [liste, setListe] = useState<Patchnote[] | 'fehler' | undefined>()
  const [versuch, setVersuch] = useState(0)
  const [filter, setFilter] = useState<Filter>('alles')
  const [schliesst, setSchliesst] = useState<'' | 'zu' | 'wisch'>('')
  const panel = useRef<HTMLDivElement>(null)
  const titel = useRef<HTMLHeadingElement>(null)
  const listeEl = useRef<HTMLDivElement>(null)
  const hinweis = useFlaechenHinweis()

  useEffect(() => {
    let aktuell = true
    void (versuch ? ladePatchnotes() : laden).then(
      (l) => aktuell && setListe(l),
      () => aktuell && setListe('fehler'),
    )
    return () => void (aktuell = false)
  }, [laden, versuch])

  useEffect(() => titel.current?.focus({ preventScroll: true }), [])

  const schliessen = useCallback(
    (art: 'zu' | 'wisch' = 'zu') => {
      if (schliesst) return
      setSchliesst(art)
      if (art === 'wisch' && panel.current) {
        panel.current.style.transition = `transform ${SCHLIESS_MS}ms ease-in`
        panel.current.style.transform = 'translateY(100%)'
      }
      setTimeout(beiZu, SCHLIESS_MS)
    },
    [schliesst, beiZu],
  )
  const zu = useCallback(() => schliessen(), [schliessen])

  useEscape(true, () => zu(), { ziel: 'document' })

  const wischen = useWischen(panel, () => schliessen('wisch'))
  const alle = useMemo(() => (Array.isArray(liste) ? liste : []), [liste])
  const zaehl = useMemo(() => {
    const zeilen = (f: Filter) => anzahlZeilen(tageVon(alle, f))
    return { alles: zeilen('alles'), feature: zeilen('feature'), bugfix: zeilen('bugfix') }
  }, [alle])
  // Alter Tab: was diese Fassung nicht kennt, steht oben im Kasten „Neuladen für folgende Patches“ (Daniel, 16.12.2026).
  const teile = useMemo(() => teileNachFassung(alle), [alle])
  const tage = useMemo(() => tageVon(teile.bekannt, filter), [teile, filter])
  const neuerTage = useMemo(() => tageVon(teile.neuer, filter), [teile, filter])
  const heute = todayIso()

  return createPortal(
    <div className={`pn-schleier${schliesst ? ` zu ${schliesst === 'wisch' ? 'wisch' : ''}` : ''}`} onClick={(e) => e.target === e.currentTarget && zu()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="pn-titel" className="pn" onKeyDown={(e) => fokusfalle(e, panel.current)}>
        <div className="pn-wisch" {...wischen}>
          <div className="pn-griff" aria-hidden="true" />
          <PatchKopf neuester={alle[0]?.datum} titel={titel} schliessen={zu} />
        </div>
        <PatchFilter filter={filter} setze={(f) => (setFilter(f), listeEl.current?.scrollTo({ top: 0 }))} zaehl={zaehl} />
        <div ref={listeEl} className="pn-liste" {...hinweis.handler}>
          {hinweis.blase}
          {liste === undefined && <div className="pn-leer" role="status">{PT.laden}</div>}
          {liste === 'fehler' && (
            <div className="pn-leer" role="alert">
              {PT.fehler}{' '}
              <button type="button" className="pn-link ak-tz" onClick={() => (setListe(undefined), setVersuch((v) => v + 1))}>
                {PT.nochmal}
              </button>
            </div>
          )}
          <PatchNeuladenKasten tage={neuerTage} heute={heute} schliessen={zu} />
          {Array.isArray(liste) && !tage.length && !neuerTage.length && <div className="pn-leer">{PT.leer}</div>}
          {tage.map((tag, i) => (
            <PatchTagBlock key={tag.datum} tag={tag} index={i} heute={heute} gestern={addDays(heute, -1)} schliessen={zu} />
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}
