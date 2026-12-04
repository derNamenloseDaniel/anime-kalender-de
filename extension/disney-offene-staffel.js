/**
 * **Disney+: Die offene Staffel beantworten, auch wenn Disney+ sie nicht führt** (04.12.2026).
 *
 * Daniel (04.12.2026): „Welcome to Demon School! Iruma-kun“ und „My Hero Academia“ standen nach dem
 * Durchgang wieder in der Liste. Offen war eine Staffel, die Disney+ gar nicht hat (Iruma-kun Staffel 2,
 * MHA Staffel 3); der Durchgang meldete stattdessen die vorhandene Staffel 1 noch einmal. Diese Meldung
 * zählte, bis der nächste Listenbau sie überholte (`akVermerkGilt`); die offene Staffel blieb unbeantwortet.
 *
 * Drei Bausteine, alle ohne DOM:
 * - `akDisneyFehlendeStaffeln`: welche offenen Staffeln der Seite fehlen — nur wenn es sich belegen lässt.
 * - `akDisneyFehlendeBeantworten`: das staffelgenaue Nein je Staffel (`vorhanden: 'nein'`, `staffel`, `titelId`).
 * - `akDisneyAntwortet`: zählt eine Meldung nur, wenn sie eine **offene** Staffel beantwortet.
 */
{
  const summe = (zahlen) => zahlen.reduce((n, z) => n + z, 0)
  const seiteNr = (s) => Number(/^\s*Staffel\s+(\d+)\s*$/i.exec(String(s?.name ?? ''))?.[1]) || null

  /**
   * Die offenen Staffeln des Eintrags, die Disney+ nicht führt.
   *
   * Belegt ist das nur, wenn (1) die Seite „Staffel N“ nennt (Extras mit eigenem Namen zählen nicht), alle mit Folgenzahl,
   * (2) keine Staffel der Seite eine Nummer ≥ der offenen trägt und (3) die Folgen der Seite nicht mehr sind als die der
   * Staffeln davor in unserer Liste — sonst könnte Disney+ die offene Staffel einer Vorstaffel zurechnen (Haikyu!! TO THE
   * TOP, 10.09.2026). Im Zweifel `[]`: dann gilt der bisherige Weg.
   */
  function fehlendeStaffeln(eintrag, anbieterStaffeln) {
    const liste = Array.isArray(eintrag?.staffeln) ? eintrag.staffeln : []
    const regulaer = (Array.isArray(anbieterStaffeln) ? anbieterStaffeln : []).filter((s) => seiteNr(s))
    if (!liste.length || eintrag.staffelUnscharf || !regulaer.length) return []
    if (!regulaer.every((s) => Number.isFinite(Number(s.gesamt)))) return []
    const hoechste = Math.max(...regulaer.map(seiteNr))
    const gesamt = summe(regulaer.map((s) => Number(s.gesamt)))
    return liste.filter((st) => {
      if (!st.offen || st.film || !(st.nr > hoechste)) return false
      const davor = liste.filter((x) => x.nr < st.nr)
      return davor.every((x) => Number(x.folgen) > 0) && gesamt <= summe(davor.map((x) => Number(x.folgen)))
    })
  }

  /** Der Merkschlüssel des Nein einer Staffel im Speicher von `disney-weg.js` (Adresse + Staffel). */
  const neinSchluessel = (url, nr) => `${url}#S${nr}`

  /** `true`, wenn das Nein ankam und lokal vermerkt ist (wie `akDisneyWegSenden`, aber für eine Staffel). */
  async function staffelNeinSenden(e, st, { worker, anbieterStaffeln, weg }) {
    if (st.id == null) return false
    const { token } = (await globalThis.akKontext.lesen('token', 'sync')) ?? {}
    if (!token) return false
    try {
      const antwort = await fetch(worker, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Lauf-Token': token },
        body: JSON.stringify({
          plattform: 'disneyplus',
          url: e.url,
          ...globalThis.akKontext.meldungKopf(),
          titelId: globalThis.AK_DISNEY_STAFFELN.titelIdFuer(e.staffeln, st.nr, anbieterStaffeln),
          staffel: st.nr,
          vorhanden: 'nein',
          art: 'gemessen',
          titel: e.titel,
          serientitel: e.titel,
          notiz: `Disney+ führt Staffel ${st.nr} nicht (Seite: ${anbieterStaffeln.map((s) => `${s.name} ${s.gesamt}`).join(', ')})`,
        }),
      })
      return weg.merke(neinSchluessel(e.url, st.nr), antwort.ok)
    } catch {
      return false
    }
  }

  /** Meldet jede fehlende Staffel, die noch kein Nein trägt; `ok`: alle sind beantwortet, `text`: die Zeile für den Kasten. */
  async function fehlendeBeantworten(e, fehlend, kontext) {
    const neu = fehlend.filter((st) => !kontext.weg.gilt(neinSchluessel(e.url, st.nr), null))
    const gesendet = await Promise.all(neu.map((st) => staffelNeinSenden(e, st, kontext)))
    const ok = gesendet.every(Boolean)
    return { ok, text: `Staffel ${fehlend.map((st) => st.nr).join(', ')} nicht auf Disney+ · ${ok ? 'gemeldet' : 'Meldung kam nicht an'}` }
  }

  /**
   * Ist der Eintrag beantwortet? `signal`: irgendeine Meldung zur Adresse (Briefkasten, Worker-Feld, frische Antwort).
   * `gemeldet`: die Disney+-Staffelnummern dieser Meldungen, `undefined` wenn unbekannt; `nein(nr)`: eigenes Nein je Staffel.
   *
   * Nur eine **Meldung zu lauter nicht offenen Staffeln** beantwortet nichts (Iruma-kun: gemeldet 1, offen 2). Passt die
   * Nummer zu keiner Staffel unserer Liste (Yozakura: Disney+ Staffel 2 = unsere Nummer 1), gilt die Meldung wie bisher.
   */
  function antwortet(e, { signal, gemeldet, nein }) {
    const staffeln = e.staffeln ?? []
    const offene = staffeln.filter((st) => st.offen).map((st) => st.nr)
    const beantwortet = (nr) => nein(nr) || Boolean(gemeldet?.has(nr))
    if (offene.length && offene.every(beantwortet)) return true
    if (!signal) return false
    if (!gemeldet?.size) return true
    const andere = new Set(staffeln.filter((st) => !st.offen).map((st) => st.nr))
    const nurAndere = [...gemeldet].every((nr) => andere.has(nr) && !offene.includes(nr))
    return !nurAndere
  }

  /* Disney+-Staffelnummern, zu denen Meldungen bekannt sind: was diese Seite erfragt oder selbst gesendet hat, plus der Briefkasten. */
  const jeAdresse = new Map()
  const merken = (url, nummern) => jeAdresse.set(url, new Set([...(jeAdresse.get(url) ?? []), ...nummern]))
  /** `undefined`, wenn keine Staffel bekannt ist; `briefkasten`: die Meldungen der Adresse (`{ staffel, nummer }`). */
  function gemeldeteStaffeln(url, briefkasten) {
    const aus = new Set([...(jeAdresse.get(url) ?? []), ...(briefkasten ?? []).map((m) => m.staffel)])
    return aus.size ? aus : undefined
  }
  /** `gemeldeteHolen` so, dass die Staffeln der Antwort (Schlüssel `<Staffel>e<Nummer>`) für `antwortet` stehen bleiben. */
  const merkend = (holen) => async (url, ...rest) => {
    const schluessel = await holen(url, ...rest)
    merken(url, [...schluessel].map((k) => Number(String(k).split('e')[0])).filter(Number.isFinite))
    return schluessel
  }

  globalThis.akDisneyStaffelnMerken = merken
  globalThis.akDisneyStaffelnGemeldet = gemeldeteStaffeln
  globalThis.akDisneyMerkend = merkend
  globalThis.akDisneyFehlendeStaffeln = fehlendeStaffeln
  globalThis.akDisneyFehlendeBeantworten = fehlendeBeantworten
  globalThis.akDisneyStaffelNeinSchluessel = neinSchluessel
  globalThis.akDisneyAntwortet = antwortet
}
