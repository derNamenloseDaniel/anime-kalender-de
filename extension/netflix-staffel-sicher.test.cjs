/**
 * Netflix: Jede Meldung trägt die richtige Staffel, auch ohne Staffelliste des Players (N60, 25.12.2026).
 *
 * Anlass: 547 von 571 Folgen eines Durchgangs kamen mit `staffel: null` an, seit der Player seine Staffelliste nicht mehr nennt.
 *
 * 1. Der ganze Lauf durch beide Welten (`test-netflix-zwei-welten.cjs`), Randprobe und Einzelmeldung, an zwei echten Aufteilungen:
 *    80175351 (zwei Staffeln zu zwölf Folgen, beide ab 1) und 80135674 (sieben Staffeln, durchgezählt mit Lücken).
 * 2. Was nicht sicher ist, wird nicht gemeldet, und die Leiste sagt es: gleiche Folgentitel, benannte Staffel, Seite ohne Wechsel.
 * 3. Netflix wechselt die Beschriftung vor der Liste: Die alte Liste zählt nicht als neue Staffel.
 * 4. Die Regeln an festen Ständen: frühere Meldung, Widerspruch, eine eigene Staffel, Kennung des Titels, Staffelliste.
 */
const { zweiWelten } = require('./test-netflix-zwei-welten.cjs')

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
process.on('unhandledRejection', (e) => {
  console.error('  ✗ unbehandelt:', e)
  process.exit(1)
})

const ALLE = 'Alle Folgen anzeigen'
/* Wortgetreu aus der Prüfliste vom 25.12.2026 (`extension/offene-netflix.js`): Nummer, Kennung, Folgen, erste. */
const eintrag = (titel, laut, staffeln) => ({
  titel,
  laut,
  staffeln: staffeln.map(([nr, id, folgen, erste]) => ({ nr, id, folgen, erste, film: false, offen: true, zustand: 'erneut' })),
})
const KAKEGURUI = { reihe: '80175351', eintrag: eintrag('Kakegurui', 'anbieter-gerechnet', [[1, 98314, 12, 1], [2, 100876, 12, 1]]), laengen: [12, 12], beginn: [1, 1] }
const MHA = {
  reihe: '80135674',
  eintrag: eintrag('My Hero Academia', 'anbieter', [[1, null, 13, 1], [2, null, 25, 15], [3, null, 25, 41], [4, null, 25, 66], [5, null, 25, 93], [6, null, 25, 120], [7, null, 25, 146], [8, 163139, 21, 1]]),
  laengen: [13, 25, 25, 25, 25, 25, 25],
  beginn: [1, 15, 41, 66, 93, 120, 146],
}

/** Die Folgen einer Seite in Ladereihenfolge `reihenfolge` (Netflix-Nummern): Kennung `9<Staffel><Folge>`, `seasonId` ohne Bezug zur Nummer. */
const folgenVon = (fall, reihenfolge, titel = (s, n) => `Kapitel ${n} aus Teil ${s}`) =>
  reihenfolge.flatMap((s) =>
    Array.from({ length: fall.laengen[s - 1] }, (_, i) => ({ nummer: fall.beginn[s - 1] + i, videoId: 900000 + s * 1000 + i, seasonId: String(700 - s), titel: titel(s, fall.beginn[s - 1] + i) })),
  )
const staffelDer = (videoId) => Math.floor((Number(videoId) - 900000) / 1000)
const menueText = (fall, s, name = (n) => `Staffel ${n}`) => `${name(s)} (${fall.laengen[s - 1]} Folgen)`

/** Eine Titelseite mit allen Folgen, alle mit Deutsch (`ton`); `menue`: Abweichungen für die Staffelauswahl. */
async function seite(fall, { reihenfolge, titel, name, ton, kopf = ALLE, menue = {} } = {}) {
  const nummern = fall.laengen.map((_, i) => i + 1)
  const folgen = folgenVon(fall, reihenfolge ?? nummern, titel)
  const eintraege = [...nummern.map((s) => menueText(fall, s, name)), ALLE]
  const titelDer = (s) => folgen.filter((f) => staffelDer(f.videoId) === s).map((f) => f.titel)
  const sichtbar = Object.fromEntries([...nummern.map((s) => [menueText(fall, s, name), titelDer(s)]), [ALLE, folgen.map((f) => f.titel)]])
  const gewaehlt = []
  const alleDeutsch = Object.fromEntries(folgen.map((f) => [f.videoId, ['de', 'ja']]))
  const w = await zweiWelten({ reihe: fall.reihe, titel: fall.eintrag, ton: ton ?? alleDeutsch, menue: { kopf, eintraege, sichtbar, gewaehlt, ...menue } })
  w.run(`DURCHLAUF.alleFolgen = ${JSON.stringify(folgen)}; DURCHLAUF.folgen = DURCHLAUF.alleFolgen; DURCHLAUF.listeFuer = '${fall.reihe}'`)
  return Object.assign(w, { folgen, gewaehlt })
}

/** Klickt den Knopf und fährt, bis nichts mehr läuft. */
async function klick(w) {
  w.run('durchlaufKnopfKlick({ shiftKey: false })')
  let ruhig = null
  const beschaeftigt = 'Boolean(DURCHLAUF.laeuft || DURCHLAUF.mehrfach || DURCHLAUF.lernt) || document.documentElement.dataset.akHandlauf !== undefined'
  await w.vergehen(1_800_000, () => {
    if (w.run(beschaeftigt)) ruhig = null
    else ruhig ??= w.jetzt()
    return ruhig !== null && w.jetzt() - ruhig > 3000
  })
  return w
}

const falsche = (posts) => posts.filter((p) => p.staffel !== staffelDer(p.folge)).map((p) => [p.folge, p.staffel])
const verschieden = (posts, feld) => [...new Set(posts.map((p) => JSON.stringify(p[feld] ?? null)))]
const stellen = (posts) => new Set(posts.map((p) => `${p.staffel}|${p.folge_nr}`)).size
const gemerkt = (w, kennung) => w.run(`MELDUNGEN.get('${KAKEGURUI.reihe}')?.jeFolge.get('${kennung}')?.staffel`)
const abgehakt = (w) => w.run(`[...(erledigt['${KAKEGURUI.reihe}'] ?? [])].sort().join()`)
const knopfText = (w) => w.run('DURCHLAUF.knopf?.textContent')
/** Genau `zahl` Staffeln kamen nur als Abzug an, jede mit Ton zu jeder Folge, und die Leiste führt keine unerkannte mehr. */
const nurAbzug = (w, zahl) => {
  const statt = w.run('[...(DURCHLAUF.abzug?.statt ?? [])]')
  const mitTon = new Set(w.abzuege.flatMap((a) => a.abzug.staffeln).filter((s) => s.folgen.every((f) => f.ton)).map((s) => s.seasonId))
  const gemessen = w.abzuege.flatMap((a) => a.abzug.staffeln).flatMap((s) => s.folgen).some((f) => f.ton === 'gemessen')
  return gemessen && statt.length === zahl && statt.every((k) => mitTon.has(k)) && !/Staffel nicht erkannt/.test(knopfText(w))
}

/** 1a. „Alle Folgen anzeigen": jede Staffel kommt an, mit Netflix' Nummer; geladen wurden sie rückwärts. */
async function ganzeReihe(fall, name) {
  const anzahl = fall.laengen.reduce((a, b) => a + b, 0)
  const rueckwaerts = fall.laengen.map((_, i) => fall.laengen.length - i)
  const w = await klick(await seite(fall, { reihenfolge: rueckwaerts }))
  pruefe(`${name}, Randprobe: alle ${anzahl} Folgen gemeldet`, w.posts.length === anzahl, w.posts.length)
  pruefe(`${name}, Randprobe: jede Folge trägt ihre Staffel`, w.posts.length > 0 && falsche(w.posts).length === 0, falsche(w.posts).slice(0, 5))
  pruefe(`${name}, Randprobe: keine zwei Folgen auf derselben Stelle (Staffel und Nummer)`, stellen(w.posts) === anzahl, stellen(w.posts))
  pruefe(`${name}: danach steht die Auswahl wieder auf „Alle Folgen anzeigen“`, w.run('angezeigterNetflixName()') === ALLE && w.gewaehlt.length > 0, w.gewaehlt)
  return w
}

/**
 * Der Serienname steht im Menü vor der Nummer (80227705, Bericht vom 28.12.2026). Was das Auswahlfeld nach der Wahl zeigt, ist nicht
 * gemessen, also gelten beide Formen; einmal steht es schon zu Beginn auf Staffel 1.
 */
async function nameVorDerNummer() {
  const FINDUS = { reihe: '80227705', eintrag: eintrag('Pettersson und Findus', undefined, [[1, -65740, 52, undefined]]), laengen: [13, 13], beginn: [1, 1] }
  const name = (n) => `Pettersson und Findus, Staffel ${n} `
  const kurz = (text) => (text === ALLE ? ALLE : /Staffel \d/.exec(text)[0])
  for (const [form, feld, kopf] of [
    ['voller Name', undefined, ALLE],
    ['nur „Staffel N“', kurz, ALLE],
    ['voller Name, Beginn auf Staffel 1', undefined, 'Pettersson und Findus, Staffel 1'],
  ]) {
    const w = await klick(await seite(FINDUS, { name, kopf, menue: { feld } }))
    pruefe(`80227705, Auswahlfeld zeigt ${form}: 26 Folgen, jede mit ihrer Staffel`, w.posts.length === 26 && falsche(w.posts).length === 0 && stellen(w.posts) === 26, [w.posts.length, falsche(w.posts).slice(0, 3)])
    pruefe('… die Auswahl steht danach wieder wie vorher', w.run('angezeigterNetflixName()') === kopf && w.gewaehlt.length > 0, [w.run('angezeigterNetflixName()'), w.gewaehlt])
  }
}

/* Menü wortgleich aus dem Bericht vom 28.12.2026 (80164216). Die Folgentitel sind erfunden, bis auf Staffel 3 Folge 24 „Ladybug“. */
const TEILE = ['Staffel 1 ', 'Staffel 2: Teil 1 ', 'Staffel 2: Teil 2 ', 'Staffel 3: Teil 1 ', 'Staffel 3: Teil 2 ', 'Staffel 4 ', 'Staffel 5 Part 1 ', 'Staffel 5 Part 2 ']
const NUMMER_DES_TEILS = [1, 2, 2, 3, 3, 4, 5, 5]
const LADYBUG = 'Miraculous: Geschichten von Ladybug und Cat Noir'
const MIRACULOUS = { reihe: '80164216', eintrag: eintrag(LADYBUG, undefined, [[1, 10011124, 26, undefined]]), laengen: [26, 12, 13, 13, 13, 27, 13, 13], beginn: [1, 1, 13, 1, 14, 1, 1, 14] }
/* Geladen hat Netflix die Staffel mit 27 Folgen zuletzt, im Menü steht sie an sechster Stelle (Bericht vom 29.12.2026). */
const miraculousSeite = (menue = {}) =>
  seite(MIRACULOUS, { reihenfolge: [1, 2, 3, 4, 5, 7, 8, 6], name: (n) => TEILE[n - 1], titel: (s, n) => (s === 5 && n === 24 ? 'Ladybug' : `Kapitel ${n} aus Teil ${s}`), menue: { rahmen: [LADYBUG], ...menue } })

/** Der Serientitel steht immer auf der Seite, ein Folgentitel von Staffel 3 steckt darin. Geteilte Staffeln gehen nur als Abzug hinaus. */
async function geteilteStaffeln() {
  const w = await klick(await miraculousSeite())
  const jeTeil = (s) => w.posts.filter((p) => staffelDer(p.folge) === s)
  pruefe('80164216: Staffel 1 und 4 vollständig gemeldet', jeTeil(1).length === 26 && jeTeil(6).length === 27, [jeTeil(1).length, jeTeil(6).length])
  pruefe('80164216: keine Folge trägt eine falsche Staffel', w.posts.length > 0 && w.posts.every((p) => p.staffel === NUMMER_DES_TEILS[staffelDer(p.folge) - 1]), verschieden(w.posts, 'staffel'))
  pruefe('80164216: die geteilten Staffeln stehen in keiner Einzelmeldung, nur im Abzug', w.posts.length === 53 && nurAbzug(w, 6), [w.posts.length, knopfText(w)])
  const { abzugMangel, abzugVollstaendig, mischeAbzug } = await import('../shared/netflix-abzug.ts')
  const abzuege = w.abzuege.map((a) => a.abzug)
  const beimWorker = abzuege.reduce((alt, neu) => mischeAbzug(alt, neu, '2026-12-29T12:00:00Z'), undefined)
  pruefe('80164216: jeder Abzug erfüllt den Vertrag, zusammen ist er vollständig', abzuege.every((a) => abzugMangel(a) === null) && beimWorker.staffeln.length === 8 && abzugVollstaendig(beimWorker), beimWorker.staffeln.map((s) => s.folgen.length))
  pruefe('80164216: keine Staffel trägt die Überschrift einer anderen', beimWorker.staffeln.every((s) => s.ueberschrift === null || s.ueberschrift.startsWith(TEILE[700 - Number(s.seasonId) - 1])), beimWorker.staffeln.map((s) => [s.seasonId, s.ueberschrift]))
}

/** 1b. Einzelmeldung (voller Lauf): dieselbe Staffel, ohne dass der Player sie nennt. */
async function einzeln(fall, s, name) {
  const w = await seite(fall)
  const folge = w.folgen.findIndex((f) => staffelDer(f.videoId) === s) + 3
  w.run('netflixStaffelnImMenue()')
  await w.vergehen(500)
  w.run(`typeof staffelKlaeren === 'function' && staffelKlaeren('${fall.reihe}', [DURCHLAUF.alleFolgen[${folge}]])`)
  await w.vergehen(60_000)
  w.run(`durchlaufMelden(DURCHLAUF.alleFolgen[${folge}], [{ code: 'de', name: 'Deutsch' }], true)`)
  await w.vergehen(500)
  pruefe(`${name}, Einzelmeldung aus Staffel ${s}: Staffel ${s}`, w.posts.length === 1 && w.posts[0].staffel === s, w.posts.map((p) => p.staffel))
  return w.posts[0] ?? {}
}

async function auftragsFaelle() {
  const k = await ganzeReihe(KAKEGURUI, '80175351 (12 und 12, beide ab 1)')
  pruefe('80175351: jede Staffel mit der Kennung ihres Titels', k.posts.every((p) => p.titelId === (p.staffel === 1 ? 98314 : 100876)), verschieden(k.posts, 'titelId'))
  const zuletzt = k.posts.at(-1)?.staffeln
  pruefe('80175351: Netflix’ Liste geht mit, sobald sie vollständig ist', JSON.stringify(zuletzt?.map((st) => [st.seq, st.folgen, st.erste])) === '[[1,12,1],[2,12,1]]', zuletzt)
  pruefe('80175351, Randprobe: gemerkt und abgehakt wird die gemeldete Staffel', gemerkt(k, 901005) === 1 && gemerkt(k, 902005) === 2 && abgehakt(k).split(',').length === 24, [gemerkt(k, 901005), gemerkt(k, 902005), abgehakt(k)])
  const m = await ganzeReihe(MHA, '80135674 (sieben Staffeln, durchgezählt)')
  pruefe('80135674: keine Folge trägt die Kennung von Staffel 8', m.posts.every((p) => p.titelId === null), verschieden(m.posts, 'titelId'))
  const liste = m.posts.at(-1)?.staffeln
  pruefe('80135674: die Liste nennt Länge und Beginn jeder Staffel', JSON.stringify(liste?.map((st) => [st.seq, st.folgen, st.erste])) === JSON.stringify(MHA.laengen.map((n, i) => [i + 1, n, MHA.beginn[i]])), liste)
  const einzel = await einzeln(KAKEGURUI, 2, '80175351')
  pruefe('80175351, Einzelmeldung: Kennung von Staffel 2 und die vollständige Liste', einzel.titelId === 100876 && einzel.staffeln?.length === 2, [einzel.titelId, einzel.staffeln])
  await einzeln(MHA, 4, '80135674')
}

/** Die Seite zeigt eine Staffel, das Auswahlfeld nennt sie: Es wird gelesen, nicht geklickt. */
async function gezeigteStaffel() {
  const w = await seite(KAKEGURUI, { kopf: 'Staffel 2' })
  w.run(`DURCHLAUF.folgen = DURCHLAUF.alleFolgen.filter((f) => f.seasonId === '698')`)
  await klick(w)
  pruefe('Seite zeigt Staffel 2: zwölf Meldungen mit Staffel 2, ohne einen Klick ins Menü', w.posts.length === 12 && falsche(w.posts).length === 0 && w.gewaehlt.length === 0, [w.posts.length, w.gewaehlt])
}

const S2 = `DURCHLAUF.alleFolgen.filter((f) => f.seasonId === '698')`

/** Eine einzelne offene Folge läuft ohne Randprobe: gemeldet, gemerkt und abgehakt wird dieselbe Staffel. */
async function eineOffeneFolge() {
  const w = await seite(KAKEGURUI)
  w.run(`DURCHLAUF.folgen = [${S2}[3]]; void akHandlauf(durchlaufStarten)`)
  const gruppen = new Set()
  await w.vergehen(120_000, () => {
    if (w.run('Boolean(DURCHLAUF.laeuft || DURCHLAUF.lernt)')) gruppen.add(w.run('DURCHLAUF.folgen.map((f) => f.videoId).join()'))
    return w.posts.length > 0 && !w.run('DURCHLAUF.laeuft')
  })
  pruefe('eine Folge aus Staffel 2: einmal gemeldet, mit Staffel 2', w.posts.length === 1 && w.posts[0].staffel === 2 && w.posts[0].folge_nr === 4, w.posts.map((p) => [p.folge, p.staffel]))
  pruefe('… gemerkt und abgehakt als Staffel 2', gemerkt(w, 902003) === 2 && abgehakt(w) === '2e04', [gemerkt(w, 902003), abgehakt(w)])
  pruefe('… die Auswahl der Folge bleibt stehen, während das Menü wechselt', gruppen.size === 1 && gruppen.has('902003'), [...gruppen])
}

/** Eine Netflix-Staffel, zu der wir keinen Eintrag führen: gemeldet ohne Staffel, und keine gemerkt (Randprobe, eine Folge). */
async function ohneEintrag() {
  for (const laenge of [12, 1]) {
    const fall = { ...KAKEGURUI, laengen: [laenge], beginn: [1], eintrag: { titel: 'Ohne Eintrag', staffeln: [] } }
    const x = await seite(fall, { menue: { eintraege: [], kopf: '' } })
    x.run('void akHandlauf(durchlaufStarten)')
    await x.vergehen(120_000, () => x.posts.length > 0 && !x.run('DURCHLAUF.laeuft'))
    pruefe(`ohne Eintrag bei uns, ${laenge} Folge(n): gemeldet ohne Staffel, keine gemerkt`, x.posts.length === laenge && x.posts.every((p) => p.staffel === null) && gemerkt(x, 901000) === null, [x.posts.length, gemerkt(x, 901000)])
  }
}

/** Gespeicherte Liste des Players: Die Nummer steht ohne einen Blick auf die Seite fest. */
async function listeDesPlayers() {
  const ids = (s) => folgenVon(KAKEGURUI, [s]).map((f) => f.videoId)
  const LISTE = JSON.stringify([1, 2].map((s) => ({ seq: s, name: 'vom Player', folgen: 12, erste: 1, ids: ids(s) })))
  const w = await seite(KAKEGURUI, { menue: { sichtbar: {} } })
  w.run(`anbieterStaffeln['${KAKEGURUI.reihe}'] = ${LISTE}`)
  await klick(w)
  pruefe('gespeicherte Liste: 24 Folgen richtig, ohne einen Klick ins Menü', w.posts.length === 24 && falsche(w.posts).length === 0 && w.gewaehlt.length === 0, [w.posts.length, w.gewaehlt])
  for (const [reihe, soll] of [[KAKEGURUI.reihe, true], ['900000', false]]) {
    const x = await seite(KAKEGURUI, { menue: { sichtbar: {} } })
    x.leserStumm = true
    await x.vergehen(500)
    x.run(`stand = { ...stand, reihe: '${reihe}', staffeln: ${LISTE} }; netflixStaffelnImMenue()`)
    await x.vergehen(500)
    x.run(`void durchlaufMelden(${S2}[0], [], false).then(() => randMelden(${S2}, { echte: [], deutsch: false, folge: ${S2}[0] }, null))`)
    await x.vergehen(1000)
    const namen = x.posts.map((p) => p.staffeln?.[0].name ?? null)
    pruefe(`Liste im Player, Stand von ${soll ? 'dieser' : 'einer anderen'} Reihe: ${soll ? 'geht mit' : 'geht nicht mit'}`, namen.length === 13 && namen.every((n) => (n === 'vom Player') === soll), [...new Set(namen)])
  }
}

/** Ein Worker, der den Abzug nicht annimmt: nichts gilt als gemeldet, die Leiste sagt es, beide Staffeln bleiben offen. */
async function abzugAbgelehnt() {
  const w = await seite(KAKEGURUI, { titel: (_, n) => `Folge ${n}` })
  w.worker.art = 'alt'
  await klick(w)
  pruefe('Abzug abgelehnt: nichts gilt als gemeldet, die Leiste sagt es', w.posts.length === 0 && w.run('DURCHLAUF.gemeldet.size') === 0 && /Staffel nicht erkannt/.test(knopfText(w)), [w.run('DURCHLAUF.gemeldet.size'), knopfText(w)])
  pruefe('… nur an dieser Adresse', w.run(`akNetflixStaffelUnklar(DURCHLAUF, ${KAKEGURUI.reihe}) !== null && akNetflixStaffelUnklar(DURCHLAUF, '900000') === null`))
}

/** 2. Nicht sicher heißt: keine Einzelmeldung, nur der Abzug. */
async function unklareFaelle() {
  const gleich = await klick(await seite(KAKEGURUI, { titel: (_, n) => `Folge ${n}` }))
  pruefe('gleiche Folgentitel in beiden Staffeln: nichts gemeldet', gleich.posts.length === 0, gleich.posts.length)
  pruefe('… beide Staffeln liegen als Abzug beim Worker', nurAbzug(gleich, 2), knopfText(gleich))
  pruefe('… und nur an dieser Adresse gilt „schon gemessen“', gleich.run(`/^schon gemessen/.test(akNetflixNurGesammelt(DURCHLAUF, ${KAKEGURUI.reihe})) && akNetflixNurGesammelt(DURCHLAUF, '900000') === null`))
  await abzugAbgelehnt()
  /* Der letzte Riegel: Auch wer die Randprobe direkt meldet (Grenzfeld von Hand), kommt ohne Staffel nicht durch. */
  gleich.run(`globalThis.__zahl = randMelden(DURCHLAUF.alleFolgen, { echte: [], deutsch: false, folge: DURCHLAUF.alleFolgen[0] }, null).then((n) => (globalThis.__zahl = n))`)
  await gleich.vergehen(1000)
  gleich.run('void durchlaufMelden(DURCHLAUF.alleFolgen[0], [], false)')
  await gleich.vergehen(1000)
  pruefe('… und weder Grenzfeld noch Einzelmeldung gehen dort als Meldung mit Staffel hinaus', gleich.run('__zahl') === 24 && gleich.posts.length === 0, gleich.posts.length)
  const namen = ['', 'Golden Wind', 'Stone Ocean']
  const benannt = await klick(await seite(KAKEGURUI, { name: (n) => namen[n] }))
  pruefe('Staffeln mit Namen statt Nummer: nichts gemeldet', benannt.posts.length === 0 && nurAbzug(benannt, 2), [benannt.posts.length, knopfText(benannt)])
  const doppelt = await klick(await seite(KAKEGURUI, { name: () => 'Staffel 2' }))
  pruefe('zwei Menüeinträge mit derselben Nummer: nichts gemeldet', doppelt.posts.length === 0, falsche(doppelt.posts).slice(0, 3))
  const starr = await seite(KAKEGURUI, { menue: { sichtbar: {} } })
  await klick(starr)
  pruefe('Seite zeigt keine Folgentitel: nichts gemeldet', starr.posts.length === 0, starr.posts.length)
  const stehen = await klick(await seite(KAKEGURUI, { menue: { starr: true } }))
  pruefe('das Auswahlfeld nennt den gewählten Eintrag nicht: nichts gemeldet', stehen.posts.length === 0, stehen.posts.length)
  /* Staffel 1 ist aus einer früheren Meldung bekannt, Staffel 2 nicht bestimmbar: Staffel 1 geht trotzdem raus. */
  const teil = await seite(KAKEGURUI, { titel: (_, n) => `Folge ${n}` })
  const eins = teil.folgen.filter((f) => staffelDer(f.videoId) === 1).map((f) => ({ nummer: f.nummer, staffel: 1, staffelBekannt: true, folge: String(f.videoId), am: '2026-10-01T10:00:00Z' }))
  teil.run(`meldungenMerken('${KAKEGURUI.reihe}', ${JSON.stringify(eins)})`)
  await klick(teil)
  pruefe('eine Staffel bekannt, eine nicht: nur die bekannte gemeldet, die andere als Abzug', teil.posts.length === 12 && falsche(teil.posts).length === 0 && nurAbzug(teil, 1), [teil.posts.length, knopfText(teil)])
}

/** Kein Lauf (Netflix nennt keine Staffelkennung): Die Zähler des vorigen zählen nicht noch einmal. Die Spur nennt, was zu sehen war; ein einzelner Blick genügt nie. */
async function keinLauf() {
  const w = await seite(KAKEGURUI, { titel: (_, n) => `Folge ${n}` })
  w.run('Object.assign(DURCHLAUF, { fertig: 7, gesamt: 9, randprobe: [1] })')
  w.run(`void staffelKlaeren('${KAKEGURUI.reihe}', DURCHLAUF.alleFolgen)`)
  await w.vergehen(5000)
  w.run('netflixStaffelnImMenue()')
  await w.vergehen(120_000)
  w.run(`void staffelKlaeren('${KAKEGURUI.reihe}', DURCHLAUF.alleFolgen)`)
  await w.vergehen(120_000)
  const spur = w.run(`JSON.stringify(DURCHGANG_SPUR.filter((s) => s.was === 'Staffel nicht erkannt').at(-1) ?? null)`)
  const letzte = JSON.parse(spur) ?? {}
  pruefe('… die Spur nennt Reihe, Staffelkennung und Menü', letzte.reihe === KAKEGURUI.reihe && letzte.seasonId === '699' && letzte.menue?.length === 2, spur)
  w.run(`DURCHLAUF.alleFolgen = DURCHLAUF.alleFolgen.map((f) => ({ ...f, seasonId: null })); void staffelKlaeren('${KAKEGURUI.reihe}', DURCHLAUF.alleFolgen).then((ja) => (globalThis.__lauf = ja))`)
  await w.vergehen(120_000)
  const zaehler = w.run('JSON.stringify([__lauf, DURCHLAUF.fertig, DURCHLAUF.gesamt, DURCHLAUF.randprobe])')
  pruefe('ohne Staffelkennung: kein Lauf, Zähler und Stichprobe des vorigen sind weg', zaehler === '[false,0,0,null]', zaehler)
  const blicke = await w.run(`(() => {
    const gruppen = new Map([['k', [{ nummer: 1, videoId: 1, seasonId: 'k', titel: 'Das Finale' }]]])
    const texte = ['Das Finale', '', 'Das Finale', '']
    const durchlauf = { staffelGesehen: new Map() }
    return eintragBeobachten({ text: 'Staffel 1', nr: 1, folgen: null }, null, { durchlauf, kontext: () => ({ gruppen, menue: [], durchlauf }), anzeige: () => 'Staffel 1', text: () => texte.shift() ?? '', warte: async () => {} })
  })()`)
  pruefe('eine Liste, die nur einen Augenblick zu sehen ist, zählt nicht', blicke === false, blicke)
}

/** Das Menü zeigt für „Staffel 2" die Folgen der schon bekannten Staffel 1: Sie wird nicht umbenannt. */
async function falscheListe() {
  const teil1 = folgenVon(KAKEGURUI, [1])
  const titel1 = teil1.map((f) => f.titel)
  const sichtbar = { [menueText(KAKEGURUI, 1)]: titel1, [menueText(KAKEGURUI, 2)]: titel1 }
  const w = await seite(KAKEGURUI, { menue: { sichtbar } })
  const bekannt = teil1.map((f) => ({ nummer: f.nummer, staffel: 1, staffelBekannt: true, folge: String(f.videoId), am: '2026-10-01T10:00:00Z' }))
  w.run(`meldungenMerken('${KAKEGURUI.reihe}', ${JSON.stringify(bekannt)})`)
  await klick(w)
  pruefe('Menü zeigt unter „Staffel 2“ die bekannte Staffel 1: nur Staffel 1 gemeldet, mit Nummer 1', w.posts.length === 12 && falsche(w.posts).length === 0, [w.posts.length, falsche(w.posts).slice(0, 3)])
}

/** 3. Die Beschriftung wechselt sofort, die Liste erst später. */
async function verzoegert() {
  for (const verzug of [1000, 3000]) {
    const w = await seite(KAKEGURUI, { kopf: 'Staffel 1', menue: { verzug } })
    w.run(`DURCHLAUF.folgen = DURCHLAUF.alleFolgen.filter((f) => f.seasonId === '699')`)
    await klick(w)
    const nur = w.posts.length
    w.run(`DURCHLAUF.folgen = DURCHLAUF.alleFolgen.filter((f) => f.seasonId === '698')`)
    await klick(w)
    pruefe(`Liste wechselt ${verzug / 1000} s nach der Beschriftung: Staffel 1 und 2 richtig`, nur === 12 && w.posts.length === 24 && falsche(w.posts).length === 0, [nur, w.posts.length, falsche(w.posts).slice(0, 3)])
  }
  /* Zu sehen ist „Extras“ (ohne Nummer), gesucht Staffel 2 gleicher Länge: Die alte Liste unter der neuen Beschriftung zählt nicht. */
  const extras = await seite(KAKEGURUI, { kopf: 'Extras', name: (n) => (n === 1 ? 'Extras' : `Staffel ${n}`), menue: { verzug: 1500 } })
  extras.run(`DURCHLAUF.folgen = DURCHLAUF.alleFolgen.filter((f) => f.seasonId === '698')`)
  await klick(extras)
  pruefe('vorher „Extras“ zu sehen: Staffel 2 bekommt trotzdem ihre eigenen Folgen', extras.posts.length === 12 && falsche(extras.posts).length === 0, [extras.posts.length, falsche(extras.posts).slice(0, 3)])
  /* „Alle Folgen" zeigt erst nur Staffel 1 (der Rest lädt beim Scrollen): Ihre Liste ändert sich beim Wählen nicht, der Umweg klärt es. */
  const eins = folgenVon(KAKEGURUI, [1]).map((f) => f.titel)
  const zwei = folgenVon(KAKEGURUI, [2]).map((f) => f.titel)
  const nurOben = await klick(await seite(KAKEGURUI, { menue: { verzug: 800, sichtbar: { [ALLE]: eins, [menueText(KAKEGURUI, 1)]: eins, [menueText(KAKEGURUI, 2)]: zwei } } }))
  pruefe('„Alle Folgen anzeigen“ zeigt nur Staffel 1: beide Staffeln richtig, über einen Umweg', nurOben.posts.length === 24 && falsche(nurOben.posts).length === 0, [nurOben.posts.length, nurOben.gewaehlt])
  /* Zu langsam für die Geduld der Erweiterung: lieber nichts als die Staffel von vorher. */
  const lahm = await seite(KAKEGURUI, { kopf: 'Staffel 1', menue: { verzug: 60_000 } })
  lahm.run(`DURCHLAUF.folgen = DURCHLAUF.alleFolgen.filter((f) => f.seasonId === '698')`)
  await klick(lahm)
  pruefe('Liste wechselt nicht: nichts gemeldet', lahm.posts.length === 0, lahm.posts.length)
}

/** Abbruch während der Suche: kein Lauf, kein Hinweis auf eine unbekannte Staffel. */
async function abbruch() {
  const w = await seite(MHA)
  w.run('DURCHLAUF.folgen = DURCHLAUF.alleFolgen; void akHandlauf(durchlaufStarten)')
  await w.vergehen(20_000, () => w.run('Boolean(DURCHLAUF.lernt)'))
  pruefe('während der Suche sagt die Leiste „Staffel wird bestimmt“', /Staffel wird bestimmt/.test(knopfText(w)), knopfText(w))
  w.run('void durchlaufStarten()')
  await w.vergehen(120_000)
  pruefe('ein zweiter Klick bricht die Suche ab: kein Lauf, keine Staffel gilt als unbekannt', w.abzuege.length === 0 && w.run('DURCHLAUF.fertig') === 0 && w.run('DURCHLAUF.staffelUnklar.gruppen.size') === 0, [w.abzuege.length, w.run('DURCHLAUF.fertig'), w.run('[...DURCHLAUF.staffelUnklar.gruppen]')])
  pruefe('ein zweiter Klick bricht die Suche ab: nichts gemeldet, kein Hinweis', w.posts.length === 0 && !w.run('DURCHLAUF.lernt') && !/nicht erkannt/.test(knopfText(w)), [w.posts.length, knopfText(w)])
}

/** Eine Seite ohne Lauf, dazu drei Gruppen und `ziel(o)`: das Urteil über `o.folge` bei genau diesem Stand. */
async function festerStand() {
  const w = await zweiWelten({ reihe: KAKEGURUI.reihe, titel: KAKEGURUI.eintrag, ton: {} })
  const gruppe = (kennung, von, bis, ab) => [kennung, Array.from({ length: bis - von + 1 }, (_, i) => ({ nummer: von + i, videoId: ab + i, seasonId: kennung, titel: `${kennung} ${von + i}` }))]
  const A = gruppe('a', 1, 12, 901000)
  const B = gruppe('b', 1, 12, 902000)
  const C = gruppe('c', 13, 24, 903000)
  const MENUE = [{ text: 'Staffel 1 (12 Folgen)', nr: 1, folgen: 12 }, { text: 'Staffel 2 (12 Folgen)', nr: 2, folgen: 12 }]
  const ziel = (o) => {
    w.umgebung.fall = {
      eintrag: o.eintrag === undefined ? KAKEGURUI.eintrag : o.eintrag,
      durchlauf: { staffelGesehen: new Map(o.gesehen ?? []), staffelLabel: o.label ?? null },
      vomPlayer: o.vomPlayer ?? null,
      gespeichert: o.gespeichert,
      jeFolge: new Map(o.gemeldet ?? []),
      gruppen: new Map(o.gruppen ?? [A, B]),
      menue: o.menue ?? MENUE,
    }
    w.umgebung.folge = (o.folge ?? B)[1][0]
    return w.run('akNetflixMeldeZiel(folge, fall)')
  }
  return { w, ziel, gruppe, A, B, C, MENUE }
}

/** 4a. Die Nummer: frühere Meldung, Widerspruch, eine eigene Staffel. */
function nummerRegeln({ ziel, gruppe, A, B, C, MENUE }) {
  const alsStaffel = (g, nr, n = g[1].length) => g[1].slice(0, n).map((f) => [String(f.videoId), { staffel: nr, am: '' }])
  pruefe('ohne jedes Zeichen: keine Staffel, unklar', ziel({}).staffel === null && ziel({}).unklar === true, ziel({}))
  pruefe('frühere Meldung einer Folge der Gruppe: ihre Staffel', ziel({ gemeldet: alsStaffel(B, 2, 1) }).staffel === 2)
  pruefe('frühere Meldung ohne Staffel zählt nicht', ziel({ gemeldet: alsStaffel(B, null) }).staffel === null)
  pruefe('frühere Meldungen uneins: keine Staffel', ziel({ gemeldet: [...alsStaffel(B, 1, 3), ...alsStaffel(B, 2, 2)] }).staffel === null)
  pruefe('eine andere Gruppe trägt dieselbe Nummer: keine Staffel', ziel({ gemeldet: [...alsStaffel(A, 2, 1), ...alsStaffel(B, 2)] }).staffel === null)
  pruefe('das Menü nennt für die Nummer eine andere Länge: keine Staffel', ziel({ gemeldet: alsStaffel(B, 2), menue: [MENUE[0], { text: 'x', nr: 2, folgen: 13 }] }).staffel === null)
  pruefe('… ohne Folgenzahl im Menü gilt die Meldung', ziel({ gemeldet: alsStaffel(B, 2), menue: [MENUE[0], { text: 'x', nr: 2, folgen: null }] }).staffel === 2)
  pruefe('Menü und frühere Meldung widersprechen sich: keine Staffel', ziel({ gemeldet: alsStaffel(B, 1), gesehen: [['b', 2]] }).staffel === null)
  pruefe('gespeicherte Liste mit Folgenkennungen geht vor', ziel({ gespeichert: [{ seq: 1, ids: [1] }, { seq: 2, ids: [902003] }], gemeldet: alsStaffel(B, 1) }).staffel === 2)

  const eine = { titel: 'X', staffeln: [{ nr: 1, id: 5, folgen: 24, erste: 1 }] }
  const weiter = ziel({ eintrag: eine, gruppen: [A, C], folge: C })
  pruefe('eine eigene Staffel, Netflix zählt weiter: unsere Nummer und Kennung, keine Netflix-Liste', weiter.staffel === 1 && weiter.titelId === 5 && weiter.staffeln === null && weiter.unklar === false, weiter)
  const vonVorn = ziel({ eintrag: eine, gruppen: [A, B] })
  pruefe('eine eigene Staffel, zwei Netflix-Staffeln beginnen bei 1: unklar, keine Kennung', vonVorn.staffel === null && vonVorn.unklar === true && vonVorn.titelId === null, vonVorn)
  const spaeter = ziel({ eintrag: eine, gruppen: [B], label: 'Staffel 2' })
  pruefe('… ebenso, wenn nur die zweite geladen ist und das Feld „Staffel 2“ nennt', spaeter.staffel === null && spaeter.unklar === true, spaeter)
  const kante = ziel({ eintrag: eine, gruppen: [A, gruppe('d', 12, 20, 904000)], folge: A })
  const kanteOben = ziel({ eintrag: eine, gruppen: [A, gruppe('d', 12, 20, 904000)], folge: gruppe('d', 12, 20, 904000) })
  pruefe('… auch, wenn sich nur eine Nummer überschneidet', kante.unklar === true && kanteOben.unklar === true, [kante, kanteOben])
  const ohneErste = ziel({ eintrag: { titel: 'X', staffeln: [{ nr: 1, id: 5, folgen: 24 }] }, gruppen: [B], label: 'Staffel 2' })
  pruefe('… auch, wenn unser Eintrag keinen Beginn nennt', ohneErste.unklar === true, ohneErste)
  const einEintrag = ziel({ eintrag: eine, gruppen: [B], label: 'Staffel 2', menue: [MENUE[1]] })
  pruefe('… nicht, wenn das Menü nur einen Eintrag hat', einEintrag.staffel === 1, einEintrag)
  const allein = gruppe('e', 1, 1, 905000)
  pruefe('Staffel mit einer einzigen Folge: frühere Meldung und Menü gelten auch dort', ziel({ gruppen: [A, allein], folge: allein, menue: [], gemeldet: alsStaffel(allein, 3) }).staffel === 3 && ziel({ gruppen: [A, allein], folge: allein, gesehen: [['e', 2]] }).staffel === 2 && ziel({ eintrag: eine, gruppen: [allein], folge: allein }).staffel === 1)
  const erste = ziel({ eintrag: eine, gruppen: [A], folge: A, label: 'Staffel 1' })
  pruefe('… nicht, wenn das Feld „Staffel 1“ nennt', erste.staffel === 1 && erste.titelId === 5, erste)
  const fremd = ziel({ eintrag: null, gruppen: [A], folge: A, menue: [] })
  pruefe('Titel ohne Eintrag und ohne Staffelauswahl: Meldung ohne Staffel erlaubt', fremd.staffel === null && fremd.unklar === false && fremd.titelId === null && fremd.folgen === 12, fremd)
  pruefe('… ebenso mit nur einem Menüeintrag, nicht mit zweien', ziel({ eintrag: null, gruppen: [A], folge: A, menue: [MENUE[0]] }).unklar === false && ziel({ eintrag: null, gruppen: [A], folge: A }).unklar === true)
  const mitFilm = { titel: 'X', staffeln: [{ nr: 9, id: 8, folgen: 1, film: true }, { nr: 1, id: 5, folgen: 24, erste: 1 }] }
  const nurFilm = { titel: 'X', staffeln: [mitFilm.staffeln[0]] }
  const [neben, allen] = [mitFilm, nurFilm].map((e) => ziel({ eintrag: e, gruppen: [A], folge: A, menue: [] }))
  pruefe('ein Film neben der Serie zählt nicht als Staffel, allein schon', neben.staffel === 1 && neben.titelId === 5 && allen.staffel === 9 && allen.titelId === 8, [neben, allen])
  const PLAYER = [{ seq: 4, ids: [901000] }]
  const vomPlayer = [[], PLAYER].map((liste) => ziel({ eintrag: eine, gruppen: [A], folge: A, menue: [], vomPlayer: liste }))
  pruefe('eine eigene Staffel: nennt der Player seine Liste, gilt deren Nummer, eine leere Liste zählt nicht', vomPlayer[0].staffel === 1 && vomPlayer[0].ausKennung === false && vomPlayer[1].staffel === 4 && vomPlayer[1].ausKennung === true, vomPlayer)
}

/** 4b. Die Kennung des Titels, der Menüeintrag und die Staffelliste. */
function kennungRegeln({ w, ziel, MENUE }) {
  const kennung = (ids, laut, nummer = 2) => ziel({ eintrag: { laut, staffeln: ids.map(([nr, id]) => ({ nr, id, folgen: 12 })) }, gesehen: [['b', nummer]] }).titelId
  pruefe('Kennung: alle Staffeln tragen dieselbe', kennung([[1, 7], [2, 7]], undefined) === 7)
  pruefe('Kennung: eine Staffel ohne Kennung genügt, dann entscheidet die Nummer', kennung([[1, null], [2, 7]], 'anbieter') === 7 && kennung([[1, null], [2, 7]], 'anbieter', 1) === null)
  pruefe('Kennung: zählt die Liste nicht wie Netflix, trifft die Nummer nichts', kennung([[1, 6], [2, 7]], undefined) === null)
  const lang2 = (folgen) => ziel({ eintrag: { laut: 'anbieter', staffeln: [{ nr: 1, id: 6, folgen: 12 }, { nr: 2, id: 7, folgen }] }, gesehen: [['b', 2]] }).titelId
  pruefe('Kennung: Netflix-Staffel länger als unser Eintrag (OVA dabei): keine, gleich lang oder kürzer schon', lang2(11) === null && lang2(12) === 7 && lang2(13) === 7, [lang2(11), lang2(12), lang2(13)])
  pruefe('Kennung: zwei Einträge in einer Netflix-Staffel (OVA) entscheiden nichts', kennung([[2, 6], [2, 7]], 'anbieter-gerechnet') === null)

  const passt = (nr, gruppe, folgen = 12) => {
    ziel({ gesehen: [['a', 1]] })
    Object.assign(w.umgebung, { eintragE: { nr, folgen }, gruppeG: gruppe })
    return w.run('eintragPasst(eintragE, gruppeG, { kontext: () => fall })')
  }
  pruefe('Menüeintrag: passt zur freien Gruppe und noch einmal zur selben', passt(2, 'b') === true && passt(1, 'a') === true)
  pruefe('Menüeintrag: nicht für eine Gruppe mit anderer Nummer, nicht zweimal vergeben', passt(2, 'a') === false && passt(1, 'b') === false)
  pruefe('Menüeintrag: nicht bei anderer Länge, ohne Folgenzahl schon', passt(2, 'b', 13) === false && passt(2, 'b', null) === true)

  const liste = (o) => ziel({ gesehen: [['a', 1], ['b', 2]], ...o }).staffeln
  pruefe('Liste: nur vollständig, mit dem Namen aus dem Menü', liste({}).map((st) => st.name).join() === 'Staffel 1 (12 Folgen),Staffel 2 (12 Folgen)' && liste({ gesehen: [['b', 2]] }) === null)
  pruefe('Liste: ohne Menü keine', liste({ menue: [] }) === null && liste({ menue: [MENUE[0]] }) === null)
  pruefe('Liste: nicht mit einem Eintrag ohne Nummer', liste({ menue: [...MENUE, { text: 'Extras', nr: null, folgen: 2 }] }) === null)
  pruefe('Liste: nicht, wenn eine Gruppe noch nicht ganz geladen ist', liste({ menue: [{ text: 'Staffel 1', nr: 1, folgen: 13 }, MENUE[1]] }) === null)
  const GESPEICHERT = [{ seq: 1, folgen: 12, ids: [901000] }, { seq: 2, folgen: 12, ids: [902000] }]
  const kurz = GESPEICHERT.slice(1)
  pruefe('Liste: die gespeicherte des Players, wenn sie zum Menü passt', liste({ gespeichert: GESPEICHERT }) === GESPEICHERT && liste({ gespeichert: kurz }) !== kurz && liste({ gespeichert: GESPEICHERT, menue: [] }) === GESPEICHERT)
}

/** 4d. Ein Folgentitel, der im Serientitel oder in einer anderen Staffel steckt, ist kein Treffer; die Schwellen bleiben. */
function steckendeTitel(sichtbar) {
  const folge = (titel, text) => ({ titel, felder: { 'contextualSynopsis.text': text } })
  const EINS = ['eins', [folge('Der Anfang', 'Ein Dieb raubt das Museum aus.'), folge('Das Gewitter', 'Wie Ladybug und der Pharao kämpfen.'), folge('Die Puppe', 'Eine Puppe erwacht.')]]
  const DREI = ['drei', [folge('Ladybug', 'Marinette verliert ihre Freunde.'), folge('Der Pharao', 'Alya sucht einen Schatz.'), folge('Der Riese', 'Ein Riese stapft herum.'), folge('Der Zwerg', 'Ein Zwerg versteckt sich.')]]
  const G = [EINS, DREI]
  const seite = ([, folgen], mitText = true) => folgen.map((f) => (mitText ? `${f.titel}\n${f.felder['contextualSynopsis.text']}` : f.titel)).join('\n')
  pruefe('steckt im Serientitel: Staffel 1 bleibt erkennbar', sichtbar(`${LADYBUG}\n${seite(EINS, false)}`, G, LADYBUG) === 'eins')
  pruefe('… ohne Serientitel bleibt es ein Treffer der anderen Staffel', sichtbar(`${LADYBUG}\n${seite(EINS, false)}`, G) === null)
  pruefe('… nur als eigenes Stück', sichtbar(`Ladybugs Welt\nLadybug\n${seite(EINS, false)}`, G, 'Ladybugs Welt') === null)
  pruefe('steckt in der Beschreibung einer anderen Staffel: Staffel 1 bleibt erkennbar', sichtbar(`${seite(EINS)}\nLadybug`, G) === 'eins')
  pruefe('… nur, wenn diese Beschreibung auf der Seite steht', sichtbar(`${seite(EINS, false)}\nLadybug`, G) === null)
  pruefe('zwei zugleich sichtbare Staffeln: weiter nicht erkannt', sichtbar(`${LADYBUG}\n${seite(EINS)}\n${seite(DREI)}`, G, LADYBUG) === null)
  pruefe('… auch wenn von der zweiten neben „Ladybug“ nur ein Titel dasteht', sichtbar(`${LADYBUG}\n${seite(EINS)}\nLadybug\nDer Riese`, G, LADYBUG) === null)
  pruefe('die eigene Staffel: „Ladybug“ zählt nicht mit, zwei weitere Titel genügen nicht', sichtbar(`${LADYBUG}\nLadybug\nDer Pharao\nDer Riese`, G, LADYBUG) === null && sichtbar(`${LADYBUG}\n${seite(DREI, false)}`, G, LADYBUG) === 'drei')
  pruefe('… ihre Beschreibung zählt', sichtbar(`${LADYBUG}\nLadybug\nMarinette verliert ihre Freunde.\nDer Pharao\nDer Riese`, G, LADYBUG) === 'drei')
  const selbst = ['k', [folge('Der Riese', 'Der Riese kommt.'), folge('Der Zwerg', 'Der Zwerg geht.'), folge('Die Fee', 'Die Fee bleibt.')]]
  pruefe('steckt nur in der eigenen Beschreibung: zählt', sichtbar(seite(selbst, false) + '\nDer Riese kommt.', [selbst, EINS]) === 'k')
  const kurz = ['kurz', [{ titel: 'Ladybug' }, { titel: 'Der Riese' }]]
  pruefe('kurze Staffel: ein steckender Titel senkt die Schwelle nicht', sichtbar(`${LADYBUG}\nLadybug\nDer Riese`, [kurz, EINS], LADYBUG) === null)
  const zeichen = ['z', ['?!?!', '....', '-----'].map((titel) => ({ titel }))]
  pruefe('Titel nur aus Satzzeichen: zählen wie bisher', sichtbar('?!?!\n....\n-----', [zeichen, EINS]) === 'z')
}

/** 4c. Welche Gruppe auf der Seite zu sehen ist. */
function sichtRegeln({ w, A, B }) {
  const sichtbar = (text, gruppen = [A, B], titel = undefined) => {
    w.umgebung.fall = { text, titel, gruppen: new Map(gruppen) }
    return w.run('akNetflixSichtbareGruppe(fall.gruppen, fall.text, fall.titel)')
  }
  steckendeTitel(sichtbar)
  pruefe('zu sehen: drei Titel einer Gruppe genügen, zwei nicht', sichtbar('b 10, b 11, b 12') === 'b' && sichtbar('b 10, b 11') === null)
  pruefe('zu sehen: nichts, solange kein Titel dasteht', sichtbar('') === null && sichtbar('Staffel 2') === null)
  const lang = (k) => [k, [{ titel: null }, ...[1, 2, 3, 13].map((n) => ({ titel: `Kapitel ${k}${n}` }))]]
  const G = [lang('x'), lang('y')]
  pruefe('zu sehen: genau eine Gruppe', sichtbar('Kapitel x1\nKapitel x2\nKapitel x3', G) === 'x' && sichtbar('Kapitel x1\nKapitel x2', G) === null)
  pruefe('zu sehen: zwei Gruppen, auch nur mit einem Titel, entscheiden nichts', sichtbar('Kapitel x1\nKapitel x2\nKapitel x3\nKapitel y1', G) === null)
  const mitProlog = G.map(([kennungG, folgenG]) => [kennungG, [...folgenG, { titel: 'Prolog' }]])
  pruefe('zu sehen: ein Titel, den beide Staffeln haben, zählt nicht mit', sichtbar('Prolog\nKapitel x1\nKapitel x2\nKapitel x3', mitProlog) === 'x')
  pruefe('zu sehen: Titel bis drei Zeichen zählen nicht', sichtbar('Eis Tor Rad', [['k', ['Eis', 'Tor', 'Rad'].map((t) => ({ titel: t }))]]) === null)
  /* Rainbow High (81397437, 26.12.2026): zwei Staffeln mit je fünf Folgen „Teil 1“ bis „Teil 5“; nur die Beschreibung trennt sie. */
  const teile = (k, was = (n) => `${k} erzählt  Kapitel ${n}.`) => [k, [1, 2, 3, 4, 5].map((n) => ({ titel: `Teil ${n}`, felder: { 'contextualSynopsis.text': was(n) } }))]
  const R = [teile('zwei'), teile('drei')]
  const seite = (k, bis = 5) => R[0][1].slice(0, bis).map((f, i) => `${f.titel}\n${k} erzählt Kapitel ${i + 1}.`).join('\n')
  pruefe('gleiche Folgentitel: die Beschreibung nennt die Staffel, auch bei anderen Leerzeichen', sichtbar(seite('zwei'), R) === 'zwei' && sichtbar(seite('drei'), R) === 'drei')
  pruefe('… mit nur zwei Beschreibungen nicht', sichtbar(seite('drei', 2), R) === null)
  pruefe('… auch wenn die Seite die Beschreibung umbricht', sichtbar(seite('zwei').replace(/erzählt /g, 'erzählt\n  '), R) === 'zwei')
  pruefe('… ohne Beschreibung auf der Seite nicht', sichtbar('Teil 1\nTeil 2\nTeil 3\nTeil 4\nTeil 5', R) === null)
  pruefe('… und nicht, wenn auch die Beschreibungen gleich sind', sichtbar(seite('zwei'), [teile('zwei'), ['drei', R[0][1]]]) === null)
  const beides = ['x', [1, 2, 3].map((n) => ({ titel: `Kapitel x${n}`, felder: { 'contextualSynopsis.text': `Text x${n}` } }))]
  pruefe('Titel und Beschreibung einer Folge zählen als eine Folge', sichtbar('Kapitel x1\nText x1\nKapitel x2\nText x2', [beides, lang('y')]) === null)
  pruefe('eingeklappte Beschreibungen: die Titel genügen weiter', sichtbar('Kapitel x1\nKapitel x2\nKapitel x3', [beides, lang('y')]) === 'x')
  const zeigt = (anzeige, text) => w.run(`zeigtEintrag(${JSON.stringify(anzeige)}, ${JSON.stringify(text)})`)
  pruefe('Auswahlfeld: „Staffel 1“ nennt nicht „Staffel 12“', zeigt('Staffel 1', 'Staffel 1 (12 Folgen)') === true && zeigt('Staffel 1', 'Staffel 12 (9 Folgen)') === false)
  pruefe('Auswahlfeld: benannte Staffel über den Wortlaut, leer nennt nichts', zeigt('Golden Wind', 'Golden Wind(39 Folgen)') === true && zeigt('Golden Wind', 'Stone Ocean (38 Folgen)') === false && zeigt('', 'Golden Wind(39 Folgen)') === false && zeigt(null, 'Golden Wind(39 Folgen)') === false)
  pruefe('zu sehen: „x1“ steht nicht in „x13“', sichtbar('Kapitel x13\nKapitel x13\nKapitel x2', G) === null)
  pruefe('zu sehen: eine kurze Gruppe braucht alle ihre Titel', sichtbar('Das Finale', [['k', [{ titel: 'Das Finale' }]], lang('y')]) === 'k')
}

/** Im Sammeldurchgang: zurückgestellt mit Grund, ohne zweiten Anlauf. */
async function sammeldurchgang() {
  const w = await seite(KAKEGURUI, { titel: (_, n) => `Folge ${n}` })
  w.ziele.push({ url: `https://www.netflix.com/title/${KAKEGURUI.reihe}`, titel: 'Kakegurui', seit: '2026-12-24', staffeln: [2] })
  w.run(`selbstAn = true; selbstGesammelt.add('${KAKEGURUI.reihe}'); void selbstStartenSchritt()`)
  await w.vergehen(180_000, () => w.run(`selbstUebersprungen.get('${KAKEGURUI.reihe}') !== undefined`))
  const grund = w.run(`selbstUebersprungen.get('${KAKEGURUI.reihe}')`)
  pruefe('Sammeldurchgang: nur als Abzug gemeldet, der Titel ist fertig', grund === 'fertig' && w.run('DURCHLAUF.abzug.statt.size') === 2, grund)
  pruefe('… nach einem Anlauf, ohne Meldung', w.run(`selbstVersuche.get('${KAKEGURUI.reihe}')`) === 1 && w.posts.length === 0, w.run(`selbstVersuche.get('${KAKEGURUI.reihe}')`))
  const alt = await seite(KAKEGURUI, { titel: (_, n) => `Folge ${n}` })
  alt.worker.art = 'alt'
  alt.ziele.push({ url: `https://www.netflix.com/title/${KAKEGURUI.reihe}`, titel: 'Kakegurui', seit: '2026-12-24', staffeln: [2] })
  alt.run(`selbstAn = true; selbstGesammelt.add('${KAKEGURUI.reihe}'); void selbstStartenSchritt()`)
  await alt.vergehen(600_000, () => alt.run(`selbstUebersprungen.get('${KAKEGURUI.reihe}') !== undefined`))
  const abgelehnt = alt.run(`[selbstUebersprungen.get('${KAKEGURUI.reihe}'), DURCHLAUF.abbruchGrund ?? null, selbstVersuche.get('${KAKEGURUI.reihe}')]`)
  pruefe('Sammeldurchgang, Abzug abgelehnt: mit Grund offen, der Durchgang bricht nicht ab', abgelehnt[0] === 'Staffel nicht erkannt, nicht gemeldet' && abgelehnt[1] === null && abgelehnt[2] === 1, abgelehnt)
  /* Gegenfall: Staffel erkannt, aber der Player nennt keine Tonspur. Dann gibt es den zweiten Anlauf wie bisher. */
  const x = await seite(KAKEGURUI, { ton: {} })
  x.ziele.push({ url: `https://www.netflix.com/title/${KAKEGURUI.reihe}`, titel: 'Kakegurui', seit: '2026-12-24', staffeln: [2] })
  x.run(`selbstAn = true; selbstGesammelt.add('${KAKEGURUI.reihe}'); void selbstStartenSchritt()`)
  await x.vergehen(600_000, () => x.run(`selbstUebersprungen.get('${KAKEGURUI.reihe}') !== undefined`))
  const offen = x.run(`[selbstUebersprungen.get('${KAKEGURUI.reihe}'), selbstVersuche.get('${KAKEGURUI.reihe}')]`)
  pruefe('Sammeldurchgang, Staffel erkannt, keine Tonspur: zwei Anläufe, Grund „Ton nicht lesbar“', offen[0] === 'Ton nicht lesbar' && offen[1] === 2 && x.posts.length === 0, offen)
}

async function alles() {
  console.log('Netflix: Staffel ohne die Liste des Players\n')
  await auftragsFaelle()
  await nameVorDerNummer()
  await geteilteStaffeln()
  await gezeigteStaffel()
  await eineOffeneFolge()
  await ohneEintrag()
  await listeDesPlayers()
  await unklareFaelle()
  await keinLauf()
  await falscheListe()
  await verzoegert()
  await abbruch()
  await sammeldurchgang()
  const stand = await festerStand()
  nummerRegeln(stand)
  kennungRegeln(stand)
  sichtRegeln(stand)
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('\nAlle Zusicherungen zur Staffel halten.')
}
void alles()
