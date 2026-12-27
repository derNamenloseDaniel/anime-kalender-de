/**
 * Der Verlag kommender Discs aus dem Artikel (N164, `lib/anime2you-disc-verlag.ts`): aus der Listenüberschrift oder der Nennung im Vorspann, nie aus einem
 * Shopnamen, aus dem Fließtext über ein anderes Werk oder bei zwei Verlagen für dasselbe Produkt.
 */
import assert from 'node:assert/strict'
import { discVerlageImArtikel, discVerlageSetzen, ergaenzeVerlage, merkeDiscVerlage, VERLAGE_DATEI, type VerlagsDatei } from './lib/anime2you-disc-verlag.ts'
import { discsAbschliessen } from './bau/claude-termine.ts'
import type { readJson, writeJson } from './lib/util.ts'
import type { Release, Title } from '../shared/types.ts'

const seite = (titel: string, rumpf: string): string => `<article><h1 class="t">${titel}</h1>${rumpf}</article><p>Der Publisher Hardball Films bringt Kommentare.</p>`
const p = (...absaetze: string[]): string => absaetze.map((a) => `<p>${a}</p>`).join('')
const tabelle = (...namen: string[]): string => `<table><tbody><tr><td>Titel</td><td>Termin</td></tr>${namen.map((n) => `<tr><td><a href="https://shop.example/x">${n}</a></td><td>05.03.</td></tr>`).join('')}</tbody></table>`

/* Listenüberschrift: je Zeile der Verlag darüber; „Anime Planet“ ist ein Shop und kein Verlag; die Tabelle darunter bleibt ohne. */
const liste = discVerlageImArtikel(
  seite('Neuheiten', `${p('Der Publisher Crunchyroll ist auch dabei.')}<h3>KSM Anime:</h3>${tabelle('Burst Angel (Komplettbox)', 'Snowball Earth – Staffel 1')}<h3>Anime Planet:</h3>${tabelle('Shopbox')}<h3>polyband anime:</h3>${tabelle('Arte', 'Spy x Family – Staffel 1 (Steelbook)')}`),
)
assert.deepEqual(liste, {
  zeilen: [
    ['Burst Angel (Komplettbox)', 'KSM Anime'],
    ['Snowball Earth – Staffel 1', 'KSM Anime'],
    ['Arte', 'polyband anime'],
    ['Spy x Family – Staffel 1 (Steelbook)', 'polyband anime'],
  ],
})

/* Monatsübersicht: Verlag je Karte; der Shop im Attribut zählt nicht. */
const karte = (titel: string, meta: string): string => `<li data-disc-shop="animoon"><span class="disc-title-row__title">${titel}</span> <span class="disc-title-row__meta">${meta} · Serie</span></li>`
assert.deepEqual(discVerlageImArtikel(seite('Anime-Neuheiten', `${karte('Virgin Road – Vol. 2', 'AniMoon Publishing')}${karte('Irgendwas', 'Unbekanntes Label')}${karte('Arte', 'polyband anime')}`)), {
  zeilen: [
    ['Virgin Road – Vol. 2', 'AniMoon Publishing'],
    ['Arte', 'polyband anime'],
  ],
})

/* Einzelartikel: der Vorspann nennt den Verlag, er gilt nur für das Werk der Überschrift. */
const einzeln = (satz: string): ReturnType<typeof discVerlageImArtikel> => discVerlageImArtikel(seite('»Kill Blue« erscheint auf Blu-ray', p(satz)))
for (const [satz, verlag] of [
  ['Der Publisher polyband anime bringt die Serie in den Handel.', 'polyband anime'],
  ['Es wurde bekannt, dass Crunchyroll die Serie »Kill Blue« (jap.: »Kill Ao«) auf Blu-ray veröffentlichen wird.', 'Crunchyroll'],
  ['KSM Anime bringt »Kill Blue« (jap.: »Kill Ao«) erstmals auf Blu-ray in den Handel.', 'KSM Anime'],
  ['Die Staffel, die durch peppermint anime auf Blu-ray veröffentlicht wird, ist vorbestellbar.', 'peppermint anime'],
  ['Die Box erscheint am 19. Februar 2027 durch Crunchyroll.', 'Crunchyroll'],
] as const)
  assert.deepEqual(einzeln(satz), { verlag, werk: 'Kill Blue' }, satz)

/* Gegenbeispiele: Shop, Streamingdienst, Rückblick, zwei Verlage, Verlag erst im Fließtext. */
for (const satz of [
  'Das Volume erscheint im polyband-Shop und wird durch den AKIBA PASS SHOP vertrieben.',
  'Der Publisher polyband-Shop liefert früh.',
  'Der Streaming-Dienst Crunchyroll bietet die Serie auf Abruf an.',
  'Zuvor veröffentlichte der Publisher KSM Anime die Serie auf DVD.',
  'Zu den Disc-Neuheiten von Crunchyroll und AniMoon Publishing gehört die Serie.',
  'Der Publisher KSM Anime bringt die Box. Der Publisher LEONINE Anime bringt den Film.',
])
  assert.deepEqual(einzeln(satz), {}, satz)
assert.deepEqual(discVerlageImArtikel(seite('»Arte« erscheint', p('Die Serie kommt bald.', 'Alle Details folgen.', 'Der Publisher KSM Anime bringt übrigens »Berserk« auf Blu-ray.'))), {})
/* Eine Liste mit einer Tabelle ohne Verlagsüberschrift: der eine Verlag gilt für jedes Produkt. */
assert.deepEqual(discVerlageImArtikel(seite('Elf Disc-Neuheiten von Crunchyroll', `${p('Das Sortiment wurde um elf Disc-Produkte von Crunchyroll erweitert.')}<h3>Jetzt vorbestellbar:</h3>${tabelle('Horimiya')}`)), { verlag: 'Crunchyroll' })
assert.deepEqual(discVerlageImArtikel('<div>Der Publisher KSM Anime bringt alles.</div>'), {})

const disc = (name: string, sources: string[], mehr: Partial<Release> = {}): Release =>
  ({ slug: name, name, titleId: 1, platform: 'disc', releaseType: 'disc', automatisch: true, sources, schedule: { firstEpisodeDate: '2027-03-05' }, ...mehr }) as Release
const datei: VerlagsDatei = {
  liste: { am: '2026-12-27', ...liste },
  werk: { am: '2026-12-27', verlag: 'Crunchyroll', werk: 'Kill Blue' },
  ganz: { am: '2026-12-27', verlag: 'Crunchyroll' },
  reise: { am: '2026-12-27', zeilen: [['Elainas Reise – The Wandering Witch (Gesamtausgabe)', 'AniMoon Publishing'], ['Berserk – Part 2', 'KSM Anime']] },
}
const titel = new Map<number, Title>([[2, { id: 2, titleDe: 'Elainas Reise', titleEn: 'Wandering Witch: The Journey of Elaina' } as Title]])
const setze = (r: Release, lesungen: Parameters<typeof discVerlageSetzen>[3] = []): string | undefined => {
  discVerlageSetzen([r], datei, titel, lesungen)
  return r.publisher
}
assert.equal(setze(disc('Burst Angel', ['liste'])), 'KSM Anime')
assert.equal(setze(disc('Arte', ['liste'])), 'polyband anime')
assert.equal(setze(disc('Spy × Family', ['liste'])), 'polyband anime')
assert.equal(setze(disc('Spy × Family: Staffel 2', ['liste'])), undefined, 'die Zeile meint Staffel 1')
assert.equal(setze(disc('Snowball', ['liste'])), undefined, 'nur der ganze Name, kein Anfang')
assert.equal(setze(disc('Shopbox', ['liste'])), undefined)
assert.equal(setze(disc('Kill Blue – Vol. 1', ['werk'])), 'Crunchyroll')
assert.equal(setze(disc('Berserk', ['werk'])), undefined, 'der Verlag gilt für das andere Werk')
assert.equal(setze(disc('Berserk', ['ganz'])), 'Crunchyroll')
assert.equal(setze(disc('Burst Angel', ['liste', 'ganz'])), undefined, 'zwei Verlage')
assert.equal(setze(disc('Elainas Reise', ['reise'], { titleId: 2 })), 'AniMoon Publishing')
assert.equal(setze(disc('Elainas Reise', ['reise'])), undefined, 'Untertitel ohne Beleg im Titel')
assert.equal(setze(disc('Berserk', ['reise'])), undefined, 'Part 2 ist kein belegter Untertitel')
/* Ein anderer Artikel führt dasselbe Produkt am selben Tag: nur dann zählt er. */
const lesung = { plattform: 'disc', titel: 'Burst Angel', datum: '2027-03-05', quelle: 'liste' }
assert.equal(setze(disc('Burst Angel', ['ohne']), [lesung]), 'KSM Anime')
for (const anders of [{ datum: '2027-03-12' }, { titel: 'Arte' }, { plattform: 'kino' }])
  assert.equal(setze(disc('Burst Angel', ['ohne']), [{ ...lesung, ...anders }]), undefined, JSON.stringify(anders))
/* Handeinträge, vorhandene Verlage und andere Wege bleiben. */
assert.equal(setze(disc('Burst Angel', ['liste'], { automatisch: undefined })), undefined)
assert.equal(setze(disc('Burst Angel', ['liste'], { publisher: 'Nipponart' })), 'Nipponart')
assert.equal(setze(disc('Burst Angel', ['liste'], { platform: 'netflix' })), undefined)

/* Gemerkt wird nur, was Disc-Lesungen hat und einen Verlag nennt; Altes fällt nach 400 Tagen. */
assert.deepEqual(
  Object.keys(ergaenzeVerlage({ alt: { am: '2025-01-01', verlag: 'KSM Anime' }, bleibt: { am: '2026-01-01', verlag: 'KSM Anime' } }, [{ url: 'neu', verlage: { verlag: 'Crunchyroll' } }, { url: 'leer', verlage: {} }], '2026-12-27')),
  ['bleibt', 'neu'],
)
const geschrieben: unknown[] = []
const schreibe = ((pfad: string, daten: unknown) => void geschrieben.push([pfad, daten])) as typeof writeJson
const lies = ((_: string, leer: unknown) => leer) as typeof readJson
const gelesen = ['a', 'b', 'c'].map((url) => ({ url, discVerlage: { verlag: 'KSM Anime' } }))
merkeDiscVerlage(gelesen, [{ plattform: 'disc', quelle: 'a' }, { plattform: 'netflix', quelle: 'b' }], '2026-12-27', lies, schreibe)
merkeDiscVerlage(gelesen, [{ plattform: 'netflix', quelle: 'b' }], '2026-12-27', lies, schreibe)
assert.deepEqual(geschrieben, [[VERLAGE_DATEI, { a: { am: '2026-12-27', verlag: 'KSM Anime' } }]])

/* Ränder: Schreibweise der Überschrift, Rückblick im selben Absatz, Monatsseite ohne bekannten Verlag, kaputtes oder vorangestelltes </article>. */
assert.deepEqual(discVerlageImArtikel(seite('Neu', `<h3>Polyband Anime:</h3>${tabelle('Arte')}`)), { zeilen: [['Arte', 'polyband anime']] })
assert.deepEqual(einzeln('Zuvor erschien die Serie auf DVD. Der Publisher KSM Anime bringt die Box.'), { verlag: 'KSM Anime', werk: 'Kill Blue' })
assert.deepEqual(discVerlageImArtikel(seite('Neuheiten', `${p('Der Publisher KSM Anime bringt Neues.')}${karte('Arte', 'Unbekanntes Label')}`)), {})
assert.deepEqual(discVerlageImArtikel(`<article>${p('Der Publisher KSM Anime bringt alles.')}<div>Ende</div>`), {}, 'ohne </article> kein Artikel')
assert.deepEqual(discVerlageImArtikel(seite('»Arte« und mehr', `${p('Der Publisher KSM Anime bringt Neues.')}${tabelle('Berserk')}`)), { verlag: 'KSM Anime' }, 'eine Liste gilt nicht nur für das Werk der Überschrift')
assert.deepEqual(discVerlageImArtikel(`</article>${seite('»Arte«', p('Der Publisher KSM Anime bringt alles.'))}`), { verlag: 'KSM Anime', werk: 'Arte' })

/* Werk und Termin dürfen beide der längere Name sein; ein anderer Name mit gleichem Anfang eines Worts ist es nicht. */
assert.equal(setze(disc('Kill Blue Sequel', ['werk'])), 'Crunchyroll')
assert.equal(setze(disc('Kill', ['werk'])), 'Crunchyroll')
assert.equal(setze(disc('Kil', ['werk'])), undefined)
/* Ohne Lesungen und als Zahl; Lesungen ohne Tag zählen nicht. */
const zwei = [disc('Burst Angel', ['liste']), disc('Arte', ['liste'])]
assert.equal(discVerlageSetzen(zwei, datei, titel, []), 2)
assert.equal(setze(disc('Burst Angel', ['ohne']), [{ ...lesung, datum: null }]), undefined)
assert.equal(setze(disc('Burst Angel', ['ohne']), [lesung, { ...lesung, quelle: 'ganz' }]), undefined, 'zwei Artikel desselben Tags, zwei Verlage')
/* Genau 400 Tage alt bleibt. */
assert.deepEqual(Object.keys(ergaenzeVerlage({ rand: { am: '2025-11-22', verlag: 'KSM Anime' }, davor: { am: '2025-11-21', verlag: 'KSM Anime' } }, [], '2026-12-27')), ['rand'])
/* Gelesen und geschrieben wird dieselbe Datei, lesbar formatiert. */
const aufrufe: unknown[][] = []
merkeDiscVerlage(gelesen, [{ plattform: 'disc', quelle: 'a' }], '2026-12-27', ((...a: unknown[]) => (aufrufe.push(a), a[1])) as typeof readJson, ((...a: unknown[]) => void aufrufe.push([a[0], a[2]])) as typeof writeJson)
assert.deepEqual(aufrufe, [[VERLAGE_DATEI, {}], [VERLAGE_DATEI, true]])

/* Der Bauschritt liest Verlagsdatei und Lesungen; der Verlag kommt, auch wenn der Termin danach ohne Kaufweg bleibt. */
const imBau = disc('Burst Angel', ['ohne'])
const liesBau = ((pfad: string, leer: unknown) => (pfad === VERLAGE_DATEI ? datei : pfad.includes('extraktion') ? { gelesen: {}, vorschlaege: [lesung] } : leer)) as typeof readJson
const zurueck = discsAbschliessen([imBau], titel, liesBau, { ausgaben: {}, artikel: {} })
assert.deepEqual(zurueck.map((z) => z.tag), ['2027-03-05'], 'ohne Kaufweg zurückgehalten')
assert.equal(imBau.publisher, 'KSM Anime')
/* Ein Termin mit Produktseite im übergebenen Index bleibt stehen, und das Protokoll nennt die Zahl; ohne Fund keine Zeile. */
const mitSeite = { ausgaben: { '1': [{ datum: '2027-03-05', url: 'https://x/article/1', format: 'Blu-ray' }] }, artikel: { '1': { ean: '4006381333931' } as never }, asin: { '4006381333931': 'B000000001' } }
const protokoll = (releases: Release[], lies: typeof readJson): string[] => {
  const zeilen: string[] = []
  const bisher = console.log
  console.log = (...t: unknown[]) => void zeilen.push(t.join(' '))
  try {
    assert.deepEqual(discsAbschliessen(releases, titel, lies, mitSeite), [])
  } finally {
    console.log = bisher
  }
  return zeilen.filter((z) => z.includes('Verlag'))
}
assert.deepEqual(protokoll([disc('Burst Angel', ['ohne'])], liesBau), ['[pipeline] 1 automatische Disc-Termine mit dem Verlag aus ihrem Artikel'])
/* Fehlen Verlagsdatei und Lesungen, läuft der Bau weiter und der Termin bleibt ohne Verlag. */
const ohneDateien = disc('Burst Angel', ['liste'])
assert.deepEqual(protokoll([ohneDateien], ((_: string, leer: unknown) => leer) as typeof readJson), [])
assert.equal(ohneDateien.publisher, undefined)
/* Ohne eigenen Leser liest der Schritt die echten Dateien. */
assert.deepEqual(discsAbschliessen([], titel, undefined, mitSeite), [])

console.log('✓ Disc-Verlag aus Überschrift und Vorspann, Gegenbeispiele bleiben leer')
