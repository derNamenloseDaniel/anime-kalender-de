/**
 * Die beiden Crunchyroll-Läufe, die nur von Daniels Rechner gehen (anonymes Token mit deutscher Region): Sie sind erst dann überfällig, wenn ein
 * Titel auf sie wartet. Anlass 21.12.2026: Die Wache meldete beide seit 38 Tagen stumm; `cr-einzelwerke` hatte nichts zu fragen
 * (12 offene Wege, alles TV-Serien; der Lauf sucht Filme, OVAs und Specials), `cr-filmbloecke` drei Titel.
 *
 * Wartend = Film, OVA oder Special mit offenem Crunchyroll-Urteil, nach dem der Lauf noch nie gefragt hat (kein Eintrag in seiner Ausgabedatei).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

function ohneAuskunft(fehler) {
  console.error(`Handläufe: keine Auskunft, wer wartet (${fehler.message}) — es gilt die Frist allein`)
  return undefined
}

/* Die Auswahl gehört den Sammlern. `laeufe-aufraeumen.mjs` läuft auch mit dem Node des Runners: Liest das kein `.ts`, gibt es keine Auskunft und die Frist gilt allein. */
const auswahl = await import('../pipeline/lib/cr-abruf-logik.ts').catch(ohneAuskunft)

/** Quelle → Ausgabedatei und Auswahl des Laufs. */
const LAEUFE = {
  'cr-einzelwerke': { datei: 'data/cr-einzelwerke.json', offen: 'offeneOhneSerienkennung' },
  'cr-filmbloecke': { datei: 'data/cr-filmbloecke.json', offen: 'offeneFilmbloecke' },
}
export const HANDLAEUFE = Object.keys(LAEUFE)

/** Titel, die auf den Lauf warten, je Titel einmal. */
export function wartende(name, titles, cr, gefragt) {
  const bekannt = new Set(gefragt.map((e) => e.id))
  const offen = auswahl[LAEUFE[name].offen](titles, cr).filter((o) => o.format !== 'TV' && o.format !== 'ONA' && !bekannt.has(o.id))
  return [...new Map(offen.map((o) => [o.id, { id: o.id, titel: o.titel ?? o.en ?? o.romaji }])).values()]
}

/** Wie `wartende`, gelesen aus `wurzel`. `undefined` bei anderen Quellen und wenn eine Datei fehlt oder nicht lesbar ist: Dann gilt die Frist allein. */
export function wartendeAus(name, wurzel) {
  if (!auswahl || !(name in LAEUFE)) return undefined
  const lies = (datei) => JSON.parse(readFileSync(join(wurzel, datei), 'utf8'))
  try {
    return wartende(name, lies('public/data/titles.json'), lies('data/crunchyroll-dub.json'), lies(LAEUFE[name].datei))
  } catch (fehler) {
    return ohneAuskunft(fehler)
  }
}

/** Text hinter der Meldung: wer wartet und welcher Befehl hilft. */
export function wartetText(name, titel) {
  if (!titel?.length) return ''
  return ` — ${titel.length} Titel ${titel.length === 1 ? 'wartet' : 'warten'} (${titel.slice(0, 3).map((t) => `${t.titel} ${t.id}`).join(', ')}${titel.length > 3 ? ' …' : ''}), Lauf nur aus Deutschland: npm run data:${name}`
}
