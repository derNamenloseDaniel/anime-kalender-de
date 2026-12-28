import { Component, type ReactNode } from 'react'
import type { TagZahlen } from '@shared/wochen-teil.ts'
import { klebendeUnterkante } from '../../lib/woche-sprung.ts'

/** Höhe einer Zeile „Im Handel“ und ihres Kastens ohne Zeilen. */
const DISC_ZEILE_PX = 28
const DISC_KASTEN_PX = 40

/**
 * Der Inhalt eines Tages, dessen Termine noch mit `woche-rest.json` unterwegs sind: so viele Plätze wie Termine, in der Form der Karten. „Kein Termin“ stünde dort
 * fälschlich. Unter dem Tag stehen die Kästen in ungefährer Höhe; was darüber oder darunter liegt, hält `StelleHalten`.
 */
export function TagPlatz({ zahlen: [stream, tv, disc], raster, mitTv }: { zahlen: TagZahlen; raster: string; mitTv: boolean }) {
  return (
    <>
      <div className="flex min-w-0 flex-col gap-4">
        <div className={raster}>
          {Array.from({ length: stream }, (_, i) => (
            <div key={i} className="pb-12">
              <div className="aspect-[2/3] rounded-xl bg-ak-flaeche-2" />
            </div>
          ))}
        </div>
        {disc > 0 && <div className="rounded-2xl border border-ak-linie" style={{ height: DISC_KASTEN_PX + disc * DISC_ZEILE_PX }} />}
      </div>
      {mitTv && <div className={`rounded-2xl border border-ak-tv-rand bg-ak-tv-grund lg:h-auto ${tv ? 'h-32' : 'h-18'}`} />}
    </>
  )
}

/** Der oberste Tag im Bild, dessen Karten schon stehen (sonst der oberste), und seine Oberkante: Über heute ragt noch ein Streifen von gestern herein. */
function sichtbarerTag(): { datum: string; oben: number } | null {
  const kopf = klebendeUnterkante()
  const imBild = [...document.querySelectorAll<HTMLElement>('section[data-datum]')].filter((tag) => {
    const r = tag.getBoundingClientRect()
    return r.bottom > kopf + 1 && r.top < window.innerHeight
  })
  const tag = imBild.find((s) => !s.hasAttribute('aria-busy')) ?? imBild[0]
  return tag ? { datum: tag.dataset.datum!, oben: tag.getBoundingClientRect().top } : null
}

/**
 * Bekommen die Tage über dem sichtbaren ihre echten Karten (`laedt` endet), bleibt der sichtbare stehen: Die Seite rollt um den Unterschied mit, vor dem Zeichnen.
 * Chrome und Firefox tun das von selbst, Safari nicht. Eine Klasse, weil nur `getSnapshotBeforeUpdate` die Lage vor der Änderung liest.
 */
export class StelleHalten extends Component<{ laedt: boolean; children: ReactNode }> {
  override getSnapshotBeforeUpdate(vorher: { laedt: boolean }) {
    return vorher.laedt && !this.props.laedt && window.scrollY > 0 ? sichtbarerTag() : null
  }
  override componentDidUpdate(_p: unknown, _s: unknown, war: ReturnType<typeof sichtbarerTag>) {
    const tag = war && document.querySelector(`section[data-datum="${war.datum}"]`)
    const weg = tag ? tag.getBoundingClientRect().top - war.oben : 0
    if (weg) window.scrollBy({ top: weg, behavior: 'instant' })
  }
  override render() {
    return this.props.children
  }
}
