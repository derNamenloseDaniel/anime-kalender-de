/**
 * Prüft die reine Entscheidung der einrollenden Kopfleiste (`web/src/lib/einrollen-kern.ts`): oben und bei Fokus im Eingabefeld
 * bleibt sie sichtbar, ein Sprung per Code lässt sie stehen, erst die Schwelle von 8 Pixeln am Stück rollt sie ein oder aus,
 * ein Richtungswechsel beginnt die Summe neu. Aufruf: `npm run check:logic`.
 */
import { einrollSchritt, SCHWELLE, type EinrollZustand } from '../web/src/lib/einrollen-kern.ts'

let verletzt = 0
let faelle = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  faelle++
  if (ok) return
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HOEHE = 56
const frei = () => false
const Z0: EinrollZustand = { letzte: 300, summe: 0 }

pruefe('Schwelle ist 8', SCHWELLE === 8, SCHWELLE)

// Oben auf der Seite: sichtbar, Summe zurück, letzte Höhe mitgeführt.
{
  const r = einrollSchritt({ letzte: 100, summe: 30 }, 20, HOEHE, true, frei)
  pruefe('oben: zeigen', r.kopf === 'zeigen', r)
  pruefe('oben: Summe 0 und Höhe übernommen', r.z.summe === 0 && r.z.letzte === 20, r.z)
  pruefe('genau auf Leistenhöhe ist nicht mehr oben', einrollSchritt({ letzte: 50, summe: 0 }, HOEHE, HOEHE, true, frei).kopf === 'lassen')
  pruefe('oben gilt auch beim Sprung per Code', einrollSchritt(Z0, 10, HOEHE, false, frei).kopf === 'zeigen')
}

// Fokus im Eingabefeld der Leiste: sichtbar, auch weit unten.
{
  const r = einrollSchritt({ letzte: 300, summe: 20 }, 400, HOEHE, true, () => true)
  pruefe('Sperre: zeigen', r.kopf === 'zeigen' && r.z.summe === 0, r)
}

// Sprung per Code (kein Nutzer): lassen, Summe bleibt, letzte Höhe wird nachgeführt.
{
  const r = einrollSchritt({ letzte: 300, summe: 5 }, 900, HOEHE, false, frei)
  pruefe('Sprung: lassen', r.kopf === 'lassen', r)
  pruefe('Sprung: Summe bleibt, Höhe nachgeführt', r.z.summe === 5 && r.z.letzte === 900, r.z)
}

// Nutzer scrollt abwärts: unter der Schwelle lassen, ab der Schwelle verstecken.
{
  const a = einrollSchritt(Z0, 307, HOEHE, true, frei)
  pruefe('7 Pixel abwärts: lassen', a.kopf === 'lassen' && a.z.summe === 7, a)
  const b = einrollSchritt(a.z, 308, HOEHE, true, frei)
  pruefe('8 Pixel am Stück: verstecken', b.kopf === 'verstecken' && b.z.summe === 8, b)
  const c = einrollSchritt(Z0, 308, HOEHE, true, frei)
  pruefe('8 Pixel in einem Schritt: verstecken', c.kopf === 'verstecken', c)
}

// Aufwärts: ab minus 8 wieder zeigen; Richtungswechsel setzt die Summe neu.
{
  const a = einrollSchritt(Z0, 292, HOEHE, true, frei)
  pruefe('8 Pixel aufwärts: zeigen', a.kopf === 'zeigen' && a.z.summe === -8, a)
  const b = einrollSchritt(a.z, 290, HOEHE, true, frei)
  pruefe('weiter aufwärts: Summe wächst', b.z.summe === -10, b.z)
  const c = einrollSchritt({ letzte: 300, summe: 6 }, 297, HOEHE, true, frei)
  pruefe('Richtungswechsel: Summe beginnt neu', c.z.summe === -3 && c.kopf === 'lassen', c)
  const d = einrollSchritt({ letzte: 300, summe: 7 }, 301, HOEHE, true, frei)
  pruefe('gleiche Richtung: Summe addiert (7 + 1 = 8)', d.z.summe === 8 && d.kopf === 'verstecken', d)
  const e = einrollSchritt({ letzte: 300, summe: 0 }, 300, HOEHE, true, frei)
  pruefe('Stillstand: lassen', e.kopf === 'lassen' && e.z.summe === 0, e)
}

// Die Sperre wird erst unterhalb der Leistenhöhe abgefragt (kein DOM-Zugriff oben).
{
  let abgefragt = 0
  einrollSchritt(Z0, 10, HOEHE, true, () => (abgefragt++, false))
  pruefe('oben: Sperre nicht abgefragt', abgefragt === 0, abgefragt)
}

if (verletzt > 0) {
  console.error(`check-einrollen-kern: ${verletzt} von ${faelle} Prüfungen verletzt`)
  process.exit(1)
}
console.log(`check-einrollen-kern: ${faelle} Prüfungen ok`)
