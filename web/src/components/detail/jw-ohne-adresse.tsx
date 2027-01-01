/**
 * Die Anbieter ohne gespeicherte Adresse (`jw-genannt.ts`) als Fließtext unter den Pillen: nach allen Wegen mit Link, ohne Rahmen und
 * Fläche (sieht nicht antippbar aus) und ohne Sprach-Schild (JustWatch belegt keinen Ton).
 */
import type { Title } from '@shared/types.ts'
import { jwZeilen } from './jw-genannt.ts'

export function JwWeitere({ title, t }: { title: Title; t: (k: string, v?: Record<string, string | number>) => string }) {
  const zeilen = jwZeilen(title)
  if (!zeilen.length) return null
  return (
    /* Fehlen dem Kasten noch Dateien (`data-ruhe`), kann aus dem Text gleich eine Pille mit Link werden (`film-wege.ts`): Bis dahin hält er nur seinen Platz. */
    <div data-ohne-adresse className="mt-2 shrink-0 text-t4 text-ak-leise [[data-ruhe=offen]_&]:invisible">
      {zeilen.map(({ text, anbieter }) => (
        <p key={text}>{t(text, { anbieter })}</p>
      ))}
    </div>
  )
}
