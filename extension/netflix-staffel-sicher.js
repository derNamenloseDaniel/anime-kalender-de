/*
  **Welche Staffel und welchen Titel eine Netflix-Meldung nennen darf** (`melder.js` liegt über der Zeilengrenze). Lädt laut
  Manifest vor `melder.js`; der Zustand bleibt dort und kommt als `w` herein.

  Bis Ende Oktober 2026 nannte der Player je Staffel die Kennungen ihrer Folgen. Seither fehlt diese Liste: Am 25.12.2026
  kamen 547 von 571 Folgen ohne Staffel an, und Staffel 2 überschrieb Staffel 1. Sicher ist eine Staffelnummer nur aus
  1. einer Liste mit Folgenkennungen (Player oder gespeichert),
  2. einer früheren Meldung derselben Folgenkennung,
  3. dem Staffelmenü, wenn das Auswahlfeld den Eintrag nennt und nur die Folgen genau dieser Gruppe zu sehen sind.
  Folgenzahl und Ladereihenfolge entscheiden nie. Bleibt die Nummer bei mehreren Staffeln offen, wird nichts gemeldet.
*/

/** Prüflisten, deren `nr` Netflix' eigene Staffelnummer ist (`tools/extension-offene-liste.mjs`). */
const NETFLIX_ZAEHLT = ['anbieter', 'anbieter-gerechnet']
/** So oft schaut die Erweiterung nach der Wahl eines Menüeintrags auf die Seite, und so lange wartet sie dazwischen. */
const STAFFEL_BLICKE = 12
const STAFFEL_PAUSE_MS = 400
/** So viele Folgen einer Gruppe müssen zu sehen sein (bei kürzeren Staffeln alle). */
const STAFFEL_TITEL = 3

const kennungDerGruppe = (folge) => String(folge?.seasonId ?? '')
const nummernSpanne = (gruppe) => {
  const nummern = gruppe.map((f) => Number(f.nummer))
  return [Math.min(...nummern), Math.max(...nummern)]
}

/**
 * **Netflix' Staffelnummer einer Gruppe — über die Folgenkennungen, nicht über die Folgenzahl**
 * (24.09.2026). Die Staffelliste des Players trägt je Staffel die Kennungen ihrer Folgen. Liegt eine Folge
 * der Gruppe darin, ist die Nummer sicher. Die Folgenzahl ist es nicht: Meine ganz besondere Hochzeit hat zwei
 * Netflix-Staffeln zu je 13 Folgen.
 */
function akNetflixSeqAusListen(listen, gruppe) {
  for (const liste of listen) {
    for (const st of Array.isArray(liste) ? liste : []) {
      if (!Array.isArray(st?.ids) || !st.ids.length) continue
      const ids = new Set(st.ids.map(Number))
      if (gruppe.some((f) => ids.has(Number(f.videoId)))) return Number(st.seq)
    }
  }
  return null
}

/** Die Staffeln, die frühere Meldungen den Folgen einer Gruppe geben; je Aufruf einmal gerechnet (One Piece: 38 Gruppen, 1.140 Folgen). */
function akNetflixGemeldeteStaffeln(gruppe, w) {
  w.gemeldetJe ??= new Map()
  let staffeln = w.gemeldetJe.get(gruppe)
  if (!staffeln) {
    staffeln = new Set(gruppe.map((f) => w.jeFolge?.get(String(f.videoId))?.staffel).filter((nr) => Number.isFinite(nr)))
    w.gemeldetJe.set(gruppe, staffeln)
  }
  return staffeln
}

/**
 * Die Staffel aus früheren Meldungen derselben Folgen. `null` auch bei Widerspruch: Die Meldungen sind uneins, eine andere
 * geladene Gruppe trägt dieselbe Nummer, oder das Menü nennt für sie eine andere Folgenzahl (Meldungen vom September 2026
 * trugen die Ladereihenfolge als Staffel).
 */
function akNetflixSeqAusMeldungen(gruppe, w) {
  const hier = akNetflixGemeldeteStaffeln(gruppe, w)
  if (hier.size !== 1) return null
  const [nr] = hier
  for (const [kennung, andere] of w.gruppen) {
    if (kennung !== kennungDerGruppe(gruppe[0]) && akNetflixGemeldeteStaffeln(andere, w).has(nr)) return null
  }
  const eintrag = w.menue.find((e) => e.nr === nr)
  return eintrag && eintrag.folgen !== null && eintrag.folgen !== gruppe.length ? null : nr
}

/** Netflix' Nummer der Gruppe aus den drei sicheren Zeichen, sonst `null`; frühere Meldung und Menü dürfen sich nicht widersprechen. */
function akNetflixSichereNummer(gruppe, w) {
  const ausListe = akNetflixSeqAusListen([w.gespeichert, w.vomPlayer], gruppe)
  if (ausListe !== null) return ausListe
  const gemeldet = akNetflixSeqAusMeldungen(gruppe, w)
  const gesehen = w.durchlauf.staffelGesehen?.get(kennungDerGruppe(gruppe[0])) ?? null
  if (gemeldet !== null && gesehen !== null && gemeldet !== gesehen) return null
  return gemeldet ?? gesehen
}

/**
 * Führen wir an der Adresse genau eine Staffel, gilt deren Nummer für jede Netflix-Gruppe, die nur weiterzählt (Naruto).
 * Fängt eine andere geladene Gruppe wieder bei denselben Nummern an oder nennt das Auswahlfeld eine spätere Staffel, die
 * vorn beginnt, ist es nicht dieselbe Staffel. Ein Platzhalter aus dem Worker-Stand (`nurStand`) nennt keine Staffel, also gilt er nie.
 */
function akNetflixEinzigeGilt(eigene, gruppe, w) {
  if (eigene.length !== 1 || eigene[0].nurStand) return false
  const [von, bis] = nummernSpanne(gruppe)
  for (const [kennung, andere] of w.gruppen) {
    const [a, b] = nummernSpanne(andere)
    if (kennung !== kennungDerGruppe(gruppe[0]) && a <= bis && von <= b) return false
  }
  return !(w.menue.length > 1 && globalThis.akNetflixStaffelNr(w.durchlauf.staffelLabel) > 1 && von === (eigene[0].erste ?? 1))
}

/**
 * Die Kennung unseres Titels: nur, wenn jede eigene Staffel dieselbe trägt oder genau ein Eintrag zu Netflix' Nummer gehört.
 * Eine einzelne Kennung unter mehreren Staffeln genügt nicht: 80135674 führt Staffel 1 bis 7 ohne Kennung und Staffel 8 mit
 * 163139, und alle 163 Folgen gingen als 163139 hinaus (25.12.2026). Ist die Netflix-Staffel länger als unser Eintrag, steckt
 * noch etwas anderes darin (Haikyu!!: 25 Folgen und eine OVA): keine Kennung.
 */
function akNetflixSichereKennung({ eigene, einzige, nummer, laut, laenge }) {
  const erste = eigene[0]?.id ?? null
  if (erste !== null && (einzige || eigene.length > 1) && eigene.every((st) => st.id === erste)) return erste
  const hier = NETFLIX_ZAEHLT.includes(laut) ? eigene.filter((st) => Number(st.nr) === nummer) : []
  return hier.length === 1 && !(laenge > hier[0].folgen) ? (hier[0].id ?? null) : null
}

/**
 * Netflix' ganze Staffelliste für die Meldung, wie der Player sie früher nannte: Ohne sie liest der Zuordner die Staffel in
 * unserer Zählung. Nur vollständig: Jeder Menüeintrag hat eine Nummer und genau eine geladene Gruppe passender Länge.
 */
function akNetflixStaffelListe(w) {
  const { menue, gespeichert } = w
  if (Array.isArray(gespeichert) && gespeichert.some((st) => st?.ids?.length) && (menue.length < 2 || menue.length === gespeichert.length)) return gespeichert
  if (menue.length < 2) return null
  const jeNummer = new Map([...w.gruppen.values()].map((gruppe) => [akNetflixSichereNummer(gruppe, w), gruppe]))
  const liste = menue.map((e) => {
    const gruppe = e.nr === null ? null : jeNummer.get(e.nr)
    if (!gruppe || (e.folgen !== null && e.folgen !== gruppe.length)) return null
    return {
      seq: e.nr,
      name: e.text,
      folgen: gruppe.length,
      erste: nummernSpanne(gruppe)[0],
    }
  })
  return liste.includes(null) || new Set(liste.map((st) => st.seq)).size !== liste.length ? null : liste
}

/**
 * **Was eine Netflix-Meldung als Staffel und Titel mitgibt — nur, was sicher ist** (24.09.2026, ohne Player-Liste 25.12.2026).
 *
 * - `staffel`: Netflix' Nummer (`ausKennung`), oder unsere, wo wir an der Adresse genau eine Staffel führen.
 * - `unklar`: mehrere Staffeln, aber keine sichere Nummer: nicht melden.
 * - `titelId`: legt fest, unter welchen Titeln der Zuordner sucht (`akNetflixSichereKennung`); sonst entscheidet er über den
 *   Folgentitel. Die Zuordnung über die Folgenzahl gab bei Meine ganz besondere Hochzeit Netflix-Staffel 1 (13 Folgen) die
 *   Kennung unserer Staffel 2 (13 Folgen).
 * - `staffeln`: Netflix' Liste zur Nummer, wo sie vollständig ist.
 */
globalThis.akNetflixMeldeZiel = (folge, w) => {
  /* Filme nur, wo der Titel nichts anderes hat — wie in gruppeOffen() (Steel Ball Run). */
  const alle = w.eintrag?.staffeln ?? []
  const serien = alle.filter((st) => !st.film)
  const eigene = serien.length ? serien : alle
  const gruppe = w.gruppen.get(kennungDerGruppe(folge)) ?? [folge]
  const mitListe = Array.isArray(w.vomPlayer) && w.vomPlayer.length > 0
  const einzige = akNetflixEinzigeGilt(eigene, gruppe, w)
  const nummer = einzige && !mitListe ? null : akNetflixSichereNummer(gruppe, w)
  const staffel = einzige && !mitListe ? Number(eigene[0].nr) : nummer
  return {
    staffel,
    titelId: akNetflixSichereKennung({ eigene, einzige, nummer, laut: w.eintrag?.laut, laenge: gruppe.length }),
    folgen: gruppe.length,
    ausKennung: mitListe || nummer !== null,
    unklar: staffel === null && (eigene.length > 1 || w.gruppen.size > 1 || w.menue.length > 1),
    /* Erst beim Bau der Meldung gerechnet: Suche und Anzeige brauchen sie nicht. */
    get staffeln() {
      return nummer === null ? null : akNetflixStaffelListe(w)
    },
  }
}

/** Steht `titel` als eigenes Stück im Text? „Karte 1" zählt nicht in „Karte 13". */
function stehtDa(text, titel) {
  const rand = (zeichen) => zeichen === undefined || !/[\p{L}\p{N}]/u.test(zeichen)
  for (let i = text.indexOf(titel); i >= 0; i = text.indexOf(titel, i + 1)) {
    if (rand(text[i - 1]) && rand(text[i + titel.length])) return true
  }
  return false
}

const eng = (text) => text.replace(/\s+/g, ' ').trim()

/** Woran eine Folge auf der Seite zu erkennen ist: ihr Titel und ihre Beschreibung (`leser-hilfen.js`, `felder`). */
const merkmale = (f) => [f.titel, f.felder?.['contextualSynopsis.text']].filter((t) => typeof t === 'string').map(eng).filter((t) => t.length > 3)

/**
 * Steckt ein Merkmal schon im Serientitel oder in einem Merkmal einer anderen Gruppe, das auf der Seite steht? Dann sagt sein Vorkommen
 * nichts: „Ladybug“ steht durch „Geschichten von Ladybug und Cat Noir“ immer da. `aufSeite`: die Merkmale dort, `gehoert`: ihre
 * Gruppe. Verglichen wird nur mit Trägern des seltensten Wortes (One Piece: bis 2.280 Merkmale).
 */
function steckPruefung(aufSeite, gehoert, serientitel) {
  const woerter = (text) => [...new Set(text.match(/[\p{L}\p{N}]+/gu))]
  const jeWort = new Map()
  const traeger = [{ text: eng(serientitel ?? ''), gruppe: undefined }, ...aufSeite.map((text) => ({ text, gruppe: gehoert.get(text) }))]
  for (const t of traeger) for (const wort of woerter(t.text)) jeWort.has(wort) ? jeWort.get(wort).push(t) : jeWort.set(wort, [t])
  return (m) => {
    const [seltenste = []] = woerter(m).map((wort) => jeWort.get(wort)).sort((a, b) => a.length - b.length)
    return seltenste.some((t) => t.gruppe !== gehoert.get(m) && stehtDa(t.text, m))
  }
}

/** Je Gruppe: `moeglich` Folgen mit einem Merkmal, das nur sie trägt, und wie viele davon auf der Seite stehen (`da`). */
function gruppenAufDerSeite(gruppen, text, serientitel) {
  const seite = eng(text)
  /* Je Merkmal die Gruppe, zu der es gehört; `null`, sobald eine zweite es auch trägt. */
  const gehoert = new Map()
  for (const [kennung, gruppe] of gruppen) for (const m of gruppe.flatMap(merkmale)) gehoert.set(m, gehoert.has(m) && gehoert.get(m) !== kennung ? null : kennung)
  const aufSeite = [...gehoert.keys()].filter((m) => stehtDa(seite, m))
  const steckt = steckPruefung(aufSeite, gehoert, serientitel)
  const treffer = new Set(aufSeite.filter((m) => !steckt(m)))
  return [...gruppen].map(([kennung, gruppe]) => {
    /* Je Folge zählt ein Treffer: Klappt Netflix die Beschreibungen ein, genügen weiter die Titel. Gleiche Folgen zählen einmal. */
    const eigene = new Map(gruppe.map((f) => merkmale(f).filter((m) => gehoert.get(m) === kennung)).filter((e) => e.length).map((e) => [e.join('\n'), e]))
    return { kennung, moeglich: eigene.size, da: [...eigene.values()].filter((e) => e.some((m) => treffer.has(m))).length }
  })
}

/** Die Kennung der einen Gruppe, von der genug zu sehen ist; `null`, wenn von keiner oder von mehreren etwas dasteht. */
function einzigeSichtbare(aufDerSeite) {
  const sichtbar = aufDerSeite.filter((g) => g.da > 0)
  if (sichtbar.length !== 1) return null
  const [g] = sichtbar
  return g.da >= Math.min(STAFFEL_TITEL, g.moeglich) ? g.kennung : null
}

/**
 * Die Kennung der einen Gruppe, deren Folgen auf der Seite stehen; `null`, wenn keine oder mehrere zu sehen sind („Alle Folgen
 * anzeigen") oder nichts sie unterscheidet. Heißen die Folgen in jeder Staffel gleich, entscheidet die Beschreibung
 * (Rainbow High: „Teil 1" bis „Teil 5" in beiden Staffeln, 26.12.2026). `serientitel` steht immer auf der Seite.
 */
globalThis.akNetflixSichtbareGruppe = (gruppen, text, serientitel) => einzigeSichtbare(gruppenAufDerSeite(gruppen, text, serientitel))

/** Die eine Gruppe, die gerade auf der Seite steht. */
const zuSehen = (w) => {
  const { gruppen, eintrag } = w.kontext()
  return globalThis.akNetflixSichtbareGruppe(gruppen, w.text(), eintrag?.titel)
}

/** Nennt das Auswahlfeld (`anzeige`) diesen Menüeintrag? Mit Nummer zählt die Nummer, sonst der Wortlaut ohne Folgenzahl. */
const zeigtEintrag = (anzeige, text) => {
  const nr = globalThis.akNetflixStaffelNr(anzeige)
  return nr === null ? Boolean(anzeige) && text.startsWith(anzeige) : nr === globalThis.akNetflixStaffelNr(text)
}

/** Passt Menüeintrag `e` zur Gruppe `kennung`: gleiche Länge, und weder Nummer noch Gruppe sind schon anders vergeben. */
function eintragPasst(e, kennung, w) {
  const kontext = w.kontext()
  if (e.folgen !== null && e.folgen !== kontext.gruppen.get(kennung).length) return false
  return [...kontext.gruppen].every(([k, gruppe]) => {
    const nr = globalThis.akNetflixMeldeZiel(gruppe[0], kontext).staffel
    return k === kennung ? nr === null || nr === e.nr : nr !== e.nr
  })
}

/**
 * Schaut, bis die Seite zweimal nacheinander denselben Zustand zeigt: Das Auswahlfeld nennt `e`, zu sehen ist genau eine
 * Gruppe, und sie passt. `davor` ist die Gruppe von vor dem Klick: Netflix wechselt die Beschriftung vor der Liste.
 */
async function eintragBeobachten(e, davor, w) {
  let zuletzt = null
  for (let i = 0; i < STAFFEL_BLICKE && !w.durchlauf.abbruch; i++) {
    const kennung = zeigtEintrag(w.anzeige(), e.text) ? zuSehen(w) : null
    const gilt = kennung !== null && kennung !== davor && eintragPasst(e, kennung, w)
    if (gilt && kennung === zuletzt) {
      w.durchlauf.staffelGesehen.set(kennung, e.nr)
      return true
    }
    zuletzt = gilt ? kennung : null
    await w.warte(STAFFEL_PAUSE_MS)
  }
  return false
}

/** Wählt `e` im Menü und beobachtet. War seine Gruppe schon vorher allein zu sehen, geht es einmal über einen anderen Eintrag. */
async function eintragWaehlen(e, w) {
  const davor = zuSehen(w)
  if (!(await w.waehlen(e.text))) return
  if ((await eintragBeobachten(e, davor, w)) || davor === null || w.durchlauf.abbruch) return
  const umweg = w.kontext().menue.find((x) => x !== e)
  if (!umweg || !(await w.waehlen(umweg.text))) return
  for (let i = 0; i < STAFFEL_BLICKE && zuSehen(w) === davor; i++) await w.warte(STAFFEL_PAUSE_MS)
  const jetzt = zuSehen(w)
  if (jetzt !== davor && (await w.waehlen(e.text))) await eintragBeobachten(e, jetzt, w)
}

const staffelUnklar = (folge, w) => globalThis.akNetflixMeldeZiel(folge, w.kontext()).unklar

/** Bestimmt die Nummer der Gruppe von `folge` über das Staffelmenü und stellt die Auswahl danach wieder her. */
async function staffelLernen(folge, w) {
  const gruppen = () => w.kontext().gruppen
  const menue = w.kontext().menue.filter((e, _, alle) => e.nr !== null && alle.filter((x) => x.nr === e.nr).length === 1)
  const anfang = w.anzeige()
  const gezeigt = menue.find((e) => zeigtEintrag(anfang, e.text))
  if (gezeigt) await eintragBeobachten(gezeigt, null, w)
  const laenge = gruppen().get(kennungDerGruppe(folge))?.length
  for (const e of menue.filter((x) => x.folgen === null || x.folgen === laenge)) {
    if (!staffelUnklar(folge, w) || w.durchlauf.abbruch) break
    if (![...w.durchlauf.staffelGesehen].some(([k, nr]) => nr === e.nr && gruppen().has(k))) await eintragWaehlen(e, w)
  }
  if (anfang && w.anzeige() !== anfang) await w.waehlen((text) => zeigtEintrag(anfang, text))
}

/**
 * **Vor dem ersten Öffnen: Ist die Staffel der Folgen sicher?** Sonst wird sie über das Menü bestimmt. Gelingt das nicht, startet der
 * Lauf trotzdem (29.12.2026) und meldet statt einzelner Folgen den Abzug (`akNetflixAbzugStatt`); kommt der nicht an, nennt
 * `akNetflixStaffelUnklar` den Grund. `false`: abgebrochen, oder Netflix nennt keine Staffelkennung (kein Abzug möglich). `w`: `{ durchlauf, reihe, kontext() (für
 * `akNetflixMeldeZiel`), anzeige(), text(), waehlen(text | Prüffunktion), warte(ms), zeigen(), spur(was, dazu) }`.
 */
globalThis.akNetflixStaffelKlaeren = async (folgen, w) => {
  const unklar = (f) => staffelUnklar(f, w)
  const D = w.durchlauf
  D.staffelGesehen ??= new Map()
  if (D.staffelUnklar?.reihe !== w.reihe) D.staffelUnklar = { reihe: w.reihe, gruppen: new Set() }
  const jeGruppe = new Map(folgen.map((f) => [kennungDerGruppe(f), f]))
  const offen = () => [...jeGruppe.values()].find(unklar)
  D.abbruch = false
  if (offen()) {
    D.lernt = true
    w.zeigen()
    try {
      for (const f of jeGruppe.values()) if (unklar(f)) await staffelLernen(f, w)
    } finally {
      D.lernt = false
    }
  }
  const rest = offen()
  if (!D.abbruch) {
    for (const f of jeGruppe.values()) D.staffelUnklar.gruppen[unklar(f) ? 'add' : 'delete'](kennungDerGruppe(f))
    if (!rest) return true
    w.spur('Staffel nicht erkannt', { reihe: w.reihe, seasonId: kennungDerGruppe(rest), menue: w.kontext().menue.map((e) => e.text) })
    if ([...jeGruppe].every(([kennung, f]) => kennung || !unklar(f))) return true
  }
  /* Kein Lauf: Die Zähler des vorigen dürfen nicht noch einmal zählen. */
  Object.assign(D, { fertig: 0, gesamt: 0, randprobe: null })
  w.zeigen()
  return false
}

/** Der Grund, wenn an dieser Adresse eine Staffel nicht bestimmbar war, sonst `null` (Leiste und zurückgestellter Titel). */
globalThis.akNetflixStaffelUnklar = (durchlauf, reihe) =>
  durchlauf.staffelUnklar?.reihe === String(reihe) && durchlauf.staffelUnklar.gruppen.size > 0 ? 'Staffel nicht erkannt, nicht gemeldet' : null
