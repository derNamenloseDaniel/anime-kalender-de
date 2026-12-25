/**
 * Disney+: Folgenlisten für die Anzeige (`1e1-15, 2e1-35`) — aus `disney.js` ausgelagert, unverändert
 * (check:umfang: `disney.js` ist über die Dateigrenze gewachsen).
 */
{
  /**
   * Zusammenhängende Folgen als Bereich: `[1,2,3,7]` → `1-3, 7`.
   *
   * Fünfzig Nummern nebeneinander liest niemand; drei Bereiche schon.
   */
  function bereiche(nummern) {
    const sortiert = [...new Set(nummern)].sort((a, b) => a - b)
    if (!sortiert.length) return ''
    const teile = []
    let von = sortiert[0]
    let bis = sortiert[0]
    for (const n of sortiert.slice(1)) {
      if (n === bis + 1) {
        bis = n
        continue
      }
      teile.push(von === bis ? `${von}` : `${von}-${bis}`)
      von = n
      bis = n
    }
    teile.push(von === bis ? `${von}` : `${von}-${bis}`)
    return teile.join(', ')
  }

  /**
   * Folgen je Staffel als `1e1-15, 2e1-35` — bei einem Film schlicht „Film".
   *
   * **Eine hohe Staffelnummer ist Disneys Zählung, kein Fehler.** Bei „Undead
   * Unluck" steht neben `1e1-24` ein `99e1`; Disney+ führt Extras und Specials
   * unter Nummern weit über der Serie. Daniel am 26.08.2026: „99e1? wieso steht
   * das da?"
   *
   * Statt der nackten Zahl steht dort deshalb der Name, den Disney+ selbst
   * vergibt — der sagt, was es ist.
   */
  function nachStaffeln(eintraege) {
    if (eintraege.length === 1 && eintraege[0].film) return 'Film'
    const jeStaffel = new Map()
    for (const f of eintraege) {
      const nr = f.staffel ?? 1
      jeStaffel.set(nr, [...(jeStaffel.get(nr) ?? []), f.nummer])
    }
    return [...jeStaffel.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([nr, nummern]) => {
        /*
          Ab 90 ist es keine Staffel mehr, sondern ein Nebenblock — und der
          traegt seinen eigenen Namen: „Undead Unluck: Winter Arc" laeuft als
          Staffel 99. Die Suche nach „Extra" oder „Special" im Namen ging daran
          vorbei; jetzt kommt er von der Folge selbst.
        */
        if (nr >= 90) {
          const name = eintraege.find((f) => (f.staffel ?? 1) === nr && f.block)?.block
          return `${name ?? 'Extras'} ${bereiche(nummern)}`
        }
        return `${nr}e${bereiche(nummern)}`
      })
      .join(', ')
  }

  globalThis.akDisneyNachStaffeln = nachStaffeln

  /**
   * Wann der nächste Lauf die Meldungen übernimmt.
   *
   * `refresh-hourly.yml` läuft zur Minute 23 und ruft dort `data:pruefungen`
   * auf — der Schritt, der den Briefkasten leert. Ohne die Uhrzeit ist von
   * außen nicht zu unterscheiden, ob der Lauf noch aussteht oder seine Arbeit
   * nicht getan hat. GitHub startet geplante Läufe oft ein paar Minuten später,
   * deshalb „ab", nicht „um".
   */
  function naechsteUebernahme(jetzt = new Date()) {
    const ziel = new Date(jetzt)
    ziel.setSeconds(0, 0)
    ziel.setMinutes(23)
    if (ziel <= jetzt) ziel.setTime(ziel.getTime() + 3600000)
    return ziel
  }

  const uhrzeit = (d) =>
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

  globalThis.AK_DISNEY_UEBERNAHME = { naechsteUebernahme, uhrzeit }
}
