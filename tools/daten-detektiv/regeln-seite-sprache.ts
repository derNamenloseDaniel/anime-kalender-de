/**
 * DD-60 (24.12.2026, JoJo Steel Ball Run 4th–6th STAGE): Der Termin trägt „Synchro offen“ bzw. „erwartet“ (`Release.sprache`), der Antwortkasten
 * nennt in der Überschrift trotzdem eine deutsche Synchro. Gelesen wird die Überschrift des echten Kastens (`seite-kasten.ts`), nicht nachgerechnet.
 * „Auf Deutsch“ ist nur dann ein Widerspruch, wenn am Titel nichts die deutsche Fassung belegt; „mit deutscher Synchro erscheint“ spricht über den Termin selbst.
 */
import { hatDeutsch } from '../../shared/saison.ts'
import type { Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import { panelTitelAlle, type SeitenBestand as Bestand } from './seite-hilfen.ts'
import { kastenHtmlVon } from './seite-kasten.ts'
import { sichtVon } from './seite-sicht.ts'

/** Die Überschrift des Kastens: sein erster großer Satz. */
const UEBERSCHRIFT = /<p class="text-t2[^>]*>(.*?)<\/p>/
const VOM_TERMIN = /mit deutscher Synchro erscheint/
const VOM_TITEL = /mit deutscher Synchro|auf Deutsch/i

const belegt = (t: Title): boolean => hatDeutsch(t) || (t.watchLinks ?? []).some((w) => (w.dubRanges ?? []).some((r) => r.dub))

/** `html`: der Kasten je Titel; der Test spielt darüber die alte Überschrift ein. */
export function synchroTrotzOffen(b: Bestand, html: (t: Title) => string = kastenHtmlVon(b)): Regel {
  const s = sichtVon(b)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of panelTitelAlle(b)) {
    const termin = s.releasesVon(t.id).find((r) => r.sprache === 'offen' || r.sprache === 'erwartet')
    if (!termin) continue
    geprueft++
    const satz = (UEBERSCHRIFT.exec(html(t))?.[1] ?? '').replace(/<[^>]+>/g, '')
    if (!VOM_TERMIN.test(satz) && (belegt(t) || !VOM_TITEL.test(satz))) continue
    treffer.push({
      schluessel: `${t.id}|${termin.slug}`,
      text: `${titelName(t)}: Der Termin sagt „Synchro ${termin.sprache}“, der Kasten „${satz}“`,
      ort: `/t/${t.slug}/`,
    })
  }
  return regel('DD-60', 'Kasten verspricht Synchro, Termin sagt offen', 'Besucher erwartet eine deutsche Synchro, die niemand belegt hat', geprueft, treffer)
}

/** Ein Wort, nach dem noch etwas kommen muss: „Folge 10 seit“, „Streamstart ab“. */
const ABGEBROCHEN = /\b(seit|ab|am|bis|von|um)\s*$/

/**
 * DD-66 (28.12.2026, Aoashi): Die Überschrift des Kastens bricht vor ihrer Angabe ab („Folge 10 seit“), weil Tag und Uhrzeit fehlen.
 * Gelesen wird jeder Titel mit Termin zur Uhr des Bestands; der Lauf am Morgen sieht die gestern fällige Folge.
 */
export function satzOhneAngabe(b: Bestand, html: (t: Title) => string = kastenHtmlVon(b)): Regel {
  const s = sichtVon(b)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    if (!s.releasesVon(t.id).length) continue
    geprueft++
    const satz = (UEBERSCHRIFT.exec(html(t))?.[1] ?? '').replace(/<[^>]+>/g, '').trim()
    if (!ABGEBROCHEN.test(satz)) continue
    treffer.push({ schluessel: String(t.id), text: `${titelName(t)}: Die Überschrift im Kasten bricht ab: „${satz}“`, ort: `/t/${t.slug}/` })
  }
  return regel('DD-66', 'Überschrift im Kasten bricht ab', 'Besucher liest „seit“ ohne Tag', geprueft, treffer)
}
