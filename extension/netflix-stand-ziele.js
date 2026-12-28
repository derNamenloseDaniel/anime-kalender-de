/*
  **Titel, die nur der Stand des Workers kennt, kommen in die Netflix-Liste** (27.12.2026) — wie `disney-stand-ziele.js` und
  `prime-stand-ziele.js`; eigene Datei, weil `melder.js` über der Zeilengrenze liegt (check:umfang). Lädt laut Manifest vor `melder.js`.

  Anlass (Daniel, 27.12.2026): Laufstatus „Netflix 2“, Prüfliste „Alles geprüft“. `AK_OFFENE_TITEL` ist beim Packen eingefroren;
  Miraculous (80164216) kam mit dem Bestandsbau von 03:41 dazu, das geladene Paket war älter. `fertig()` konnte Titel nur abhaken,
  die der Worker nicht mehr nennt, aber keinen zeigen, den das Paket nicht kennt.

  Nur fehlende Titel kommen dazu; ein Paket-Eintrag weiß mehr (Folgenzahl, Kennung) und bleibt, wie er ist. Ohne Folgenzahl und
  Kennung wird nichts geraten: `titelId` bleibt `null`. Nennt der Worker keine Staffel, trägt der Platzhalter `nurStand`, und
  `akNetflixEinzigeGilt` nimmt seine Nummer nicht als Beleg.

  `film` nennt der Stand seit 28.12.2026; fehlt es (älterer Stand), steht `null`: weder Film noch Serie, die Titelseite entscheidet
  (`akNetflixTitelArt`). Fest `false` ließ den Durchgang bei Filmen 20 s auf eine Folgenliste warten.
*/

/** Ergänzt `liste` um die Ziele des Workers, die sie nicht kennt; Ergebnis: die Adressen aller Ziele. */
globalThis.akNetflixStandEinarbeiten = (liste, ziele) => {
  for (const z of ziele) {
    const id = /^https:\/\/www\.netflix\.com\/title\/(\d+)$/.exec(String(z?.url ?? ''))?.[1]
    if (!id || !z.titel || liste[id] !== undefined) continue
    const offen = { folgen: null, film: typeof z.film === 'boolean' ? z.film : null, offen: true, zustand: z.seit ? 'erneut' : 'melden', ...(z.seit ? { seit: z.seit } : {}) }
    const staffeln = z.staffeln?.length ? z.staffeln.map((nr) => ({ nr, ...offen })) : [{ nr: 1, nurStand: true, ...offen }]
    liste[id] = { titel: z.titel, asId: null, staffeln, kommtAm: null }
  }
  return new Set(ziele.map((z) => z.url))
}
