import { seitenKern } from '../../shared/adresse-kern.ts'
import { PLATFORMS, type StreamLink } from '../../shared/types.ts'
import { falteTeile, teilFolgen, type Folgen } from '../../web/src/components/detail/teile-falten.ts'
import { gruppiereJeKennung } from './je-kennung.ts'
import { esc } from './titel-seite.ts'

/** „Folgen 1–13, Folge 15“: die belegten Folgen eines Wegs auf den vorgerenderten Seiten. */
export const folgenSpannen = (bereiche: Folgen): string => bereiche.map((r) => (r.from === r.to ? `Folge ${r.from}` : `Folgen ${r.from}–${r.to}`)).join(', ')

/**
 * Die Einträge der Liste „Wo … auf Deutsch läuft“ auf den vorgerenderten Seiten, je Weg einer. Viele Teile eines Anbieters stehen eingeklappt unter
 * einem Eintrag mit allen Folgen, nach derselben Regel wie im Panel (`falteTeile`); ohne Skript klappt `<details>`. Zugang und Kanal nennt die Liste nicht.
 */
export function wegeEintraege(wege: readonly StreamLink[], zeile: (s: StreamLink) => string): string[] {
  const eintrag = (s: StreamLink): string => `<li>${zeile(s)}</li>`
  const angabe = (s: StreamLink): { folgen: Folgen; gruppe: string } | undefined => {
    const folgen = teilFolgen(s)
    return folgen && { folgen, gruppe: '' }
  }
  const klappe = new Map<StreamLink, string>()
  for (const [plattform, eigene] of gruppiereJeKennung(wege, (s) => s.platform)) {
    const gefaltet = falteTeile([...gruppiereJeKennung(eigene, (s) => seitenKern(s.url)).values()], angabe)
    if (!gefaltet) continue
    const teile = gefaltet.teile.flat()
    for (const s of teile) klappe.set(s, '')
    const kopf = `${esc(PLATFORMS[plattform as StreamLink['platform']].name)}: ${folgenSpannen(gefaltet.zeilen[0]!.folgen)} in ${gefaltet.teile.length} Teilen`
    klappe.set(teile[0]!, `<li><details><summary style="cursor:pointer;padding:.6rem 0;">${kopf}</summary><ul style="padding-left:1.2rem;">${teile.map(eintrag).join('')}</ul></details></li>`)
  }
  return wege.map((s) => klappe.get(s) ?? eintrag(s)).filter(Boolean)
}
