/**
 * Bausteine hinter `check-gemeldete-starts.ts`, einzeln mit festen Werten: Schreibweisen einer Sammelzeile (`lib/sammel-zeile.ts`), Abstand zwischen
 * Meldetag und Start (`lib/meldetag.ts`), Reihe mit Untertitel (`lib/sammel-titel.ts`). Kein Netz, kein Bestand.
 *
 *   npx tsx pipeline/check-sammel-zeile.ts
 */
import assert from 'node:assert/strict'
import type { Quelle, Release } from '../shared/types.ts'
import { startVorMeldetag, uebernimmGenannteTage } from './lib/meldetag.ts'
import { gleicheReiheUndUntertitel } from './lib/sammel-titel.ts'
import { anbieterDerZeile, istBeigabe, kompletteFolgen, mitZusatz, ohneBeigabe } from './lib/sammel-zeile.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  try {
    assert.deepEqual(ist, soll)
    console.log(`  ✓ ${name}`)
  } catch {
    fehler++
    console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
  }
}

gleich('istBeigabe: OVA, Zahl davor, Specials; nicht Refrain, Staffel, leer', ['+ OVA', '+ 2 OVAs', '+OAD', '+ Specials', '+ Sonderfolge', '+ Refrain', 'Staffel 1 + OVA', '+ OVA und Film', undefined].map(istBeigabe), [true, true, true, true, true, false, false, false, false])
gleich('ohneBeigabe: nur am Ende', ['Black Butler: Book of Circus + OVA', 'X + 2 OVAs', 'X + Y', 'Evangelion: 3.0+1.01', 'OVA'].map(ohneBeigabe), ['Black Butler: Book of Circus', 'X', 'X + Y', 'Evangelion: 3.0+1.01', 'OVA'])
gleich('kompletteFolgen', ['10 + 2 OVAs (komplett)', '13 Episoden + 2 OVAs (komplett)', '36 (komplett)', '6 (Episode 1 bis 6)', '13 + 2 OVAs', '1 von 8'].map(kompletteFolgen), [10, 13, 36, undefined, undefined, undefined])
gleich('anbieterDerZeile', ['ADN, Prime Video', 'Joyn (kostenlos, nach TV-Ausstrahlung)', 'Joyn (kostenlos, neu), RTL+ (ab 20:15 Uhr)', 'Noch nicht verfügbar'].map(anbieterDerZeile), [['ADN', 'Prime Video'], ['Joyn (kostenlos, nach TV-Ausstrahlung)'], ['Joyn (kostenlos, neu)', 'RTL+ (ab 20:15 Uhr)'], []])
gleich('mitZusatz', [mitZusatz('X', undefined), mitZusatz('X', 'Staffel 2'), mitZusatz('X', '+ OVA')], ['X', 'X – Staffel 2', 'X + OVA'])
gleich('startVorMeldetag: 0 bis 14 Tage davor', ['2026-12-26', '2026-12-12', '2026-12-11', '2026-12-27', undefined].map((s) => startVorMeldetag(s, '2026-12-26')), [true, true, false, false, false])
const reihe = (name: string) => gleicheReiheUndUntertitel('Disney Twisted-Wonderland: Episode of Savanaclaw', name)
gleich('gleicheReiheUndUntertitel: nur die Werkart dazwischen', ['Disney Twisted-Wonderland: Die Serie - Episode of Savanaclaw', 'Disney Twisted-Wonderland: The Animation - Episode of Savanaclaw', 'Disney Twisted-Wonderland: Episode of Savanaclaw', 'Disney Twisted-Wonderland: Staffel 2 - Episode of Savanaclaw', 'Disney Twisted-Wonderland: Die Serie - Episode of Heartslabyul', 'Twisted-Wonderland: Die Serie - Episode of Savanaclaw'].map(reihe), [true, true, false, false, false, false])
gleich('gleicheReiheUndUntertitel: ohne Untertitel nie', [gleicheReiheUndUntertitel('Berserk', 'Berserk: Die Serie'), gleicheReiheUndUntertitel('Berserk: ', 'Berserk: Die Serie')], [false, false])

const quelle = { url: 'https://a2y/start', name: 'anime2you.de', gesehenAm: '2027-01-02', stand: 'aktuell' } as Quelle
const termin = (o: object = {}): Release => ({ titleId: 900001, platform: 'disneyplus', automatisch: true, year: 2026, schedule: { firstEpisodeDate: '2026-12-26', episodeCount: 8, estimated: true }, sources: ['https://a2y/ab-sofort'], ...o }) as unknown as Release
const nach = (t: Release, tag = '2026-12-23', platform = 'disneyplus', titleId = 900001): Release => (uebernimmGenannteTage([termin({ titleId: 900002 }), t, termin({ titleId: 900003 })], [{ titleId, platform, tag, quelle }]), t)
const genannt = nach(termin())
gleich('uebernimmGenannteTage: Tag, Quelle, kein „≈“', [genannt.schedule, genannt.sources, genannt.quellen], [{ firstEpisodeDate: '2026-12-23', episodeCount: 8 }, ['https://a2y/ab-sofort', 'https://a2y/start'], [quelle]])
gleich('uebernimmGenannteTage: anderer Anbieter, anderer Titel, 15 Tage davor, Tag danach: nichts', [nach(termin(), '2026-12-23', 'netflix'), nach(termin(), '2026-12-23', 'disneyplus', 900009), nach(termin(), '2026-12-11'), nach(termin(), '2026-12-27')], Array.from({ length: 4 }, () => termin()))
gleich('uebernimmGenannteTage: Handtermin, belegter Tag und Disc bleiben', [nach(termin({ automatisch: undefined })), nach(termin({ schedule: { firstEpisodeDate: '2026-12-26' } })), nach(termin({ platform: 'disc' }), '2026-12-23', 'disc')], [termin({ automatisch: undefined }), termin({ schedule: { firstEpisodeDate: '2026-12-26' } }), termin({ platform: 'disc' })])
const zweimal = [termin()]
uebernimmGenannteTage(zweimal, [{ titleId: 900001, platform: 'disneyplus', tag: '2026-12-23', quelle }, { titleId: 900001, platform: 'disneyplus', tag: '2026-12-20', quelle }])
gleich('uebernimmGenannteTage: der erste genannte Tag gilt', zweimal[0]!.schedule.firstEpisodeDate, '2026-12-23')

console.log(fehler ? `VERSTÖSSE: ${fehler}` : 'Sammelzeile: alle Zusicherungen erfüllt')
process.exit(fehler ? 1 : 0)
