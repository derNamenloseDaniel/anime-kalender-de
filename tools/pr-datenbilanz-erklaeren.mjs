/**
 * Erklärt oder nicht (tools/pr-datenbilanz.mjs): eine gemessene Änderung ist erklärt, wenn
 *  (1) der PR-Text die Kennung, den Slug oder einen Titelnamen nennt, oder
 *  (2) eine vom PR hinzugefügte Zeile einer Handdatei unter data/ sie direkt nennt (Slug oder `id: N`), oder
 *  (3) der PR-Text eine Sammelzeile „Bilanz: N Titel <verlieren|gewinnen|ändern> <Art>“ trägt, deren Zahl und Art zur Messung passen.
 * Alles andere ist der unerklärte Rest; er macht den Schritt rot.
 */
const MIN_NAME = 4
const maskiere = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Kürzer wären „Titel 2024“ (Jahr) oder „Titel 12“ (Zähler) zu oft keine Kennung. */
const MIN_ZIFFERN_TITEL = 5
const TITEL_NUMMER = new RegExp(String.raw`(?<![\p{L}\p{N}-])Titel\s+#?(\d{${MIN_ZIFFERN_TITEL},})(?!\d)`, 'giu')
const RAND = String.raw`(?:^|[^\p{L}\p{N}-])`
const RAND_ENDE = String.raw`(?:$|[^\p{L}\p{N}-])`

/** Steht `wort` als eigenes Wort im Text (Bindestrich gehört zum Wort: „x-2“ nennt „x“ nicht). */
function nenntWort(text, wort) {
  return new RegExp(`${RAND}${maskiere(wort)}${RAND_ENDE}`, 'iu').test(text)
}

/** Kennungen aus Listen wie „Kennungen: 12, 13 und 14“ oder „titleId 7“ oder „Titel 169754“ (Bereiche „10–20“ zählen nicht, sie wären geraten). */
export function genannteKennungen(text) {
  const ids = new Set()
  const liste = /(?<![\p{L}\p{N}])(?:Kennung(?:en)?|IDs?|titleIds?|Titel-?IDs?)\s*[:=#]?\s*((?:#?\d+(?:\s*(?:,|und|\/)\s*)?)+)/giu
  for (const m of text.matchAll(liste)) for (const z of m[1].matchAll(/\d+/g)) ids.add(Number(z[0]))
  // „Titel 169754“ (PR 6582): nur ab MIN_ZIFFERN_TITEL Ziffern, sonst nennte „Staffel 2, Titel 2“ oder „Titel 120“ eine Kennung.
  for (const m of text.matchAll(TITEL_NUMMER)) ids.add(Number(m[1]))
  return ids
}

/** Nennt der PR-Text den Titel (Kennung in Listenform, Slug oder Name ab vier Zeichen)? */
export function textNennt(text, rec, kennungen = genannteKennungen(text)) {
  if (kennungen.has(rec.id)) return true
  if (rec.slug && nenntWort(text, rec.slug)) return true
  return rec.namen.some((n) => n.length >= MIN_NAME && nenntWort(text, n))
}

/** Nennt eine hinzugefügte Zeile einer Handdatei den Titel direkt (Slug oder `id: N`, `titleId: N`, `anilistId: N` (die Titelkennung in den Handdateien), `kennung: N`)? */
export function handNennt(zeilen, rec, klein) {
  // Ein Text statt je Zeile ein Suchlauf, und `includes` vor dem Muster: bei großen Handdiffs (Replay: 36 s) wächst sonst Titel × Text.
  const text = Array.isArray(zeilen) ? zeilen.join('\n') : zeilen
  const k = klein ?? text.toLowerCase()
  if (k.includes(String(rec.id)) && new RegExp(String.raw`(?:^|[^A-Za-z])(?:title_?id|anilistid|id|kennung)\W{0,4}${rec.id}(?!\d)`, 'i').test(text)) return true
  return Boolean(rec.slug && k.includes(rec.slug.toLowerCase()) && nenntWort(text, rec.slug))
}

const ART_WOERTER = [
  ['termin', /termin|sendezeit|starttermin|datum/i],
  ['weg', /\bweg|wege|händler|haendler|plattform|stream|anbieter|link/i],
  ['sprache', /sprache|synchro|dub/i],
  ['titel', /\btitel\s+(?:kommen|entfallen|verschwinden|fallen)|neu\s+im\s+datensatz|neue\s+titel|aufgenommen/i],
]
const MINUS = /verlier|entfall|fallen\s+weg|verschwind|verlieren|verloren|wegfall/i
const PLUS = /gewinn|erhalten|bekommen|kommen\s+(?:neu\s+)?hinzu|neu\b|hinzu/i
const BEIDES = /änder|aender|wechsel|verschieb/i

/** Sammelzeilen des Textes: { n, art, richtung|null, zeile }; Zeilen ohne erkennbare Art bleiben unbeachtet (nie raten). */
export function sammelzeilen(text) {
  const aus = []
  for (const m of text.matchAll(/Bilanz:\s*(\d+)\s+Titel\s+([^\n]*)/gi)) {
    const rest = m[2]
    const art = ART_WOERTER.find(([, muster]) => muster.test(`Titel ${rest}`))?.[0]
    if (!art) continue
    const r = MINUS.test(rest) ? '-' : BEIDES.test(rest) ? null : PLUS.test(rest) ? '+' : null
    aus.push({ n: Number(m[1]), art, richtung: r, zeile: m[0].trim() })
  }
  return aus
}

/** Geänderte Titel, die zu Art (und Richtung) einer Sammelzeile gehören. */
const betrifft = (recs, art, r) => recs.filter((rec) => rec.arten[art] && (!r || rec.arten[art].richtung === r))

/**
 * Urteil: je Kennung die Arten, die erklärt sind (Grund) und die offenen; dazu je Sammelzeile, ob sie passt.
 * Eine Sammelzeile passt, wenn ihre Zahl der Zahl aller betroffenen Titel entspricht oder der noch offenen (die übrigen nennt der Text einzeln).
 */
export function erklaere(recs, { text = '', handzeilen = [], fracht = [] }) {
  const kennungen = genannteKennungen(text)
  const grund = new Map(recs.map((rec) => [rec.id, {}]))
  const handText = handzeilen.join('\n')
  const handKlein = handText.toLowerCase()
  const frachtKennungen = fracht.map((f) => genannteKennungen(f.text))
  /** Fracht-PR (Fahrt), dessen Text den Titel nennt: „PR <Nr>“. Sammelzeilen der Fracht zählen nie (ihre Zahl gilt für den Unter-PR, nicht für die Fahrt). */
  const frachtNennt = (rec) => {
    const i = fracht.findIndex((f, k) => textNennt(f.text, rec, frachtKennungen[k]))
    return i < 0 ? null : `PR ${fracht[i].nr}`
  }
  for (const rec of recs) {
    const wie = textNennt(text, rec, kennungen) ? 'PR-Text' : handNennt(handText, rec, handKlein) ? 'Handdatei' : frachtNennt(rec)
    if (wie) for (const art of Object.keys(rec.arten)) grund.get(rec.id)[art] = wie
  }
  const sammel = sammelzeilen(text).map((s) => {
    const alle = betrifft(recs, s.art, s.richtung)
    const offen = alle.filter((rec) => !grund.get(rec.id)[s.art])
    const passt = s.n > 0 && (s.n === alle.length || s.n === offen.length)
    if (passt) for (const rec of offen) grund.get(rec.id)[s.art] = 'Sammelzeile'
    return { ...s, gemessen: alle.length, offen: offen.length, passt }
  })
  const zeilen = recs.map((rec) => {
    const offen = Object.keys(rec.arten).filter((a) => !grund.get(rec.id)[a])
    return { ...rec, grund: grund.get(rec.id), offen }
  })
  return { zeilen, sammel, rest: zeilen.filter((z) => z.offen.length > 0).length }
}
