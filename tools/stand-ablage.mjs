/**
 * Gemeinsame Adresse und Kopfzeilen für `stand-ablegen.mjs` und `stand-holen.mjs` (Route /stand des Workers).
 * Adresse aus `LAUF_WORKER` (wie `cartoon-jw-auswerten.mjs`), Token aus `LAUF_TOKEN`.
 */
const STANDARD_ADRESSE = 'https://newsletter.animekalender.workers.dev'
export const NAME = /^[a-z0-9][a-z0-9.-]{0,79}$/

/** Adresse und Kopf einer Anfrage; wirft bei fehlendem Token oder ungültigem Namen. */
export function standAnfrage(name, umgebung = process.env) {
  if (!NAME.test(name ?? '')) throw new Error(`Ungültiger Name „${name}“ (erlaubt: a-z 0-9 . -, höchstens 80 Zeichen)`)
  if (!umgebung.LAUF_TOKEN) throw new Error('LAUF_TOKEN fehlt — ohne ihn nimmt der Worker nichts an.')
  const adresse = `${(umgebung.LAUF_WORKER ?? STANDARD_ADRESSE).replace(/\/+$/, '')}/stand/${name}`
  return { adresse, kopf: { Authorization: `Bearer ${umgebung.LAUF_TOKEN}` } }
}
