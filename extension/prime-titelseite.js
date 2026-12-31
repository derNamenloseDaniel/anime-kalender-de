/*
  **Welche Prime-Einträge der Durchgang öffnen kann** — eigene Datei, weil `amazon.js` über der
  Zeilengrenze liegt (check:umfang). Lädt laut Manifest vor `amazon.js`.

  Drei Adressformen tragen eine Titelseite: `…/gp/video/detail/<ASIN>`, JustWatchs
  `watch.amazon.de/detail?gti=<gti>` und `…/dp/<ASIN>`, wie Anime2You verlinkt. Die zweite führten 116 der 124
  Einträge der Prüfliste (gemessen 11.10.2026); bis 4.25.0 ließ der Durchgang sie liegen, die dritte bis 25.12.2026
  (Hanasaku Iroha, Arpeggio DC: „Durchgang fertig“, beide weiter offen, kein Wort dazu).
*/
globalThis.akPrimeHatTitelseite = (eintrag) => /\/detail(?:\/|\?gti=)|\/dp\/[A-Z0-9]{10}/.test(String(eintrag?.url ?? ''))

/*
  Die Handliste am Ende: die übersprungenen Seiten, dazu jeder offene Titel, dessen Adresse der Durchgang nicht öffnen kann. Er endet
  nie stumm neben offenen Titeln. Suchadressen fehlen hier, die Endanzeige zählt sie als „Suchaufträge von Hand“.
*/
globalThis.akPrimeEndeZeilen = (lauf, grund, liste, fertig) => {
  if (grund !== 'nichts mehr offen') return lauf.uebersprungen
  const nichtBesucht = Object.keys(liste)
    .filter((a) => !fertig(a) && !globalThis.akPrimeHatTitelseite(liste[a]) && !/\/s\?/.test(String(liste[a]?.url ?? '')))
    .map((a) => globalThis.akPrimeUebersprungen(liste[a]?.titel, null, 'nicht besucht, die Adresse führt auf keine Titelseite', liste[a]?.url))
  return [...lauf.uebersprungen, ...nichtBesucht]
}

/*
  Reihenfolge des Durchgangs: Einträge mit `vorrang` (1 vor 2) zuerst, danach nach Titel. Die Liste setzt es für die Kanal-Nachmessung
  (`data/erneut-melden.yaml`, 12.10.2026), damit die Titel mit zweifelhaftem Kanal-Ja vor den übrigen drankommen.
*/
globalThis.akPrimeVergleich = (liste) => (a, b) =>
  (liste[a].vorrang ?? 9) - (liste[b].vorrang ?? 9) || String(liste[a].titel).localeCompare(String(liste[b].titel), 'de')

/*
  Der Knopf der Zielseite bietet das Melden an: „… · melden“, bei einem Suchauftrag „… · melden als „Titel““
  (`zielTeil` in amazon-knopf-zeichnen.js). Mit `/melden$/` klickte der Frame bei Suchaufträgen nie (15.11.2026:
  vier Kauf/Leihe-Filme blieben 25 s auf dem Knopf stehen und galten als „Fehler beim Melden“).
*/
globalThis.akPrimeBietetMelden = (text) => /melden(?: als „.*")?$/.test(String(text ?? ''))

/*
  Ein gescheiterter Eintrag kommt je Eintragskennung (Plan-Eintrag samt Query: ASIN, ASIN?ref_=…_sN, gti) nur
  einmal in die Handliste. Ein erneuter Lauf desselben Eintrags (Frame verwaist, Tageslimit) fügt keine zweite Zeile
  an; zwei verschiedene Einträge mit gleichem Grund bleiben zwei Zeilen. Nicht an Textgleichheit gebunden: Die Ursache
  der Doppelung bei Captain Tsubasa S2 (15.11.2026) ist aus der gekürzten Diagnose-Spur nicht belegbar.
*/
globalThis.akPrimeUebersprungenDazu = (lauf, eintragKennung, text) => {
  lauf.uebersprungenKennungen ??= []
  if (lauf.uebersprungenKennungen.includes(eintragKennung)) return
  lauf.uebersprungenKennungen.push(eintragKennung)
  lauf.uebersprungen.push(text)
}

/*
  Die Spur des Durchgangs behält die letzten `max` Einträge und dazu jeden mit `ok: false` (gescheiterte Seite), auch wenn er
  älter ist: Der Fehler steht sonst nicht mehr im Bericht, sobald viele spätere Einträge ihn verdrängt haben.
  Obergrenze 200 Fehler (die jüngsten bleiben): Ein Lauf mit lauter Fehlschlägen soll weder den Speicher noch den Bericht
  endlos aufblähen; 200 deckt jeden realistischen Durchgang, die ersten Ursachen stehen in den ältesten verbleibenden.
*/
globalThis.akPrimeSpurKuerzen = (spur, max = 80, fehlerMax = 200) => {
  const ausnahmen = spur.filter((e, i) => i < spur.length - max && e.ok === false)
  const abgelegt = new Set(ausnahmen.slice(0, Math.max(0, ausnahmen.length + max - fehlerMax)))
  return spur.filter((e, i) => (i >= spur.length - max || e.ok === false) && !abgelegt.has(e))
}

/*
  Fortschritt am Knopf: Nenner = offene Titel + offene gewählte Karten, beim Start gezählt (`titelGesamt`) und danach
  fest; jede Karte zählt wie ein Titel. Vorher wuchs der Nenner mit den Treffern der Suche („13/13“ auf „16/16“,
  Daniel, 18.11.2026); die Auswahl steht beim Start fest (20.11.2026).
*/
globalThis.akPrimeFortschritt = (lauf) => {
  const gesamt = Math.max(lauf.titelGesamt ?? 0, 1)
  return { gesamt, nr: Math.min(lauf.fertig.length + 1, gesamt) }
}

/*
  Eine Zeile der Handliste (`akPrimeUebersprungen`: „Titel · Staffel n – Grund → Adresse") als Eintrag des Endkastens:
  Titel, Grund und Adresse getrennt, damit der Titel ein Link ist statt einer rohen Adresse. Getrennt wird am ersten
  „ – ", weil der Grund selbst einen Seitentitel mit Gedankenstrich enthalten kann.
*/
globalThis.akPrimeHandEintrag = (zeile) => {
  const s = String(zeile ?? '')
  const pfeil = /^([\s\S]*?) → (https:\/\/\S+)$/.exec(s)
  const ohne = pfeil ? pfeil[1] : s
  const i = ohne.indexOf(' – ')
  return { titel: i < 0 ? ohne : ohne.slice(0, i), url: pfeil?.[2] ?? null, grund: i < 0 ? null : ohne.slice(i + 3) }
}

/* Daten des gemeinsamen Endkastens (`durchgang-ende.js`) aus dem gespeicherten Ende eines Prime-Durchgangs. */
globalThis.akPrimeEndeDaten = (ende) => ({
  fertig: ende.grund === 'nichts mehr offen',
  grund: ende.grund,
  zahlen: [
    ende.erledigt != null && { n: ende.erledigt, wort: 'Titel' },
    ende.seiten != null && { n: ende.seiten, wort: 'Seiten gemeldet' },
    ende.suchen ? { n: ende.suchen, wort: 'Suchaufträge von Hand', achtung: true } : null,
  ].filter(Boolean),
  gruppen: globalThis.akPrimeEndeGruppen((ende.uebersprungen ?? []).map(globalThis.akPrimeHandEintrag)),
})

/*
  „selbst prüfen“ nennt nur, was ein Mensch tun kann. Ruhig und eingeklappt, mit Zahl und Link, steht: was schon gemeldet ist und auf den
  Datenbau wartet, eine in der Region gesperrte Seite und eine Staffel ohne Folgen (Amazon führt dort nichts; keine Meldung als „kein
  Deutsch“ oder toter Link, der nächste Durchgang sieht wieder nach). Fehlen nur einzelne Folgen (Zusatz „von n fehlen …“), bleibt es Handarbeit.
*/
const OHNE_FOLGEN = /führt bei Amazon keine Folgen$/
globalThis.akPrimeEndeGruppen = (eintraege) => {
  const art = (grund) => {
    if (/^schon gemeldet/.test(grund)) return 'wartet'
    return OHNE_FOLGEN.test(grund) || /in dieser Region gesperrt$/.test(grund) ? 'zurueck' : 'pruefen'
  }
  const kurz = (e) => (OHNE_FOLGEN.test(e.grund ?? '') ? { ...e, grund: 'Amazon zeigt hier keine Folgen, nichts zu melden' } : e)
  return ['pruefen', 'wartet', 'zurueck'].map((a) => ({
    art: a,
    eintraege: eintraege.filter((e) => art(e.grund ?? '') === a).map(kurz),
  }))
}

/*
  Ein Titel gilt als frisch gemeldet, wenn **seine eigene Seite** gemeldet hat — nicht, wenn irgendeine Staffel
  gelang: Eine gelungene Staffel unter anderer Kennung nahm sonst den Titel aus der Liste, obwohl seine Seite
  scheiterte und der Worker ihn weiter offen führt (Captain Tsubasa, 15.11.2026: „Alles geprüft“).
  Ein Fehlschlag **löscht keine Marke**: Hat die sichtbare Seite den Titel kurz zuvor selbst gemeldet
  (`frischGemeldet.add` nach „gemeldet ✓“), bleibt das wahr, auch wenn der Frame danach scheitert; die Marke
  überbrückt ohnehin nur bis zum nächsten Worker-Stand.
*/
globalThis.akPrimeTitelErgebnis = (lauf, frameKennung, ok, url, frischGemeldet) => {
  if (ok && url && frameKennung === lauf.titel) frischGemeldet.add(url)
}

/*
  **Mehrere Titel nebeneinander** (Daniel, 30.12.2026: „warum wird das überhaupt nacheinander geprüft statt parallel?“). Bis 4.32.303 lief
  immer nur ein Titel; war er ein Film oder stand seine Staffelliste noch aus, blieben zwei der drei Frames leer.
  Die Felder unten gehören einem Titel. Der Lauf trägt sie für den vordersten, `lauf.neben` hält die übrigen; wer an einem Titel arbeitet,
  holt ihn nach vorn. So lesen alle Helfer weiter `lauf.titel`, `lauf.plan` und `lauf.suche`.
*/
const leererTitel = () => ({ titel: null, titelName: null, plan: [], planBekannt: false, staffelNr: {}, laufend: [], suche: null })
/** @returns {any} */
const titelStand = (lauf) => Object.fromEntries(Object.entries(leererTitel()).map(([feld, leer]) => [feld, lauf[feld] ?? leer]))
/** @param {any} lauf @param {any[]} staende der vorderste zuerst */
const setzeTitel = (lauf, [vorn = leererTitel(), ...neben]) => Object.assign(lauf, vorn, { neben })

/* Führt `tun` für jeden laufenden Titel aus; wer danach keinen `titel` mehr trägt, ist fertig und fällt heraus. */
globalThis.akPrimeJeTitel = (lauf, tun) => {
  const staende = [titelStand(lauf), ...(lauf.neben ?? [])].filter((s) => s.titel).map((s) => {
    Object.assign(lauf, s)
    tun()
    return titelStand(lauf)
  })
  setzeTitel(lauf, staende.filter((s) => s.titel))
}

/* Ein weiterer Titel stellt sich hinten an; `beginnen` füllt ihn. */
globalThis.akPrimeTitelDazu = (lauf, beginnen) => {
  const bisher = [titelStand(lauf), ...(lauf.neben ?? [])].filter((s) => s.titel)
  Object.assign(lauf, leererTitel())
  beginnen()
  setzeTitel(lauf, [...bisher, titelStand(lauf)])
}

/* Holt den Titel nach vorn, zu dem die laufende Seite `kennung` gehört. */
globalThis.akPrimeTitelVor = (lauf, kennung) => {
  const staende = [titelStand(lauf), ...(lauf.neben ?? [])]
  const i = staende.findIndex((s) => s.laufend.includes(kennung))
  if (i > 0) setzeTitel(lauf, [staende[i], ...staende.filter((s, k) => k !== i && s.titel)])
}

/*
  Darf diese Seite neben den offenen aufgehen? Dieselbe Seite nie doppelt (zwei Einträge einer Serie, beide meldeten), und nur eine
  gti-Adresse zugleich: Der Auftrag dazu hat im Tab-Speicher einen einzigen Platz (`gtiSprungMerken`).
*/
const istGti = (kennung) => /^amzn1\.dv\.gti\./.test(String(kennung))
const seiteFrei = (kennung, offen) => !offen.includes(kennung) && !(istGti(kennung) && offen.some(istGti))

/* Nimmt die nächste Seite aus dem Plan, die jetzt aufgehen darf; sonst `null`. */
globalThis.akPrimeNaechsteSeite = (plan, offen) => {
  const i = plan.findIndex((k) => seiteFrei(k, offen))
  return i < 0 ? null : plan.splice(i, 1)[0]
}

/* Darf dieser Titel jetzt dazukommen? Nicht, solange er selbst, eine gleichnamige Serie oder seine Seite läuft. */
globalThis.akPrimeTitelFrei = (lauf, schluessel, name, start, offen) =>
  [titelStand(lauf), ...(lauf.neben ?? [])].filter((s) => s.titel).every((s) => s.titel !== schluessel && (!name || s.titelName !== name)) &&
  seiteFrei(start, offen)

/*
  Öffnet Seiten des vordersten Titels, soweit Platz ist: bis die Staffelliste da ist genau eine, Treffer einer Suche einzeln (ein
  Auftrag im Tab-Speicher). Ohne offene Seite und ohne Plan ist er fertig.
*/
globalThis.akPrimeTitelFuellen = (lauf, { hoechstens, offen, oeffnen }) => {
  const grenze = lauf.planBekannt && !lauf.suche ? hoechstens : 1
  while (offen().length < hoechstens && lauf.laufend.length < grenze) {
    const kennung = globalThis.akPrimeNaechsteSeite(lauf.plan, offen())
    if (!kennung) break
    oeffnen(kennung)
  }
  if (lauf.laufend.length || lauf.plan.length) return
  if (!lauf.fertig.includes(lauf.titel)) lauf.fertig.push(lauf.titel)
  lauf.titel = null
  lauf.suche = null
}

/*
  Verteilt die freien Plätze: erst an die laufenden Titel, dann an die nächsten der Liste. Nach einem Neuladen der sichtbaren Seite sind
  ihre Frames weg; deren Seiten kommen zurück in den Plan. Neben einem Suchtreffer beginnt nichts.
*/
globalThis.akPrimePlaetzeFuellen = (lauf, platz, naechster, beginnen) => {
  const offen = platz.offen()
  globalThis.akPrimeJeTitel(lauf, () => {
    lauf.plan.unshift(...lauf.laufend.filter((k) => !offen.includes(k)))
    lauf.laufend = lauf.laufend.filter((k) => offen.includes(k))
    globalThis.akPrimeTitelFuellen(lauf, platz)
  })
  while (platz.offen().length < platz.hoechstens && !lauf.suche) {
    const titel = naechster()
    if (!titel) break
    globalThis.akPrimeTitelDazu(lauf, () => beginnen(titel))
    globalThis.akPrimeJeTitel(lauf, () => globalThis.akPrimeTitelFuellen(lauf, platz))
  }
}

/* Der unsichtbare Durchgangs-Frame (ohne ihn anzuhängen): Name, Adresse, kein Ton, nicht fokussierbar. */
globalThis.akPrimeFrameBauen = (name, adresse) => {
  const el = document.createElement('iframe')
  el.name = name
  el.src = adresse
  /* Kein Vorschauvideo mit Ton aus einem Frame, den niemand sieht. */
  el.allow = "autoplay 'none'"
  el.tabIndex = -1
  el.setAttribute('aria-hidden', 'true')
  el.className = 'ak-durchgang-frame'
  /*
    Im Bild, aber unsichtbar und ohne Mausziel: Ein Frame außerhalb des Bildes kann Chrome im
    Zeichnen drosseln, und die Seite darin soll laden wie eine geöffnete.
  */
  el.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:900px;opacity:0;pointer-events:none;border:0;z-index:-1'
  return el
}

/*
  Der Frame fand die Seite ohne Melde-Angebot („gemeldet ✓“, kein Knopf) und sendete nichts, der Worker führt die Adresse aber
  weiter als Ziel: Der Titel ist nicht durchgegangen, sondern gehört mit Grund in die Handliste (Railgun S, 04.12.2026:
  „Alles geprüft“, 1/10, nach dem Neuladen wieder offen). Gibt den Grund zurück, sonst `null`.
*/
globalThis.akPrimeNichtGesendet = (lauf, frameKennung, daten, url, standZiele) =>
  daten?.ok && !daten.gesendet && url && frameKennung === lauf.titel && standZiele?.has(url) ? grundNichtGesendet(daten) : null

const WEG_WORTE = {
  'falsche-staffel': 'andere Staffel geöffnet',
  unbekannt: 'Seite nicht erkannt',
  'kein-prime': 'kein Prime-Video-Angebot auf der Seite',
  suchseite: 'auf einer Suchseite gelandet',
  'nicht-im-kasten': 'der Melde-Knopf fehlt auf der Seite',
}

const grundNichtGesendet = (daten) =>
  daten.ohne?.schonGemeldet
    ? 'schon gemeldet, wird noch zugeordnet'
    : `nichts gesendet (${WEG_WORTE[daten.ohne?.weg] ?? String(daten.grund ?? 'ohne Angabe')}), der Worker führt die Seite weiter offen`

/* Bucht die Antwort eines Frames: Seitenzahl, Karten-Haken (auch gesichert) und Handliste. `sichern(kennung)` schreibt den Haken fort. */
globalThis.akPrimeFrameVerbuchen = (lauf, kennung, daten, url, standZiele, selbstGemeldet, name, sichern) => {
  if (daten.ok && daten.gesendet) {
    lauf.seiten = (lauf.seiten ?? 0) + 1
    /* Die Zeile einer gewählten Karte ist sofort erledigt, nicht erst nach dem nächsten Abruf des Briefkastens. */
    if (lauf.suche) {
      const karte = globalThis.akPrimeEintragKennung(kennung)
      selbstGemeldet.add(karte)
      void Promise.resolve(sichern(karte)).catch(() => {})
    }
  }
  const grund = globalThis.akPrimeNichtGesendet(lauf, kennung, daten, url, standZiele)
  if (!grund) return
  globalThis.akPrimeUebersprungenDazu(lauf, kennung, globalThis.akPrimeUebersprungen(name, lauf.staffelNr?.[kennung], grund, url))
  /* Für den Diagnosebericht: die Spur behält solche Seiten (`ok`) nur unter den letzten 80. */
  if (daten.ohne) (lauf.ohne ??= []).push({ kennung, ...daten.ohne })
}

/* Startkennung eines Titels: die gti aus JustWatchs Adresse, sonst die Kennung der Titelseite. */
globalThis.akPrimeStartKennung = (url, kennungAus) =>
  /[?&]gti=(amzn1\.dv\.gti\.[a-z0-9-]+)/.exec(String(url ?? ''))?.[1] ?? kennungAus(url)

/*
  Die Adresse des unsichtbaren Frames. Eine gti geht über `watch.amazon.de/detail?gti=…` (302 auf
  `www.amazon.de/gp/video/detail/<ASIN>?ref_=atv_dl_rdr`, ohne X-Frame-Options; gemessen am
  11.10.2026) und merkt sich vorher den Auftrag — derselbe Weg wie der Klick in der Prüfliste,
  denn die gti im Kopf der Zielseite ist eine andere als JustWatchs.
*/
globalThis.akPrimeFrameAdresse = (kennung, gtiMerken) => {
  if (!/^amzn1\.dv\.gti\./.test(kennung)) return `https://www.amazon.de/gp/video/detail/${kennung}`
  gtiMerken(kennung)
  return `https://watch.amazon.de/detail?gti=${kennung}`
}

/*
  Der Frame hat die Frist erreicht. Zeigt der Knopf da „gemeldet“, kam die Marke erst in der letzten Sekunde
  (langsame Seite, Fushigi Yûgi Staffel 1, 31.10.2026) oder die Seite war schon gemeldet. In beiden Fällen
  hat dieser Frame **nichts gesendet**: eigener Ausgang `ohne-versand`, kein stilles „erledigt“
  (B0B6S589JZ, 06.12.2026; wie `akPrimeNichtGesendet`, Railgun S 04.12.2026). `ok` bleibt wahr (kein Fehler
  der Seite), `gesendet` falsch; Seitenzählung und Handliste folgen dem.
*/
globalThis.akPrimeFristErgebnis = (text) =>
  /(?<!nicht )gemeldet/.test(String(text ?? ''))
    ? { ok: true, gesendet: false, ausgang: 'ohne-versand', grund: `Knopf zeigt gemeldet, kein neuer Versand — wartet auf Briefkasten (${text})` }
    : { ok: false, gesendet: false, ausgang: 'frist', grund: `Knopf blieb bei: ${text || '(leer)'}` }

/* „73–97, 99“: die Folgennummern von 1 bis `gesamt`, die nicht gelesen wurden. */
globalThis.akPrimeFehlende = (gesamt, nummern) => {
  const da = new Set(nummern ?? [])
  const teile = []
  let von = null
  for (let n = 1; n <= (gesamt || 0) + 1; n++) {
    const fehlt = n <= gesamt && !da.has(n)
    if (fehlt && von === null) von = n
    if (!fehlt && von !== null) {
      teile.push(von === n - 1 ? String(von) : `${von}–${n - 1}`)
      von = null
    }
  }
  return teile.join(', ')
}

/* Was der Durchgang zu einer gescheiterten Seite sagt: der Grund, bei fehlenden Folgen mit den Nummern. */
globalThis.akPrimeGrundMitLuecke = (grund, gesamt, nummern) => {
  const fehlt = globalThis.akPrimeFehlende(gesamt, nummern)
  return fehlt ? `${grund} (von ${gesamt} fehlen Folge ${fehlt})` : grund
}

/* Eintrag der Endanzeige für eine gescheiterte Seite: Titel, Staffel (oder nichts bei einer einzelnen Seite), Grund. */
globalThis.akPrimeUebersprungen = (titel, staffelNr, grund, url) =>
  `${titel || 'ohne Titel'}${staffelNr ? ` · Staffel ${staffelNr}` : ''} – ${grund || 'ohne Angabe'}${url ? ` → ${url}` : ''}`

/*
  Ein Frame ohne Titelkennung im Quelltext (Weiterleitung, Regionsseite, leere Seite): der lesbare Grund mit Endadresse,
  Seitentitel und, falls die Seite eine Verfügbarkeitsmeldung zeigt, deren Wortlaut. `stand`: { href, titel, text }.
  Vorher stand nur „Frame antwortet nicht“ (B0D3WCX3WH, B0DNGF3X4C, B0DFKJ2B99, 06.12.2026).
*/
globalThis.akPrimeFrameOhneKennung = (stand) => {
  const teile = ['keine Titelkennung im Quelltext', `Endadresse ${stand?.href || '(unbekannt)'}`, `Seitentitel „${String(stand?.titel ?? '').trim() || '(leer)'}“`]
  const region = /[^.\n]{0,60}(?:nicht verfügbar|in deiner Region|in Ihrer Region|in deinem Land|not available in)[^.\n]{0,80}/i.exec(String(stand?.text ?? ''))
  if (region) teile.push(`Seite sagt: „${region[0].trim()}“`)
  return teile.join(' · ')
}

/* Adresse des Frames aus dem Elternteil (gleiche Herkunft); leer, wenn sie nicht lesbar ist. */
globalThis.akPrimeFrameFensterAdresse = (el) => {
  try {
    return String(el.contentWindow?.location?.href ?? '')
  } catch {
    return ''
  }
}

/*
  Im Frame ohne Titelkennung beim Start: sofort ein Lebenszeichen an den Elternteil, nach `dauerMs` ohne Kennung das Ergebnis mit
  lesbarem Grund. Der Takt (`frameSchritt()`) startet erst am Dateiende von amazon.js und käme nie dazu. `asin`: liefert die Kennung
  der Seite oder nichts. Der sichtbare Text wird einmal gelesen (`innerText`: `textContent` enthielte Skript- und Textbausteine).
*/
globalThis.akPrimeFrameFrueh = (asin, dauerMs = 20_000) => {
  const start = Date.now()
  const senden = (daten) => {
    try {
      window.parent.postMessage(daten, location.origin)
    } catch {
      /* Ohne Elternteil nichts zu melden. */
    }
  }
  senden({ marke: 'ak-prime-frame-leben', href: String(location.href ?? ''), titel: String(document.title ?? '') })
  const pruefen = () => {
    if (asin()) return
    if (Date.now() - start < dauerMs) return void setTimeout(pruefen, 1000)
    const text = String(document.body?.innerText ?? '').slice(0, 20_000)
    const grund = globalThis.akPrimeFrameOhneKennung({ href: String(location.href ?? ''), titel: String(document.title ?? ''), text })
    senden({ marke: 'ak-prime-frame', ok: false, grund, gesendet: false, hier: '', staffeln: [], abschnitte: null, limit: null })
  }
  setTimeout(pruefen, 1000)
}

/* Der Elternteil hörte vom Frame nichts Abschließendes: mit Lebenszeichen (`leben`) oder ohne, dann mit der Adresse aus dem Frame-Fenster. */
globalThis.akPrimeFrameStumm = (leben, adresse) =>
  leben
    ? `Frame antwortet nicht (Skript lebte, kein Ergebnis in 90 s) · Adresse ${leben.href || adresse || '(unbekannt)'} · Seitentitel „${String(leben.titel ?? '').trim() || '(leer)'}“`
    : `Frame antwortet nicht (nichts empfangen: das Skript im Frame meldete sich nie) · ${adresse ? `Frame-Adresse ${adresse}` : 'Frame-Adresse nicht lesbar'}`

/*
  „Keine Folgen“ ist ein Endzustand des Knopfes (er erscheint erst nach 8 s ohne Fortschritt): Steht er weitere 5 s, wartet der Frame
  nicht bis zur Frist von 60 s (28.12.2026: sechs solche Seiten, je rund 60 s je Besuch).
*/
globalThis.akPrimeLeerSteht = (text, stillMs) => stillMs >= 5000 && /führt bei Amazon keine Folgen$/.test(String(text ?? ''))

/* Frist-Ergebnis als [ok, grund] für `frameFertig`; Gelesenes aus dem Stand (`gesehen`) benennt, was fehlt. */
globalThis.akPrimeFrist = (text, gesehen) => {
  const a = globalThis.akPrimeFristErgebnis(text)
  return [a.ok, a.ok ? a.grund : globalThis.akPrimeGrundMitLuecke(a.grund, gesehen?.gesamt, gesehen?.nummern)]
}

/*
  Prime-Titelseiten öffnen in der Übersicht, nicht im Player (F177, 13.12.2026): Mit Fortschritt im Konto startet
  `…/gp/video/detail/<ASIN>` sonst die Wiedergabe („S102 F1 fortsetzen“), `autoplay=0` zeigt die Übersicht. Nur an
  Adressen anbringen, die wir öffnen — nie an Schlüssel oder Vergleiche. Dieselbe Regel wie `shared/prime-uebersicht.ts`
  (die Erweiterung kann nichts importieren; `pipeline/check-prime-uebersicht.ts` hält beide gleich).
*/
globalThis.akPrimeUebersicht = (url) => {
  if (!url || !/^https?:\/\/(?:www\.)?amazon\.de\/gp\/video\/detail\//i.test(url)) return url
  const hash = url.indexOf('#')
  const ohneHash = hash < 0 ? url : url.slice(0, hash)
  const frage = ohneHash.indexOf('?')
  const teile = (frage < 0 ? '' : ohneHash.slice(frage + 1)).split('&').filter(Boolean)
  const istAutoplay = (t) => /^autoplay(=|$)/.test(t)
  const neu = teile.some(istAutoplay) ? teile.map((t) => (istAutoplay(t) ? 'autoplay=0' : t)) : [...teile, 'autoplay=0']
  return `${frage < 0 ? ohneHash : ohneHash.slice(0, frage)}?${neu.join('&')}${hash < 0 ? '' : url.slice(hash)}`
}

/*
  Link eines Titels in der Prüfliste: immer die Übersicht. `…/dp/<ASIN>` startete mit Fortschritt im Konto den Player
  (Arpeggio DC, 25.12.2026); auf der Prüfliste ist es immer ein Video, nie eine Disc, deshalb nur hier umgeschrieben.
*/
globalThis.akPrimeListenAdresse = (url) =>
  globalThis.akPrimeUebersicht(String(url ?? '').replace(/^(https?:\/\/(?:www\.)?amazon\.de)\/dp\/(?=[A-Z0-9]{10})/i, '$1/gp/video/detail/'))

/* Je Abschnitt eine kurze Zeile für die Spur: HTTP-Status, gelesen/roh, Nummernbereich, Kollisionen. */
globalThis.akPrimeAbschnittSpur = (abschnitte) =>
  (abschnitte?.log ?? []).map(
    (a) =>
      `${a.von ?? '?'}–${a.bis ?? '?'}: ${a.gelesen ?? 0}/${a.roh ?? 0}, HTTP ${a.status ?? '?'}` +
      (a.kollisionen ? `, ${a.kollisionen} Kollision` : '') +
      (a.ohneNummer ? `, ${a.ohneNummer} ohne Nummer` : ''),
  )
