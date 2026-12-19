/**
 * Test des Status `blockiert` im Mängel-Register (Auftrag N-748): Handliste prüfen (Pflichtfelder), Treffer markieren, Register fortschreiben
 * (offen / blockiert / behoben, je zwei Glieder) und die echte Handliste `data/maengel-quelle-gesperrt.json` gegen die Regeltabelle.
 */
import { ladeSperrliste, QUELLE_GESPERRT_DATEI, sperreFehler, sperreZu, type Sperre } from './lib/maengel-gesperrt.ts'
import { REGELN, zaehleMaengel, type Kontext, type Regel } from './lib/maengel-regeln.ts'
import { offeneJeArt, schreibeFort, serialisiere, type ArtInfo, type Register } from './lib/maengel-register.ts'
import { stillstandMessenHand } from './lib/maengel-stillstand.ts'
import { readJson } from './lib/util.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

const S: Sperre = { quelle: 'plus.rtl.de', grund: 'Titelseite nur bei plus.rtl.de', beleg: '2026-12-19 Abruf gesperrt' }

/* Pflichtfelder: jedes fehlende oder leere Feld ist ein Fehler, zwei Glieder je Feld. */
pruefe('Sperre vollständig: kein Fehler', sperreFehler(S) === undefined, sperreFehler(S))
pruefe('quelle fehlt: Fehler', /quelle/.test(sperreFehler({ grund: S.grund, beleg: S.beleg }) ?? ''))
pruefe('quelle ist kein Host („RTL+“): Fehler', /quelle/.test(sperreFehler({ ...S, quelle: 'RTL+' }) ?? ''))
pruefe('quelle kein Text (Zahl 1.5 liest sich als Host): Fehler', /quelle/.test(sperreFehler({ ...S, quelle: 1.5 }) ?? ''))
pruefe('beleg kein Text (Liste mit Datumstext): Fehler', /beleg/.test(sperreFehler({ ...S, beleg: ['2026-12-19 Abruf gesperrt'] }) ?? ''))
pruefe('grund fehlt: Fehler', /grund/.test(sperreFehler({ quelle: S.quelle, beleg: S.beleg }) ?? ''))
pruefe('grund nur Leerraum: Fehler', /grund/.test(sperreFehler({ ...S, grund: '  ' }) ?? ''))
pruefe('beleg fehlt: Fehler', /beleg/.test(sperreFehler({ quelle: S.quelle, grund: S.grund }) ?? ''))
pruefe('beleg ohne Datum: Fehler', /beleg/.test(sperreFehler({ ...S, beleg: 'Abruf gesperrt' }) ?? ''))
pruefe('kein Objekt: Fehler', sperreFehler(null) !== undefined && sperreFehler('x') !== undefined)

const ARTEN = new Set(['a', 'b'])
const gelesen = ladeSperrliste({ a: { '1': S, '2': { quelle: 'x.de' } }, b: { '3': S }, c: { '4': S }, d: 5 }, ARTEN)
pruefe('Liste: nur gültige Einträge kommen in die Liste', JSON.stringify(Object.keys(gelesen.liste).sort()) === '["a","b"]' && sperreZu(gelesen.liste, 'a', 1)?.quelle === 'plus.rtl.de' && sperreZu(gelesen.liste, 'b', 3) !== undefined, gelesen.liste)
pruefe('Liste: ungültiger Eintrag sperrt nichts und wird gemeldet', sperreZu(gelesen.liste, 'a', 2) === undefined && gelesen.fehler.some((f) => f.startsWith('a 2:')), gelesen.fehler)
pruefe('Liste: unbekannte Art ist ein Fehler, kein Eintrag', sperreZu(gelesen.liste, 'c', 4) === undefined && gelesen.fehler.some((f) => f.startsWith('c:')), gelesen.fehler)
pruefe('Liste: Art ohne Kennungsobjekt ist ein Fehler', gelesen.fehler.some((f) => f.startsWith('d:')), gelesen.fehler)
pruefe('Liste: Kennung keine Zahl ist ein Fehler', ladeSperrliste({ a: { x: S } }).fehler.length === 1 && ladeSperrliste({ a: { '7': S } }).fehler.length === 0)
pruefe('Liste: kein Objekt (Feld, null) ist ein Fehler, nie ein Absturz', ladeSperrliste(null).fehler.length === 1 && ladeSperrliste([]).fehler.length === 1)
pruefe('sperreZu ohne Liste: nichts', sperreZu(undefined, 'a', 1) === undefined)

/* Treffer: eine Sperre markiert den offenen Treffer, eine Ausnahme geht vor. */
const titel = [1, 2, 3].map((id) => ({ id }) as Title)
const regel = (art: string, ausnahme?: Regel['ausnahme']): Regel => ({ art, gruppe: 'fehlend', wirkung: 3, wer: 'daniel', zaehle: () => true, ausnahme })
const kontext = (liste: Kontext['quelleGesperrt']): Kontext => ({ quelleGesperrt: liste }) as Kontext
const treffer = zaehleMaengel(titel, kontext({ a: { '1': S, '2': S }, b: { '3': S } }), [regel('a', (t) => (t.id === 2 ? 'zu-recht' : undefined)), regel('b')])
const je = (art: string, t: number) => treffer.find((x) => x.art === art && x.t === t)!
pruefe('Treffer mit Sperre: blockiert gesetzt (a 1, b 3)', je('a', 1).blockiert?.quelle === 'plus.rtl.de' && je('b', 3).blockiert !== undefined)
pruefe('Treffer ohne Sperre: offen (a 3, b 1)', je('a', 3).blockiert === undefined && je('b', 1).blockiert === undefined && je('a', 3).grund === undefined)
pruefe('Ausnahme geht vor der Sperre (a 2): Ausnahme, nicht blockiert', je('a', 2).grund === 'zu-recht' && je('a', 2).blockiert === undefined)
pruefe('Sperre gilt nur für ihre Art (b 1 trotz Sperre auf a 1)', je('b', 1).blockiert === undefined)
pruefe('ohne Handliste im Kontext: nichts blockiert', zaehleMaengel(titel, kontext(undefined), [regel('a')]).every((x) => !x.blockiert))

/* Register: offen → blockiert → behoben, je zwei Glieder. */
const ARTEN_INFO: ArtInfo[] = [{ art: 'a', wirkung: 3, wer: 'daniel' }]
const T = (t: number, blockiert?: Sperre) => ({ t, art: 'a', wirkung: 3, wer: 'daniel' as const, ...(blockiert ? { blockiert } : {}) })
const DA = new Set([1, 2, 3, 4])
const fort = (alt: Register | null, tr: ReturnType<typeof T>[], heute: string, ids: ReadonlySet<number> = DA) => schreibeFort(alt, tr, ARTEN_INFO, heute, ids)
const zeile = (r: Register, t: number) => r.zeilen.find((z) => z.t === t)!

const erst = fort(null, [T(1), T(2, S), T(3, S)], '2026-12-01')
pruefe('blockiert: Zeile mit Status, Host, Grund, Beleg (2, 3)', zeile(erst, 2).status === 'blockiert' && zeile(erst, 2).quelle === S.quelle && zeile(erst, 2).grund === S.grund && zeile(erst, 3).beleg === S.beleg, zeile(erst, 2))
pruefe('Zähler: blockiert getrennt von offen (1 offen, 2 blockiert), keine Ausnahme, nicht behoben', erst.zaehler.a!.offen === 1 && erst.zaehler.a!.blockiert === 2 && erst.zaehler.a!.ausnahme === 0 && erst.zaehler.a!.behoben === 0, erst.zaehler)
pruefe('offene Zeile trägt keine Sperrfelder', zeile(erst, 1).status === 'offen' && zeile(erst, 1).quelle === undefined)

const stumpf = fort(erst, [T(1), T(2, S), T(3, S)], '2026-12-05')
pruefe('blockiert bleibt blockiert: `seit` bleibt, kein Ereignis, weder behoben noch neu', zeile(stumpf, 2).status === 'blockiert' && zeile(stumpf, 2).seit === '2026-12-01' && !zeile(stumpf, 2).ereignis && stumpf.zaehler.a!.behoben === 0 && stumpf.zaehler.a!.neu === 0, stumpf)

const umgestuft = fort(erst, [T(1, S), T(2), T(3, S)], '2026-12-06')
pruefe('offen → blockiert (1): `seit` bleibt, weder neu noch Rückfall', zeile(umgestuft, 1).status === 'blockiert' && zeile(umgestuft, 1).seit === '2026-12-01' && !zeile(umgestuft, 1).ereignis && umgestuft.zaehler.a!.rueckfall === 0, zeile(umgestuft, 1))
pruefe('blockiert → offen, Eintrag gestrichen (2): `seit` bleibt, Sperrfelder weg, nicht behoben', zeile(umgestuft, 2).status === 'offen' && zeile(umgestuft, 2).seit === '2026-12-01' && zeile(umgestuft, 2).grund === undefined && umgestuft.zaehler.a!.behoben === 0, zeile(umgestuft, 2))

const behoben = fort(erst, [T(1), T(3, S)], '2026-12-07')
pruefe('blockiert → behoben, wenn der Mangel verschwindet (2): Status behoben, `bis`, Sperrfelder weg, gezählt', zeile(behoben, 2).status === 'behoben' && zeile(behoben, 2).bis === '2026-12-07' && zeile(behoben, 2).quelle === undefined && behoben.zaehler.a!.behoben === 1, zeile(behoben, 2))
const verschwunden = fort(erst, [T(1), T(2, S)], '2026-12-07', new Set([1, 2, 4]))
pruefe('blockiert, Titel fehlt im Bestand (3): abwesend ohne Sperrfelder, nicht behoben', zeile(verschwunden, 3).status === 'abwesend' && zeile(verschwunden, 3).quelle === undefined && verschwunden.zaehler.a!.behoben === 0, zeile(verschwunden, 3))
const neuBlock = fort(erst, [T(1), T(2, S), T(3, S), T(4, S)], '2026-12-08')
pruefe('neu und gleich blockiert (4): ereignis neu, in blockiert gezählt, nicht in offen', zeile(neuBlock, 4).ereignis === 'neu' && neuBlock.zaehler.a!.neu === 1 && neuBlock.zaehler.a!.blockiert === 3 && neuBlock.zaehler.a!.offen === 1, neuBlock.zaehler)
const rueck = fort(behoben, [T(1), T(2, S), T(3, S)], '2026-12-09')
pruefe('behoben und wieder blockiert (2): Rückfall, `seit` neu', zeile(rueck, 2).status === 'blockiert' && zeile(rueck, 2).ereignis === 'rueckfall' && zeile(rueck, 2).seit === '2026-12-09', zeile(rueck, 2))
pruefe('Serialisierung gibt blockierte Zeilen und Zähler unverändert zurück', JSON.stringify(JSON.parse(serialisiere(erst))) === JSON.stringify(erst))
pruefe('älteres Register ohne Zähler `blockiert` (Vorfassung): lesbar, Zähler beginnt bei 0', fort({ stand: '2026-11-01', zaehler: { a: { wirkung: 3, wer: 'daniel', offen: 1, neu: 0, behoben: 0, rueckfall: 0, ausnahme: 0 } }, zeilen: [{ t: 1, art: 'a', wirkung: 3, wer: 'daniel', status: 'offen', seit: '2026-11-01' }] }, [T(1, S)], '2026-12-01').zaehler.a!.blockiert === 1)

/*
 * Verlauf und Stillstandwache (Prüfer-Auflage PR 7433, Befund 2): Eine Sperre behebt nichts, die Umbuchung offen → blockiert darf die Zahl im Verlauf nicht senken
 * und die Wache für Hand-Arten nicht verstummen lassen. Leser von `offeneJeArt`: `check-qualitaet.ts` (Tageszeile) und `gruppeMessen` in `maengel-stillstand.ts`.
 */
const HAND: ArtInfo[] = [{ art: 'a', wirkung: 3, wer: 'hand:test' }]
const handFort = (alt: Register | null, tr: ReturnType<typeof T>[], heute: string) => schreibeFort(alt, tr, HAND, heute, DA)
const vorSperre = handFort(null, [T(1), T(2), T(3)], '2026-12-01')
const nachSperre = handFort(vorSperre, [T(1, S), T(2, S), T(3, S)], '2026-12-08')
const nachBehoben = handFort(vorSperre, [], '2026-12-08')
const tag = (gemessenAm: string, maengel: Record<string, number>) => ({ gemessenAm, titel: 4, maengel })
pruefe('Verlauf: Umbuchung offen → blockiert ändert die Zahl je Art nicht (3 → 3)', offeneJeArt(vorSperre).a === 3 && offeneJeArt(nachSperre).a === 3 && nachSperre.zaehler.a!.offen === 0, [offeneJeArt(vorSperre), offeneJeArt(nachSperre)])
pruefe('Verlauf: Zähler ohne Feld `blockiert` (Vorfassung) zählt nur offen', offeneJeArt({ stand: 'x', zeilen: [], zaehler: { a: { wirkung: 1, wer: 'daniel', offen: 2, neu: 0, behoben: 0, rueckfall: 0, ausnahme: 0 } } }).a === 2)
const stand = stillstandMessenHand([tag('2026-12-01', offeneJeArt(vorSperre))], tag('2026-12-08', offeneJeArt(nachSperre)), nachSperre)
pruefe('Stillstandwache: Umbuchung offen → blockiert zählt nicht als Abbau, die Hand-Art steht weiter', stand?.stehen.join() === 'a 3→3 (hand:test)', stand)
pruefe('Stillstandwache (Gegenprobe): wirklich behobene Mängel bauen ab, keine Meldung', stillstandMessenHand([tag('2026-12-01', offeneJeArt(vorSperre))], tag('2026-12-08', { a: 1 }), nachBehoben) === undefined)

/* Die echte Handliste: gültig, nur bekannte Arten, und jeder Eintrag trifft die Art (Kennung ist eine Zahl). */
const echt = ladeSperrliste(readJson<unknown>(QUELLE_GESPERRT_DATEI, null), new Set(REGELN.map((r) => r.art)))
pruefe(`${QUELLE_GESPERRT_DATEI}: keine Fehler`, echt.fehler.length === 0, echt.fehler)
pruefe(`${QUELLE_GESPERRT_DATEI}: mindestens ein Eintrag`, Object.values(echt.liste).some((je) => Object.keys(je).length > 0))

if (verletzt) {
  console.error(`${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('check-maengel-gesperrt: ok')
