/** Gegenproben zu D-25 (`lib/invarianten-kanal.ts`): Hell Mode, ein Kanal-Titel, dessen Prime-Seite Amazons Sprachangabe trägt. */
import type { StreamLink, Title } from '../shared/types.ts'
import { primeGti, type GtiBelegt } from './lib/prime-gleiche-gti.ts'
import { adressKern, type DubCheck } from './lib/dub-confirmed.ts'
import { kanalTitelOhneBeleg, kanalWegEntfernt } from './lib/invarianten-kanal.ts'
import { kanalAdressenOhneAussage, kanalAdressenOhneBeleg, kanalAdressenOhneUrteil, kanalJaAdressKerne, kanalOhneAussage, offeneKanalNachmessungen, ohneKanalSprache, belegOhneGenaueAdresse, rohDeutsch } from './lib/kanal-titel.ts'
import { ersetztSucheUndMeldetWeg } from './lib/weg-aus-beleg.ts'

type Pruefe = (name: string, ok: boolean, gefunden?: unknown) => void

export function kanalProben(pruefe: Pruefe): void {
  const hellUrl = 'https://www.amazon.de/gp/video/detail/B0FTW7GP47'
  const hellBeleg = { anilistId: 185262, platform: 'primevideo', url: hellUrl, dub: true, checkedAt: '2026-08-30', note: 'Abos: animedigitalde, aniversede — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg' } as DubCheck
  const hellKanal = kanalAdressenOhneBeleg([ohneKanalSprache(hellBeleg)])
  const hell = (dub?: boolean, extra: Record<string, unknown> = {}) =>
    [{ id: 185262, titleRomaji: 'Hell Mode', streams: [{ platform: 'primevideo', url: hellUrl.replace('/gp/video/detail/', '/dp/'), dub }], ...extra } as unknown as Title]
  /* Selbst gelesen und kein Deutsch: Das Urteil je Titel und Anbieter darf hier kein Ja setzen (Yu-Gi-Oh! 5D’s, Crunchyroll-Kanal). */
  const gelesen = (extra: Partial<DubCheck>) => ({ anilistId: 3972, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0AAAAAAAA', checkedAt: '2026-09-19', ...extra }) as DubCheck
  const ohneUrteil = (extra: Partial<DubCheck>) => [...kanalAdressenOhneUrteil([gelesen(extra)])].join()
  pruefe('Urteil gesperrt: Kanal-Messung „nein“', ohneUrteil({ kanalMessung: 'nein' }) === '3972|amazon:b0aaaaaaaa')
  pruefe('Urteil frei: Messung „ja“, keine Messung, belegtes Ja, ohne Adresse', !ohneUrteil({ kanalMessung: 'ja' }) && !ohneUrteil({}) && !ohneUrteil({ kanalMessung: 'nein', dub: true }) && !ohneUrteil({ kanalMessung: 'nein', url: undefined }))
  pruefe('Urteil gesperrt: Kanal-Seiten ohne Beleg wie bisher', [...kanalAdressenOhneUrteil([ohneKanalSprache(hellBeleg)])].join() === [...hellKanal].join())
  const keine = () => false
  pruefe('D-25: Kanal-Titel verliert Amazons Sprachangabe beim Lesen', ohneKanalSprache(hellBeleg).dub === undefined && hellKanal.size === 1)
  pruefe('D-25: Kanal-Titel mit zweiter Quelle behält das Ja', ohneKanalSprache({ ...hellBeleg, zweiteQuelle: 'JustWatch: audio de' }).dub === true)
  pruefe('D-25: ohne Kanal-Warnung bleibt das Ja', ohneKanalSprache({ ...hellBeleg, note: 'Abos: Prime' }).dub === true)
  pruefe('D-25: Prime-Verweis ✓ Deutsch auf einer Kanal-Adresse wird gemeldet', kanalTitelOhneBeleg(hell(true), hellKanal, keine).length === 1)
  pruefe('D-25: Verweis ohne Urteil geht durch', kanalTitelOhneBeleg(hell(undefined), hellKanal, keine).length === 0)
  pruefe('D-25: fremde Adresse geht durch', kanalTitelOhneBeleg(hell(true), new Set(['185262|amazon:b0xxxxxxxx']), keine).length === 0)
  pruefe('D-25: dieselbe Seite bei einem anderen Titel geht durch', kanalTitelOhneBeleg(hell(true), new Set(['999|amazon:b0ftw7gp47']), keine).length === 0)
  pruefe('D-25: eine andere Quelle des Titels (Termin, aniSearch) geht durch', kanalTitelOhneBeleg(hell(true), hellKanal, () => true).length === 0)
  pruefe('D-25: eine deutsche Erstausgabe geht durch', kanalTitelOhneBeleg(hell(true, { deErstausgabe: { von: '2026-01-10' } }), hellKanal, keine).length === 0)
  const deutsch = [{ sprachen: ['Deutsch', 'Japanisch'] }]
  const lader = [ohneKanalSprache(hellBeleg)]
  pruefe('D-25: gemeldete Folgen auf einer Kanal-Seite belegen kein Deutsch', rohDeutsch(deutsch, 185262, { url: hellUrl }, lader) === false)
  pruefe('D-25: gemeldete Folgen auf einer anderen Seite belegen Deutsch', rohDeutsch(deutsch, 185262, { url: 'https://www.amazon.de/gp/video/detail/B0AAAAAAAA' }, lader) === true)
  pruefe('D-25: gemeldete Folgen ohne Deutsch belegen nichts', rohDeutsch([{ sprachen: ['Japanisch'] }], 185262, null, []) === undefined)
  /* Prime schreibt „Deutsch“, Netflix „de|Deutsch“, Disney+ „de“ (shared/sprachen-ton.ts). */
  for (const form of ['Deutsch', 'de|Deutsch', 'de']) {
    pruefe(`D-25: Sprachform „${form}“ belegt Deutsch`, rohDeutsch([{ sprachen: [form] }], 185262, null, []) === true)
  }
  pruefe('D-25: Netflix „ja|Japanisch“ belegt nichts', rohDeutsch([{ sprachen: ['ja|Japanisch'] }], 185262, null, []) === undefined)
  const andere = 'https://www.amazon.de/gp/video/detail/B0AAAAAAAA'
  const fremdesNein = { anilistId: 185262, platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0CFL5Y7XN', dub: false, checkedAt: '2026-09-01' } as DubCheck
  pruefe('belegFuer: ein Nein zu einer anderen Adresse gilt für die Kanal-Zeile nicht', belegOhneGenaueAdresse([fremdesNein], 1, lader, 185262, hellUrl) === undefined)
  pruefe('belegFuer: ohne Kanal-Zeile bleibt der Rückfall bei einem Weg', belegOhneGenaueAdresse([fremdesNein], 1, lader, 185262, andere) === fremdesNein)
  pruefe('belegFuer: ab zwei Wegen gibt der Rückfall nichts', belegOhneGenaueAdresse([fremdesNein], 2, lader, 185262, andere) === undefined)
  suchadresseProben(pruefe, lader)
  regionsperreProben(pruefe, lader)
  const stumm = kanalAdressenOhneAussage([ohneKanalSprache(hellBeleg)])
  const entfernt = (url: string, plattform = 'primevideo') => [{ titleId: 185262, plattform, url, grund: 'belegtes Nein' }]
  pruefe('D-26: Kanal-Weg ohne eigene Aussage in verweise-entfernt wird gemeldet', kanalWegEntfernt(entfernt(hellUrl), stumm).length === 1)
  pruefe('D-26: andere Adresse des Titels geht durch', kanalWegEntfernt(entfernt('https://www.amazon.de/gp/video/detail/B0AAAAAAAA'), stumm).length === 0)
  pruefe('D-26: anderer Anbieter geht durch', kanalWegEntfernt(entfernt(hellUrl, 'netflix'), stumm).length === 0)
  pruefe('D-26: Kanal-Zeile mit eigenem Nein ist nicht stumm', kanalAdressenOhneAussage([{ ...ohneKanalSprache(hellBeleg), dub: false }]).size === 0)
  neinInAndererZeile(pruefe, ohneKanalSprache(hellBeleg))
  nachmessungProben(pruefe)
}

/** D-26: Das Nein zur selben Adresse steht in einer eigenen Zeile neben der stummen (There’s No Freaking Way, 28.12.2026). */
function neinInAndererZeile(pruefe: Pruefe, vorlage: DubCheck): void {
  const stumm = { ...vorlage, checkedAt: '2026-10-13' }
  const nein = (felder: Partial<DubCheck>): DubCheck =>
    ({ anilistId: stumm.anilistId, platform: 'primevideo', url: stumm.url, dub: false, checkedAt: '2026-12-28', ...felder }) as DubCheck
  const zahl = (...zeilen: DubCheck[]): number => kanalAdressenOhneAussage([stumm, ...zeilen]).size
  pruefe('D-26: jüngeres Nein zur selben Adresse ist eine Aussage', zahl(nein({})) === 0)
  pruefe('D-26: Nein vom selben Tag ist eine Aussage', zahl(nein({ checkedAt: '2026-10-13' })) === 0)
  pruefe('D-26: „nicht verfügbar“ zur selben Adresse ist eine Aussage', zahl(nein({ dub: undefined, available: false })) === 0)
  pruefe('D-26: älteres Nein zählt nicht', zahl(nein({ checkedAt: '2026-10-12' })) === 1)
  pruefe('D-26: das jüngste Nein zählt, egal in welcher Reihenfolge', zahl(nein({}), nein({ checkedAt: '2026-10-12' })) === 0)
  pruefe('D-26: Ja in anderer Zeile zählt nicht als Nein', zahl(nein({ dub: true })) === 1)
  pruefe('D-26: Nein zu anderer Adresse zählt nicht', zahl(nein({ url: 'https://www.amazon.de/gp/video/detail/B0AAAAAAAA' })) === 1)
  pruefe('D-26: Nein zu anderem Titel zählt nicht', zahl(nein({ anilistId: 1 })) === 1)
}

/** Kanal-Nachmessung (12.10.2026): Auf einer Adresse mit altem Kanal-Ja wird auch ein Nein geschrieben; sonst bleibt es beim Auslassen. */
function nachmessungProben(pruefe: Pruefe): void {
  const url = 'https://www.amazon.de/gp/video/detail/B0FTW7GP47'
  const note = 'Abos: animedigitalde — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg'
  const altesJa = { anilistId: 185262, platform: 'primevideo', url, dub: true, checkedAt: '2026-08-30', note } as DubCheck
  const kerne = kanalJaAdressKerne([ohneKanalSprache(altesJa)])
  const meldung = [{ befund: 'nicht dub', notiz: note }]
  pruefe('Nachmessung: die Adresse eines Kanal-Ja ist vermerkt', kerne.has(adressKern(url)))
  pruefe('Nachmessung: ein Ja mit zweiter Quelle ist kein Kanal-Ja', kanalJaAdressKerne([ohneKanalSprache({ ...altesJa, zweiteQuelle: 'JustWatch' })]).size === 0)
  pruefe('Nachmessung: Kanal-Nein auf bekannter Adresse ohne altes Ja wird ausgelassen', kanalOhneAussage(false, meldung, undefined, true, 0))
  pruefe('Nachmessung: Kanal-Nein mit Folgenbefund wird nicht ausgelassen', !kanalOhneAussage(false, meldung, undefined, true, 2))
  pruefe('Nachmessung: Kanal-Ja wird nie ausgelassen', !kanalOhneAussage(false, [{ befund: 'dub', notiz: note }], undefined, true, 0))
  /* 06.12.2026, Railgun S: Kanal-Ja mit `zweiteQuelle` plus offene Nachmessung (`kanal: true`): das Nein wird geschrieben, nicht ausgelassen. */
  const mitQuelle = { ...altesJa, zweiteQuelle: 'JustWatch' } as DubCheck
  const wiedervorlage = [{ anilistId: 185262, platform: 'primevideo', seit: '2026-10-13', kanal: true }]
  const offen = offeneKanalNachmessungen(wiedervorlage, [mitQuelle])
  const mitNachmessung = kanalJaAdressKerne([ohneKanalSprache(mitQuelle)], offen)
  pruefe('Nachmessung: offene Wiedervorlage mit kanal: true zählt die Adresse trotz zweiter Quelle', mitNachmessung.has(adressKern(url)))
  pruefe('Nachmessung: das Kanal-Nein dort wird geschrieben, nicht ausgelassen', !kanalOhneAussage(false, meldung, undefined, !mitNachmessung.has(adressKern(url)), 0))
  pruefe('Nachmessung: ohne kanal: true bleibt die zweite Quelle maßgeblich', !offeneKanalNachmessungen([{ ...wiedervorlage[0]!, kanal: false }], [mitQuelle]).has('185262|primevideo'))
  pruefe('Nachmessung: eine geschlossene Wiedervorlage (Beleg ab seit) zählt nicht mehr', offeneKanalNachmessungen(wiedervorlage, [{ ...mitQuelle, checkedAt: '2026-12-05' } as DubCheck]).size === 0)
  const abgeloest = [{ ...ohneKanalSprache(altesJa), dub: false, kanalMessung: 'nein', checkedAt: '2026-10-13' } as DubCheck]
  pruefe('Nachmessung: ein Nein löst das Ja ab, die Adresse zählt nicht mehr als Kanal-Ja', kanalJaAdressKerne(abgeloest).size === 0)
}

/** Die Fälle vom 12.10.2026 (die ersten beiden, dann 16 mit Amazon-Suche aus AniList): Der Prime-Weg bleibt mit „🇩🇪 ?“ stehen, ein Nein zu einer anderen Adresse nimmt ihn nicht mit. */
export const KANAL_FAELLE: [number, string][] = [
  [129188, 'B0D98PQ1FW'],
  [21450, 'B0GXK7RJFW'],
  [4155, 'B0DQM5BCFD'],
  [18153, 'B0DNRB35F3'],
  [20613, 'B0CVZYJVGK'],
  [20629, 'B0H4R4DFWJ'],
  [21256, 'B0CGXXZXLS'],
  [21855, 'B0DNGCWNTR'],
  [100010, '0L9N0LDY9E1X7N2OPZNAUBQLWP'],
  [103871, '0JGAZGWGB8P5U7ATA79IKTYIF8'],
  [107961, 'B0B6VQDB6D'],
  [126791, '0FJOQHOAFIXXM8S33J6VVL4AHQ'],
  [140439, 'B0CJRZY5ND'],
  [178680, 'B0DZCJFGCL'],
  [101316, 'B0CNPLLDZF'],
  [1559, 'B0CBNSDCWH'],
  [21676, 'B0FVF14Z73'],
  [21851, 'B0CJPZFQ9H'],
]

/** Ein Prime-Weg trägt die Amazon-Seite in `url` oder, nach der gti-Umstellung (17.09.2026), in `seite` (`StreamLink.seite`). */
export function kanalWegeVorhanden(titles: Map<number, Title>, faelle: [number, string][] = KANAL_FAELLE, belegt: GtiBelegt = {}): string[] {
  /* 28.12.2026, 21851: Eine zweite Seite mit derselben gti (B0CJQ258K4) ersetzt den Fall-Weg beim Zusammenführen; dieselbe Ausgabe gilt als vorhanden. */
  const gtiDes = (asin: string) => belegt[`amazon:${asin.toLowerCase()}`]
  return faelle
    .filter(([id, asin]) => !titles.get(id)?.streams?.some((s) => s.platform === 'primevideo' && (s.url.includes(asin) || s.seite?.includes(asin) || (gtiDes(asin) !== undefined && primeGti(s, belegt) === gtiDes(asin)))))
    .map(([id, asin]) => `Titel ${id}: der Prime-Weg ${asin} (Kanal) fehlt im Bestand`)
}

/** Kanal-Titel nach PR 863: Eine Amazon-Suche bekommt die Adresse des Belegs (One Piece Film: Strong World, 4155). */
export function kanalWegProben(pruefe: Pruefe): void {
  const strongWorld = { anilistId: 4155, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0DQM5BCFD', checkedAt: '2026-08-31', kanalOhneBeleg: true } as DubCheck
  const suche = 'https://www.amazon.de/s?k=One%20Piece%20Film%3A%20Strong%20World&i=instant-video'
  const wege = [{ platform: 'primevideo', url: suche }, { platform: 'adn', url: 'https://animationdigitalnetwork.com/de/video/948', dub: true }] as StreamLink[]
  pruefe('Amazon-Suche: der einzige Prime-Weg bekommt die Adresse des Belegs ohne Urteil', ersetztSucheUndMeldetWeg(wege, strongWorld) && wege[0]!.url === strongWorld.url && wege[0]!.dub === undefined, wege)
  const echt = [{ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0AAAAAAAA' }] as StreamLink[]
  pruefe('Amazon-Suche: ein echter Prime-Weg bleibt', ersetztSucheUndMeldetWeg(echt, strongWorld) && echt[0]!.url.endsWith('B0AAAAAAAA'))
  pruefe('Amazon-Suche: ohne Prime-Weg legt der Aufruf nichts an', !ersetztSucheUndMeldetWeg([{ platform: 'adn', url: 'x' }] as StreamLink[], strongWorld))
  kanalWegeVorhandenProben(pruefe)
}

/** Kanal-Fehler vom 05.12.2026 (4155, 100010): Nach der gti-Umstellung trägt `seite` die ASIN; der Weg ist da und darf nicht als fehlend gelten. */
function kanalWegeVorhandenProben(pruefe: Pruefe): void {
  const gti = (n: string) => `https://watch.amazon.de/detail?gti=amzn1.dv.gti.${n}`
  const prime = (url: string, seite?: string) => ({ platform: 'primevideo', url, ...(seite ? { seite } : {}) }) as StreamLink
  const titel = (id: number, ...streams: StreamLink[]) => [id, { id, streams } as unknown as Title] as const
  const faelle: [number, string][] = [[1, 'B0AAAAAAAA'], [2, 'B0BBBBBBBB'], [3, 'B0CCCCCCCC'], [4, 'B0DDDDDDDD'], [5, 'B0EEEEEEEE'], [6, 'B0FFFFFFFF'], [7, 'B0GGGGGGGG']]
  const bestand = new Map([
    titel(1, prime('https://www.amazon.de/dp/B0AAAAAAAA')),
    titel(2, prime('https://www.amazon.de/gp/video/detail/B0BBBBBBBB')),
    titel(3, prime(gti('aaa'), 'https://www.amazon.de/gp/video/detail/B0CCCCCCCC')),
    titel(4, { platform: 'adn', url: 'https://animationdigitalnetwork.com/de/video/948' } as StreamLink, prime(gti('bbb'), 'https://www.amazon.de/dp/B0DDDDDDDD')),
    titel(5, prime(gti('ccc'), 'https://www.amazon.de/dp/B0XXXXXXXX')),
    titel(6, { platform: 'netflix', url: 'https://www.netflix.com/title/B0FFFFFFFF' } as StreamLink),
  ])
  const fehlt = kanalWegeVorhanden(bestand, faelle).map((m) => Number(m.match(/^Titel (\d+):/)![1]))
  pruefe('Kanal-Weg: Adresse in url (zwei Titel) gilt als vorhanden', !fehlt.includes(1) && !fehlt.includes(2), fehlt)
  pruefe('Kanal-Weg: Adresse in seite hinter gti-url (zwei Titel) gilt als vorhanden', !fehlt.includes(3) && !fehlt.includes(4), fehlt)
  pruefe('Kanal-Weg: anderer Prime-Weg, fremde Plattform und fehlender Titel werden gemeldet', fehlt.join() === '5,6,7', fehlt)
  /* 21851: die Schwesterseite mit derselben gti trägt den Fall; eine andere gti nicht. */
  const belegt = { 'amazon:b0aaaaaaaa': 'amzn1.dv.gti.x', 'amazon:b0zzzzzzzz': 'amzn1.dv.gti.x', 'amazon:b0yyyyyyyy': 'amzn1.dv.gti.y' }
  const schwester = new Map([titel(1, prime('https://www.amazon.de/dp/B0ZZZZZZZZ'))])
  pruefe('Kanal-Weg: Schwesterseite mit derselben gti gilt als vorhanden', kanalWegeVorhanden(schwester, [[1, 'B0AAAAAAAA']], belegt).length === 0)
  pruefe('Kanal-Weg: Seite mit anderer gti gilt nicht als vorhanden', kanalWegeVorhanden(new Map([titel(1, prime('https://www.amazon.de/dp/B0YYYYYYYY'))]), [[1, 'B0AAAAAAAA']], belegt).length === 1)
}

/** Ragna Crimson (12.11.2026): Das Nein zu einer genannten Seite entfernt eine Amazon-Suchadresse nicht; ein Ja oder ein Nein ohne Adresse gilt weiter. */
function suchadresseProben(pruefe: Pruefe, lader: DubCheck[]): void {
  const suche = 'https://www.amazon.de/s?k=Ragna%20Crimson&i=instant-video'
  const beleg = (extra: Partial<DubCheck>) => ({ anilistId: 146493, platform: 'primevideo', checkedAt: '2026-11-12', ...extra }) as DubCheck
  const nein = beleg({ url: 'https://www.amazon.de/dp/B0F1XK58VQ', available: false })
  const keinDeutsch = beleg({ url: 'https://www.amazon.de/dp/B0F1XK58VR', dub: false })
  const ja = beleg({ url: 'https://www.amazon.de/gp/video/detail/B0D75XMMB1', dub: true, checkedAt: '2026-09-28' })
  const plattformNein = beleg({ available: false })
  pruefe('Suchadresse: ein Nein (nicht verfügbar) zu einer genannten Seite gilt nicht für sie', belegOhneGenaueAdresse([nein], 1, lader, 146493, suche) === undefined)
  pruefe('Suchadresse: ein Nein (kein Deutsch) zu einer genannten Seite gilt nicht für sie', belegOhneGenaueAdresse([keinDeutsch], 1, lader, 146493, suche) === undefined)
  pruefe('Suchadresse: hinter dem Nein zählt das jüngste Ja als Korrektur', belegOhneGenaueAdresse([nein, ja], 1, lader, 146493, suche) === ja)
  pruefe('Suchadresse: ein Nein ohne Adresse gilt für die Plattform', belegOhneGenaueAdresse([plattformNein], 1, lader, 146493, suche) === plattformNein)
}

/** Fairy Tail (01.01.2027): „Diese Seite ist hier gesperrt“ entfernt den Weg an einer anderen Seite nicht; jedes andere Nein gilt beim einzigen Weg weiter. */
function regionsperreProben(pruefe: Pruefe, lader: DubCheck[]): void {
  const weg = 'https://www.amazon.de/gp/video/detail/B0CHQFTP1B'
  const beleg = (extra: Partial<DubCheck>) => ({ anilistId: 6702, platform: 'primevideo', checkedAt: '2026-12-28', ...extra }) as DubCheck
  const GESPERRT = 'Amazon-Seite B0BZZQ2HGZ: alle 24 Folgen geprüft, 24 in der Region gesperrt, regionsperre=laut Seite nicht mehr im Abo'
  const sperre = beleg({ url: 'https://www.amazon.de/gp/video/detail/B0BZZQ2HGZ', dub: false, note: GESPERRT })
  const sperreWeg = beleg({ url: 'https://www.amazon.de/gp/video/detail/B0BZZQ2HGZ', available: false, note: GESPERRT })
  const keinTon = beleg({ url: 'https://www.amazon.de/gp/video/detail/B0BZZQ2HGY', dub: false, checkedAt: '2026-09-01' })
  const jaMitSperre = beleg({ url: 'https://www.amazon.de/gp/video/detail/B0BZZQ2HGX', dub: true, note: GESPERRT })
  const ohneAdresse = beleg({ dub: false, note: GESPERRT })
  const selbeSeite = { ...sperre, auchUnter: 'B0CHQFTP1B' }
  const andereZweite = { ...sperre, auchUnter: 'B0CHQFTP1X' }
  const zweiQuellen = beleg({ url: 'https://www.amazon.de/dp/B0DPLRJNLG', dub: false, available: false, zweiteQuelle: 'JustWatch: Ton ja, Deutsch nur als Untertitel', note: GESPERRT })
  const gilt = (liste: DubCheck[]) => belegOhneGenaueAdresse(liste, 1, lader, 6702, weg)
  pruefe('Regionssperre einer anderen Seite gilt nicht für den einzigen Weg (kein Deutsch)', gilt([sperre]) === undefined)
  pruefe('Regionssperre einer anderen Seite gilt nicht für den einzigen Weg (nicht verfügbar)', gilt([sperreWeg]) === undefined)
  pruefe('Hinter der Regionssperre zählt der nächste Beleg', gilt([sperre, keinTon]) === keinTon)
  pruefe('Gemessenes „kein Deutsch“ gilt beim einzigen Weg weiter', gilt([keinTon, sperre]) === keinTon)
  pruefe('Ein Ja mit Vermerk zur Sperre bleibt eine Berichtigung', gilt([jaMitSperre]) === jaMitSperre)
  pruefe('Ist der Weg nur die zweite Adresse der gesperrten Seite, gilt die Sperre', gilt([selbeSeite]) === selbeSeite)
  pruefe('… eine andere zweite Adresse zählt nicht', gilt([andereZweite]) === undefined)
  pruefe('„Kein Deutsch“ aus zweiter Quelle gilt trotz Sperre weiter', gilt([zweiQuellen]) === zweiQuellen)
  pruefe('Ein Nein ohne Adresse gilt für den Anbieter, auch mit Vermerk', gilt([ohneAdresse]) === ohneAdresse)
}
