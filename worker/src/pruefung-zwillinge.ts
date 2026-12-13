/**
 * **Prime: dieselbe Seite unter zwei Adressen ist ein Auftrag — im Prüfstand wie in der Erweiterung** (13.12.2026).
 *
 * Daniel, 13.12.2026: Die Amazon-Pille führte nach „alle durchgehen“ zu „A Wild Last Boss Appeared! Staffel 2 · …K2XKR3“,
 * schon gemeldet. Der Prüfstand führt die Seite unter zwei Adressen (…K2XKR3 und …ACDL6P, gleicher Grund); die Erweiterung
 * behandelt beide als einen Auftrag (`akPrimeZwillinge`, `akPrimeOhneZwillinge` in `extension/prime-listen-zeilen.js`,
 * `fertig()` in `amazon.js`): Der Durchgang meldet einen, der andere gilt mit als erledigt. Der Worker zählte beide.
 *
 * **Dieselbe Regel wie die Erweiterung:** Zwillinge sind Ziele mit gleichem, nicht leerem Grund (`erneut`) und gleichem
 * Titel ohne den Adress-Zusatz „ · …XXXXXX“. Die Kennungen der Paket-Einträge (`eintraege`), die die Erweiterung zusätzlich
 * vergleicht, kennt der Prüfstand nicht; der Grund nennt Datum und Folge, zwei verschiedene Titel teilen ihn praktisch nie.
 */
type Ziel = { url: string; titel: string; erneut?: string }

const titelKern = (z: Ziel) => String(z.titel ?? '').replace(/ · …[A-Za-z0-9]{6}$/, '')
const zwillinge = (a: Ziel, b: Ziel) => Boolean(a.erneut) && a.erneut === b.erneut && titelKern(a) === titelKern(b)

/**
 * Teilt die offenen Titel-Ziele: `zaehlen` ohne Zwillinge (je Seite der erste offene, und keiner, dessen Zwilling schon erledigt
 * ist), `still` die übrigen. `alle` sind alle Ziele des Prüfstands, auch die erledigten. Nur Prime: nur dort rechnet die Erweiterung so.
 */
export function ohneZwillinge<Z extends Ziel>(offene: Z[], alle: Ziel[], plattform: string): { zaehlen: Z[]; still: Z[] } {
  if (plattform !== 'primevideo') return { zaehlen: offene, still: [] }
  const offen = new Set(offene.map((z) => z.url))
  const zaehlen: Z[] = []
  const still: Z[] = []
  for (const z of offene) {
    const geschwister = alle.filter((a) => a.url !== z.url && zwillinge(z, a))
    const erledigt = geschwister.some((a) => !offen.has(a.url))
    const schonGezaehlt = zaehlen.some((a) => zwillinge(z, a))
    if (erledigt || schonGezaehlt) still.push(z)
    else zaehlen.push(z)
  }
  return { zaehlen, still }
}
