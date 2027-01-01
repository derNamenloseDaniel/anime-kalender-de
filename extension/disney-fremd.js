/**
 * **Eine Disney+-Seite, die nicht auf der Prüfliste steht** (Daniel, 30.12.2026: „titelseiten die wir nicht kennen sollten entsprechend
 * angezeigt werden“). Bis dahin zeigte der Kasten dort nichts, und melden ließ sich die Seite nicht.
 *
 * Drei Auskünfte: `AK_OFFENE_DISNEY` (Serien, auch erledigte), `AK_DISNEY_WEITERE` (unsere übrigen Seiten, mit Namen) und der
 * Worker (`?gemeldet=`, jede Meldung ohne Zeitgrenze). Schweigt der Worker, bleibt der Kasten leer wie bisher: Ein falsches
 * „kennen wir nicht“ lüde zur Doppelmeldung ein. Im Durchgang entsteht nie ein solcher Eintrag, er meldet nur Aufgelistetes.
 * Lädt im Manifest vor `disney.js`.
 */
globalThis.AK_DISNEY_FREMD = (() => {
  const WORKER = 'https://newsletter.animekalender.workers.dev/pruefung'
  let standDa = false

  /** Was der Worker zu dieser Adresse weiß: `true` gemeldet, `false` nie, `null` keine Auskunft. */
  async function jeGemeldet(url) {
    try {
      const daten = await globalThis.akDisneyGemeldet(WORKER, url)
      return Boolean(daten.paare?.length || daten.nummern?.length)
    } catch {
      return null
    }
  }

  /** Genau ein Zustand: bei uns, gemeldet oder unbekannt; melden lässt sich nur die unbekannte Seite. */
  const klaere = (beiUns) => async ({ url, aktuell, zeige, anfangen }) => {
    if (beiUns) return zeige('✓ schon bei uns', { klasse: 'gut' })
    const gemeldet = await jeGemeldet(url)
    if (!aktuell() || gemeldet === null) return
    if (gemeldet) return zeige('✓ schon gemeldet, wird noch zugeordnet', { klasse: 'gut' })
    zeige('Kennen wir nicht. Anime oder Cartoon?\n▸ prüfen und melden', { klick: () => anfangen() })
  }

  function eintrag(kennung) {
    if (!standDa || globalThis.AK_DISNEY_DURCHGANG?.laeuft()) return null
    const unserTitel = globalThis.AK_DISNEY_WEITERE?.[kennung]
    return {
      get titel() {
        return unserTitel || akDisneySeitenTitel(kennung)
      },
      url: location.href.split(/[?#]/)[0],
      staffeln: [{ nr: 1, id: null, folgen: null, film: false, offen: true }],
      fremd: klaere(unserTitel !== undefined),
    }
  }

  return { eintrag, standIstDa: () => (standDa = true) }
})()

/** „Bleach | Disney+“ → „Bleach“. Der Titel steht erst kurz nach dem Seitenwechsel da, darum beim Lesen, nicht beim Anlegen. */
function akDisneySeitenTitel(kennung) {
  const teile = document.title.split('|')
  const anbieter = teile.pop().trim()
  return (anbieter === 'Disney+' && teile.join('|').trim()) || `Disney+-Seite ${kennung}`
}
