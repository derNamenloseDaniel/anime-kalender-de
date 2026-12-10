import { dubVorschauDeutsch, istAkibapassDubVorschau } from '../../shared/akibapass-vorschau.ts'

/** Ausschnitt eines Bezugswegs (`watchLinks`) der ausgelieferten Titel, soweit die Regel ihn liest. */
export type VorschauWeg = {
  url?: string
  nurFolge?: number
  zugang?: string
  dubRanges?: { from: number; to: number; dub?: boolean }[]
}

export type VorschauTitel = { id: number; watchLinks?: VorschauWeg[] }

export type VorschauBefund = { titleId: number; url: string; grund: string }

/**
 * **Akibapass-Dub-Vorschau im ausgelieferten Bestand** (Banana Fish, 09.12.2026: „nur Folge 1“ stand mit „Sprache offen“ und Zugang Abo
 * unter „Weitere Anbieter“, obwohl die Seite „(DE)“ trägt und ohne Login spielbar ist). Je Weg unter `/exklusive-dub-previews/` gilt:
 * Zugang `kostenlos`; führt die Adresse `-de` am Ende, steht ein deutscher Bereich (`dubRanges` mit `dub: true`); und ein Weg zu einer
 * einzelnen Folge (`nurFolge`) belegt nur diese Folge, nie 1 bis Folgenzahl. Die Regeln der Quelle (`spracheAusWeg`, `zugangsart`,
 * `setzeAkibapassSprache`) prüfen ihre Fälle an Fixtures; diese Funktion misst dasselbe an dem, was wirklich ausgeliefert wird.
 * Ein Weg ohne `-de` am Adressende ist nur dann deutsch, wenn der Seitentitel „(DE)“ trägt, den der Bestand nicht kennt: Er bekommt keine
 * Pflicht zu `dubRanges`, bleibt aber bei Zugang und Folgenbereich gebunden.
 */
export function vorschauBefunde(titel: VorschauTitel[]): VorschauBefund[] {
  const befunde: VorschauBefund[] = []
  for (const t of titel) {
    for (const w of t.watchLinks ?? []) {
      if (!w.url || !istAkibapassDubVorschau(w.url)) continue
      const fund = (grund: string): number => befunde.push({ titleId: t.id, url: w.url as string, grund })
      if (w.zugang !== 'kostenlos') fund(`Zugang „${w.zugang ?? 'fehlt'}“ statt kostenlos`)
      const deutsch = (w.dubRanges ?? []).filter((r) => r.dub === true)
      if (dubVorschauDeutsch(w.url) && deutsch.length === 0) fund('Adresse endet auf -de, aber kein deutscher Bereich (Sprache bliebe offen)')
      if (w.nurFolge != null && deutsch.some((r) => r.from !== w.nurFolge || r.to !== w.nurFolge)) fund(`Weg zu Folge ${w.nurFolge} belegt mehr als diese Folge`)
    }
  }
  return befunde
}
