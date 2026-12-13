/**
 * **Disney+: die Zurückstellungen des Durchgangs gehen an den Worker** (13.12.2026).
 *
 * Daniel, 13.12.2026: Die Erweiterung zeigte „1 zurückgestellt bis 20.12.“, die Laufstatus-Pille „Disney+ 1 Titel“. Der Durchgang
 * stellt Titel lokal 7 Tage zurück (`disney-durchgang.js`, `ak-disney-zurueck` im `localStorage`), der Worker kannte nur die
 * Zurückstellungen von Netflix (`POST ?zurueck=1`, `worker/src/pruefung-zurueck.ts`). Jetzt meldet diese Datei die Menge genauso:
 * eine Meldung mit allen gültigen Einträgen, nur bei geänderter Menge, nach einem Fehlschlag frühestens nach zehn Minuten wieder.
 * Lädt laut Manifest nach `disney-durchgang.js` und vor `disney.js`.
 */
{
  const GEMELDET = 'ak-disney-zurueck-gemeldet'
  const ABSTAND_MS = 10 * 60 * 1000
  const WORKER = 'https://newsletter.animekalender.workers.dev/pruefung'
  const GRUND = 'Disney+ zeigte „nicht verfügbar“'
  /* Wie `zurueckKennung` im Worker: letzter Pfadabschnitt, höchstens 64 Zeichen (Serien heißen `entity-<uuid>`). */
  const kennung = (url) => {
    const letzter = (String(url).split(/[?#]/)[0] ?? '').split('/').filter(Boolean).pop() ?? ''
    return /^[\w-]{1,64}$/.test(letzter) ? letzter : null
  }
  const lesen = (dauer, schluessel) => {
    try {
      return JSON.parse(dauer.getItem(schluessel) ?? 'null')
    } catch {
      return null
    }
  }

  /** Der Rumpf der Meldung: je noch gültiger Zurückstellung `{ grund, bis }`, nach Kennung sortiert (gleiche Menge, gleicher Text). */
  globalThis.akDisneyZurueckRumpf = (dauer, jetzt) => {
    const { SCHLUESSEL, MS } = globalThis.AK_DISNEY_ZURUECK
    const gemerkt = lesen(dauer, SCHLUESSEL) ?? {}
    const eintraege = {}
    for (const [url, zeit] of Object.entries(gemerkt)) {
      const k = kennung(url)
      if (k && typeof zeit === 'number' && zeit + MS > jetzt) eintraege[k] = { grund: GRUND, bis: zeit + MS }
    }
    const sortiert = Object.fromEntries(Object.keys(eintraege).sort().map((k) => [k, eintraege[k]]))
    return { plattform: 'disneyplus', eintraege: sortiert }
  }

  /**
   * Meldet die Menge, wenn sie sich seit der letzten angenommenen Meldung geändert hat. `o`: `{ dauer, jetzt, token, holen, version }`.
   * Ergebnis `{ art, spaeter? }`; `spaeter` = Millisekunden, nach denen eine Wiederholung lohnt.
   */
  globalThis.akDisneyZurueckMelden = async (o) => {
    const jetzt = o.jetzt()
    const rumpf = globalThis.akDisneyZurueckRumpf(o.dauer, jetzt)
    const inhalt = JSON.stringify(rumpf.eintraege)
    const letzte = lesen(o.dauer, GEMELDET) ?? {}
    if (letzte.inhalt === inhalt || (letzte.inhalt === undefined && inhalt === '{}')) return { art: 'gleich' }
    const rest = (letzte.versuch ?? 0) + ABSTAND_MS - jetzt
    if (rest > 0) return { art: 'spaeter', spaeter: rest }
    const token = await o.token()
    if (!token) return { art: 'ohne-token' }
    const merken = (wert) => {
      try {
        o.dauer.setItem(GEMELDET, JSON.stringify(wert))
      } catch {
        /* Ohne Speicher meldet die nächste Seite noch einmal: harmlos, der Worker schreibt gleiche Inhalte nicht. */
      }
    }
    merken({ inhalt: letzte.inhalt, versuch: jetzt })
    try {
      const antwort = await o.holen(`${WORKER}?zurueck=1`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Lauf-Token': token },
        body: JSON.stringify({ ...rumpf, version: o.version?.() ?? null }),
      })
      if (!antwort.ok) return { art: 'abgelehnt', spaeter: ABSTAND_MS }
    } catch {
      return { art: 'fehler', spaeter: ABSTAND_MS }
    }
    merken({ inhalt, versuch: jetzt })
    return { art: 'gesendet' }
  }

  /** Im Browser: meldet beim Laden (abgelaufene Einträge fallen heraus, eine verlorene Meldung kommt nach) und nach jeder Änderung. */
  function akDisneyZurueckStarten() {
    let wartet = false
    const melde = () =>
      globalThis
        .akDisneyZurueckMelden({
          dauer: localStorage,
          jetzt: Date.now,
          token: async () => (await globalThis.akKontext.lesen('token', 'sync'))?.token,
          holen: (adresse, optionen) => fetch(adresse, optionen),
          version: () => globalThis.akKontext?.version?.() ?? null,
        })
        .then((e) => {
          if (e.spaeter === undefined || wartet) return
          wartet = true
          setTimeout(() => {
            wartet = false
            melde()
          }, e.spaeter)
        })
        .catch(() => {})
    globalThis.akDisneyZurueckGeaendert = melde
    melde()
  }
  if (typeof document !== 'undefined' && typeof localStorage !== 'undefined') akDisneyZurueckStarten()
}
