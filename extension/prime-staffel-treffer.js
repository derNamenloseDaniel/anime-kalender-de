/**
 * **Reihenkarte und gesuchte Staffel (13.12.2026, „The Detective Is Already Dead: Staffel 2").**
 *
 * Prime zeigt in der Suche für eine Reihe oft nur die Karte der ersten Staffel („2021 · 2 Staffeln"); jede
 * weitere Staffel hat ihre eigene ASIN und ist nur über den Staffelwähler der Detailseite erreichbar. Rein
 * rechnend, ohne Seitenzugriff; lädt im Manifest vor `amazon.js`.
 */
{
  const text = (v) => String(v ?? '')

  /**
   * Die Wahl eines Suchauftrags an die Staffel-ASIN binden: Steht die gewählte Karte `von` auf einer Reihe, deren
   * Staffelwähler die gesuchte Staffel unter einer **anderen** Kennung führt, ersetzt diese Kennung die Karte.
   * Sonst `null`: gesucht ist Staffel 1, `von` ist nicht gewählt, die Staffel fehlt im Wähler, oder alle Staffeln
   * teilen sich eine ASIN (dann trennt der Durchgangsplan sie über die Query, `akPrimePlanEintraege`).
   */
  globalThis.akPrimeStaffelBindung = (gewaehlt, von, staffeln, gesucht) => {
    const liste = (gewaehlt ?? []).map(text)
    if (!(gesucht > 1) || !liste.includes(text(von))) return null
    const ziele = (staffeln ?? []).filter((s) => s?.nummer === gesucht && s?.kennung)
    const zu = ziele.length === 1 ? text(ziele[0].kennung) : null
    if (!zu || zu === text(von)) return null
    const neu = [...new Set(liste.map((k) => (k === text(von) ? zu : k)))]
    return { liste: neu, zu }
  }

  /**
   * Im Durchgang eines Suchauftrags für Staffel N (> 1) nur deren Planeinträge: Auf jeder anderen Staffel verbirgt
   * `staffelZeilen()` den Knopf, der Besuch brächte nichts. Zeigt die offene Seite (`staffeln`, gewählt) schon
   * Staffel N, ist nichts mehr zu planen; fehlt N im Wähler, bleibt der Plan.
   */
  globalThis.akPrimeStaffelPlan = (eintraege, gesucht, staffeln) => {
    if (!(gesucht > 1)) return eintraege
    if ((staffeln ?? []).find((s) => s?.gewaehlt)?.nummer === gesucht) return []
    const passend = eintraege.filter((e) => e.nummer === gesucht)
    return passend.length ? passend : eintraege
  }

  /**
   * Der Durchgang nach dem ersten Frame einer gewählten Karte: Bei einem Suchauftrag für Staffel N die Wahl an deren
   * ASIN binden (der Eintrag führt dorthin und ist nach der Meldung erledigt) und nur sie planen. `d` trägt aus
   * `amazon.js`: `auswahlKopf`, `erwartungZu`, `auswahlSpeichern`, `staffelImTitel`. Ohne Suche bleibt der Plan.
   */
  globalThis.akPrimeStaffelBinden = (suchUrl, von, staffeln, eintraege, d) => {
    if (!suchUrl) return eintraege
    const kopf = d.auswahlKopf(suchUrl) ?? {}
    const gesucht = d.staffelImTitel(text(kopf.titel))
    const bindung = globalThis.akPrimeStaffelBindung(d.erwartungZu(suchUrl), von, staffeln, gesucht)
    if (bindung) void d.auswahlSpeichern({ ...kopf, suchUrl }, bindung.liste)
    return globalThis.akPrimeStaffelPlan(eintraege, gesucht, staffeln)
  }

  /**
   * Gehört das Jahr des Seitenblocks zur angezeigten Staffel? Nach einem Wechsel im Staffelwähler tauscht Amazon den
   * Block nicht aus (24.08.2026): Auf der S2-Seite B0HKK8388T stand das Jahr von S1 (2021) und mit ihm „vermutlich
   * ein anderes Werk". Nein, wenn der Block eine andere Staffel gewählt hat als die Adresse zeigt — über die Kennung
   * im Wähler oder über die Staffelnummer (alle Staffeln unter einer ASIN).
   */
  globalThis.akPrimeSeitenJahrGilt = (seite, hier, staffelHier) => {
    const staffeln = seite?.staffeln ?? []
    const gewaehlt = staffeln.find((s) => s?.gewaehlt)
    if (gewaehlt && text(gewaehlt.kennung) !== text(hier) && staffeln.some((s) => text(s?.kennung) === text(hier))) return false
    return !(Number.isFinite(seite?.staffel) && Number.isFinite(staffelHier) && seite.staffel !== staffelHier)
  }
}
