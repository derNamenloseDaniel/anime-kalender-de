import { endeKurz } from '@shared/preisaktion.ts'
import { useLang } from '../../lib/i18n.tsx'
import { DiscZeichen } from '../ui.tsx'
import { DiscPillen } from './disc-pillen.tsx'
import { Pille } from './pille.tsx'
import { pillenZiel } from '@shared/pillen-ziel.ts'
import { reduziertText, type AktionsTeil } from './preisaktion-teilen.ts'

/*
  **Aktionsbereich im Disc-Bereich** (Daniel, 09.12.2026, Akiba Pass Shop / Banana Fish): Rahmen und Grund in der Rolle Warnung
  (zeitlich begrenzt = Handlungsbedarf, `docs/wissen/design-regeln.md`), Preisschild-Zeichen. Die Kopfzeile sagt einmal, bei wem
  und bis wann, darunter was reduziert ist; jede Pille trägt das Zeichen und den Hinweis und führt zum Shop.
*/

/** Preisschild, 18 px, Strich in der Textfarbe. */
export function AktionZeichen({ className = 'size-[18px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1a1 1 0 0 1 .7.3l7.4 7.4a1 1 0 0 1 0 1.4l-8.1 8.1a1 1 0 0 1-1.4 0l-7.4-7.4a1 1 0 0 1-.3-.7Z" />
      <circle cx="8.2" cy="8.2" r="1.4" />
    </svg>
  )
}

export function PreisaktionBereich({ teil, today, titel }: { teil: AktionsTeil; today: string; titel: { id: number; name: string } }) {
  const { t } = useLang()
  const { aktion } = teil
  const werte = { anbieter: aktion.anbieter, bis: endeKurz(aktion.ende) }
  const hinweis = t('aktion.pille', werte)
  return (
    <section data-preisaktion={aktion.id} className="flex flex-col gap-1.5 rounded-xl border-2 border-ak-warnung bg-ak-warnung-grund p-2">
      <div className="flex items-start gap-2 px-1 pt-0.5 text-ak-warnung-text">
        <AktionZeichen className="mt-0.5 size-5 shrink-0" />
        <div className="flex min-w-0 flex-col">
          <span data-aktion-kopf className="text-t4 font-bold">
            {t('aktion.kopf', werte)}
          </span>
          <span className="text-t4 text-ak-text">{reduziertText(aktion)}</span>
          {aktion.unsicher && (
            <span data-aktion-ungeprueft className="text-t5 text-ak-leise">
              {t('aktion.ungeprueft')}
            </span>
          )}
        </div>
      </div>
      {teil.varianten.length > 0 && <DiscPillen liste={teil.varianten} today={today} titel={titel} aktion={{ hinweis, zeichen: <AktionZeichen /> }} />}
      {teil.ohneVariante.map((p) => (
        <Pille
          key={p.url}
          breit
          name={p.name}
          ziel={pillenZiel({ platform: 'disc', name: p.name, url: p.url })}
          titel={hinweis}
          unten={<span className="font-semibold text-ak-akzent-text">{aktion.anbieter} <span aria-hidden="true">↗</span></span>}
          icon={
            <span className="flex items-center gap-1 text-ak-leise">
              <DiscZeichen className="size-5" />
              <span className="text-ak-warnung-text">
                <AktionZeichen />
              </span>
            </span>
          }
        />
      ))}
    </section>
  )
}
