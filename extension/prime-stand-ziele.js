/*
  **Die Prime-Zahl kommt vom Worker, nicht aus dem Paket** (29.10.2026) — eigene Datei, weil `amazon.js` über der
  Zeilengrenze liegt (check:umfang). Lädt laut Manifest nach `prime-titelseite.js` und vor `amazon.js`.

  Anlass (Daniel, 26.10.2026, dritte Wiederholung nach 14./15.09.): Laufstatus „Amazon 62 offen“, Knopf „32 Prime-Titel“.
  `AK_OFFENE_AMAZON` ist beim Packen eingefroren (39 Adressen), der Worker führte 62; die Erweiterung zählte nur die
  Titel, die sie aus dem Paket kannte. Jetzt legt der Stand des Workers (`?stand=1`) für jedes Titel-Ziel ohne Paket-Eintrag
  einen Eintrag an (`ausStand`, Titel und Adresse vom Worker) — Zählung, Liste und Durchgang rechnen dann wie vorher.
  Suchadressen (Ziele mit leerem Titel) bleiben bei `suchOffen()`.
*/

/** Dieselbe Kennung wie `tools/extension-offene-amazon.mjs`: ASIN, GTI oder JustWatchs `?gti=`; sonst die Adresse. */
const primeKennungAusAdresse = (url) =>
  /\/(?:dp|detail)\/([A-Z0-9]{10,32}|amzn1\.dv\.gti\.[a-z0-9-]+)/i.exec(url)?.[1] ??
  /[?&]gti=(amzn1\.dv\.gti\.[a-z0-9-]+)/i.exec(url)?.[1] ??
  url

/**
 * Trägt die Titel-Ziele des Workers nach, die das Paket nicht kennt; gibt die Adressen des Stands zurück.
 * Der Grund einer Wiedervorlage (`erneut`) kommt aus dem Stand, auch für Paket-Einträge: der Stand ist der neuere. Ohne ihn
 * zeigten 19 Einträge nur die alte Meldung („S1 E1-13 gemeldet“) und keinen Grund (Daniel, 07.12.2026, 4.32.267).
 */
globalThis.akPrimeStandEinarbeiten = (ziele, liste, frischGemeldet) => {
  for (const k of Object.keys(liste)) if (liste[k]?.ausStand) delete liste[k]
  const stand = new Set(ziele.map((z) => z.url))
  const jeAdresse = new Map(Object.values(liste).map((e) => [e?.url, e]))
  for (const z of ziele) {
    if (!z.titel) continue
    const da = jeAdresse.get(z.url)
    if (da) {
      if (z.erneut) da.erneut = z.erneut
      continue
    }
    const kennung = primeKennungAusAdresse(z.url)
    const neu = { titel: z.titel, url: z.url, ausStand: true, eintraege: [], ...(z.erneut ? { erneut: z.erneut } : {}) }
    liste[kennung in liste ? z.url : kennung] = neu
    jeAdresse.set(z.url, neu)
  }
  for (const u of [...frischGemeldet]) if (!stand.has(u)) frischGemeldet.delete(u)
  return stand
}

/** Holt `?stand=1` und arbeitet den Prime-Anbieter ein; `null` ohne Auskunft (dann gilt die ältere Rechnung in `fertig()`). */
globalThis.akPrimeStandLaden = async (worker, liste, frischGemeldet) => {
  try {
    const stand = await fetch(`${worker}?stand=1`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null))
    const prime = (stand?.anbieter ?? []).find((a) => a.plattform === 'primevideo')
    return prime && Array.isArray(prime.ziele) ? globalThis.akPrimeStandEinarbeiten(prime.ziele, liste, frischGemeldet) : null
  } catch {
    return null
  }
}

/**
 * Veraltet ist die Liste nur, wenn die Seite es sagt und der Worker schweigt. Mit seinem Stand (`standBekannt`) ist sie
 * vollständig, auch wo das Paket ein Ziel nicht kennt (`ausStand`): Es steht in der Liste und läuft im Durchgang mit. Bis zum
 * 26.12.2026 verlangte der Knopf dann trotzdem eine neue Erweiterung, bei „Alles geprüft“ und neuester Fassung (4.32.292).
 */
globalThis.akPrimeListeVeraltet = (lautSeite, standBekannt = false) => Boolean(lautSeite) && !standBekannt

/**
 * Der Text des Übersichtsknopfs: Titel, gewählte Treffer (`karten`) und Suchen getrennt, bei veralteter Liste mit Hinweis.
 * Neuladen der Seite hilft dort nie, die Erweiterung ist die alte. „Alles geprüft“ erst, wenn auch keine gewählte Karte offen ist.
 */
globalThis.akPrimeKnopfText = (offen, suchen, veraltet, karten = 0) => {
  if (!offen && !suchen && !karten) return veraltet ? 'Prime-Liste veraltet — Erweiterung aktualisieren' : 'Prime: alles geprüft'
  const teile = [offen && `${offen} Prime-Titel`, karten && `${karten} gewählte Treffer`, suchen && `${suchen} ${offen || karten ? 'Suchen' : 'Prime-Suchen'}`].filter(Boolean)
  const zahlen = `${teile.join(' · ')} offen`
  return veraltet ? `${zahlen} · Liste veraltet` : zahlen
}

/** Der Kopf der Prüfliste: offene Titel und offene gewählte Treffer, „Alles geprüft“ nur ohne beide. */
globalThis.akPrimeListenKopf = (offen, karten) => {
  const teile = [offen && `${offen} Prime-Titel`, karten && `${karten} gewählte Treffer`].filter(Boolean)
  return teile.length ? `${teile.join(' · ')} zu prüfen` : 'Alles geprüft'
}
