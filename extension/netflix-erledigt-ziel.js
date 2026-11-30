/*
  Zwei Entscheidungen aus `merkeErledigt()` (melder.js): welche Staffel und Folge eine Meldung ohne
  Angabe meint. Eigene Datei, weil `melder.js` über der Zeilengrenze liegt (check:umfang); lädt laut
  Manifest vor `melder.js`. Reine Funktionen: der Aufrufer reicht den Titel aus der Prüfliste herein.
*/

/**
 * Ziel einer Meldung ohne Folgennummer — `null`, wenn nicht klar ist, was gemeint war.
 *
 * Netflix nennt bei „Castle in the Sky" weder Staffel noch Folge; die Meldung kam mit beidem leer an
 * und fiel durch, das Zeichen „Film" blieb weiß. Bei genau einer offenen Staffel ist trotzdem klar,
 * was gemeint war: Wer keine Folgenauswahl vorfindet, hat gesehen, was es dort gibt.
 *
 * Wie viele Folgen wir führen, zählt dabei nicht: „Flavors of Youth" ist ein Anthologie-Film mit drei
 * Episoden, „Pokémon: The Arceus Chronicles" bei uns eine Serie mit vier Folgen, bei Netflix ein Film.
 * Der Vermerk ist ohnehin nur eine Gedächtnisstütze; der Befund selbst liegt beim Worker.
 */
globalThis.akNetflixFilmZiel = (titel) => {
  const offene = (titel?.staffeln ?? []).filter((x) => x.offen)
  if (offene.length !== 1) return null
  return { staffel: offene[0].nr, folge: offene[0].erste ?? 1 }
}

/**
 * Die Staffel zu einer Folgennummer ohne Staffelangabe — `null`, wenn die Nummer sie nicht verrät.
 *
 * Bis 4.9.2 verlangte diese Stelle „genau eine offene Staffel": Bei Death Note (drei Staffeln) blieb
 * Folge 31 schwarz, bei Black Clover standen 168 Folgen mit drei geratenen Staffelnummern im Speicher.
 * Die Prüfliste trägt je Staffel, wo ihre Zählung beginnt und wie weit sie reicht.
 *
 * Nur bei durchgezählten Reihen verrät die Nummer die Staffel. Bei JoJo beginnt jede bei 1 — eine
 * Meldung ohne Staffel aus „Golden Wind" hakte E1–26 in Staffel 1 und E27–39 in „Diamond Is
 * Unbreakable" ab (24.09.2026). Dann lieber gar nicht; der Worker-Stand weiß es.
 */
globalThis.akNetflixStaffelZurFolge = (titel, folge, durchgezaehlt) => {
  const alle = titel?.staffeln ?? []
  const treffer = !durchgezaehlt ? null : alle.find((x) => {
    const von = x.erste ?? 1
    return folge >= von && folge < von + (x.folgen ?? 0)
  })
  if (treffer) return { staffel: treffer.nr }
  const offene = alle.filter((x) => x.offen)
  return offene.length === 1 ? { staffel: offene[0].nr } : null
}
