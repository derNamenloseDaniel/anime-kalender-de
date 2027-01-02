import { useEffect, useMemo, useState } from 'react'
import { PLATFORMS, type GeschichteEintrag, type NewsEintrag, type Release, type Title } from '@shared/types.ts'
import { loadNews, type Dataset } from '../../lib/data.ts'
import { loadGeschichte } from '../../lib/data-panel.ts'
import { useLang } from '../../lib/i18n.tsx'
import { artLabel, datumKurz, newsSatz } from '../../lib/news-text.ts'
import { NEWS_FARBE, NEWS_PUNKT } from '../news-farben.ts'
import { AbgeloestHinweis } from '../news-abgeloest.tsx'
import { QuellenKnopf } from '../beleg-dialog.tsx'
import { Klapptext } from '../klapptext.tsx'
import { NachtragText } from '../news-nachtrag.tsx'
import { todayIso } from '@shared/time.ts'
import { laeuftFuerSlug, meldungenImPanel, mitGeschichte, trenneUeberholte, type Zeile } from './neuigkeiten-regeln.ts'
import { GeschichteZeile } from './geschichte-zeile.tsx'
import { hostVon, istLink } from '@shared/quelle.ts'
import { tagAussage } from '@shared/quelle-tag.ts'
import { GlockeZeichen, PanelKarte } from './panel-karte.tsx'
import { ErstausgabeZeile } from './erstausgabe-zeile.tsx'
import { erstausgabeNeuigkeitTitel } from './antwort-regeln.ts'

/** Wie viele Meldungen ohne Aufklappen zu sehen sind; mit belegter Geschichte fünf (Start, Disc, Abgang, Rückkehr, Messung gehören zusammen). */
const SICHTBAR = 3
const SICHTBAR_MIT_GESCHICHTE = 5

const KNOPF = 'mt-2 min-h-11 cursor-pointer rounded-full border border-ak-rand bg-ak-flaeche-2 px-4 text-t3 font-bold text-ak-text transition hover:border-ak-leise'
const ZEITLEISTE = 'relative flex flex-col gap-3.5 pl-4 before:absolute before:bottom-1 before:left-[3px] before:top-1.5 before:w-px before:bg-ak-rand'

/**
 * **Die News eines Titels stehen auch in seinem Panel**, mit Sprung zur Quelle —
 * nur die des eigenen Titels, neueste zuerst (`meldungenImPanel`).
 */
export function Neuigkeiten({ data, titelId }: { data: Dataset; titelId: number }) {
  const [liste, setListe] = useState<NewsEintrag[] | null>(null)
  const geschichte = useGeschichte(titelId)
  useEffect(() => {
    let aktiv = true
    void loadNews().then((l) => aktiv && setListe(l))
    return () => {
      aktiv = false
    }
  }, [])
  const zeilen = useMemo(
    () => meldungenImPanel(liste ?? [], titelId, todayIso(), laeuftFuerSlug(data.releaseBySlug, todayIso())),
    [liste, titelId, data],
  )
  const erst = erstausgabeNeuigkeitTitel(data, titelId, todayIso())
  return <NeuigkeitenKarte data={data} zeilen={zeilen} erst={erst} geschichte={geschichte} />
}

/** Die belegte Geschichte des Titels; beim Titelwechsel zuerst leer, eine verspätete Antwort des alten Titels zählt nicht. */
function useGeschichte(titelId: number): GeschichteEintrag[] {
  const [geschichte, setGeschichte] = useState<GeschichteEintrag[]>([])
  useEffect(() => {
    let aktiv = true
    setGeschichte([])
    void loadGeschichte(titelId).then((g) => aktiv && setGeschichte(g))
    return () => {
      aktiv = false
    }
  }, [titelId])
  return geschichte
}

/** Geltende Meldungen stehen offen, zurückgezogene und ersetzte hinter einem Aufklapper am Ende. */
export function NeuigkeitenKarte({ data, zeilen, erst: erstausgabe, geschichte = [] }: { data: Dataset; zeilen: Zeile[]; erst?: Title; geschichte?: GeschichteEintrag[] }) {
  const { t } = useLang()
  const [alle, setAlle] = useState(false)
  const [alt, setAlt] = useState(false)
  /* Die Disc steht schon in der Geschichte: die Zeile zur Erstausgabe wäre dieselbe Auskunft. */
  const erst = geschichte.some((g) => g.art === 'disc') ? undefined : erstausgabe
  if (!zeilen.length && !erst && !geschichte.length) return null
  const { gueltig, ueberholt } = trenneUeberholte(zeilen)
  const posten = mitGeschichte(gueltig, geschichte)
  const sichtbar = geschichte.length ? SICHTBAR_MIT_GESCHICHTE : SICHTBAR
  const gezeigt = alle ? posten : posten.slice(0, sichtbar)
  return (
    <PanelKarte symbol={<GlockeZeichen />} titel={t('detail.neuigkeiten')} zaehler={posten.length + (erst ? 1 : 0)} akzent="info">
      {/* Zeitleiste: ein senkrechter Strich, je Meldung ein farbiger Punkt in der Farbe ihrer Art. */}
      {(gezeigt.length > 0 || erst) && (
        <ul className={ZEITLEISTE}>
          {gezeigt.map((p, i) =>
            p.eintrag ? (
              <GeschichteZeile key={`${p.am}-${p.eintrag.art}-${i}`} e={p.eintrag} />
            ) : (
              <NeuigkeitZeile key={`${p.am}-${p.meldung.m.art}-${i}`} z={p.meldung} data={data} />
            ),
          )}
          {erst && (alle || posten.length < sichtbar) && <ErstausgabeZeile title={erst} />}
        </ul>
      )}
      {posten.length > sichtbar && (
        <button type="button" onClick={() => setAlle(!alle)} aria-expanded={alle} className={KNOPF}>
          {alle ? t('filter.showLess') : t('detail.neuigkeitenAlle', { n: posten.length })}
        </button>
      )}
      {ueberholt.length > 0 && (
        <>
          <button type="button" onClick={() => setAlt(!alt)} aria-expanded={alt} className={KNOPF}>
            {alt ? t('filter.showLess') : t(ueberholt.length === 1 ? 'detail.neuigkeitenAltEins' : 'detail.neuigkeitenAlt', { n: ueberholt.length })}
          </button>
          {alt && (
            <ul className={`${ZEITLEISTE} mt-2`}>
              {ueberholt.map((z, i) => (
                <NeuigkeitZeile key={`${z.am}-${z.m.art}-${i}`} z={z} data={data} />
              ))}
            </ul>
          )}
        </>
      )}
    </PanelKarte>
  )
}

function NeuigkeitZeile({ z, data }: { z: Zeile; data: Dataset }) {
  /* Eine geschätzte Meldung hat keine Quelle, die sie belegt — sie sagt es selbst (01.10.2026). */
  const quelle = z.m.geschaetzt ? undefined : quelleFuer(z, data)
  const jahr = new Date().getFullYear().toString()
  const datum = z.am.startsWith(jahr) ? datumKurz(z.am).slice(0, 6) : datumKurz(z.am)
  const abgeloest = Boolean(z.m.ersetzt || z.m.zurueckgezogen)
  const belege = z.m.belege?.length ? z.m.belege : quelle ? [quelle] : []
  return (
    <li className="relative flex flex-col gap-1">
      <span aria-hidden className={`absolute -left-[17px] top-1.5 size-[9px] rounded-full ring-2 ring-ak-flaeche ${NEWS_PUNKT[z.m.art]}`} />
      {/* Kopfzeile: Datum, Art und Quellen — der Text darunter hat die volle Breite. */}
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="shrink-0 rounded-md bg-ak-flaeche-2 px-1.5 py-0.5 text-t5 font-semibold tabular-nums text-ak-text">{datum}</span>
        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-t5 font-semibold ${NEWS_FARBE[z.m.art]}`}>{artLabel(z.m)}</span>
        {/* Eine geschätzte Meldung zeigt keine Quelle — die Seite dahinter nennt den Termin nicht. */}
        {!z.m.geschaetzt && <QuellenKnopf belege={belege} betreff={newsSatz(z.m)} />}
      </span>
      <span className={`text-t4 font-semibold ${abgeloest ? 'text-ak-leise line-through' : 'text-ak-text'}`}>{newsSatz(z.m, z.am)}</span>
      {/* **Lange Vermerke nur aufgeklappt**: Der erste Satz steht da, der
          Rest hinter „mehr" — dieselbe Regel wie im Antwortkasten. */}
      {z.m.hinweis && (z.m.abschnitte?.length ? <div className="text-t4 text-ak-text/75"><NachtragText kurz={z.m.hinweis} abschnitte={z.m.abschnitte} /></div> : <Klapptext text={z.m.hinweis} className="text-t4 text-ak-text/75" />)}
      {abgeloest && <AbgeloestHinweis m={z.m} />}
    </li>
  )
}

/**
 * Wohin „Quelle" führt: der jüngste Beleg des Releases, um den es geht; ohne Beleg die Seite beim
 * Anbieter. Eine Meldung ohne eigenes Release („neu auf Deutsch") nimmt das Release ihres Teils
 * beim genannten Anbieter. Nennt die Meldung einen Tag, zählt keine Quelle, die einen anderen nennt.
 */
export function quelleFuer(z: Zeile, data: Dataset): { url: string; name: string } | undefined {
  /*
    **Eine abgelöste Meldung zeigt ihre *damalige* Quelle** (01.10.2026). Vorher löste das Panel sie
    über das **geltende** Release auf — die durchgestrichene 01.10.-Meldung bekam so den
    Crunchyroll-Link, der den 02.10. nennt. Der Link widersprach der Meldung, an der er stand.
  */
  if (z.m.ersetzt || z.m.zurueckgezogen)
    return istLink(z.m.quelle) ? { url: z.m.quelle, name: hostVon(z.m.quelle) } : undefined
  const release: Release | undefined = z.m.release
    ? data.releaseBySlug.get(z.m.release)
    : data.releases.find((r) => r.titleId === z.teilId && r.platform === z.m.platform)
  if (!release) return anbieterSeite(z, data)
  const tag = z.m.datum
  const fremd = new Set(tag ? release.quellen?.filter((q) => tagAussage(release.platform, q, tag) === 'anderer').map((q) => q.url) : [])
  const beleg = [...(release.quellen ?? [])].filter((q) => istLink(q.url) && !fremd.has(q.url)).sort((a, b) => b.gesehenAm.localeCompare(a.gesehenAm))[0]
  if (beleg) return { url: beleg.url, name: beleg.name }
  const quelle = release.sources.find((u) => istLink(u) && !fremd.has(u))
  if (quelle) return { url: quelle, name: hostVon(quelle) }
  if (release.platformUrl) return { url: release.platformUrl, name: PLATFORMS[release.platform]?.name ?? release.platform }
  return anbieterSeite(z, data)
}

/** „Neu auf Deutsch" hängt oft an keinem Release — dann führt die Quelle zur Serie beim Anbieter. */
function anbieterSeite(z: Zeile, data: Dataset): { url: string; name: string } | undefined {
  const stream = data.titleById.get(z.teilId)?.streams?.find((s) => s.platform === z.m.platform && s.url)
  return stream?.url ? { url: stream.url, name: PLATFORMS[stream.platform]?.name ?? stream.platform } : undefined
}
