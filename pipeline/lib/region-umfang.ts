/**
 * **Regionshinweis in einzelnen Folgen ist keine Sperre der Seite** (19.12.2026, N-759).
 *
 * Der Satz „In deiner Region nicht mehr auf Prime Video verfügbar" steht auf einer Serienseite
 * auch dann, wenn nur einzelne Folgen gesperrt sind: Die Seite trägt ihn in der Aktionsliste
 * (`primaryActions`) jeder gesperrten Folgenkachel, `actionType` ist dort `MESSAGE`. Die Seite
 * selbst und die übrigen Folgen tragen `EXPAND_CARD_OPTION`. Gemessen am echten Auszug von
 * Yu-Gi-Oh! ZEXAL Staffel 2 (`extension/zexal-hydration.fixture.json`, Seite `B0GV8N71SL`):
 * zwölf Folgenkacheln mit dem Satz, zwölf ohne, die Seite selbst ohne. Bei Mahouka (112300,
 * `B0CH5BXKFX`) sind nach Daniels Notiz nur Folge 1, 2 und 5 gesperrt, die übrigen laufen im Abo —
 * die Linkprüfung machte daraus `region` und der Bau entfernte den ganzen Prime-Weg.
 *
 * Diese Funktion sagt **nur** dann „nur Folgen", wenn das an der Form des Textes belegt ist:
 * jede Fundstelle des Satzes liegt in der Aktionsliste einer Kachel, deren Kennung nicht die der
 * Seite ist, und außer der Seite selbst läuft mindestens eine weitere Aktionsliste ohne Meldung. Alles
 * andere — Satz im Fließtext, Satz in der Kachel der Seite, keine ungesperrte Folge, Form nicht
 * erkannt — bleibt „ganze Seite", also das bisherige `region`. Wie eine Sperre der ganzen Seite
 * in der Auslieferung aussieht, ist nirgends gespeichert; sie wird deshalb nie als Folgen-Sperre
 * gelesen.
 */

/** Der Satz, den die Linkprüfung sucht (gleiche Wendung wie in `check-links.ts`). */
const SATZ = /In deiner Region nicht mehr auf Prime Video verfügbar/gi

/** Beginn der Aktionsliste einer Kachel: `"<ASIN>":{"primaryActions":[{"actionType":"<ART>"`, Anführungszeichen auch maskiert. */
const KACHEL = /\\?"([A-Z0-9]{10})\\?":\{\\?"primaryActions\\?":\[\{\\?"actionType\\?":\\?"([A-Z_]+)\\?"/g

/**
 * Eine Aktionsliste, die keine Meldung ist (im Auszug `EXPAND_CARD_OPTION`): die der Seite selbst und die jeder laufenden Folge.
 * Bei diesen Kacheln stehen vor `primaryActions` weitere Felder, ihre Kennung ist im Text nicht direkt davor zu lesen —
 * deshalb wird nur gezählt: Seite plus mindestens eine Folge heißt mindestens zwei.
 */
const ANDERE_AKTION = /\\?"primaryActions\\?":\[\{\\?"actionType\\?":\\?"(?!MESSAGE\\?")[A-Z_]+\\?"/g

/** So weit höchstens liegt der Satz hinter dem Beginn seiner Kachel (im Auszug rund 400 Zeichen). */
const KACHEL_REICHWEITE = 2000

interface Kachel {
  ab: number
  kennung: string
  art: string
}

function kacheln(text: string): Kachel[] {
  return [...text.matchAll(KACHEL)].map((m) => ({ ab: m.index ?? 0, kennung: m[1], art: m[2] }))
}

/** Die Kachel, in der die Fundstelle `pos` liegt: die letzte, die davor beginnt und noch in Reichweite ist. */
function kachelZu(text: string, liste: Kachel[], pos: number): Kachel | undefined {
  let treffer: Kachel | undefined
  for (const k of liste) {
    if (k.ab > pos) break
    treffer = k
  }
  if (!treffer || pos - treffer.ab > KACHEL_REICHWEITE) return undefined
  /* Hinter `secondaryActions` ist die Aktionsliste der Kachel zu Ende; ein Satz dort gehört nicht mehr zu ihr. */
  return text.slice(treffer.ab, pos).includes('secondaryActions') ? undefined : treffer
}

/** Die Kennung der Seite aus der Adresse (`/dp/<ASIN>` oder `/gp/video/detail/<ASIN>`). */
export function seitenKennung(url: string): string | undefined {
  return /amazon\.de\/(?:dp|gp\/video\/detail)\/([A-Z0-9]{10})(?:[/?#]|$)/.exec(url)?.[1]
}

/**
 * Trägt der Text den Regionssatz **ausschließlich** in Folgenkacheln, und läuft mindestens eine andere Folge?
 * Ohne Fundstelle des Satzes: `false` (es gibt nichts zu unterscheiden).
 */
export function regionNurInFolgen(text: string, seitenAsin: string | undefined): boolean {
  if (!seitenAsin) return false
  const stellen = [...text.matchAll(SATZ)].map((m) => m.index ?? 0)
  if (stellen.length === 0) return false
  const liste = kacheln(text)
  for (const pos of stellen) {
    const kachel = kachelZu(text, liste, pos)
    if (!kachel || kachel.art !== 'MESSAGE' || kachel.kennung === seitenAsin) return false
  }
  return (text.match(ANDERE_AKTION) ?? []).length >= 2
}
