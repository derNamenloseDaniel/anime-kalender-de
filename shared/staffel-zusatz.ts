/** Die Staffelangabe am Ende eines eingedeutschten Namens („Staffel 3 - Teil 2“, „Finale Staffel“, „Teil 2“, auch in Klammern). */
const ZUSATZ = /\s(\(?(?:(?:(?:Die )?finale Staffel|Staffel \d+)(?: - Teil \d+(?: & Teil \d+)?)?|Teil \d+)\)?)$/i

/**
 * Trennt einen Namen (schon durch `eindeutschenStaffel`) in `kopf` und `zusatz`: Eine Karte kürzt nur den Kopf, die Staffel bleibt lesbar. Der Bau
 * sucht mit dem Kopf den deutschen Namen der Reihe. Ohne Staffelangabe am Ende ist `zusatz` leer.
 */
export function staffelZusatz(name: string): { kopf: string; zusatz: string } {
  const m = ZUSATZ.exec(name)
  return m ? { kopf: name.slice(0, m.index).trimEnd(), zusatz: m[1]! } : { kopf: name, zusatz: '' }
}

/** Wie `staffelZusatz`, dazu das Jahr am Ende („Baki (2018)“, „Hamelin (Film, 1996)“): was eine Karte nie kürzt. */
export function kartenZusatz(name: string): { kopf: string; zusatz: string } {
  const jahr = / (\((?:[^()]+, )?\d{4}\))$/.exec(name)
  return jahr ? { kopf: name.slice(0, jahr.index), zusatz: jahr[1]! } : staffelZusatz(name)
}

/** Was zwischen einem Namen und seinem Zusatz steht: „Kamisama Kiss: Staffel 2“, aber „Frieren: Nach dem Ende der Reise - Staffel 3“. */
export const zusatzTrenner = (name: string): string => (name.includes(':') ? ' - ' : ': ')
