import { anzeigeName } from '@shared/titles.ts'
import { formatDate } from '@shared/time.ts'
import type { Dataset } from '../../lib/data.ts'
import { coverBild } from '../../lib/cover.ts'
import { useLang, type Translate } from '../../lib/i18n.tsx'
import { kuerzungsHinweis } from '../../lib/titel-bei-kuerzung.ts'
import type { VerpasstEintrag, VerpasstTag } from '../../lib/verpasst.ts'
import { VerpasstMarke } from './VerpasstMarke.tsx'

/** „05.12.“ im laufenden Jahr, sonst „05.12.2025“. */
function tagText(iso: string, jahr: string): string {
  const voll = formatDate(iso)
  return iso.startsWith(jahr) ? voll.slice(0, 6) : voll
}

/** Was offen ist und wann: „Folgen 9–13 · 3 Termine seit 01.11.“, „Kinostart 18.08.“, „Folge 4 · am 02.12.“; ohne Termin nur „Folgen 2–170“. Fehlt nur zu einigen Folgen der Termin, steht der letzte Tag da („zuletzt 14.12.“). */
export function wasUndWann(e: VerpasstEintrag, jahr: string, t: Translate): string {
  const was = e.film ? t('verpasst.film') : e.folgen && folgenText(e.folgen, t)
  const letzter = e.tage.at(-1)
  if (!letzter) return was ?? ''
  const erster = tagText(e.tage[0]!.date, jahr)
  if (e.bereich === 'kino') return t('verpasst.kinostart', { d: erster })
  const folgen = was ?? (letzter.episode && letzter.platform === 'tv' ? t('verpasst.folge', { n: letzter.episode }) : undefined)
  /* Mit Folgenspanne trägt die Marke die Anzahl; die Zeile nennt nur Spanne und Beginn („Folgen 1–11 · seit 04.10.“). */
  const wann = e.teilsOhneTermin
    ? t('verpasst.zuletzt', { d: tagText(letzter.date, jahr) })
    : e.tage.length > 1
    ? t(e.folgen && !e.film ? 'verpasst.seit' : 'verpasst.termineSeit', { n: e.tage.length, d: erster })
    : t('verpasst.am', { d: tagText(letzter.date, jahr) })
  return folgen ? `${folgen} · ${wann}` : wann
}

const RAND = {
  heute: 'border-ak-verpasst-heute ring-2 ring-ak-verpasst-heute',
  gestern: 'border-ak-verpasst-gestern',
  keiner: 'border-ak-rand hover:border-ak-leise',
}

const REITER = {
  heute: 'border-ak-verpasst-heute bg-ak-verpasst-heute text-ak-auf-verpasst-heute',
  gestern: 'border-ak-verpasst-gestern bg-ak-flaeche text-ak-verpasst-gestern-text',
}

const folgenText = ([von, bis]: [number, number], t: Translate): string =>
  von === bis ? t('verpasst.folge', { n: von }) : t('verpasst.folgen', { von, bis })

/**
 * Eine Zeile der Liste: öffnet den Titel; daneben „Gesehen“, das „gesehen bis“ auf den Stand von heute setzt.
 * `tag` (Daniel, 14.12.2026): jüngster verpasster Termin heute oder gestern (Berliner Kalendertag). Heute: kräftiger Rand, Ring 2 px, gefüllter Reiter;
 * gestern: zurückgenommener Rand 1 px, umrandeter Reiter. Das Wort im Reiter und der Vorlesetext tragen die Bedeutung, nicht nur die Farbe.
 */
export function VerpasstKarte({ e, tag, data, jahr, oeffne, gesehen }: {
  e: VerpasstEintrag
  /** Reiter „Heute“ oder „Gestern“ auf dem oberen Rand; fehlt, wenn der jüngste verpasste Termin älter ist. */
  tag?: VerpasstTag
  data: Dataset
  jahr: string
  oeffne: (id: number) => void
  gesehen: (e: VerpasstEintrag, name: string) => void
}) {
  const { t } = useLang()
  const titel = data.titleById.get(e.titelId)
  const name = titel ? anzeigeName(titel) : (e.tage[0]?.name ?? '')
  const cover = titel?.coverImage
  /* Die Marke nennt die Anzahl offener Stream-Folgen; Film, Kino, Fernsehen und Handel haben keine Zahl. */
  const anzahl = e.film ? undefined : e.anzahl
  const mitMarke = anzahl !== undefined
  /* Wie die Kalenderkarte (`SpracheMarke`): Trägt jeder verpasste Termin „Synchro offen“ bzw. „erwartet“, sagt es die Zeile. */
  const sprache = e.tage.every((x) => x.sprache) ? e.tage.at(-1)?.sprache : undefined
  return (
    <li
      data-tag={tag}
      className={`relative flex items-stretch gap-1 rounded-xl border bg-ak-flaeche transition ${RAND[tag ?? 'keiner']}`}
    >
      {tag && (
        <span data-reiter={tag} className={`pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-[60%] rounded-full border px-2 text-[11px] font-bold leading-4 ${REITER[tag]}`}>
          {t(tag === 'heute' ? 'verpasst.heute' : 'verpasst.gestern')}
        </span>
      )}
      <button type="button" onClick={() => oeffne(e.titelId)} className="flex min-w-0 flex-1 cursor-pointer gap-2.5 p-2 text-left">
        {tag && <span className="sr-only">{t('verpasst.frisch')}</span>}
        {cover ? (
          <img {...coverBild(cover, 60)} alt="" width={60} height={85} loading="lazy" decoding="async" className="h-[85px] w-[60px] shrink-0 rounded-md object-cover" />
        ) : (
          <span className="h-[85px] w-[60px] shrink-0 rounded-md bg-ak-flaeche-2" />
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <b className="line-clamp-2 text-sm leading-snug" {...kuerzungsHinweis(name)}>{name}</b>
          {anzahl !== undefined && <VerpasstMarke anzahl={anzahl} gesamt={titel?.episodes} erschienen={e.allesGesehen} />}
          <span className={mitMarke ? 'whitespace-nowrap text-[11px] text-ak-text' : 'text-xs text-ak-text'}>{wasUndWann(e, jahr, t)}</span>
          <span className="flex flex-wrap gap-1 text-xs">
            {sprache && <span className="rounded bg-ak-flaeche-2 px-1 font-semibold text-ak-leise">{t(sprache === 'erwartet' ? 'kal.synchroErwartet' : 'kal.synchroOffen')}</span>}
            {e.wo.map((w) => (
              <span key={w} className="rounded-md border border-ak-rand px-1.5">{w}</span>
            ))}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => gesehen(e, name)}
        aria-label={t('verpasst.gesehenLabel', { name })}
        className="my-2 mr-2 min-h-11 shrink-0 cursor-pointer self-center rounded-full border border-ak-rand px-3 text-xs font-bold text-ak-leise transition hover:border-ak-leise hover:text-ak-text"
      >
        ✓ {t('verpasst.gesehen')}
      </button>
    </li>
  )
}
