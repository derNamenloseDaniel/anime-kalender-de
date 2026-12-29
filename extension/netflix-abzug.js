/*
  **Netflix-Abzug: alles schicken, was die Seite zeigt, ohne unsere Staffel** (Daniel, 28.12.2026, Issue 8582: „sammeln und melden von
  zuordner klar getrennt … sodass sammeln nie schiefgehen kann wegen zuordner").

  Der Vertrag steht in `shared/netflix-abzug.ts`, das Beispiel in `docs/wissen/datensatz/netflix-abzug-form-und-zuordnung-28-12-2026.md`.
  Gesendet wird zweimal: nach dem Sammeln (Menü und Folgen, noch ohne Ton) und nach jedem Lauf (die gemessenen Staffeln mit Ton). Der
  Worker legt je `seasonId` zusammen. Die Einzelmeldungen gehen weiter hinaus; wo die Staffel unklar ist, steht der Abzug allein.
  Der Zustand bleibt in `melder.js`; `seite` reicht ihn herein (`abzugSeite`):
  `{ reihe, D: DURCHLAUF, worker, menue, stand, titelId, gesendet: [Set, …], folgenJeStaffel }`.
*/

/** So viele Folgen trägt eine Sendung höchstens; größere Titel gehen in mehreren (One Piece: über 1.100). */
const ABZUG_FOLGEN = 150
/** Danach geht der Durchgang ohne Antwort weiter: Der Abzug darf ihn nie aufhalten. */
const ABZUG_FRIST_MS = 10_000
const BESCHREIBUNG = 'contextualSynopsis.text'

/** Was zu dieser Reihe gemessen und gesendet ist: `ton` je Folge, `neu` = Staffeln mit Ungesendetem, `statt` = nur als Abzug angekommen. */
function abzugStand(D, reihe) {
  if (D.abzug?.reihe !== String(reihe)) D.abzug = { reihe: String(reihe), ton: new Map(), neu: new Set(), statt: new Set() }
  return D.abzug
}

/** Merkt die Tonspuren zu `folgen`. `ton`: `gemessen` oder `angenommen`; eine Annahme überschreibt nie eine Messung. */
globalThis.akNetflixTonMerken = (D, reihe, folgen, echte, ton) => {
  const s = abzugStand(D, reihe)
  const sprachen = echte.map((x) => `${x.code}|${x.name}`)
  for (const f of folgen) {
    const id = String(f.videoId)
    if (ton === 'angenommen' && s.ton.get(id)?.ton === 'gemessen') continue
    s.ton.set(id, { sprachen, ton })
    s.neu.add(String(f.seasonId ?? ''))
  }
}

/** Eine Folge in der Form des Abzugs; Kennungen sind dort Text, der Leser führt sie als Zahl. */
const abzugFolge = (f, ton) => {
  const { [BESCHREIBUNG]: text = null, ...felder } = f.felder ?? {}
  return { id: String(f.videoId), nr: f.nummer ?? null, titel: f.titel ?? null, text, ...(ton.get(String(f.videoId)) ?? { sprachen: null, ton: null }), felder }
}

/**
 * Der Abzug zu den Staffeln `kennungen`. `w`: `{ reihe, gruppen, ton, menue, menueDa, gesehen, serientitel, titelId, version }`.
 * `ueberschrift` nur, wo die Staffel beim Klick auf genau einen Menüeintrag zu sehen war (`gesehen`): Die Ladereihenfolge ist nicht die
 * des Menüs (Miraculous, 29.12.2026). Ein Menü, das nicht zu lesen war, zählt nicht als „kein Menü", sonst gälte der Abzug als vollständig.
 */
globalThis.akNetflixAbzugBauen = (kennungen, w) => {
  const ueberschrift = (k) => {
    const passend = w.menue.filter((e) => e.nr !== null && e.nr === w.gesehen?.get(k))
    return passend.length === 1 ? passend[0].text : null
  }
  return {
    form: 1,
    reihe: String(w.reihe),
    serientitel: w.serientitel ?? null,
    titelId: w.titelId ?? null,
    staffel: null,
    menue: w.menue.map((e, i) => ({ pos: i + 1, text: e.text, folgen: e.folgen ?? null })),
    menueLaenge: w.menue.length || (w.menueDa || w.gruppen.size > 1 ? w.gruppen.size : 0),
    staffeln: kennungen.map((k) => ({ seasonId: k, ueberschrift: ueberschrift(k), folgen: w.gruppen.get(k).map((f) => abzugFolge(f, w.ton)) })),
    version: w.version ?? null,
  }
}

/** Teilt die Staffeln auf Sendungen zu höchstens `ABZUG_FOLGEN` Folgen auf; eine längere Staffel geht allein. */
globalThis.akNetflixAbzugTeile = (kennungen, gruppen, hoechstens = ABZUG_FOLGEN) => {
  const teile = []
  let zahl = Infinity
  for (const k of kennungen) {
    const n = gruppen.get(k).length
    if (zahl + n > hoechstens) {
      teile.push([])
      zahl = 0
    }
    teile.at(-1).push(k)
    zahl += n
  }
  return teile
}

/** Der Stand der Seite für `akNetflixAbzugBauen`. */
function abzugWelt({ reihe, D, menue, stand, titelId, folgenJeStaffel }) {
  return {
    reihe,
    gruppen: folgenJeStaffel((D.alleFolgen?.length ? D.alleFolgen : D.folgen).filter((f) => !f.film && f.seasonId)),
    ton: abzugStand(D, reihe).ton,
    menue,
    menueDa: Boolean(document.querySelector('[data-uia="episode-selector"] button[data-uia="dropdown-toggle"]')),
    gesehen: D.staffelGesehen,
    serientitel: String(stand.reihe ?? '') === String(reihe) ? stand.serientitel : null,
    titelId,
    version: globalThis.akKontext.version(),
  }
}

/** Eine Sendung, keine am Tageslimit; `true` nur, wenn der Worker den Abzug bestätigt (ein älterer kennt ihn nicht). */
async function abzugPost(abzug, { D, worker }) {
  const { token } = (await globalThis.akKontext.lesen('token', 'sync')) ?? {}
  if (!token || globalThis.AK_TAGESLIMIT?.aktiv()) return false
  const antwort = await fetch(worker, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Lauf-Token': token },
    body: JSON.stringify({ plattform: 'netflix', url: `https://www.netflix.com/title/${abzug.reihe}`, version: globalThis.akKontext.version(), abzug }),
  })
  if (!antwort.ok) return globalThis.AK_TAGESLIMIT?.fehlgeschlagen(D) ?? false
  return Boolean((await antwort.json())?.abzug)
}

/* Eine nach der anderen: Der Worker mischt in dieselbe Zeile. */
/** @type {Promise<boolean | void>} */
let abzugKette = Promise.resolve()

/** Schickt die Staffeln `kennungen` der Seite; `true`, wenn alle angekommen sind. Wirft nie und wiederholt nicht. */
function abzugSenden(seite, kennungen) {
  const w = abzugWelt(seite)
  const { neu } = abzugStand(seite.D, seite.reihe)
  const da = kennungen.filter((k) => w.gruppen.has(k))
  const sendungen = akNetflixAbzugTeile(da, w.gruppen).map((teil) => akNetflixAbzugBauen(teil, w))
  for (const k of kennungen) neu.delete(k)
  const lauf = abzugKette.then(async () => {
    let alle = da.length > 0 && da.length === kennungen.length
    for (const abzug of sendungen) alle = (await abzugPost(abzug, seite).catch(() => false)) && alle
    return alle
  })
  abzugKette = lauf.catch(() => false)
  return Promise.race([abzugKette, new Promise((r) => setTimeout(() => r(false), ABZUG_FRIST_MS))])
}

/** Nach dem Sammeln: alle geladenen Staffeln, auch schon gemeldete. Stört nie. */
globalThis.akNetflixAbzugGesammelt = (seite) => {
  const kennungen = [...abzugWelt(seite).gruppen.keys()]
  return kennungen.length ? abzugSenden(seite, kennungen) : false
}

/** Nach einem Lauf: die Staffeln, zu denen seit der letzten Sendung Ton dazukam. */
globalThis.akNetflixAbzugNachLauf = async (seite) => {
  const kennungen = [...abzugStand(seite.D, seite.reihe).neu].filter(Boolean)
  return kennungen.length ? abzugSenden(seite, kennungen) : false
}

/**
 * Die Staffel von `folgen` ist unklar: Statt der Einzelmeldungen geht der Abzug hinaus, der Bau ordnet zu. Gibt die Zahl der Folgen zurück,
 * die damit beim Worker liegen; 0 heißt: nicht angekommen, die Folgen bleiben offen.
 */
globalThis.akNetflixAbzugStatt = async (seite, folgen) => {
  const { reihe, D } = seite
  const kennungen = [...new Set(folgen.map((f) => String(f.seasonId ?? '')))]
  const s = abzugStand(D, reihe)
  if (!(await abzugSenden(seite, kennungen))) {
    s.abgelehnt = true
    return 0
  }
  for (const k of kennungen) {
    s.statt.add(k)
    D.staffelUnklar?.gruppen.delete(k)
  }
  for (const f of folgen) D.gemeldet.add(f.videoId)
  for (const menge of seite.gesendet) menge.add(String(reihe))
  return folgen.length
}

/** Der Grund, wenn der Titel noch auf der Liste steht, eine Staffel aber nur als Abzug ankam: gemessen, wird noch zugeordnet. */
globalThis.akNetflixNurGesammelt = (D, reihe) => (D.abzug?.reihe === String(reihe) && D.abzug.statt.size > 0 ? 'schon gemessen, steht noch auf der Prüfliste' : null)
