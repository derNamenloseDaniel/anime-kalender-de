import { addDays } from '@shared/time.ts'
import { neuLadenAufWunsch } from '../lib/neu-laden.ts'
import { nachFensterZu } from '../lib/use-verlauf-eintrag.ts'
import type { PatchTag } from '../lib/patchnotes-tage.ts'
import { PT } from '../lib/patchnotes-texte.ts'
import { NeuLadenZeichen } from './NeuLadenZeichen.tsx'
import { PatchTagBlock } from './patchnotes-teile.tsx'

/**
 * Kasten „Neuladen für folgende Patches“ oben im Dialog (Daniel, 16.12.2026): Einträge, die neuer sind als die Fassung dieses Tabs (`teileNachFassung`).
 * „Neu laden“ lädt die Seite neu und öffnet danach den Dialog von selbst (`neuLadenAufWunsch('patchnotes')`). Ohne solche Einträge zeichnet er nichts.
 */
export function PatchNeuladenKasten({ tage, heute, schliessen }: { tage: PatchTag[]; heute: string; schliessen: () => void }) {
  if (!tage.length) return null
  return (
    <section className="pn-neuladen" aria-labelledby="pn-neuladen-titel">
      <div className="pn-neuladen-kopf">
        <h3 id="pn-neuladen-titel">{PT.neuladenKasten}</h3>
        <button type="button" className="pn-neuladen-knopf ak-tz" onClick={() => nachFensterZu(() => void neuLadenAufWunsch('patchnotes'))}>
          <NeuLadenZeichen />
          {PT.neuladenKnopf}
        </button>
      </div>
      {tage.map((tag, i) => (
        <PatchTagBlock key={tag.datum} tag={tag} index={i} heute={heute} gestern={addDays(heute, -1)} schliessen={schliessen} />
      ))}
    </section>
  )
}
