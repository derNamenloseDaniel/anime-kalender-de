/**
 * Zusicherungen für die Ablage entschiedener Sammelartikel-Aussagen und für den Ausschluss im Leser (N-306, aus N-301):
 *  1. Eine abgelegte Aussage (`data/sammelartikel-erledigt.json`) zählt nicht mehr als offen/unklar; eine nicht abgelegte bleibt offen; eine seit
 *     der Entscheidung geänderte Aussage wird wieder offen.
 *  2. Ein Titel mit Eintrag in `data/ausserhalb-umfang.yaml` wird nie einem Katalogtitel gleichen Namens zugeordnet („Sonic the Hedgehog“, Realfilm
 *     von 2020, gegen die OVA „Sonic the Hedgehog: The Movie“ von 1996, deren Romaji-Name „Sonic★the★Hedgehog“ ist).
 * Alle Werte sind Fixtures (die Katalog-Namen von Sonic sind aus `public/data/ohne-synchro.json`, Titel 2263, abgeschrieben) — kein Lesen von `public/data`,
 * keine Uhr. Nur die Ablage-Datei und die Ausschlussliste im Repo werden als Daten geprüft.
 *
 * Aufruf: npx tsx pipeline/check-sammelartikel-erledigt.ts
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { alsAusserhalb, ergebnisseZu, type AusgabeTitel, type BestandRelease } from './lib/aussagen-abgleich.ts'
import { Katalog } from './lib/aussagen-zuordnung.ts'
import type { Aussage } from './lib/aussagen.ts'
import { ausschlussFuer, ausserhalbVonHand, type Ausserhalb } from './lib/ausserhalb-umfang.ts'
import { ERLEDIGT_DATEI, ERLEDIGT_ERGEBNISSE, istErledigt, ladeErledigt, wendeErledigtAn, type Erledigt } from './lib/sammelartikel-erledigt.ts'
import { aussageId, brauchtMenschen, frischeAusschlussAuf, fuehreZusammen, type Vorschlag } from './lib/sammelartikel-lauf.ts'

const quelle = { url: 'https://www.anime2you.de/news/1083096/x/', veroeffentlicht: '2026-12-09', leser: 'anime2you-sammel' as const }
const aussage = (titel: string, extra: Partial<Aussage> = {}): Aussage => ({ quelle, titel, art: 'start', plattformen: [], deutsch: 'unklar', konfidenz: 0.5, gruende: ['kein Tag genannt'], zitat: `»${titel}«`, ...extra })

// --- Katalog: die OVA von 1996 (echte Namensfelder) und zwei gleichnamige Anime, dazu ein eindeutiger Titel ----------------------------------
const titel = new Map<number, AusgabeTitel>([
  [2263, { id: 2263, titleRomaji: 'Sonic★the★Hedgehog', titleEn: 'Sonic the Hedgehog: The Movie', format: 'OVA', jpYear: 1996, jpStart: '1996-01-26' }],
  [31, { id: 31, titleEn: 'Mirror Lake', format: 'TV', jpYear: 2019 }],
  [32, { id: 32, titleEn: 'Mirror Lake', format: 'TV', jpYear: 2024 }],
  [33, { id: 33, titleEn: 'Quiet Harbor', format: 'TV', jpYear: 2025 }],
])
const katalog = new Katalog([...titel.values()])
const releases: BestandRelease = []
const ausschluss: Ausserhalb[] = [
  { titel: 'Sonic the Hedgehog', art: 'Realfilm mit CG-Figur', sources: ['https://example.org/a'] },
  { titel: 'Mirror Lake', art: 'Realfilm', sources: ['https://example.org/b'] },
]

// --- Fehlzuordnung: ohne Ausschluss das alte Verhalten, mit Ausschluss nie zugeordnet -----------------------------------------------------------
const sonic = aussage('Sonic the Hedgehog')
assert.equal(ergebnisseZu([sonic], katalog, titel, releases, [])[0]!.zuordnung?.anilistId, 2263, 'Fixture: ohne Ausschlussliste ordnet der Wortvergleich Sonic der OVA zu (der Fehler vom 12.12.2026)')
const [mit] = ergebnisseZu([sonic], katalog, titel, releases, ausschluss)
assert.equal(mit!.zuordnung, undefined, 'Realfilm mit Ausschluss-Eintrag: keine Zuordnung')
assert.equal(mit!.ausserhalb, 'Realfilm mit CG-Figur')
assert.deepEqual(mit!.offen, { grund: 'außerhalb des Umfangs: Realfilm mit CG-Figur', kandidaten: [] })
assert.deepEqual(mit!.bestand, { status: 'ohne-zuordnung' })
assert.equal(brauchtMenschen(mit!), false, 'ein ausgeschlossener Titel braucht keinen Menschen')
// alsAusserhalb unmittelbar: Zuordnung und Bestand eines gespeicherten Ergebnisses fallen weg, die übrigen Felder bleiben (zwei Glieder).
for (const t of ['Sonic the Hedgehog', 'Sonic the Hedgehog 2']) {
  const alt = { ...aussage(t, { zusatz: 'x' }), zuordnung: { anilistId: 2263, name: 'n', wie: 'name-genau' as const }, bestand: { status: 'neu' as const } }
  const neu = alsAusserhalb(alt, 'Realfilm')
  assert.deepEqual([neu.titel, neu.zusatz, neu.zitat, neu.ausserhalb, neu.bestand.status, 'zuordnung' in neu], [t, 'x', `»${t}«`, 'Realfilm', 'ohne-zuordnung', false])
}
// Glied 2: derselbe Name, zwei gleichnamige Anime im Katalog (mehrdeutig): auch hier nie zugeordnet, nicht „einer der beiden“.
const spiegel = aussage('Mirror Lake')
assert.equal(ergebnisseZu([spiegel], katalog, titel, releases, [])[0]!.offen?.grund, '2 Titel mit diesem Namen', 'Fixture: mehrdeutig ohne Ausschluss bleibt offen')
const [spiegelMit] = ergebnisseZu([spiegel], katalog, titel, releases, ausschluss)
assert.equal(spiegelMit!.zuordnung, undefined)
assert.equal(spiegelMit!.ausserhalb, 'Realfilm')
// Nur der volle Name trifft: Teil 2 und ein Anime ohne Eintrag werden wie vorher behandelt.
const eindeutig = ergebnisseZu([aussage('Quiet Harbor'), aussage('Sonic the Hedgehog 2')], katalog, titel, releases, ausschluss)
assert.equal(eindeutig[0]!.zuordnung?.anilistId, 33, 'Anime ohne Eintrag: Zuordnung bleibt')
assert.equal(eindeutig[0]!.ausserhalb, undefined)
assert.equal(eindeutig[1]!.ausserhalb, undefined, '„Sonic the Hedgehog 2“ trifft den Eintrag „Sonic the Hedgehog“ nicht')
assert.equal(ausschlussFuer('sonic  THE hedgehog', ausschluss)?.art, 'Realfilm mit CG-Figur', 'Schreibweise egal')
assert.equal(ausschlussFuer('Sonic the Hedgehog 3', ausschluss), undefined)
assert.equal(ausschlussFuer('Sonic the Hedgehog', []), undefined, 'leere Liste: kein Ausschluss')
// Die echte Ausschlussliste trifft Sonic 1 und 2, jeder mit Quelle.
const echt = ausserhalbVonHand()
assert.ok(['Sonic the Hedgehog', 'Sonic the Hedgehog 2'].every((t) => ausschlussFuer(t, echt)?.sources.length), 'echte Liste: beide Sonic-Filme')

// --- gespeicherte Vorschläge von der falschen Zuordnung lösen -------------------------------------------------------------------------------------
const gespeichert = fuehreZusammen([], ergebnisseZu([sonic, aussage('Quiet Harbor'), aussage('Mirror Lake')], katalog, titel, releases, []), '2026-12-10').liste
assert.deepEqual(gespeichert.map((v) => v.ergebnis.zuordnung?.anilistId), [2263, 33, undefined], 'Fixture: Sonic steht mit der OVA im Protokoll')
assert.equal(gespeichert[0]!.offenOderUnklar, true)
const frisch = frischeAusschlussAuf(gespeichert, ausschluss)
assert.equal(frisch[0]!.ergebnis.zuordnung, undefined, 'Sonic verliert die OVA')
assert.equal(frisch[0]!.ergebnis.ausserhalb, 'Realfilm mit CG-Figur')
assert.equal(frisch[0]!.offenOderUnklar, false)
assert.equal(frisch[0]!.erstGesehen, '2026-12-10', 'erstGesehen bleibt')
assert.notEqual(frisch[0]!.fingerabdruck, gespeichert[0]!.fingerabdruck, 'der Fingerabdruck folgt dem neuen Ergebnis')
assert.equal(frisch[1], gespeichert[1], 'ohne Eintrag dasselbe Objekt')
assert.equal(frisch[2]!.ergebnis.ausserhalb, 'Realfilm', 'Glied 2: auch das mehrdeutige Mirror Lake ist ausgeschlossen')
assert.equal(frisch[2]!.offenOderUnklar, false)
assert.equal(frischeAusschlussAuf(frisch, ausschluss)[0], frisch[0], 'zweites Auffrischen ändert nichts')
assert.equal(frischeAusschlussAuf(gespeichert, [])[0], gespeichert[0], 'ohne Liste bleibt alles')

// --- Ablage: abgelegt zählt nicht mehr, offen bleibt -----------------------------------------------------------------------------------------------
const zeile = (t: string, extra: Partial<Aussage> = {}): Vorschlag =>
  fuehreZusammen([], ergebnisseZu([aussage(t, { zusatz: 'Staffel 2', ...extra })], katalog, titel, releases, []), '2026-12-10').liste[0]!
const [a1, a2, a3, a4] = [zeile('Nicht Im Katalog Eins'), zeile('Nicht Im Katalog Zwei'), zeile('Nicht Im Katalog Drei'), zeile('Nicht Im Katalog Vier')]
assert.deepEqual([a1, a2, a3, a4].map((v) => v.offenOderUnklar), [true, true, true, true], 'Fixture: alle vier offen')
const beleg = 'PR 1, Tabelle Nr. 1'
const ablage: Erledigt[] = [
  { id: a1!.id, ergebnis: 'uebernommen', beleg, am: '2026-12-12' },
  { id: a2!.id, ergebnis: 'verworfen', beleg, am: '2026-12-12' },
]
assert.equal(a1!.id, aussageId(a1!.ergebnis as never), 'Fixture: die Kennung der Ablage ist die des Laufs')
const nachher = wendeErledigtAn([a1!, a2!, a3!, a4!], ablage)
assert.deepEqual(nachher.map((v) => v.offenOderUnklar), [false, false, true, true], 'zwei abgelegt, zwei offen')
assert.equal(nachher[2], a3, 'nicht Abgelegtes bleibt dasselbe Objekt')
assert.equal(a1!.offenOderUnklar, true, 'die Eingabe bleibt unverändert')
assert.equal(wendeErledigtAn(nachher, ablage)[0], nachher[0], 'schon abgelegt (nicht mehr offen): dasselbe Objekt')
assert.equal(wendeErledigtAn([a1!, a3!], []).filter((v) => v.offenOderUnklar).length, 2, 'ohne Ablage bleibt alles offen')
// Unklar ist auch entschieden (jemand hat gelesen und begründet): „unklar“ als Ergebnis legt ab.
assert.equal(wendeErledigtAn([a3!], [{ id: a3!.id, ergebnis: 'unklar', beleg, am: '2026-12-12' }])[0]!.offenOderUnklar, false)
// Geändert nach der Entscheidung: wieder offen. Am selben Tag oder davor: bleibt abgelegt.
const spaeter = { ...a1!, geaendert: '2026-12-13' }
const gleichentag = { ...a2!, geaendert: '2026-12-12' }
assert.equal(istErledigt(spaeter, ablage), false, 'geändert nach der Entscheidung')
assert.equal(istErledigt(gleichentag, ablage), true, 'geändert am Tag der Entscheidung zählt als davor')
assert.deepEqual(wendeErledigtAn([spaeter, gleichentag], ablage).map((v) => v.offenOderUnklar), [true, false])
assert.equal(istErledigt(a3!, ablage), false)

// --- Ablage lesen: nur vollständige Einträge zählen ----------------------------------------------------------------------------------------------
const wurzel = mkdtempSync(join(tmpdir(), 'erledigt-'))
try {
  assert.deepEqual(ladeErledigt(wurzel), [], 'fehlt die Datei, ist nichts abgelegt')
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  writeFileSync(join(wurzel, ERLEDIGT_DATEI), JSON.stringify({ eintraege: [
    { id: 'a|x||start|', ergebnis: 'uebernommen', beleg: 'PR 1', am: '2026-12-12' },
    { id: 'b|x||start|', ergebnis: 'verworfen', beleg: '', am: '2026-12-12' },
    { id: 'c|x||start|', ergebnis: 'erledigt', beleg: 'PR 1', am: '2026-12-12' },
    { id: 'd|x||start|', ergebnis: 'unklar', beleg: 'PR 2', am: '2026-12-12' },
    { id: '', ergebnis: 'unklar', beleg: 'PR 2', am: '2026-12-12' },
    { id: 'e|x||start|', ergebnis: 'unklar', beleg: 'PR 2' },
  ] }))
  assert.deepEqual(ladeErledigt(wurzel).map((e) => e.id), ['a|x||start|', 'd|x||start|'], 'ohne Beleg, ohne bekanntes Ergebnis, ohne Kennung oder ohne Tag zählt ein Eintrag nicht')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// --- die echte Ablage im Repo: gültig, eindeutig, jeder Eintrag mit Beleg ----------------------------------------------------------------------
const datei = JSON.parse(readFileSync(ERLEDIGT_DATEI, 'utf8')) as { eintraege: Erledigt[] }
const echteAblage = ladeErledigt()
assert.equal(echteAblage.length, datei.eintraege.length, 'jeder Eintrag der Datei ist vollständig (Kennung, Ergebnis, Beleg, Tag)')
assert.equal(new Set(echteAblage.map((e) => e.id)).size, echteAblage.length, 'jede Kennung höchstens einmal')
assert.ok(echteAblage.every((e) => e.id.split('|').length === 5 && e.id.startsWith('https://www.anime2you.de/news/')), 'Kennungen haben die Form einer aussageId')
assert.ok(echteAblage.every((e) => ERLEDIGT_ERGEBNISSE.includes(e.ergebnis) && /^\d{4}-\d{2}-\d{2}$/.test(e.am)))
assert.ok(echteAblage.length >= 47, 'die 43 Aussagen aus PR 6582 und die 4 aus PR 6684 sind abgelegt')

// --- Verdrahtung im Lauf (läuft nur mit Netz): derselbe Ausschluss für neue und gespeicherte Aussagen, die Ablage zuletzt -------------------------
const fetchQuelle = readFileSync('pipeline/fetch-sammelartikel.ts', 'utf8')
assert.ok(fetchQuelle.includes('ergebnisseZu(gelesen.aussagen, katalog, titel, releases, ausschluss)'), 'neue Aussagen gehen mit der Ausschlussliste durch den Leser')
assert.ok(fetchQuelle.includes('wendeErledigtAn(frischeAusschlussAuf(frischeDiscTvAuf(beschneide(z.liste, heute), releases), ausschluss), ladeErledigt())'), 'gespeicherte Vorschläge: erst Bestand, dann Ausschluss, zuletzt die Ablage')

console.log('check-sammelartikel-erledigt: ok')
