/**
 * Direkte Tests für zwölf Funktionen aus `pipeline/lib/deutsch-belegt.ts` und `pipeline/lib/meldungen.ts`, die bisher nur mittelbar über ihre Aufrufer liefen
 * (Ratsche `tools/shared-ungetestet.mjs`, Zustand `modulGetestet`):
 * `belegterWeg`, `handbelegFuer`, `quelleAusHandbeleg`, `hatHandbelegQuelle`, `netflixOriginalMitSynchro`, `istDeutschBelegt`, `istSprachNotiz`,
 * `quellenName`, `findeTitel`, `teilAusUeberschrift`, `cartoonPasstZumTermin`, `taktDerMeldung`.
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein Lesen von `public/data`: reine Funktionen auf handgebauten Fixtures.
 */
import type { Quelle, Release, StreamLink, Title } from '../shared/types.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { belegterWeg, handbelegFuer, hatHandbelegQuelle, HANDBELEG_SAGT, istDeutschBelegt, istSprachNotiz, netflixOriginalMitSynchro, quelleAusHandbeleg } from './lib/deutsch-belegt.ts'
import { cartoonPasstZumTermin, findeTitel, quellenName, SPRACH_NOTIZEN, taktDerMeldung } from './lib/meldungen.ts'
import { teilAusUeberschrift } from './lib/reihen-teil.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const termin = (r: Partial<Release>) => r as Release
const titel = (t: Partial<Title>) => t as Title
const weg = (w: Partial<StreamLink>) => w as StreamLink
const beleg = (b: Partial<DubCheck>) => ({ anilistId: 7, platform: 'netflix', dub: true, checkedAt: '2026-11-20', ...b }) as DubCheck

// ---- belegterWeg: gleicher Anbieter, dub === true, keine abgeleitete Spur, gleiche Adresse (Kennung) wie der Termin
const NFX1 = 'https://www.netflix.com/title/81000001'
const NFX2 = 'https://www.netflix.com/title/81000002'
const w1 = weg({ platform: 'netflix', dub: true, url: NFX1 })
const w2 = weg({ platform: 'netflix', dub: true, url: NFX2 })
const alle = titel({ streams: [weg({ platform: 'crunchyroll', dub: true, url: 'https://www.crunchyroll.com/series/X' }), w1, w2] })
pruefe('belegterWeg: ohne Adresse am Termin gewinnt der erste Weg des Anbieters', belegterWeg(termin({ platform: 'netflix' }), alle) === w1)
pruefe('belegterWeg: Adresse am Termin wählt den zweiten Weg', belegterWeg(termin({ platform: 'netflix', platformUrl: NFX2 }), alle) === w2)
pruefe('belegterWeg: Adresse am Termin wählt den ersten Weg', belegterWeg(termin({ platform: 'netflix', platformUrl: NFX1 }), alle) === w1)
pruefe('belegterWeg: Schreibweise (Anhang, Schrägstrich) zählt nicht', belegterWeg(termin({ platform: 'netflix', platformUrl: `${NFX2}/?ref=x#a` }), alle) === w2)
pruefe('belegterWeg: unbekannte Adresse am Termin trifft keinen Weg', belegterWeg(termin({ platform: 'netflix', platformUrl: 'https://www.netflix.com/title/81000009' }), alle) === undefined)
pruefe('belegterWeg: anderer Anbieter ohne Weg', belegterWeg(termin({ platform: 'disneyplus' }), alle) === undefined)
pruefe('belegterWeg: der Anbieter wählt den eigenen Weg (Crunchyroll)', belegterWeg(termin({ platform: 'crunchyroll' }), alle)?.platform === 'crunchyroll')
pruefe('belegterWeg: dub false ist kein Beleg', belegterWeg(termin({ platform: 'netflix' }), titel({ streams: [weg({ platform: 'netflix', dub: false, url: NFX1 })] })) === undefined)
pruefe('belegterWeg: dub unbekannt ist kein Beleg', belegterWeg(termin({ platform: 'netflix' }), titel({ streams: [weg({ platform: 'netflix', url: NFX1 })] })) === undefined)
pruefe('belegterWeg: abgeleitetes Deutsch ist kein Beleg', belegterWeg(termin({ platform: 'netflix' }), titel({ streams: [weg({ platform: 'netflix', dub: true, dubAbgeleitet: 'katalog' as never, url: NFX1 })] })) === undefined)
pruefe('belegterWeg: abgeleiteter Weg wird übersprungen, der belegte danach gewinnt', belegterWeg(termin({ platform: 'netflix' }), titel({ streams: [weg({ platform: 'netflix', dub: true, dubAbgeleitet: 'katalog' as never, url: NFX1 }), w2] })) === w2)
pruefe('belegterWeg: Titel ohne Wege', belegterWeg(termin({ platform: 'netflix' }), titel({ streams: [] })) === undefined)

// ---- handbelegFuer: Titel, Anbieter, dub true, nicht available false, kein Urteil „nein", irgendeine Adresse da, Adressen gleich
const R = termin({ titleId: 7, platform: 'netflix', platformUrl: NFX1 })
const hb = beleg({ url: NFX1 })
pruefe('handbelegFuer: gleicher Titel, Anbieter und Adresse trifft', handbelegFuer(R, [hb]) === hb)
pruefe('handbelegFuer: der passende unter mehreren (anderer Titel davor)', handbelegFuer(R, [beleg({ anilistId: 8, url: NFX1 }), hb]) === hb)
pruefe('handbelegFuer: anderer Titel trifft nicht', handbelegFuer(R, [beleg({ anilistId: 8, url: NFX1 })]) === undefined)
pruefe('handbelegFuer: anderer Anbieter trifft nicht', handbelegFuer(R, [beleg({ platform: 'disneyplus', url: NFX1 })]) === undefined)
pruefe('handbelegFuer: dub false trifft nicht', handbelegFuer(R, [beleg({ dub: false, url: NFX1 })]) === undefined)
pruefe('handbelegFuer: dub unbekannt trifft nicht', handbelegFuer(R, [beleg({ dub: undefined, url: NFX1 })]) === undefined)
pruefe('handbelegFuer: available false trifft nicht', handbelegFuer(R, [beleg({ available: false, url: NFX1 })]) === undefined)
pruefe('handbelegFuer: available true trifft', handbelegFuer(R, [beleg({ available: true, url: NFX1 })]) !== undefined)
pruefe('handbelegFuer: jüngstes Urteil „nein" trifft nicht', handbelegFuer(R, [beleg({ juengstesUrteil: 'nein', url: NFX1 })]) === undefined)
pruefe('handbelegFuer: jüngstes Urteil „ja" trifft', handbelegFuer(R, [beleg({ juengstesUrteil: 'ja', url: NFX1 })]) !== undefined)
pruefe('handbelegFuer: andere Adresse trifft nicht', handbelegFuer(R, [beleg({ url: NFX2 })]) === undefined)
pruefe('handbelegFuer: Schreibweise der Adresse zählt nicht', handbelegFuer(R, [beleg({ url: `${NFX1}/?x=1` })]) !== undefined)
pruefe('handbelegFuer: Beleg ohne Adresse genügt, wenn der Termin eine hat', handbelegFuer(R, [beleg({})]) !== undefined)
pruefe('handbelegFuer: Termin ohne Adresse genügt, wenn der Beleg eine hat', handbelegFuer(termin({ titleId: 7, platform: 'netflix' }), [hb]) === hb)
pruefe('handbelegFuer: Termin und Beleg ohne Adresse trifft nicht', handbelegFuer(termin({ titleId: 7, platform: 'netflix' }), [beleg({})]) === undefined)
pruefe('handbelegFuer: leere Adresse zählt als fehlend', handbelegFuer(termin({ titleId: 7, platform: 'netflix', platformUrl: '' }), [beleg({ url: '' })]) === undefined)
pruefe('handbelegFuer: leere Liste', handbelegFuer(R, []) === undefined)

// ---- quelleAusHandbeleg: Adresse des Belegs, sonst die des Termins, sonst leer; Name aus der Adresse, Tag der Messung
gleich('quelleAusHandbeleg: Adresse des Belegs gewinnt', quelleAusHandbeleg(R, beleg({ url: NFX2, checkedAt: '2026-11-20' })), {
  url: NFX2,
  name: 'netflix.com',
  gesehenAm: '2026-11-20',
  stand: 'aktuell',
  sagt: 'Deutscher Ton am Anbieter gemessen (2026-11-20)',
})
gleich('quelleAusHandbeleg: ohne Beleg-Adresse die des Termins', quelleAusHandbeleg(R, beleg({ checkedAt: '2026-10-02' })), {
  url: NFX1,
  name: 'netflix.com',
  gesehenAm: '2026-10-02',
  stand: 'aktuell',
  sagt: 'Deutscher Ton am Anbieter gemessen (2026-10-02)',
})
gleich('quelleAusHandbeleg: ohne beide Adressen leer, Name leer', quelleAusHandbeleg(termin({ platform: 'netflix' }), beleg({})), {
  url: '',
  name: '',
  gesehenAm: '2026-11-20',
  stand: 'aktuell',
  sagt: 'Deutscher Ton am Anbieter gemessen (2026-11-20)',
})
pruefe('quelleAusHandbeleg: Sagt beginnt mit HANDBELEG_SAGT', quelleAusHandbeleg(R, hb).sagt?.startsWith(HANDBELEG_SAGT) === true)
pruefe('quelleAusHandbeleg: HANDBELEG_SAGT ist der Wortlaut', HANDBELEG_SAGT === 'Deutscher Ton am Anbieter gemessen')

// ---- hatHandbelegQuelle: irgendeine Quelle, deren `sagt` mit HANDBELEG_SAGT BEGINNT
const quelle = (sagt?: string): Quelle => ({ url: 'https://beispiel.test/a', name: 'beispiel.test', gesehenAm: '2026-11-01', ...(sagt === undefined ? {} : { sagt }) })
pruefe('hatHandbelegQuelle: eine passende Quelle', hatHandbelegQuelle(termin({ quellen: [quelle('Deutscher Ton am Anbieter gemessen (2026-11-20)')] })))
pruefe('hatHandbelegQuelle: passende Quelle an zweiter Stelle', hatHandbelegQuelle(termin({ quellen: [quelle('Start am 5.12.'), quelle('Deutscher Ton am Anbieter gemessen (2026-11-20)')] })))
pruefe('hatHandbelegQuelle: Text nur mitten im Satz zählt nicht', !hatHandbelegQuelle(termin({ quellen: [quelle('Laut Seite: Deutscher Ton am Anbieter gemessen')] })))
pruefe('hatHandbelegQuelle: andere Aussage zählt nicht', !hatHandbelegQuelle(termin({ quellen: [quelle('Start am 5.12.'), quelle(undefined)] })))
pruefe('hatHandbelegQuelle: leere Quellenliste', !hatHandbelegQuelle(termin({ quellen: [] })))
pruefe('hatHandbelegQuelle: Termin ohne Quellen', !hatHandbelegQuelle(termin({})))

// ---- netflixOriginalMitSynchro: Netflix UND netflixOriginal === true UND Synchro-Marke am Titel
const mitSynchro = titel({ deErstausgabe: { synchro: true } as Title['deErstausgabe'] })
const ohneSynchro = titel({ deErstausgabe: { synchro: false } as Title['deErstausgabe'] })
pruefe('netflixOriginalMitSynchro: Netflix, Eigenproduktion, Synchro', netflixOriginalMitSynchro(termin({ platform: 'netflix', netflixOriginal: true }), mitSynchro))
pruefe('netflixOriginalMitSynchro: anderer Anbieter nicht', !netflixOriginalMitSynchro(termin({ platform: 'primevideo', netflixOriginal: true }), mitSynchro))
pruefe('netflixOriginalMitSynchro: keine Eigenproduktion nicht', !netflixOriginalMitSynchro(termin({ platform: 'netflix', netflixOriginal: false }), mitSynchro))
pruefe('netflixOriginalMitSynchro: Marke unbekannt nicht', !netflixOriginalMitSynchro(termin({ platform: 'netflix' }), mitSynchro))
pruefe('netflixOriginalMitSynchro: Synchro false nicht', !netflixOriginalMitSynchro(termin({ platform: 'netflix', netflixOriginal: true }), ohneSynchro))
pruefe('netflixOriginalMitSynchro: Titel ohne Erstausgabe nicht', !netflixOriginalMitSynchro(termin({ platform: 'netflix', netflixOriginal: true }), titel({})))
pruefe('netflixOriginalMitSynchro: Erstausgabe ohne Synchro-Feld nicht', !netflixOriginalMitSynchro(termin({ platform: 'netflix', netflixOriginal: true }), titel({ deErstausgabe: {} as Title['deErstausgabe'] })))

// ---- istDeutschBelegt: Titel da, keine Disc, und (belegter Weg ODER Netflix-Eigenproduktion mit Synchro)
const mitWeg = titel({ streams: [w1] })
const ohneWeg = titel({ streams: [] })
pruefe('istDeutschBelegt: belegter Weg an der Adresse', istDeutschBelegt(termin({ platform: 'netflix', platformUrl: NFX1, releaseType: 'weekly' }), mitWeg))
pruefe('istDeutschBelegt: belegter Weg, Termin ohne Typ', istDeutschBelegt(termin({ platform: 'netflix' }), mitWeg))
pruefe('istDeutschBelegt: Weg an anderer Adresse belegt nicht', !istDeutschBelegt(termin({ platform: 'netflix', platformUrl: NFX2 }), mitWeg))
pruefe('istDeutschBelegt: Weg eines anderen Anbieters belegt nicht', !istDeutschBelegt(termin({ platform: 'disneyplus' }), mitWeg))
pruefe('istDeutschBelegt: Titel unbekannt', !istDeutschBelegt(termin({ platform: 'netflix' }), undefined))
pruefe('istDeutschBelegt: Disc zählt nie, auch mit belegtem Weg', !istDeutschBelegt(termin({ platform: 'netflix', releaseType: 'disc' }), mitWeg))
pruefe('istDeutschBelegt: Disc zählt nie, auch als Netflix-Eigenproduktion mit Synchro', !istDeutschBelegt(termin({ platform: 'netflix', netflixOriginal: true, releaseType: 'disc' }), mitSynchro))
pruefe('istDeutschBelegt: Netflix-Eigenproduktion mit Synchro ohne Weg', istDeutschBelegt(termin({ platform: 'netflix', netflixOriginal: true, releaseType: 'batch' }), titel({ streams: [], deErstausgabe: { synchro: true } as Title['deErstausgabe'] })))
pruefe('istDeutschBelegt: Netflix-Eigenproduktion ohne Synchro ohne Weg', !istDeutschBelegt(termin({ platform: 'netflix', netflixOriginal: true }), titel({ streams: [], deErstausgabe: { synchro: false } as Title['deErstausgabe'] })))
pruefe('istDeutschBelegt: weder Weg noch Eigenproduktion', !istDeutschBelegt(termin({ platform: 'netflix' }), ohneWeg))

// ---- istSprachNotiz: der Hinweis ist wörtlich einer der beiden Texte aus SPRACH_NOTIZEN
const NOTIZ_UNKLAR = 'Termin laut Quelle – ob mit deutscher Synchro, sagt sie nicht.'
const NOTIZ_OFFEN = 'Termin laut Quelle – ob mit deutscher Synchro, ist dort noch offen.'
gleich('SPRACH_NOTIZEN: genau die zwei Texte', [...SPRACH_NOTIZEN].sort(), [NOTIZ_OFFEN, NOTIZ_UNKLAR].sort())
pruefe('istSprachNotiz: Notiz „unklar"', istSprachNotiz(termin({ hinweis: NOTIZ_UNKLAR })))
pruefe('istSprachNotiz: Notiz „offen"', istSprachNotiz(termin({ hinweis: NOTIZ_OFFEN })))
pruefe('istSprachNotiz: ohne Hinweis nicht', !istSprachNotiz(termin({})))
pruefe('istSprachNotiz: leerer Hinweis nicht', !istSprachNotiz(termin({ hinweis: '' })))
pruefe('istSprachNotiz: anderer Hinweis nicht', !istSprachNotiz(termin({ hinweis: 'Folge 1 mit deutschem Ton' })))
pruefe('istSprachNotiz: Notiz mit Zusatz zählt nicht (nur wörtlich)', !istSprachNotiz(termin({ hinweis: `${NOTIZ_UNKLAR} Mehr folgt.` })))
pruefe('istSprachNotiz: Notiz ohne Schlusspunkt zählt nicht', !istSprachNotiz(termin({ hinweis: NOTIZ_UNKLAR.slice(0, -1) })))

// ---- quellenName: Hostname ohne „www.", ADN-Gateway und Crunchyroll News mit eigenem Namen, Unlesbares bleibt wie es ist
gleich('quellenName: www fällt weg', quellenName('https://www.anime2you.de/news/x'), 'anime2you.de')
gleich('quellenName: Host ohne www bleibt', quellenName('https://crunchyroll.com/de/series/X'), 'crunchyroll.com')
gleich('quellenName: nur führendes www fällt weg', quellenName('https://shop.www.beispiel.test/a'), 'shop.www.beispiel.test')
gleich('quellenName: Port gehört nicht zum Namen', quellenName('https://beispiel.test:8080/a'), 'beispiel.test')
gleich('quellenName: ADN-Gateway heißt ADN API', quellenName('https://gw.api.animationdigitalnetwork.com/calendar'), 'ADN API')
gleich('quellenName: Crunchyroll News mit Sprachpfad', quellenName('https://www.crunchyroll.com/de/news/2026-12-01/x'), 'Crunchyroll News')
gleich('quellenName: Crunchyroll News mit Länderpfad', quellenName('https://www.crunchyroll.com/de-de/news/x'), 'Crunchyroll News')
gleich('quellenName: Crunchyroll News ohne Sprachpfad', quellenName('https://www.crunchyroll.com/news/x'), 'Crunchyroll News')
gleich('quellenName: Crunchyroll Newsletter ist keine News-Seite', quellenName('https://www.crunchyroll.com/de/newsletter'), 'crunchyroll.com')
gleich('quellenName: „news" tiefer im Pfad ist keine News-Seite', quellenName('https://www.crunchyroll.com/de/series/news/x'), 'crunchyroll.com')
gleich('quellenName: News-Pfad bei anderem Host bleibt Host', quellenName('https://www.anime2you.de/de/news/x'), 'anime2you.de')
gleich('quellenName: keine Adresse bleibt Text', quellenName('kein link'), 'kein link')
gleich('quellenName: leere Zeichenkette bleibt leer', quellenName(''), '')

// ---- findeTitel: Name in »Guillemets«; genauer Treffer, sonst Namensanfang (ab 4 Zeichen, ältester gewinnt); sonst nichts
const rezero = titel({ id: 1, jpYear: 2016, titleDe: 'Re:ZERO -Starting Life in Another World-', titleEn: 'Re:ZERO Season 1' })
const rezero2 = titel({ id: 2, jpYear: 2020, titleDe: 'Re:ZERO -Starting Life in Another World- Staffel 2' })
const rezeroSpaet = titel({ id: 3, jpYear: undefined, titleDe: 'Re:ZERO Special' })
const air = titel({ id: 4, jpYear: 2005, titleDe: 'Air', titleRomaji: 'Eaa' })
const fool = titel({ id: 5, jpYear: 2026, titleDe: 'Fool Night', titleEn: '', titleRomaji: 'Fuuru Naito' })
const bestand = [rezero2, rezeroSpaet, rezero, air, fool]
const gefunden = (artikel: string, liste = bestand) => {
  const t = findeTitel(artikel, liste)
  if (t && 'mehrdeutig' in t) return { mehrdeutig: t.mehrdeutig.map((x) => x.id) }
  return t ? { id: t.titel.id, genau: t.genau } : undefined
}
gleich('findeTitel: keine Guillemets', gefunden('Fool Night startet am 5. Dezember'), undefined)
gleich('findeTitel: leere Guillemets', gefunden('»« startet'), undefined)
gleich('findeTitel: genauer Name (deutscher Titel)', gefunden('Starttermin für »Fool Night« bekannt'), { id: 5, genau: true })
gleich('findeTitel: genauer Name (Romaji)', gefunden('Starttermin für »Fuuru Naito« bekannt'), { id: 5, genau: true })
gleich('findeTitel: genauer Name (englischer Titel)', gefunden('Neues zu »Re:ZERO Season 1«'), { id: 1, genau: true })
gleich('findeTitel: Schreibweise und Satzzeichen egal', gefunden('Neues zu »fool-night!«'), { id: 5, genau: true })
gleich('findeTitel: Namensanfang trifft nur ungenau', gefunden('Neue Folgen von »Fool Ni«'), { id: 5, genau: false })
gleich('findeTitel: Reihenname, ältester Kandidat gewinnt (nicht der erste der Liste)', gefunden('Zweite Staffel von »Re:ZERO«'), { id: 1, genau: false })
gleich('findeTitel: Titel ohne Jahr stehen hinten, auch wenn sie früher in der Liste stehen', gefunden('Neues zu »Re:ZERO«', [rezeroSpaet, rezero2]), { id: 2, genau: false })
gleich('findeTitel: bei gleichem Jahr gewinnt die kleinere Kennung', gefunden('»Doppelt Gemoppelt«', [titel({ id: 9, jpYear: 2021, titleDe: 'Doppelt Gemoppelt 2' }), titel({ id: 8, jpYear: 2021, titleDe: 'Doppelt Gemoppelt 3' })]), { id: 8, genau: false })
gleich('findeTitel: vier Zeichen genügen für den Namensanfang', gefunden('»Fool«'), { id: 5, genau: false })
gleich('findeTitel: drei Zeichen sind zu kurz für den Namensanfang', gefunden('»Foo«'), undefined)
gleich('findeTitel: „Air" trifft genau, aber „Ai" nicht', gefunden('»Ai«'), undefined)
gleich('findeTitel: kurzer genauer Name trifft trotzdem', gefunden('»Air«'), { id: 4, genau: true })
gleich('findeTitel: unbekannter Name', gefunden('Neues zu »Ganz Anderes Werk«'), undefined)
gleich('findeTitel: Name nur aus Satzzeichen wird übersprungen, der nächste zählt', gefunden('»!!!« und »Fool Night«'), { id: 5, genau: true })
gleich('findeTitel: erster Name ohne Treffer, zweiter trifft', gefunden('»Nichts Davon« und »Fool Night«'), { id: 5, genau: true })
gleich('findeTitel: der erste Name mit Treffer entscheidet, auch ungenau vor genau', gefunden('»Re:ZERO« und »Fool Night«'), { id: 1, genau: false })
gleich('findeTitel: leerer Titelname fällt weg (leerer englischer Name trifft nichts)', gefunden('»???«'), undefined)
gleich('findeTitel: Namensanfang, nicht Teilstück mittendrin', gefunden('»Night«'), undefined)
gleich('findeTitel: zu kurzer erster Name bricht nicht ab, der zweite zählt', gefunden('»Foo« und »Fool Night«'), { id: 5, genau: true })
gleich('findeTitel: Titelname ohne Buchstaben und Ziffern ist kein Schlüssel für einen leeren Namen', gefunden('»!!!«', [titel({ id: 30, titleDe: '???' })]), undefined)
gleich('findeTitel: leere Titelliste', gefunden('»Fool Night«', []), undefined)
gleich('findeTitel: bei doppeltem Namen ohne Merkmal gewinnt nicht der erste der Liste, sondern es ist mehrdeutig (Merkmale: check-findetitel-mehrdeutig.ts)', gefunden('»Gleicher Name«', [titel({ id: 20, titleDe: 'Gleicher Name' }), titel({ id: 10, titleDe: 'Gleicher Name' })]), { mehrdeutig: [20, 10] })

// ---- teilAusUeberschrift: Staffel oder Film, Nummer aus Ziffer (Vorrang) oder Ordinalwort
gleich('teilAusUeberschrift: ohne Staffel und Film', teilAusUeberschrift('Neuer Trailer zu »X« veröffentlicht'), undefined)
gleich('teilAusUeberschrift: Ordinalwort Staffel', teilAusUeberschrift('Zweite Staffel von »The Dangers in My Heart«'), { nummer: 2, art: 'staffel' })
gleich('teilAusUeberschrift: Ordinalwort in Box-Überschrift', teilAusUeberschrift('Design der Blu-ray-Box der vierten »Rent-A-Girlfriend«-Staffel'), { nummer: 4, art: 'staffel' })
gleich('teilAusUeberschrift: Ordinalwort Film', teilAusUeberschrift('Der zweite Film zu »X«'), { nummer: 2, art: 'film' })
gleich('teilAusUeberschrift: Ziffer vor Punkt', teilAusUeberschrift('»X« 3. Staffel startet'), { nummer: 3, art: 'staffel' })
gleich('teilAusUeberschrift: Ziffer nach „Staffel"', teilAusUeberschrift('»X« Staffel 12 startet'), { nummer: 12, art: 'staffel' })
gleich('teilAusUeberschrift: Ziffer vor „Season"', teilAusUeberschrift('»X« 2. Season ab Januar'), { nummer: 2, art: 'staffel' })
gleich('teilAusUeberschrift: „Season 2" ohne Punkt trägt keine Nummer', teilAusUeberschrift('»X« Season 2 ab Januar'), { art: 'staffel' })
gleich('teilAusUeberschrift: Ziffer schlägt Ordinalwort', teilAusUeberschrift('Zweite Staffel, jetzt Staffel 3'), { nummer: 3, art: 'staffel' })
gleich('teilAusUeberschrift: Staffel ohne Nummer', teilAusUeberschrift('Neue Staffel von »X«'), { art: 'staffel' })
gleich('teilAusUeberschrift: Kinostart ist ein Film', teilAusUeberschrift('Kinostart von »X« steht fest'), { art: 'film' })
gleich('teilAusUeberschrift: Movie ist ein Film', teilAusUeberschrift('»X« Movie ab Februar'), { art: 'film' })
gleich('teilAusUeberschrift: Bindestrich-Film ist ein Film', teilAusUeberschrift('Der »X«-Film im Kino'), { art: 'film' })
gleich('teilAusUeberschrift: Bindestrich-Filme (nur der Bindestrich-Zweig trifft) ist ein Film', teilAusUeberschrift('Die »X«-Filme im Kino'), { art: 'film' })
gleich('teilAusUeberschrift: Bindestrich-Filmbox ist kein Film', teilAusUeberschrift('Die »X«-Filmbox erscheint'), undefined)
gleich('teilAusUeberschrift: Film und Staffel zusammen zählen als Film', teilAusUeberschrift('Film zur dritten Staffel'), { nummer: 3, art: 'film' })
gleich('teilAusUeberschrift: Großschreibung egal', teilAusUeberschrift('DRITTE STAFFEL'), { nummer: 3, art: 'staffel' })
gleich('teilAusUeberschrift: Endung -n', teilAusUeberschrift('Start der fünften Staffel'), { nummer: 5, art: 'staffel' })
gleich('teilAusUeberschrift: Endung -r', teilAusUeberschrift('Mit der dritter Staffel'), { nummer: 3, art: 'staffel' })
gleich('teilAusUeberschrift: „erste" ist 1', teilAusUeberschrift('Die erste Staffel auf Disc'), { nummer: 1, art: 'staffel' })
gleich('teilAusUeberschrift: „ersten" ist 1', teilAusUeberschrift('In der ersten Staffel'), { nummer: 1, art: 'staffel' })
gleich('teilAusUeberschrift: „zehnten" ist 10', teilAusUeberschrift('In der zehnten Staffel'), { nummer: 10, art: 'staffel' })
gleich('teilAusUeberschrift: „Staffeln" im Plural ist keine Staffel', teilAusUeberschrift('Beide Staffeln'), undefined)
gleich('teilAusUeberschrift: Ziffer gewinnt auch die Art (Film zur 3. Staffel)', teilAusUeberschrift('Film zur 3. Staffel'), { nummer: 3, art: 'staffel' })
gleich('teilAusUeberschrift: Wort außerhalb der Liste trägt keine Nummer', teilAusUeberschrift('Die elfte Staffel'), { art: 'staffel' })
gleich('teilAusUeberschrift: „Staffelfinale" ist keine Staffel', teilAusUeberschrift('Das Staffelfinale'), undefined)

// ---- cartoonPasstZumTermin: Start-Jahr höchstens ein Jahr vom Jahr des Termins entfernt, ohne Jahr kein Treffer
const cartoon = (jpYear?: number) => titel({ id: -1, jpYear })
pruefe('cartoonPasstZumTermin: gleiches Jahr', cartoonPasstZumTermin(cartoon(2026), '2026-12-05'))
pruefe('cartoonPasstZumTermin: ein Jahr davor', cartoonPasstZumTermin(cartoon(2025), '2026-12-05'))
pruefe('cartoonPasstZumTermin: ein Jahr danach', cartoonPasstZumTermin(cartoon(2027), '2026-12-05'))
pruefe('cartoonPasstZumTermin: zwei Jahre davor nicht', !cartoonPasstZumTermin(cartoon(2024), '2026-12-05'))
pruefe('cartoonPasstZumTermin: zwei Jahre danach nicht', !cartoonPasstZumTermin(cartoon(2028), '2026-12-05'))
pruefe('cartoonPasstZumTermin: ohne Start-Jahr nicht', !cartoonPasstZumTermin(cartoon(undefined), '2026-12-05'))
pruefe('cartoonPasstZumTermin: Jahr 0 nicht', !cartoonPasstZumTermin(cartoon(0), '2026-12-05'))
pruefe('cartoonPasstZumTermin: Jahr des Termins zählt, nicht das Heute (Januar-Termin, Vorjahr passt)', cartoonPasstZumTermin(cartoon(2026), '2027-01-01'))
pruefe('cartoonPasstZumTermin: Januar-Termin, zwei Jahre davor nicht', !cartoonPasstZumTermin(cartoon(2025), '2027-01-01'))

// ---- taktDerMeldung: „komplett" schlägt „woechentlich"; Text aus Überschrift und Fundstellen; sonst unbekannt
const ctx = (...c: string[]) => c.map((context) => ({ context }))
gleich('taktDerMeldung: leere Meldung', taktDerMeldung({}), undefined)
gleich('taktDerMeldung: Überschrift ohne Taktangabe', taktDerMeldung({ articleTitle: 'Neuer Trailer zu »X«', dates: ctx('Start am 5. Dezember') }), undefined)
gleich('taktDerMeldung: „alle 12 Folgen" in der Überschrift', taktDerMeldung({ articleTitle: 'Alle 12 Folgen von »X« bei Netflix' }), 'komplett')
gleich('taktDerMeldung: „alle Folgen" ohne Zahl', taktDerMeldung({ articleTitle: 'Alle Folgen ab Freitag' }), 'komplett')
gleich('taktDerMeldung: „binge"', taktDerMeldung({ articleTitle: 'Zum Binge am Wochenende' }), 'komplett')
gleich('taktDerMeldung: „auf einen Schlag"', taktDerMeldung({ articleTitle: 'Staffel auf einen Schlag' }), 'komplett')
gleich('taktDerMeldung: „komplett" in einer Fundstelle', taktDerMeldung({ articleTitle: 'Start von »X«', dates: ctx('Start am 5.12.', 'Die Staffel erscheint komplett.') }), 'komplett')
gleich('taktDerMeldung: „simulcast"', taktDerMeldung({ articleTitle: 'Simulcast von »X« ab Oktober' }), 'woechentlich')
gleich('taktDerMeldung: „jeden Montag"', taktDerMeldung({ articleTitle: 'Jeden Montag eine Folge' }), 'woechentlich')
gleich('taktDerMeldung: „jeden Tag" ist kein Wochentag', taktDerMeldung({ articleTitle: 'Jeden Tag ein Rätsel' }), undefined)
gleich('taktDerMeldung: „neue Folgen" in einer Fundstelle', taktDerMeldung({ articleTitle: 'Start von »X«', dates: ctx('Neue Folgen immer freitags') }), 'woechentlich')
gleich('taktDerMeldung: „wöchentlich"', taktDerMeldung({ dates: ctx('Wöchentlich eine Folge') }), 'woechentlich')
gleich('taktDerMeldung: komplett schlägt Wochentakt (beide in der Überschrift)', taktDerMeldung({ articleTitle: 'Neue Folgen jeden Freitag, Staffel komplett ab Montag' }), 'komplett')
gleich('taktDerMeldung: komplett in der Fundstelle schlägt Wochentakt in der Überschrift', taktDerMeldung({ articleTitle: 'Simulcast von »X«', dates: ctx('alle 12 Folgen am Starttag') }), 'komplett')
gleich('taktDerMeldung: „auf einmal"', taktDerMeldung({ articleTitle: 'Alles auf einmal' }), 'komplett')
gleich('taktDerMeldung: „gesamte Staffel"', taktDerMeldung({ articleTitle: 'Die gesamte Staffel ab Freitag' }), 'komplett')
gleich('taktDerMeldung: „Wochentakt"', taktDerMeldung({ articleTitle: 'Im Wochentakt' }), 'woechentlich')
gleich('taktDerMeldung: „weitere Episoden"', taktDerMeldung({ articleTitle: 'Weitere Episoden folgen' }), 'woechentlich')
for (const tag of ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']) gleich(`taktDerMeldung: „jeden ${tag}"`, taktDerMeldung({ articleTitle: `Immer jeden ${tag}` }), 'woechentlich')
gleich('taktDerMeldung: Überschrift und Fundstelle sind getrennt (kein Treffer über die Grenze)', taktDerMeldung({ articleTitle: 'Weitere', dates: ctx('Folgen kommen') }), undefined)
gleich('taktDerMeldung: nur Fundstellen, keine Überschrift', taktDerMeldung({ dates: ctx('Start', 'Sämtliche Episoden') }), 'komplett')

if (fehler.length) {
  console.error(`check-lib-direkt-a: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-direkt-a: belegterWeg, handbelegFuer, quelleAusHandbeleg, hatHandbelegQuelle, netflixOriginalMitSynchro, istDeutschBelegt, istSprachNotiz, quellenName, findeTitel, teilAusUeberschrift, cartoonPasstZumTermin, taktDerMeldung.')
