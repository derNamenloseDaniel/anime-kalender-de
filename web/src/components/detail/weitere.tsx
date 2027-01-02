import { type Title } from '@shared/types.ts'
import { AufklappKopf } from './aufklapp-kopf.tsx'
import { useLang, type Translate } from '../../lib/i18n.tsx'
import { kuerzungsHinweis } from '../../lib/titel-bei-kuerzung.ts'
import { useState, Fragment, useEffect, useRef, useMemo } from 'react'
import { eindeutschenStaffel, anzeigeName } from '@shared/titles.ts'
import { type Dataset, loadCartoons, loadAllTitles } from '../../lib/data.ts'
import { type Voices, loadVoices } from '../../lib/data-panel.ts'
import { aehnlicheTitel } from '@shared/aehnlich.ts'
import { coverBild } from '../../lib/cover.ts'
import { useHoverCover } from '../kalender/HoverCover.tsx'
import { Tooltip } from '../ui.tsx'

/** „1 weitere Schreibweise“, „3 weitere Schreibweisen“. */
export const schreibweisenText = (n: number, t: Translate): string => t(n === 1 ? 'detail.otherTitle' : 'detail.otherTitles', { count: n })

/**
 * Alle weiteren Schreibweisen eines Titels — eingeklappt, an einer Stelle.
 *
 * Nach dem Muster von MyAnimeLists „Alternative Titles": ein Aufklapper statt
 * dauerhaft sichtbarer Zeilen. Wer die Umschrift oder die Originalschrift sucht,
 * findet sie in einem Klick; alle anderen bekommen zwei Zeilen weniger, die sie
 * nie gelesen hätten.
 *
 * Die Regel „infos nie verstecken" ist damit nicht
 * verletzt, sondern befolgt: Verstecken hieße weglassen oder hinter ein Symbol
 * ohne Beschriftung packen. Hier steht ausgeschrieben, was drin ist, samt
 * Anzahl — genau das, was MAL mit „More titles" tut.
 */
export function WeitereTitel({ title }: { title: Title }) {
  const { t } = useLang()
  const [offen, setOffen] = useState(false)
  const weitere = weitereSchreibweisen(title, t)
  if (!weitere.length) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOffen((o) => !o)}
        className="-my-3 inline-flex min-h-11 cursor-pointer items-center text-ak-leise underline decoration-dotted underline-offset-2 hover:text-ak-text"
      >
        {offen ? t('detail.otherTitlesHide') : schreibweisenText(weitere.length, t)}
      </button>
      {offen && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-ak-leise">
          {weitere.map((w) => (
            <Fragment key={w.label}>
              <dt>{w.label}</dt>
              <dd className="min-w-0 break-words">{w.wert}</dd>
            </Fragment>
          ))}
        </dl>
      )}
    </>
  )
}

/** Die weiteren Schreibweisen (Umschrift, Englisch, Original), ohne die im Kopf gezeigte. */
export function weitereSchreibweisen(title: Title, t: Translate): { label: string; wert: string }[] {
  const gezeigt = title.titleDe ?? title.titleEn ?? title.titleRomaji
  const weitere: { label: string; wert: string }[] = []
  if (title.titleRomaji && title.titleRomaji !== gezeigt) {
    weitere.push({ label: t('detail.titleRomaji'), wert: eindeutschenStaffel(title.titleRomaji) })
  }
  if (title.titleEn && title.titleEn !== gezeigt) {
    weitere.push({ label: t('detail.titleEn'), wert: title.titleEn })
  }
  if (title.titleNative) weitere.push({ label: t('detail.titleNative'), wert: title.titleNative })
  return weitere
}

/**
 * Quellenzeile der Sprecherliste: nennt, woher die gezeigten Rollen stammen (aniSearch, AniList), bei ANN samt Link.
 *
 * Bei ANN ist sie eine Auflage, keine Geste: Anime News Network verlangt für die Nutzung der Encyclopedia-Daten
 * eine Quellenangabe **und** einen Link zum jeweiligen Eintrag auf jeder Seite, die die Angaben zeigt. Der Link steht
 * deshalb hier und nicht auf der Quellenseite: Er gehört dorthin, wo die Daten stehen.
 */
export function VoiceQuellen({ stimmen }: { stimmen: Voices }) {
  const { t } = useLang()
  const namen = [stimmen.roles.some((r) => r.von === 'anisearch') && 'aniSearch', stimmen.roles.some((r) => !r.von) && 'AniList'].filter(Boolean)
  // Wikipedia (CC BY-SA 4.0) verlangt wie ANN die Quelle mit Link an der Stelle, wo die Angaben stehen.
  const links = [
    stimmen.annUrl && { url: stimmen.annUrl, name: 'Anime News Network' },
    stimmen.wikipedia && stimmen.roles.some((r) => r.von === 'wikipedia') && { url: stimmen.wikipedia.url, name: `Wikipedia („${stimmen.wikipedia.seite}“)` },
  ].filter((l): l is { url: string; name: string } => Boolean(l))
  return (
    <p className="mt-2 text-t5 text-ak-leise">
      {t('detail.voicesSource')} {namen.join(', ')}
      {links.map((l, i) => (
        <Fragment key={l.url}>
          {namen.length || i ? ', ' : ''}
          <a href={l.url} target="_blank" rel="noreferrer noopener" className="underline hover:text-ak-text">
            {l.name}
          </a>
        </Fragment>
      ))}
    </p>
  )
}

/** Vermutete Besetzung: die Wikipedia-Tabelle nennt diesen Film, dieses Special oder diese Staffel nicht. */
export function VoiceVermutet({ stimmen }: { stimmen: Voices }) {
  const { t } = useLang()
  const grund = stimmen.roles.some((r) => r.von === 'wikipedia') ? stimmen.wikipedia?.unsicher : undefined
  return grund ? <p className="mb-2 text-t5 text-ak-leise">{t('detail.voicesVermutet', { grund })}</p> : null
}

/**
 * Deutsche Sprechrollen — zugeklappt, und erst der Klick holt die Daten.
 *
 * Bewusst nicht im Hauptdatensatz: Über alle Titel wären das mehr als 50.000
 * Einträge für eine Angabe, die die meisten nie aufschlagen. Wer sie sehen
 * will, lädt zwei Kilobyte; alle anderen zahlen nichts. Siehe ARCHITEKTUR.md.
 */
export function VoiceCast({ titleId }: { titleId: number }) {
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [stimmen, setStimmen] = useState<Voices | undefined>()

  // Titelwechsel: zuklappen und vergessen. Sonst stünde beim nächsten Anime
  // kurz die Besetzung des vorherigen da.
  useEffect(() => {
    setOpen(false)
    setStimmen(undefined)
  }, [titleId])

  useEffect(() => {
    if (!open || stimmen) return
    let alive = true
    loadVoices(titleId)
      .then((v) => {
        if (alive) setStimmen(v)
      })
      .catch(() => {
        if (alive) setStimmen({ roles: [] })
      })
    return () => {
      alive = false
    }
  }, [open, stimmen, titleId])

  return (
    <div>
      <AufklappKopf offen={open} onClick={() => setOpen((v) => !v)}>
        {t('detail.voices')}
      </AufklappKopf>

      {open && (
        <div className="mt-2">
          {stimmen === undefined ? (
            <p className="text-t3 text-ak-leise">{t('detail.voicesLoading')}</p>
          ) : stimmen.roles.length === 0 ? (
            <p className="text-t3 text-ak-leise">{t('detail.voicesNone')}</p>
          ) : (
            <>
              <VoiceVermutet stimmen={stimmen} />
              <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-x-3 gap-y-1 text-t3">
                {stimmen.roles.map((r) => (
                  <Fragment key={`${r.character}-${r.actor}`}>
                    <dt className="min-w-0 text-ak-leise">
                      <Tooltip text={r.character} seite="unten" fuellend ohneTabHalt>
                        <span className="truncate">{r.character}</span>
                      </Tooltip>
                    </dt>
                    <dd className="min-w-0 text-ak-text">
                      <Tooltip text={r.actor} seite="unten" fuellend ohneTabHalt>
                        <span className="truncate">{r.actor}</span>
                      </Tooltip>
                    </dd>
                  </Fragment>
                ))}
              </dl>
              <VoiceQuellen stimmen={stimmen} />
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Lädt die Vergleichsliste erst im Bild und rechnet die Vorschläge. */
function useAehnlicheListe(title: Title, data: Dataset, open: boolean) {
  const [imBild, setImBild] = useState(false)
  /* Die Vergleichsliste gehört zu ihrer Art (Anime oder Cartoon): Wechselt das Panel ohne
     Neumontage von einem zum anderen, wäre die alte Liste die falsche (18.09.2026). */
  const westlich = Boolean(title.westlich)
  const [geladen, setGeladen] = useState<{ westlich: boolean; liste: Title[] } | undefined>()
  const alle = geladen?.westlich === westlich ? geladen.liste : undefined
  const bereich = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = bereich.current
    if (!el || imBild) return
    const beobachter = new IntersectionObserver((eintraege) => {
      if (eintraege.some((e) => e.isIntersecting)) setImBild(true)
    })
    beobachter.observe(el)
    return () => beobachter.disconnect()
  }, [imBild])

  useEffect(() => {
    if (!open || !imBild || alle) return
    let alive = true
    /* Cartoons tragen TMDB-Genres und -Schlagwörter — verglichen wird mit ihresgleichen (16.09.2026). */
    ;(westlich ? loadCartoons(data) : loadAllTitles(data))
      .then((liste) => {
        if (alive) setGeladen({ westlich, liste })
      })
      .catch(() => {
        if (alive) setGeladen({ westlich, liste: [] })
      })
    return () => {
      alive = false
    }
  }, [open, imBild, alle, data, westlich])

  const vorschlaege = useMemo(() => (open && alle ? aehnlicheTitel(title, alle) : []), [open, alle, title])
  return { imBild, bereich, alle, vorschlaege }
}

/**
 * Ähnliche Titel — aufgeklappt, einklappbar, geladen erst im Bild.
 *
 * Daniel am 15.09.2026: „aber einklappbar", dann „per default aufklappen".
 * Die Rechnung braucht den ganzen Hauptbestand (`titles.json`, mehrere
 * Megabyte). Geholt wird er deshalb erst, wenn der Bereich ins Bild scrollt —
 * wer das Panel oben liest und schließt, lädt nichts. Die gemeinsamen Merkmale
 * stehen je Zeile dabei, damit nachzulesen ist, warum ein Titel vorkommt.
 */
export function AehnlicheTitel({ title, data, onOpenTitle }: { title: Title; data: Dataset; onOpenTitle: (id: number) => void }) {
  const { t, tGenre, tKeyword } = useLang()
  const [open, setOpen] = useState(true)
  const { imBild, bereich, alle, vorschlaege } = useAehnlicheListe(title, data, open)
  const merkmalName = (m: string) => (m.startsWith('g:') ? tGenre(m.slice(2)) : tKeyword(m.slice(2)))

  return (
    <div ref={bereich}>
      <AufklappKopf offen={open} onClick={() => setOpen((v) => !v)}>
        {t('detail.aehnlich')}
      </AufklappKopf>

      {open && (
        <div className="mt-2">
          {alle === undefined ? (
            /* Vor dem Sichtbarwerden lädt noch nichts — dann steht hier nur Platz, keine Ladeanzeige (08.10.2026). */
            imBild ? <p className="text-t3 text-ak-leise">{t('detail.aehnlichLaedt')}</p> : <div className="h-6" aria-hidden />
          ) : vorschlaege.length === 0 ? (
            <p className="text-t3 text-ak-leise">{t('detail.aehnlichKeine')}</p>
          ) : (
            /*
              **Kacheln statt Zeilen — das Bild und die Gemeinsamkeit lösen den Klick aus.**

              Vorher: ein 28×40-Pixel-Cover und darunter „gemeinsam: Real Robot,
              Roboter, Mecha" als grauer Fließtext. Daniel am 16.09.2026, mit Bild:
              „nutzer sind interessiert wenn das bild oder die gemeinsamkeiten dem
              geschmack passen. also entsprechend diese beiden hervorheben."

              Also beides größer: Poster im Format 2:3 mit 96 px Breite (dreimal so
              viel Fläche wie zuvor) und die Merkmale als Chips statt als Aufzählung.
              Zwei Kacheln je Reihe passen in die 32 rem des Panels, ohne dass ein
              Titel abgeschnitten wird; bei fünf Vorschlägen sind das drei Reihen.

              Genre und Keyword tragen verschiedene Farben: Das Genre sagt, was für
              ein Werk es ist, das Keyword, was darin vorkommt — zwei Fragen, die
              man beim Überfliegen auseinanderhalten können soll.
            */
            <ul className="grid grid-cols-2 gap-1.5">
              {vorschlaege.map((v) => (
                <AehnlicheKachel key={v.title.id} v={v} onOpenTitle={onOpenTitle} merkmalName={merkmalName} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

/** Eine Kachel der ähnlichen Titel; die Vorschau des Covers gibt es nur mit der Maus. */
export function AehnlicheKachel({ v, onOpenTitle, merkmalName }: { v: ReturnType<typeof aehnlicheTitel>[number]; onOpenTitle: (id: number) => void; merkmalName: (m: string) => string }) {
  const { zeiger, vorschau } = useHoverCover(v.title.coverImage)
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpenTitle(v.title.id)}
        {...zeiger}
        /*
          Mindesthöhe 144 px, Name oben, Merkmale unten. Die Kachel wächst mit
          dem Text, damit Chips einen dreizeiligen Titel nie überdecken; das
          Cover bleibt 2:3, egal wie die Bilddatei geschnitten ist. Gleich
          hohe Poster (16.09.2026) sind dafür bewusst aufgegeben (16.10.2026).
        */
        className="flex min-h-36 w-full cursor-pointer items-stretch gap-2 rounded-lg p-1.5 text-left transition hover:bg-ak-flaeche-2 max-sm:flex-wrap max-sm:content-start"
      >
        {v.title.coverImage ? (
          <img
            {...coverBild(v.title.coverImage, 88)}
            alt=""
            loading="lazy"
            className="aspect-[2/3] w-[88px] shrink-0 self-start rounded-md object-cover shadow-sm"
          />
        ) : (
          <span className="aspect-[2/3] w-[88px] shrink-0 self-start rounded-md bg-ak-flaeche-3" />
        )}
        {/* Name oben, Chips darunter im Fluss; die Kachel wächst, statt dass Chips den Titel überdecken. */}
        {/* Am Handy ist neben dem Cover kein Platz für Marken: sie stehen dort unter beidem, über die ganze Kachel (26.12.2026). */}
        <span className="flex min-w-0 flex-1 flex-col justify-between gap-1 py-0.5 max-sm:contents">
          <span className="line-clamp-3 text-t3 font-semibold text-ak-text max-sm:min-w-0 max-sm:flex-1 max-sm:self-start max-sm:py-0.5" {...kuerzungsHinweis(anzeigeName(v.title))}>
            {anzeigeName(v.title)}
          </span>
          <span className="flex min-w-0 flex-wrap gap-1 max-sm:basis-full">
            {[...new Set(v.gemeinsam)].map((m) => (
              <span
                key={m}
                className={
                  /* Passt ein Wort nicht in die Kachel, wird es getrennt statt abgeschnitten. */
                  `max-w-full min-w-0 rounded px-1.5 py-px text-t5 break-words hyphens-auto ${m.startsWith('g:') ? 'bg-ak-akzent/6 font-semibold text-ak-akzent-text' : 'bg-ak-flaeche-3 text-ak-leise'}`
                }
              >
                {merkmalName(m)}
              </span>
            ))}
          </span>
        </span>
      </button>
      {vorschau}
    </li>
  )
}
