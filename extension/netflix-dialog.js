/*
  Der Dialog der Prüfliste (Netflix): Öffnen, Schließen, Kopf, Zeilen. Eigene Datei, weil `melder.js` über der
  Zeilengrenze liegt (check:umfang). Lädt laut Manifest vor `melder.js`; Zustand und Helfer bleiben dort, die
  Namen teilen sich alle Skripte der Gruppe im selben globalen Bereich.
*/

let dialog = null

function dialogSchliessen() {
  if (dialog) {
    akKlickEntfernen(dialog)
    dialog = null
  }
  document.removeEventListener('keydown', beiEscape)
  // Die Zahl am Knopf mitziehen: Wer im Dialog etwas abgehakt hat, soll das
  // draußen sehen. Am 23.08.2026 stand oben „Alles geprüft" und unten „7".
  uebersichtZeigen()
}

function beiEscape(e) {
  if (e.key === 'Escape') dialogSchliessen()
}

function dialogEintraege() {
  /**
   * Offenes zuerst, Erledigtes ans Ende.
   *
   * Daniel am 22.08.2026: „7seeds already checked but still in list." Die Liste
   * selbst entsteht beim Datenlauf und weiß nichts von Meldungen, die noch im
   * Briefkasten liegen — bis dahin steht ein abgearbeiteter Titel weiter drin.
   * Er soll dann wenigstens nicht mehr obenauf liegen.
   */
  return Object.entries(offeneTitel).filter(([id]) => !selbstUebersprungen.staffelFehlt(id)).sort((a, b) => {
    const rang = ([id, e]) => Number(fertig(id, e)) * 2 + Number(selbstUebersprungen.zurueckgestellt(id))
    const d = rang(a) - rang(b)
    return d || a[1].titel.localeCompare(b[1].titel, 'de')
  })
}

function dialogDurchgangKnopf() {
  /**
   * Erledigtes ist standardmäßig weg.
   *
   * Es blieb sichtbar, damit erkennbar ist, was schon durch ist — bei elf
   * abgehakten Zeilen und null offenen ist das aber nur noch Ballast (Daniel,
   * 22.08.2026: „warum sehe ich diese 11 noch in der liste ausgegraut?").
   * Wer nachsehen will, klappt sie auf.
   */
  /*
    **Der Knopf für den Durchgang über alle offenen Titel.**

    Er steht hier und nicht am Titel: Er gilt für alle Aufträge, nicht für einen.
    Jede geprüfte Folge ist bei Netflix eine echte Wiedergabesitzung und landet in
    „Weiter ansehen" (Weg freigegeben am 01.09.2026). Bis zum 21.09.2026 war es ein
    Schalter, der an blieb — siehe `laufStarten()`.
  */
  const selbst = document.createElement('button')
  selbst.className = 'ak-umschalter' + (selbstAn ? ' ak-selbst-an' : '')
  selbst.textContent = selbstAn ? '⏹ Durchgang beenden' : '▶ alle durchgehen'
  selbst.title = selbstAn
    ? 'Beendet den laufenden Durchgang. Escape bricht die gerade laufende Prüfung ab.'
    : 'Geht alle offenen Titel nacheinander durch — jede geprüfte Folge wird kurz geöffnet und ' +
      'landet in „Weiter ansehen". Endet von selbst, wenn nichts mehr offen ist.'
  akKlick(selbst, () => selbstKlick(selbst))
  return selbst
}

function dialogKopf(kasten, eintraege, nochOffen, zurueck, selbst) {
  /*
    Kopf in zwei Zeilen samt Ansicht der Zurückgestellten (`netflix-liste-ansicht.js`). Wiedervorlage bleibt nur Farbe
    (blauer Streifen, 4.20.49); Zurückgestellte zählen nicht als gemeldet.
  */
  return akNetflixListeAnsicht.kopf({
    kasten,
    titel: akNetflixKopfText(nochOffen),
    selbst,
    zurueck: akNetflixListeAnsicht.zeilen(eintraege, selbstUebersprungen.zurueckInfo),
    gemeldet: eintraege.length - nochOffen - zurueck,
    uebernahme: naechsteUebernahme,
    zu: dialogSchliessen,
    klick: akKlick,
    geoeffnet: (id) => void speicherSchreiben({ zuletztGeoeffnet: { id, zeit: Date.now(), tab: meinTab } }),
  })
}

function dialogZeilenAbh() {
  return {
    klick: akKlick,
    schreiben: speicherSchreiben,
    tab: meinTab,
    staffelnVon,
    kuerzelErledigt,
    folgeZustand,
    zustandZeilen,
    alsBereiche,
    titelIdFuer,
    staffelWegMelden,
    totMelden,
    totGilt,
    fertig,
    zurueckgestellt: (id) => selbstUebersprungen.zurueckgestellt(id),
  }
}

/**
 * Die Liste der offenen Titel, zum Durchklicken.
 *
 * Bewusst ohne Netflix' eigene Bausteine: Die Seite baut ihre Oberfläche bei
 * jedem Wechsel neu auf, und was daran hängt, verschwindet mit ihr. Dieser
 * Dialog steht für sich, direkt am `body`.
 */
async function dialogOeffnen() {
  // Ohne Verbindung gibt es keine Liste -- und keinen stillen Absturz.
  if (!verbindungLebt()) {
    if (uebersichtKnopf) {
      uebersichtKnopf.textContent = '↻ Seite neu laden'
    }
    return
  }
  if (dialog) {
    dialogSchliessen()
    return
  }
  /**
   * Den Stand frisch holen, nicht den vom Seitenaufbau nehmen.
   *
   * Gemeldet wird im Player (`/watch/…`), nachgesehen auf der Stöberseite —
   * das sind zwei Seitenaufrufe mit je eigenem Skript. Was der eine speichert,
   * kennt der andere erst nach einem Blick in den Speicher.
   */
  try {
    const x = (await speicherLesen('erledigt')) ?? {}
    erledigt = x.erledigt ?? {}
  } catch {
    /* Dann eben mit dem Stand von vorhin. */
  }
  dialog = document.createElement('div')
  dialog.className = 'ak-dialog'

  const kasten = document.createElement('div')
  kasten.className = 'ak-kasten'
  dialog.appendChild(kasten)

  const eintraege = dialogEintraege()
  /* Dieselbe Zahl wie am Knopf — aus derselben Funktion, nicht nachgerechnet. */
  const [nochOffen, zurueck] = [offeneTitelZahl(), selbstUebersprungen.zurueckZahl()]

  const selbst = dialogDurchgangKnopf()

  const ansicht = dialogKopf(kasten, eintraege, nochOffen, zurueck, selbst)
  const suche = ansicht.suche
  kasten.appendChild(ansicht.kopf)

  /**
   * Eine Zeile je Titel: Name, die Folgen zum Anklicken, ihr Stand.
   *
   * Die Folgenkürzel sind selbst Verweise — ein Klick öffnet die Titelseite in
   * einem neuen Tab. Direkt auf eine Folge zu verweisen geht nicht: Netflix
   * leitet dann auf eine Folgen-Kennung um, die unser Datensatz nicht kennt
   * (neun von zwölf Meldungen aus Batch 1 waren deshalb nicht zuzuordnen).
   */
  const liste = document.createElement('div')
  liste.className = 'ak-liste'
  const abh = dialogZeilenAbh()
  for (const [id, eintrag] of eintraege) liste.appendChild(akNetflixListeZeile.zeile(abh, id, eintrag))
  kasten.appendChild(liste)
  if (ansicht.tabelle) kasten.appendChild(ansicht.tabelle)
  akNetflixListeAnsicht.sperren(kasten, ansicht.kopf, selbst, akNetflixStartHinweis(durchgangBesitzer, meinTab, Date.now())) /* führt ein anderer Tab den Durchgang (4071) */
  akNetflixListeAnsicht.suchen(suche, liste)

  // Ein Klick neben den Kasten schließt — wie überall sonst auch.
  akKlick(dialog, (e) => {
    if (e.target === dialog) dialogSchliessen()
  })
  document.addEventListener('keydown', beiEscape)
  akWurzelAnhaengen(dialog)
  suche.focus()
}
