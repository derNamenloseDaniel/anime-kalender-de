/**
 * Zusicherungen zu `bau/13-1-weg-adresse-katalog.ts` und `bau/termin-adresse-waechter.ts` (17.12.2026, Heidi und Wickie bei RTL+): ein
 * automatischer Termin bekommt seine Adresse auf demselben Weg wie ein Handtermin — Weg des Titels, vorher gefüllt aus dem geprüften
 * RTL+-Katalog —, und der Wächter im Bau wird rot, wenn er trotzdem ohne bleibt. Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'
import { katalogAdresse, ladeRtlKatalog, type RtlKatalog, uebernehmeKatalogAdressen } from './bau/13-1-weg-adresse-katalog.ts'
import { richteTerminAdressen } from './bau/13-1-termin-adressen.ts'
import { autoTerminOhneAdresseFehler } from './bau/termin-adresse-waechter.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const HEIDI = 'https://plus.rtl.de/heidi-classics-p_269133'
const weg = (zusatz: Partial<StreamLink> = {}): StreamLink => ({ platform: 'rtlplus', url: '', zugang: 'abo', ...zusatz }) as StreamLink
const titel = (streams: StreamLink[] = [weg()], id = 2225): Title => ({ id, titleDe: 'Heidi', streams, watchLinks: [] }) as unknown as Title
const termin = (zusatz: Partial<Release> = {}): Release =>
  ({ slug: 'auto-2225-rtlplus', titleId: 2225, name: 'Heidi', platform: 'rtlplus', automatisch: true, releaseType: 'batch', ...zusatz }) as Release
const geprueft: RtlKatalog = { 2225: { url: HEIDI, gattung: 'video', beleg: 'Folgentitel 12/12 (TMDB)' } }

/* Entscheidung: nur ein geprüfter Video-Eintrag mit Programmseite füllt einen leeren RTL+-Weg. */
pruefe('Geprüfter Katalogeintrag gibt dem leeren RTL+-Weg die Seite', katalogAdresse(weg(), 2225, geprueft) === HEIDI)
pruefe('Ohne Beleg kein Eintrag (bloßer Slug-Treffer, Wickie p_5062)', katalogAdresse(weg(), 2225, { 2225: { url: HEIDI, gattung: 'video' } }) === undefined)
pruefe('Leerer Beleg zählt nicht', katalogAdresse(weg(), 2225, { 2225: { url: HEIDI, gattung: 'video', beleg: '' } }) === undefined)
pruefe('Hörbuch (Gattung nicht-video) gibt keine Seite', katalogAdresse(weg(), 2225, { 2225: { url: HEIDI, gattung: 'nicht-video', beleg: 'x' } }) === undefined)
pruefe('Fremder Host oder Suche gibt keine Seite', [`https://example.org/heidi-p_1`, 'https://plus.rtl.de/suche?q=heidi'].every((url) => katalogAdresse(weg(), 2225, { 2225: { url, gattung: 'video', beleg: 'x' } }) === undefined))
pruefe('Ein Weg mit Adresse behält sie', katalogAdresse(weg({ url: 'https://plus.rtl.de/heidi-p_1' }), 2225, geprueft) === undefined)
pruefe('Nur RTL+: ein Joyn-Weg nimmt die RTL+-Seite nicht', katalogAdresse(weg({ platform: 'joyn' }), 2225, geprueft) === undefined)
pruefe('Eintrag eines anderen Titels zählt nicht', katalogAdresse(weg(), 2836, geprueft) === undefined)

/* Füllen: gezählt, und eine Seite, die der Titel schon trägt, wird nicht verdoppelt. */
const leer = titel()
const doppelt = titel([weg({ url: HEIDI, platform: 'rtlplus' }), weg()])
pruefe('Übernahme zählt nur den echten Fall', uebernehmeKatalogAdressen([leer, doppelt], geprueft) === 1 && leer.streams[0]!.url === HEIDI && doppelt.streams[1]!.url === '', [leer.streams, doppelt.streams])

/* Verdrahtung: über richteTerminAdressen bekommt der automatische Termin die Katalogseite (Fall Heidi, 15.12.2026). */
const heidi = titel()
const termine = [termin()]
richteTerminAdressen(termine, [heidi], new Map(), geprueft)
pruefe('richteTerminAdressen: Weg und automatischer Termin tragen die Katalogseite', heidi.streams[0]!.url === HEIDI && termine[0]!.platformUrl === HEIDI, { weg: heidi.streams, termin: termine[0] })

/* Wächter: rot, wenn die Regeln eine Seite fänden, der Termin aber keine trägt. */
const map = (...t: Title[]) => new Map(t.map((x) => [x.id, x]))
pruefe('Wächter: leerer Weg + geprüfter Katalog, Termin ohne Adresse → rot', autoTerminOhneAdresseFehler([termin()], map(titel()), geprueft).length === 1)
pruefe('Wächter: Weg mit Seite, Termin ohne Adresse → rot', autoTerminOhneAdresseFehler([termin()], map(titel([weg({ url: HEIDI })])), {}).length === 1)
pruefe('Wächter: Termin mit Suchadresse gilt als ohne Adresse → rot', autoTerminOhneAdresseFehler([termin({ platformUrl: 'https://plus.rtl.de/suche?q=Heidi' })], map(titel([weg({ url: HEIDI })])), {}).length === 1)
pruefe('Wächter: Termin mit Seite → still', autoTerminOhneAdresseFehler([termin({ platformUrl: HEIDI })], map(titel([weg({ url: HEIDI })])), geprueft).length === 0)
pruefe('Wächter: kein Weg, kein geprüfter Eintrag → still (nichts zu übernehmen)', autoTerminOhneAdresseFehler([termin()], map(titel()), { 2225: { url: HEIDI, gattung: 'video' } }).length === 0)
pruefe('Wächter: zwei verschiedene Seiten (mehrdeutig) → still', autoTerminOhneAdresseFehler([termin()], map(titel([weg({ url: HEIDI }), weg({ url: 'https://plus.rtl.de/heidi-p_7599' })])), {}).length === 0)
pruefe('Wächter: Handtermin (nicht automatisch) urteilt er nicht', autoTerminOhneAdresseFehler([termin({ automatisch: undefined })], map(titel([weg({ url: HEIDI })])), {}).length === 0)
pruefe('Wächter: Kaufadresse zählt als Adresse', autoTerminOhneAdresseFehler([termin({ buyUrl: 'https://www.amazon.de/dp/B0' })], map(titel([weg({ url: HEIDI })])), {}).length === 0)
pruefe('Wächter: Kaufadresse zählt auch neben leerem Weg und geprüftem Katalog', autoTerminOhneAdresseFehler([termin({ buyUrl: 'https://www.amazon.de/dp/B0' })], map(titel()), geprueft).length === 0)
pruefe('Wächter: nach richteTerminAdressen ist der Heidi-Fall grün', autoTerminOhneAdresseFehler(termine, map(heidi), geprueft).length === 0)

/* Laden: die Merklisten des Sammlers sind keine Titel. */
const geladen = ladeRtlKatalog(<T>() => ({ 2225: { url: HEIDI, gattung: 'video' }, _verworfen: { a: '2026-01-01' }, _ohneJahr: {} }) as T)
pruefe('ladeRtlKatalog lässt _verworfen und _ohneJahr weg', Object.keys(geladen).join() === '2225', Object.keys(geladen))

/* Verdrahtung: `schreibeKernUndNews` reicht Termine, Titel und geladenen Katalog unbedingt an den Wächter (Mutanten: `[]`, `{}`, vertauschte Argumente). */
const kern = unbedingteAufrufe(readFileSync(new URL('./bau/13-5-kerndateien.ts', import.meta.url), 'utf8'), 'schreibeKernUndNews')
const waechterAufruf = kern.filter((a) => a.name === 'bruecheBeiWiderspruchAb').find((a) => a.args.join('').includes('autoTerminOhneAdresseFehler('))
pruefe('13-5-kerndateien: bruecheBeiWiderspruchAb ruft autoTerminOhneAdresseFehler(releases, titles, ladeRtlKatalog()) im fehler-Feld', /fehler: \[[^\n]*\.\.\.autoTerminOhneAdresseFehler\(releases, titles, ladeRtlKatalog\(\)\)(?:, |\])/.test(waechterAufruf?.args[0] ?? ''), waechterAufruf?.args)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-weg-adresse-katalog: ok')
