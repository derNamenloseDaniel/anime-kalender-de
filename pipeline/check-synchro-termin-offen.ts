/**
 * Widerlegt ist der Termin, nicht die Ankündigung: Ist die Synchro angekündigt und alle Termine widerlegt, sagt `berechneAntwort`
 * `terminOffen` (Panel: „Deutsche Synchro angekündigt“); ohne Ankündigung bleibt es beim „widerlegt“. Die Bedingung (ein widerlegter
 * Release und kein Ereignis) ist `widerlegterTermin` in `shared/ankuendigung.ts`. Läuft in `check:logic`.
 */
import type { Release, Title } from '../shared/types.ts'
import { widerlegterTermin } from '../shared/ankuendigung.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { widerlegtTexte } from '../web/src/components/detail/kasten-texte.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${info}`)
}

const HEUTE = '2026-10-30'
const JETZT = new Date('2026-10-30T12:00:00Z')
/** Ein Release des Testtitels; jedes Feld eigene Zeile, damit keine Kette entsteht. */
function release(slug: string, platform: string, schedule: object, extra: object = {}): Release {
  return {
    slug,
    titleId: 900101,
    name: 'Testtitel',
    platform,
    platformUrl: 'https://www.example.org/',
    releaseType: 'weekly',
    schedule,
    sources: [],
    ...extra,
  } as unknown as Release
}
const widerlegt = release('bc-widerlegt', 'crunchyroll', { firstEpisodeDate: '2026-10-03', estimated: true, episodeCount: 12 }, {
  widerlegt: { am: '2026-10-03', grund: 'nur OmU', gemeldet: true },
})
/** Gültiger Release ohne Termin (kein Starttag, also kein Ereignis). */
const gueltigOhneTermin = release('bc-offen', 'netflix', {})
/** Gültiger Release mit Termin in der Zukunft (Ereignis). */
const gueltigMitTermin = release('bc-termin', 'netflix', { firstEpisodeDate: '2026-11-20', episodeCount: 12 })
const ank = { platform: 'crunchyroll', omuAb: '2026-10-03', synchro: 'angekuendigt', quellen: [], stand: '2026-09-15' }
const mitAnk = { id: 900101, format: 'TV', titleDe: 'Testtitel', streams: [], os: true, ankuendigung: ank } as unknown as Title
const ohneAnk = { id: 900101, format: 'TV', titleDe: 'Testtitel', streams: [], os: true } as unknown as Title
const offen = (title: Title, releases: Release[]) => {
  const a = berechneAntwort({ title, releases, today: HEUTE, jetzt: JETZT })
  return a?.art === 'widerlegt' ? { widerlegt: true, terminOffen: a.terminOffen } : { widerlegt: false, art: a?.art }
}

pruefe('Funktion: ohne Ereignisse gilt der widerlegte Termin', widerlegterTermin([widerlegt], 0)?.am === '2026-10-03')
pruefe('Funktion: ein Ereignis hebt „widerlegt“ auf', widerlegterTermin([widerlegt], 1) === undefined)
pruefe('Funktion: ohne widerlegten Release nichts', widerlegterTermin([gueltigOhneTermin], 0) === undefined)

const a1 = offen(mitAnk, [widerlegt])
pruefe('angekündigt, alle Termine widerlegt: widerlegt mit terminOffen', a1.widerlegt && a1.terminOffen === true, JSON.stringify(a1))
const a2 = offen(mitAnk, [widerlegt, gueltigOhneTermin])
pruefe('Mehrmitglied: ein Release widerlegt, einer gültig ohne Termin: weiter terminOffen', a2.widerlegt && a2.terminOffen === true, JSON.stringify(a2))
const a3 = offen(mitAnk, [widerlegt, gueltigMitTermin])
pruefe('widerlegt plus gültig mit Termin: nicht „widerlegt“', !a3.widerlegt, JSON.stringify(a3))
const a4 = offen(ohneAnk, [widerlegt])
pruefe('ohne Ankündigung: „widerlegt“ ohne terminOffen', a4.widerlegt && a4.terminOffen === false, JSON.stringify(a4))

/** Kastentext: T gibt den Schlüssel zurück, damit Zweig und Dämpfung ohne Übersetzung sichtbar sind. */
const T = (k: string) => k
const texte = (title: Title) => {
  const a = berechneAntwort({ title, releases: [widerlegt], today: HEUTE, jetzt: JETZT })
  return a?.art === 'widerlegt' ? widerlegtTexte(a, T) : undefined
}
const t1 = texte(mitAnk)
pruefe('Kasten terminOffen: „angekündigt“, Termin offen mit Grund, nicht gedämpft',
  t1?.haupt === 'antwort.synchroAngekuendigt' && t1.neben === 'antwort.synchroTerminOffen · antwort.widerlegtNeben' && t1.gedaempft === false,
  JSON.stringify(t1))
const t2 = texte(ohneAnk)
pruefe('Kasten ohne Ankündigung: „widerlegt“, nur Grund, gedämpft',
  t2?.haupt === 'antwort.widerlegtTitel' && t2.neben === 'antwort.widerlegtNeben' && t2.gedaempft === true,
  JSON.stringify(t2))

/* Ankündigung ohne Tag (Verlag, `synchroAnkuendigung`): widerlegt ist der Termin, die Synchro bleibt angekündigt. */
const ohneTag = { anbieter: 'KSM', zeitraum: '2027', quelle: 'https://www.anime2you.de/news/900100/ksm/', stand: '2026-08-02' }
const mitOhneTag = { ...ohneAnk, synchroAnkuendigung: ohneTag } as unknown as Title
const a5 = offen(mitOhneTag, [widerlegt])
pruefe('Ankündigung ohne Tag, alle Termine widerlegt: widerlegt mit terminOffen', a5.widerlegt && a5.terminOffen === true, JSON.stringify(a5))
const t5 = texte(mitOhneTag)
pruefe('Kasten Ankündigung ohne Tag: „angekündigt“, Termin offen mit Grund, nicht gedämpft',
  t5?.haupt === 'antwort.synchroAngekuendigt' && t5.neben === 'antwort.synchroTerminOffen · antwort.widerlegtNeben' && t5.gedaempft === false,
  JSON.stringify(t5))
const a6 = offen({ ...ohneAnk, westlich: true, synchroAnkuendigung: ohneTag } as unknown as Title, [widerlegt])
pruefe('… nicht bei westlicher Animation', a6.widerlegt && a6.terminOffen === false, JSON.stringify(a6))

/* Still und nur laut JustWatch (25.12.2026): kein Kasten; laut Wochenprogramm oder gemeldet bleibt er. */
const still = (gemeldet: boolean, quelle: string): Release =>
  release('bc-still', 'primevideo', {}, { widerlegt: { am: '2026-10-03', grund: 'x', gemeldet, quelle } })
const jw = 'https://www.justwatch.com/de/Serie/x'
const cr = 'https://www.crunchyroll.com/de/news/x'
pruefe('still laut JustWatch: kein widerlegter Termin', widerlegterTermin([still(false, jw)], 0) === undefined)
pruefe('gemeldet mit JustWatch-Quelle: bleibt', widerlegterTermin([still(true, jw)], 0) !== undefined)
pruefe('still laut Wochenprogramm: bleibt', widerlegterTermin([still(false, cr)], 0) !== undefined)
pruefe('still ohne Quelle: bleibt', widerlegterTermin([widerlegt, still(false, jw)], 0)?.am === '2026-10-03' && widerlegterTermin([release('o', 'crunchyroll', {}, { widerlegt: { am: '2026-10-03', grund: 'x', gemeldet: false } })], 0) !== undefined)
pruefe('neben der stillen zählt die andere', widerlegterTermin([still(false, jw), widerlegt], 0)?.grund === 'nur OmU')
const s1 = offen(mitAnk, [still(false, jw)])
pruefe('Kasten bei stiller JustWatch-Widerlegung: nicht „widerlegt“', !s1.widerlegt, JSON.stringify(s1))

if (fehler) process.exit(1)
console.log('check-synchro-termin-offen: 18 Fälle ok')
