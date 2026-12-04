/**
 * Zusicherungen für drei Entscheidungsfunktionen in `shared/`, die Anzeige, Mail und Bau zugleich lesen:
 * `tagIstAngekuendigt` (Tag eines ausgebliebenen Termins genannt?), `traegtOffizielle` (Eintrag mit offizieller
 * Meldung) und `urteilSynchroAnkuendigung` (Synchro-Ankündigung ohne Tag: `belegt` oder `bleibt`).
 * Soll-Werte stehen als eigene Literale, nicht aus dem Prüfling.
 */
import { tagIstAngekuendigt, traegtOffizielle } from '../shared/news-typen.ts'
import { urteilSynchroAnkuendigung } from '../shared/vermutung-beleg.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.log(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
function erwarte<T>(name: string, ist: T, soll: T): void {
  pruefe(name, ist === soll, ist)
}

const FOTO = { url: 'https://x/a', gesehenAm: '2026-10-12T11:00:00.000Z' }

console.log('\ntagIstAngekuendigt: ohne Vermerk entscheidet der Plan')
erwarte('Vermerk fehlt, estimated true: nicht angekündigt', tagIstAngekuendigt(undefined, true), false)
erwarte('Vermerk fehlt, estimated false: angekündigt', tagIstAngekuendigt(undefined, false), true)
erwarte('Vermerk fehlt, estimated fehlt: angekündigt', tagIstAngekuendigt(undefined), true)
erwarte('leerer Vermerk, estimated true: nicht angekündigt', tagIstAngekuendigt({}, true), false)
erwarte('leerer Vermerk, estimated false: angekündigt', tagIstAngekuendigt({}, false), true)

console.log('\ntagIstAngekuendigt: tagGeschaetzt des Vermerks gewinnt gegen estimated')
erwarte('tagGeschaetzt true, estimated false: nicht angekündigt', tagIstAngekuendigt({ tagGeschaetzt: true }, false), false)
erwarte('tagGeschaetzt true, estimated fehlt: nicht angekündigt', tagIstAngekuendigt({ tagGeschaetzt: true }), false)
erwarte('tagGeschaetzt false, estimated true: angekündigt', tagIstAngekuendigt({ tagGeschaetzt: false }, true), true)
erwarte('tagGeschaetzt false, estimated false: angekündigt', tagIstAngekuendigt({ tagGeschaetzt: false }, false), true)

console.log('\ntagIstAngekuendigt: wocheBeleg gewinnt vor allem')
erwarte('wocheBeleg gesetzt, tagGeschaetzt true: angekündigt', tagIstAngekuendigt({ wocheBeleg: FOTO, tagGeschaetzt: true }, true), true)
erwarte('wocheBeleg gesetzt, ohne Plan: angekündigt', tagIstAngekuendigt({ wocheBeleg: FOTO }), true)
erwarte('wocheBeleg leerer Text, tagGeschaetzt true: nicht angekündigt', tagIstAngekuendigt({ wocheBeleg: '', tagGeschaetzt: true }, false), false)
erwarte('wocheBeleg 0, tagGeschaetzt true: nicht angekündigt', tagIstAngekuendigt({ wocheBeleg: 0, tagGeschaetzt: true }, false), false)
erwarte('wocheBeleg leer, estimated true: nicht angekündigt', tagIstAngekuendigt({ wocheBeleg: '' }, true), false)

console.log('\ntraegtOffizielle')
const eintrag = (arten: string[]) => ({ am: '2026-11-01', titelId: 900001, titel: 'Probe', slug: 'probe', meldungen: arten.map((art) => ({ art })) }) as never
erwarte('leere Meldungsliste: nein', traegtOffizielle(eintrag([])), false)
erwarte('nur andere Arten (neu, folgen, disc): nein', traegtOffizielle(eintrag(['neu', 'folgen', 'disc'])), false)
erwarte('Art ähnlich, aber nicht „offiziell“ (angekuendigt, kino): nein', traegtOffizielle(eintrag(['angekuendigt', 'kino'])), false)
erwarte('offiziell an erster Stelle: ja', traegtOffizielle(eintrag(['offiziell', 'neu', 'folgen'])), true)
erwarte('offiziell an letzter Stelle: ja', traegtOffizielle(eintrag(['neu', 'folgen', 'offiziell'])), true)
erwarte('offiziell einzige Meldung: ja', traegtOffizielle(eintrag(['offiziell'])), true)
erwarte('offiziell mehrfach: ja', traegtOffizielle(eintrag(['offiziell', 'offiziell'])), true)

console.log('\nurteilSynchroAnkuendigung: belegt')
erwarte('Weg mit dub true (zweiter von zwei Wegen): belegt', urteilSynchroAnkuendigung({ streams: [{ platform: 'netflix' }, { platform: 'crunchyroll', dub: true }] } as never), 'belegt')
erwarte('deutsche Erstausgabe mit Synchro: belegt', urteilSynchroAnkuendigung({ streams: [], deErstausgabe: { synchro: true } } as never), 'belegt')
erwarte('deutsche Sprecher: belegt', urteilSynchroAnkuendigung({ streams: [], hasVoices: true } as never), 'belegt')
erwarte('Weg mit dub true, aber ohne die anderen Gründe: belegt', urteilSynchroAnkuendigung({ streams: [{ platform: 'prime', dub: true }], deErstausgabe: { synchro: false }, hasVoices: false } as never), 'belegt')

console.log('\nurteilSynchroAnkuendigung: bleibt')
erwarte('kein Feld: bleibt', urteilSynchroAnkuendigung({}), 'bleibt')
erwarte('Wege nur Untertitel (dub false) und ohne Angabe: bleibt', urteilSynchroAnkuendigung({ streams: [{ platform: 'netflix', dub: false }, { platform: 'prime' }] } as never), 'bleibt')
erwarte('Wege mit nur JustWatch-Hinweis (kein dub): bleibt', urteilSynchroAnkuendigung({ streams: [{ platform: 'prime', dubQuelle: 'justwatch' }] } as never), 'bleibt')
erwarte('Erstausgabe ohne Synchro (OmU möglich): bleibt', urteilSynchroAnkuendigung({ streams: [], deErstausgabe: { synchro: false } } as never), 'bleibt')
erwarte('Erstausgabe ohne Synchro-Angabe: bleibt', urteilSynchroAnkuendigung({ streams: [], deErstausgabe: { von: '2020-01-01' } } as never), 'bleibt')
erwarte('hasVoices false: bleibt', urteilSynchroAnkuendigung({ streams: [], hasVoices: false } as never), 'bleibt')

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
