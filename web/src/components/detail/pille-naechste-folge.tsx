import { expandEvents } from '@shared/logic.ts'
import { formatDate } from '@shared/time.ts'
import { zeitGeschaetzt } from '@shared/zeit-text.ts'
import type { Release } from '@shared/types.ts'
import type { Translate } from '../../lib/i18n.tsx'
import { nachlegerJeAnbieter, type Nachleger } from './nachleger.ts'
import type { AbAngabe } from './pille.tsx'
import { pillenAngaben, type PilleEingabe } from './pille-unten.ts'
import { imTeil } from './weg-termine.ts'
import type { ReactNode } from 'react'

/**
 * **Was ein Anbieter als Nächstes nachlegt, steht an seiner Pille** (Daniel, 09.12.2026, Daemons auf Netflix: „die netflix pill sollte
 * sagen fg 24 ab 12.12., oben in der roten box darf nur allgemeine info stehen"). Bis dahin stand „Netflix: Folge 24 ≈ Sa 12.12." als Zeile
 * im Kasten (`nachleger.ts`). Gleiche Rechnung, je Anbieter.
 */
export function naechsteFolgeJePlattform(releases: Release[], today: string): Map<string, Nachleger> {
  return new Map(nachlegerJeAnbieter(releases.flatMap((r) => expandEvents(r)), today).map((n) => [n.platform, n]))
}

/**
 * „Fg. 24 ab 12.12." (geschätzter Tag: „Fg. 24 ab ≈ 12.12."), vorgelesen „Folge 24 ab 12.12.2026"; eine belegte Uhrzeit hängt an
 * („Fg. 4 ab 28.11. 17:00", Black Clover, 27.11.2026). Eine nur festgelegte Uhrzeit (`timeEstimated`) bleibt weg, wie „≈" nur am Tag steht.
 */
export function naechsteFolgeAngabe(n: Nachleger | undefined, t: Translate): AbAngabe | undefined {
  if (!n) return undefined
  const folge = n.bis > n.von ? `${n.von}–${n.bis}` : String(n.von)
  const voll = formatDate(n.date)
  const zeit = n.time && !zeitGeschaetzt(n) ? ` ${n.time}` : ''
  return {
    text: t('detail.folgeAb', { n: folge, d: `${n.tagGeschaetzt ? '≈ ' : ''}${voll.slice(0, 6)}${zeit}` }),
    vorlesen: t(n.tagGeschaetzt ? 'detail.folgeAbEtwaVorlesen' : 'detail.folgeAbVorlesen', { n: folge, d: `${voll}${zeit}` }),
  }
}

/** Zweite Zeile und Abzeichen einer Anbieterpille (`pillenAngaben`) samt „Fg. 24 ab 12.12.“; ein Prime-Kanal-Weg trägt es nicht (sein Anbieter ist ein anderer). */
export function pillenAngabenMitFolge(e: PilleEingabe): { unten: ReactNode; ab: AbAngabe | undefined } {
  const naechste = naechsteFolgeJePlattform(e.releases, e.today).get(e.s.platform)
  const folgeAb = e.s.kanal ? undefined : naechsteFolgeAngabe(naechste && imTeil(e.s.teilBereich, naechste.von) ? naechste : undefined, e.t)
  const { unten, ab } = pillenAngaben({ ...e, abzeichen: folgeAb?.text })
  return { unten: folgeAb ? <>{unten}<FolgeAbAbzeichen ab={folgeAb} /></> : unten, ab }
}

/**
 * Das Abzeichen in der Pille, unter Folgen und „seit“: Form und Farbe wie `AbBlase`, aber im Fluss (oben rechts sitzt „✓ Deutsch“).
 * Blockform (`flex`), nicht `inline-flex`: inline zählte seine Breite zur Zeile davor, und die Pille wurde so breit wie der Kasten.
 */
export function FolgeAbAbzeichen({ ab }: { ab: AbAngabe }) {
  return (
    <span data-folge-ab role="img" aria-label={ab.vorlesen} className="mt-0.5 flex h-5 w-fit items-center whitespace-nowrap rounded-full bg-ak-akzent px-2 text-t5 font-bold text-ak-auf-akzent">
      <span aria-hidden>{ab.text}</span>
    </span>
  )
}
