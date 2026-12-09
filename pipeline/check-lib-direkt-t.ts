/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil T: Staffeln, Folgen und Prime):
 * `korrigiereNachTeiljahr` (folgen-teile), `folgentitelKern` (folgentitel-anker), `folgenzahlAusnahme` (folgenzahl-erklaerung),
 * `zaehlungDerStaffel` (staffel-folgen), `reiheJeTitel` (staffel-nummern), `seiteDer` (rohfolgen-zeile), `adresseVerneint` (prime-meldung-riegel),
 * `nurWegOhneSeite` (prime-wartet-termin), `istPruefbareAdresse` (pruefbare-adresse) und `buchstabenLabel` (verzeichnis-buchstabe).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`: alles sind eingespeiste Werte, die Wegwerf-Wurzel (`AK_ROOT`) bleibt leer.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import type { Beobachtung, FolgenZuordnung } from './lib/folgen-je-folge.ts'
import type { RestFolge } from './lib/folgen-teile.ts'
import type { FranchiseTeil } from './lib/folgenzahl-erklaerung.ts'
import type { FolgenDatei } from './lib/staffel-folgen.ts'
import type { StaffelPlanZeile } from './lib/staffel-titel.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-t-'))
mkdirSync(join(wurzel, 'data'), { recursive: true })
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { korrigiereNachTeiljahr } = await import('./lib/folgen-teile.ts')
const { folgentitelKern } = await import('./lib/folgentitel-anker.ts')
const { folgenzahlAusnahme } = await import('./lib/folgenzahl-erklaerung.ts')
const { zaehlungDerStaffel } = await import('./lib/staffel-folgen.ts')
const { reiheJeTitel } = await import('./lib/staffel-nummern.ts')
const { seiteDer } = await import('./lib/rohfolgen-zeile.ts')
const { adresseVerneint } = await import('./lib/prime-meldung-riegel.ts')
const { nurWegOhneSeite } = await import('./lib/prime-wartet-termin.ts')
const { istPruefbareAdresse } = await import('./lib/pruefbare-adresse.ts')
const { buchstabenLabel } = await import('./lib/verzeichnis-buchstabe.ts')

// ---------- folgen-teile: korrigiereNachTeiljahr ----------
type FolgeFall = {
  s: string
  /** Seite (Amazon-Teil); null: die Meldung trägt keine. */
  teil: string | null
  /** `erschienen` der jüngsten Beobachtung. */
  erschienen: string | null
  /** Optional: eine ältere Beobachtung derselben Folge mit eigenem `erschienen`. */
  aelter?: string | null
  /** Anbieter der Beobachtung (Vorgabe: primevideo). */
  plattform?: string
  /** Amazon-Staffelnummer des Teils. */
  nr?: number
  /** Wie die Folge vor der Korrektur zugeordnet war. */
  grund: FolgenZuordnung['grund']
  titel?: number
}
const titelDe = (id: number, jpYear: number, episodes: number, franchiseId: number): Title =>
  ({
    id,
    jpYear,
    episodes,
    franchiseId,
  }) as unknown as Title
const beob = (f: FolgeFall, erschienen: string | null, gemeldet: string): Beobachtung => ({
  id: 1,
  plattform: f.plattform ?? 'primevideo',
  url: `https://www.amazon.de/dp/${f.s}`,
  asin: null,
  gti: null,
  nummer: null,
  titel: null,
  erschienen,
  titel_id: null,
  gemeldet_am: gemeldet,
  seiten_kennung: f.teil,
  staffel_nr: f.nr ?? 1,
})
/** Baut die Eingaben und läuft: die Folgen mit Grund `einziger-kandidat` oder `offen` sind die Rest-Folgen mit Kandidat 1. */
function korrigiere(folgen: FolgeFall[], titel: Title[], reihen: Map<number, number[]>): Record<string, FolgenZuordnung> {
  const aus: Record<string, FolgenZuordnung> = {}
  const rest: RestFolge[] = []
  const jeFolge = new Map<string, Beobachtung[]>()
  for (const f of folgen) {
    aus[f.s] = { ...(f.titel !== undefined ? { titel: f.titel } : {}), grund: f.grund, gesehen: '2026-11-02' }
    if (f.grund === 'einziger-kandidat' || f.grund === 'offen') rest.push({ schluessel: f.s, kandidaten: [1] })
    jeFolge.set(f.s, [...(f.aelter !== undefined ? [beob(f, f.aelter, '2026-11-01')] : []), beob(f, f.erschienen, '2026-11-02')])
  }
  korrigiereNachTeiljahr(aus, rest, jeFolge, new Map(titel.map((t) => [t.id, t])), reihen)
  return aus
}
const einziger = (s: string, teil: string | null, erschienen: string | null, extra: Partial<FolgeFall> = {}): FolgeFall => ({
  s,
  teil,
  erschienen,
  grund: 'einziger-kandidat',
  titel: 1,
  ...extra,
})

/* Reihe 100 = Titel 1 (Start 2015, 26 Folgen) und Titel 2 (Start 2017, 26 Folgen); Reihe 1 ist die Attrappe für „falscher Schlüssel“. */
const reihe = (): Map<number, number[]> =>
  new Map([
    [100, [1, 2]],
    [1, [1]],
  ])
const beide = [titelDe(1, 2015, 26, 100), titelDe(2, 2017, 26, 100)]
const seit = (ist: Record<string, FolgenZuordnung>, s: string) => JSON.stringify(ist[s])

function pruefeTeilImFenster(): void {

  // Teil mit zwei Folgen im Jahr der zweiten Staffel: beide wandern in Titel 2, Grund „jahr“, ohne Folgennummer.
  const a = korrigiere([einziger('a1', 'TA', '17. Mai 2017'), einziger('a2', 'TA', '2017-05-24')], beide, reihe())
  gleich('Teil im Jahr der zweiten Staffel: erste Folge wandert in Titel 2', seit(a, 'a1'), '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}')
  gleich('Teil im Jahr der zweiten Staffel: zweite Folge ebenso', seit(a, 'a2'), '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}')

  // Teil im Fenster des Auftragstitels: unberührt.
  const c = korrigiere([einziger('c1', 'TC', '2015'), einziger('c2', 'TC', '2016')], beide, reihe())
  gleich('Teil im Fenster des Auftragstitels bleibt, Folge 1', seit(c, 'c1'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')
  gleich('Teil im Fenster des Auftragstitels bleibt, Folge 2', seit(c, 'c2'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')

  // Einzelfolge-Teil außerhalb des Fensters: offen, Kandidaten sind die Titel der Reihe (Reihenschlüssel ist die franchiseId, nicht die Titelkennung).
  const b = korrigiere([einziger('b1', 'TB', '2017')], beide, reihe())
  gleich('Einzelfolge-Teil im falschen Jahr wird offen mit den Titeln der Reihe', seit(b, 'b1'), '{"grund":"offen","kandidaten":[1,2],"gesehen":"2026-11-02"}')

  // Ohne Reihe (nur der Auftragstitel im Pool) gibt es nichts zu unterscheiden.
  const g = korrigiere([einziger('g1', 'TG', '2017'), einziger('g2', 'TG', '2017')], beide, new Map())
  gleich('Ohne Reihe bleibt die Folge beim Auftragstitel, Folge 1', seit(g, 'g1'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')
  gleich('Ohne Reihe bleibt die Folge beim Auftragstitel, Folge 2', seit(g, 'g2'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')

}

function pruefeTeilMitAnker(): void {
  // Eine Anker-Folge (datum bzw. titel) gibt den Teil vor: die übrigen Folgen bleiben, wie sie sind.
  const d = korrigiere(
    [
      { s: 'd0', teil: 'TD', erschienen: '2017', grund: 'datum', titel: 1 },
      einziger('d1', 'TD', '2017'),
      { s: 'e0', teil: 'TE', erschienen: '2017', grund: 'titel', titel: 1 },
      einziger('e1', 'TE', '2017'),
    ],
    beide,
    reihe(),
  )
  gleich('Teil mit Datums-Anker: Anker-Folge bleibt', seit(d, 'd0'), '{"titel":1,"grund":"datum","gesehen":"2026-11-02"}')
  gleich('Teil mit Datums-Anker: die übrige Folge bleibt „einziger-kandidat“', seit(d, 'd1'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')
  gleich('Teil mit Titel-Anker: Anker-Folge bleibt', seit(d, 'e0'), '{"titel":1,"grund":"titel","gesehen":"2026-11-02"}')
  gleich('Teil mit Titel-Anker: die übrige Folge bleibt „einziger-kandidat“', seit(d, 'e1'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')

  // Ein Jahr-Anker aus einem früheren Lauf (grund „jahr“) ist keiner: der Teil wird neu beurteilt.
  const j = korrigiere([{ s: 'j0', teil: 'TJ', erschienen: '2017', grund: 'jahr', titel: 2 }, einziger('j1', 'TJ', '2017')], beide, reihe())
  gleich('Teil mit altem Jahr-Urteil: die Rest-Folge wird neu beurteilt (zwei Folgen im Jahr von Titel 2 → Titel 2)', seit(j, 'j1'), '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}')
  gleich('Teil mit altem Jahr-Urteil: das alte Urteil selbst bleibt unangetastet', seit(j, 'j0'), '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}')

  // Folge ohne Seite gehört zu keinem Teil: bleibt, auch im falschen Jahr.
  const h = korrigiere([einziger('h1', null, '2017'), einziger('h2', null, '2017')], beide, reihe())
  gleich('Folgen ohne Seite bleiben unberührt, Folge 1', seit(h, 'h1'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')
  gleich('Folgen ohne Seite bleiben unberührt, Folge 2', seit(h, 'h2'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')

}

function pruefeMehrereTeile(): void {
  // Zwei Teile: das Jahr jedes Teils entscheidet für sich; der frühe Teil belegt Platz (Titel 2 hat nur 4 Folgen: 3 + 3 passen nicht).
  const klein = [titelDe(1, 2015, 4, 100), titelDe(2, 2017, 4, 100)]
  const z = korrigiere(
    [
      einziger('z1', 'TZb', '2017', { nr: 1 }),
      einziger('z2', 'TZb', '2017', { nr: 1 }),
      einziger('z3', 'TZb', '2017', { nr: 1 }),
      einziger('y1', 'TZa', '2017', { nr: 2 }),
      einziger('y2', 'TZa', '2017', { nr: 2 }),
      einziger('y3', 'TZa', '2017', { nr: 2 }),
    ],
    klein,
    reihe(),
  )
  gleich('Zwei Teile: der frühe Teil (Nr. 1) füllt Titel 2', [seit(z, 'z1'), seit(z, 'z3')], ['{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}', '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}'])
  gleich('Zwei Teile: der späte Teil (Nr. 2) passt nicht mehr hinein und bleibt offen', [seit(z, 'y1'), seit(z, 'y3')], [
    '{"grund":"offen","kandidaten":[1,2],"gesehen":"2026-11-02"}',
    '{"grund":"offen","kandidaten":[1,2],"gesehen":"2026-11-02"}',
  ])

}

function pruefeJahrUndAuftrag(): void {
  // Das Jahr kommt aus der jüngsten Beobachtung; fehlt es dort, aus einer älteren.
  const m = korrigiere([einziger('m1', 'TM', null, { aelter: '2017' }), einziger('m2', 'TM', null, { aelter: '2017' })], beide, reihe())
  gleich('Jahr fehlt an der jüngsten Beobachtung: die ältere liefert es, Teil wandert', [seit(m, 'm1'), seit(m, 'm2')], [
    '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}',
    '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}',
  ])
  const n = korrigiere([einziger('n1', 'TN', '2017', { aelter: '2015' }), einziger('n2', 'TN', '2017')], beide, reihe())
  gleich('Zwei Beobachtungen einer Folge: das Jahr der jüngeren zählt (2017, nicht 2015)', [seit(n, 'n1'), seit(n, 'n2')], [
    '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}',
    '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}',
  ])

  // Ohne jedes Jahr ist nichts zu beurteilen: unberührt.
  const o = korrigiere([einziger('o1', 'TO', null), einziger('o2', 'TO', null)], beide, reihe())
  gleich('Teil ohne Folgenjahr bleibt, Folge 1', seit(o, 'o1'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')
  gleich('Teil ohne Folgenjahr bleibt, Folge 2', seit(o, 'o2'), '{"titel":1,"grund":"einziger-kandidat","gesehen":"2026-11-02"}')

  // Rest-Folge „offen“ (kein einziger Kandidat): der Auftrag fehlt, der Teil wird nach dem Jahr entschieden oder bleibt offen.
  const p = korrigiere(
    [
      { s: 'p1', teil: 'TP', erschienen: '2017', grund: 'offen' },
      { s: 'p2', teil: 'TP', erschienen: '2017', grund: 'offen' },
    ],
    beide,
    reihe(),
  )
  gleich('Offene Folgen im Jahr der zweiten Staffel finden Titel 2', [seit(p, 'p1'), seit(p, 'p2')], [
    '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}',
    '{"titel":2,"grund":"jahr","gesehen":"2026-11-02"}',
  ])

  // Dieselbe Seitenkennung bei zwei Anbietern sind zwei Teile (je eine Folge: offen), nicht einer mit zwei Folgen (dann wanderte er in Titel 2).
  const q = korrigiere([einziger('q1', 'TQ', '2017'), einziger('q2', 'TQ', '2017', { plattform: 'netflix' })], beide, reihe())
  gleich('Gleiche Seitenkennung bei zwei Anbietern: zwei Teile, je Einzelfolge offen', [seit(q, 'q1'), seit(q, 'q2')], [
    '{"grund":"offen","kandidaten":[1,2],"gesehen":"2026-11-02"}',
    '{"grund":"offen","kandidaten":[1,2],"gesehen":"2026-11-02"}',
  ])

  // Ohne Reihe und ohne Auftrag (offene Folgen): die Kandidaten sind der Titel selbst.
  const w = korrigiere(
    [
      { s: 'w1', teil: 'TW', erschienen: '2017', grund: 'offen' },
      { s: 'w2', teil: 'TW', erschienen: '2017', grund: 'offen' },
    ],
    beide,
    new Map(),
  )
  gleich('Offene Folgen ohne Reihe: Kandidat ist nur der Kandidat der Folge', [seit(w, 'w1'), seit(w, 'w2')], [
    '{"grund":"offen","kandidaten":[1],"gesehen":"2026-11-02"}',
    '{"grund":"offen","kandidaten":[1],"gesehen":"2026-11-02"}',
  ])

  // Zwei verschiedene Auftragstitel in einem Teil: kein Auftrag, das Jahr 2015 entscheidet für Titel 1.
  const r = korrigiere([einziger('r1', 'TR', '2015'), einziger('r2', 'TR', '2015', { titel: 2 })], beide, reihe())
  gleich('Teil mit zwei verschiedenen Aufträgen hat keinen Auftrag: das Jahr entscheidet für beide', [seit(r, 'r1'), seit(r, 'r2')], [
    '{"titel":1,"grund":"jahr","gesehen":"2026-11-02"}',
    '{"titel":1,"grund":"jahr","gesehen":"2026-11-02"}',
  ])
}

// ---------- folgentitel-anker: folgentitelKern ----------
function pruefeFolgentitelKern(): void {
  gleich('folgentitelKern: Großbuchstaben und Satzzeichen fallen weg', folgentitelKern('Die Wahrheit!'), 'diewahrheit')
  gleich('folgentitelKern: Umlaut zählt als Grundbuchstabe', folgentitelKern('Über Ärger'), 'uberarger')
  gleich('folgentitelKern: Akzent zählt als Grundbuchstabe', folgentitelKern('Café'), 'cafe')
  gleich('folgentitelKern: weicher Trennstrich zählt nicht', folgentitelKern('Ab­sturz'), 'absturz')
  gleich('folgentitelKern: Ziffern bleiben', folgentitelKern('Folge 7: Das Ende'), 'folge7dasende')
  gleich('folgentitelKern: ß bleibt ein Buchstabe', folgentitelKern('Straße'), 'straße')
  gleich('folgentitelKern: japanische Zeichen bleiben', folgentitelKern('進撃 の 巨人'), '進撃の巨人')
  gleich('folgentitelKern: nur Satzzeichen ergibt leer', folgentitelKern('… !?'), '')
  gleich('folgentitelKern: null ergibt leer, nicht „null“', folgentitelKern(null), '')
  gleich('folgentitelKern: undefined ergibt leer, nicht „undefined“', folgentitelKern(undefined), '')
  gleich('folgentitelKern: leerer Text', folgentitelKern(''), '')
  gleich('folgentitelKern: zwei Schreibweisen desselben Titels haben denselben Kern', folgentitelKern('Zwölf  Gründe – Teil 2') === folgentitelKern('zwolf grunde, teil 2'), true)
}

// ---------- folgenzahl-erklaerung: folgenzahlAusnahme ----------
const serie = (episodes: number, jpYear?: number): Title => ({ id: 1, episodes, jpYear }) as unknown as Title
const termin = (episodeCount: number, extra: Record<string, unknown> = {}): Release =>
  ({
    titleId: 1,
    releaseType: 'episode',
    schedule: { episodeCount },
    ...extra,
  }) as unknown as Release
const teil = (format: string, episodes: number, extra: Partial<FranchiseTeil> = {}): FranchiseTeil => ({ format, episodes, ...extra })

function pruefeFolgenzahlAusnahme(): void {
  const ausnahme = (t: Title, r: Release[], laenge: number, teile: FranchiseTeil[], liste: string[] = []) => folgenzahlAusnahme(t, r, laenge, teile, liste)
  // Ohne Überhang: keine Ausnahme nötig. Grenze: gleich n zählt nicht, n + 1 schon.
  gleich('folgenzahlAusnahme: Anbieterzahl gleich der Folgenzahl ist kein Überhang', ausnahme(serie(13), [termin(13)], 13, [teil('TV', 13)]), undefined)
  gleich('folgenzahlAusnahme: keine Termine, Liste so lang wie episodes', ausnahme(serie(13), [], 13, []), undefined)
  gleich('folgenzahlAusnahme: Anbieterzahl gleich der Folgenzahl, Franchise ohne weitere Teile → kein Überhang, keine Ausnahme', ausnahme(serie(13), [termin(13)], 13, []), undefined)
  gleich('folgenzahlAusnahme: eine mehr als episodes ohne Franchise-Erklärung', ausnahme(serie(13), [termin(14)], 13, []), undefined)
  // Gantz: 13 + eine zweite Serie mit 13.
  gleich('folgenzahlAusnahme: alle Serien-Staffeln des Franchise (13 + 13 = 26)', ausnahme(serie(13), [termin(26)], 13, [teil('TV', 13)]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: ONA zählt wie TV', ausnahme(serie(13), [termin(26)], 13, [teil('ONA', 13)]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: eine Zahl daneben (27) ist keine Ausnahme', ausnahme(serie(13), [termin(27)], 13, [teil('TV', 13)]), undefined)
  gleich('folgenzahlAusnahme: zwei Serien-Teile 13 + 12 = 25 mehr', ausnahme(serie(13), [termin(38)], 13, [teil('TV', 13), teil('TV', 12)]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: Disc-Termine zählen nicht', ausnahme(serie(13), [termin(26, { releaseType: 'disc' })], 13, [teil('TV', 13)]), undefined)
  // Länge der Folgenliste wie ein Termin.
  gleich('folgenzahlAusnahme: Listenlänge 26 bei 13 Folgen, passende Serie', ausnahme(serie(13), [], 26, [teil('TV', 13)]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: Listenlänge 27 passt nicht', ausnahme(serie(13), [], 27, [teil('TV', 13)]), undefined)
  gleich('folgenzahlAusnahme: Listenlänge gleich episodes ist kein Überhang', ausnahme(serie(13), [], 13, []), undefined)
  // Jede Zahl muss erklärt sein.
  gleich('folgenzahlAusnahme: eine erklärte und eine unerklärte Zahl → keine Ausnahme', ausnahme(serie(13), [termin(26), termin(40)], 13, [teil('TV', 13)]), undefined)
  gleich('folgenzahlAusnahme: zwei erklärte Zahlen → Ausnahme', ausnahme(serie(13), [termin(26), termin(26)], 13, [teil('TV', 13)]), 'anbieter-franchise')
  // Remake: Cat’s Eye, 36 + zweite Serie 37 = 73; das Remake 15 Jahre später fehlt in der Summe.
  const katze = serie(36, 2000)
  gleich('folgenzahlAusnahme: Remake genau 15 Jahre später fehlt in der Summe', ausnahme(katze, [termin(73)], 36, [teil('TV', 37, { jahr: 2001 }), teil('TV', 24, { jahr: 2015 })]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: die Anbieterzahl darf auch das Remake mitzählen (36 + 37 + 24 = 97)', ausnahme(katze, [termin(97)], 36, [teil('TV', 37, { jahr: 2001 }), teil('TV', 24, { jahr: 2015 })]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: 14 Jahre später ist noch eine Fortsetzung, die Summe passt nicht', ausnahme(katze, [termin(73)], 36, [teil('TV', 37, { jahr: 2001 }), teil('TV', 24, { jahr: 2014 })]), undefined)
  gleich('folgenzahlAusnahme: ohne Jahr gilt ein Teil nie als Remake', ausnahme(katze, [termin(73)], 36, [teil('TV', 37, { jahr: 2001 }), teil('TV', 24)]), undefined)
  // Zugaben: OVA und Special, höchstens zwei zusammen.
  const wolf = serie(26)
  gleich('folgenzahlAusnahme: eine OVA mit 4 Folgen', ausnahme(wolf, [termin(30)], 26, [teil('OVA', 4)]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: OVA 4 + Special 2 = 6 mehr', ausnahme(wolf, [termin(32)], 26, [teil('OVA', 4), teil('SPECIAL', 2)]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: nur eine der beiden Zugaben (2) reicht für sich', ausnahme(wolf, [termin(28)], 26, [teil('OVA', 4), teil('SPECIAL', 2)]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: drei Zugaben zusammen (4 + 2 + 1 = 7) sind zu viele', ausnahme(wolf, [termin(33)], 26, [teil('OVA', 4), teil('SPECIAL', 2), teil('OVA', 1)]), undefined)
  gleich('folgenzahlAusnahme: zwei von drei Zugaben (4 + 1 = 5) gehen', ausnahme(wolf, [termin(31)], 26, [teil('OVA', 4), teil('SPECIAL', 2), teil('OVA', 1)]), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: ein Film ohne Listeneintrag ist keine Zugabe', ausnahme(wolf, [termin(27)], 26, [teil('MOVIE', 1, { namen: ['Finale Showdown'] })], []), undefined)
  // Filme zählen nur mit Listeneintrag desselben Titels.
  const overlord = serie(13)
  const film = teil('MOVIE', 1, { namen: ['Overlord: The Dark Hero'] })
  gleich('folgenzahlAusnahme: Film mit Listeneintrag (Endteil nach dem Doppelpunkt)', ausnahme(overlord, [termin(14)], 13, [film], ['The Dark Hero']), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: Film mit Listeneintrag (ganzer Name)', ausnahme(overlord, [termin(14)], 13, [film], ['Overlord - The Dark Hero']), 'anbieter-franchise')
  gleich('folgenzahlAusnahme: Film ohne passenden Listeneintrag', ausnahme(overlord, [termin(14)], 13, [film], ['Ein anderer Titel']), undefined)
  gleich('folgenzahlAusnahme: Listeneintrag unter sechs Zeichen belegt keinen Film', ausnahme(overlord, [termin(14)], 13, [teil('MOVIE', 1, { namen: ['Teil 1'] })], ['Teil 1']), undefined)
  gleich('folgenzahlAusnahme: Listeneintrag mit genau sechs Zeichen belegt', ausnahme(overlord, [termin(14)], 13, [teil('MOVIE', 1, { namen: ['Finale'] })], ['Finale']), 'anbieter-franchise')
  const zwei = [teil('MOVIE', 1, { namen: ['Finale'] }), teil('MOVIE', 1, { namen: ['Finale'] })]
  gleich('folgenzahlAusnahme: ein Listeneintrag belegt nur einen Film', ausnahme(overlord, [termin(15)], 13, zwei, ['Finale']), undefined)
  gleich('folgenzahlAusnahme: zwei Listeneinträge belegen zwei Filme', ausnahme(overlord, [termin(15)], 13, zwei, ['Finale', 'Finale']), 'anbieter-franchise')
  // Nur gemessene Sendetermine, keine Gesamtzahl.
  gleich('folgenzahlAusnahme: nur gesichtete Zahl → nur-gesichtet', ausnahme(serie(13), [termin(20, { schedule: { episodeCount: 20, episodeCountNurGesichtet: true } })], 13, []), 'nur-gesichtet')
  gleich(
    'folgenzahlAusnahme: gesichtete neben einer erklärten Zahl → die erklärte entscheidet',
    ausnahme(serie(13), [termin(99, { schedule: { episodeCount: 99, episodeCountNurGesichtet: true } }), termin(26)], 13, [teil('TV', 13)]),
    'anbieter-franchise',
  )
  gleich(
    'folgenzahlAusnahme: gesichtete neben einer unerklärten Zahl → keine Ausnahme',
    ausnahme(serie(13), [termin(20, { schedule: { episodeCount: 20, episodeCountNurGesichtet: true } }), termin(40)], 13, [teil('TV', 13)]),
    undefined,
  )
  gleich(
    'folgenzahlAusnahme: gesichtete Disc-Zahl zählt nicht',
    ausnahme(serie(13), [termin(20, { releaseType: 'disc', schedule: { episodeCount: 20, episodeCountNurGesichtet: true } })], 13, []),
    undefined,
  )
}

// ---------- staffel-folgen: zaehlungDerStaffel ----------
const zeile = (nr: number, von: number, bis?: number): StaffelPlanZeile => ({ nr, von, ...(bis !== undefined ? { bis } : {}), kennung: 900000 + nr })
const datei = (nummern: number[], de: [number, number][]): FolgenDatei => ({ f: nummern.map((n) => [n, `Folge ${n}`]), de })
const bis = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1)

function pruefeZaehlungDerStaffel(): void {
  gleich('zaehlungDerStaffel: abgeschlossene Staffel, alle Folgen deutsch', zaehlungDerStaffel(datei(bis(12), [[1, 12]]), zeile(1, 1, 12)), [12, 12])
  gleich('zaehlungDerStaffel: abgeschlossen, nur drei deutsche Folgen, Zeilen fehlen: Zählung bis zum Staffelende', zaehlungDerStaffel(datei(bis(10), [[3, 5]]), zeile(1, 1, 12)), [12, 3])
  gleich('zaehlungDerStaffel: abgeschlossen, Zeilen reichen genau bis zum Ende', zaehlungDerStaffel(datei(bis(12), [[3, 5]]), zeile(1, 1, 12)), [12, 3])
  gleich('zaehlungDerStaffel: Ende kommt aus bis − von + 1 (Staffel 5 bis 8 = 4)', zaehlungDerStaffel(datei([1, 2], []), zeile(2, 5, 8)), [4, 0])
  gleich('zaehlungDerStaffel: deutsche Folge hinter dem Staffelende hebt die Zahl an', zaehlungDerStaffel(datei(bis(4), [[1, 6]]), zeile(2, 5, 8)), [6, 6])
  gleich('zaehlungDerStaffel: offene Staffel trägt die dritte Stelle 1', zaehlungDerStaffel(datei(bis(5), [[1, 3]]), zeile(3, 13)), [5, 3, 1])
  gleich('zaehlungDerStaffel: offene Staffel ohne Zeilen reicht bis zur höchsten deutschen Folge', zaehlungDerStaffel(datei([], [[1, 4]]), zeile(3, 13)), [4, 4, 1])
  gleich('zaehlungDerStaffel: offene Staffel ohne Zeilen und ohne deutsche Folge zählt mindestens Folge 1', zaehlungDerStaffel(datei([], []), zeile(3, 13)), [1, 0, 1])
  gleich('zaehlungDerStaffel: abgeschlossene Staffel hat nur zwei Stellen', zaehlungDerStaffel(datei(bis(2), []), zeile(1, 1, 2)).length, 2)
  gleich('zaehlungDerStaffel: offene Staffel hat drei Stellen', zaehlungDerStaffel(datei(bis(2), []), zeile(1, 1)).length, 3)
}

// ---------- staffel-nummern: reiheJeTitel ----------
function pruefeReiheJeTitel(): void {
  const a = [{ id: 11, name: 'A 1' }, { id: 12, name: 'A 2' }]
  const b = [{ id: 21, name: 'B 1' }]
  const reihen = { 'reihe-a': a, 'reihe-b': b }
  const je = reiheJeTitel(reihen)
  gleich('reiheJeTitel: eine Zeile je Glied aller Reihen', je.size, 3)
  pruefe('reiheJeTitel: erstes Glied von A zeigt auf die Reihe A selbst', je.get(11) === a)
  pruefe('reiheJeTitel: zweites Glied von A zeigt auf dieselbe Reihe', je.get(12) === a)
  pruefe('reiheJeTitel: das Glied von B zeigt auf B, nicht auf A', je.get(21) === b)
  gleich('reiheJeTitel: unbekannte Kennung hat keine Reihe', je.get(99), undefined)
  gleich('reiheJeTitel: ohne Reihen leere Zuordnung', reiheJeTitel({}).size, 0)
  const doppelt = reiheJeTitel({ 'reihe-a': [{ id: 5, name: 'x' }], 'reihe-b': [{ id: 5, name: 'y' }, { id: 6, name: 'z' }] })
  gleich('reiheJeTitel: ein Titel in zwei Reihen: die spätere gewinnt', doppelt.get(5)?.map((m) => m.name), ['y', 'z'])
  gleich('reiheJeTitel: eine leere Reihe trägt keine Glieder bei', reiheJeTitel({ 'reihe-a': [] }).size, 0)
}

// ---------- rohfolgen-zeile: seiteDer ----------
function pruefeSeiteDer(): void {
  gleich('seiteDer: leere Gruppe hat keine Seite', seiteDer([]), null)
  gleich('seiteDer: eine Folge mit Seite', seiteDer([{ seiten_kennung: 'B0AAAAAAAA' }]), 'B0AAAAAAAA')
  gleich('seiteDer: alle Folgen nennen dieselbe Seite', seiteDer([{ seiten_kennung: 'B0AAAAAAAA' }, { seiten_kennung: 'B0AAAAAAAA' }]), 'B0AAAAAAAA')
  gleich('seiteDer: zwei verschiedene Seiten → keine', seiteDer([{ seiten_kennung: 'B0AAAAAAAA' }, { seiten_kennung: 'B0BBBBBBBB' }]), null)
  gleich('seiteDer: eine Folge ohne Kennung (null) neben einer mit → keine', seiteDer([{ seiten_kennung: 'B0AAAAAAAA' }, { seiten_kennung: null }]), null)
  gleich('seiteDer: eine Folge ohne Feld neben einer mit → keine', seiteDer([{ seiten_kennung: 'B0AAAAAAAA' }, {}]), null)
  gleich('seiteDer: alle Kennungen null → keine Seite', seiteDer([{ seiten_kennung: null }, { seiten_kennung: null }]), null)
  gleich('seiteDer: leere Kennung → keine Seite', seiteDer([{ seiten_kennung: '' }]), null)
  gleich('seiteDer: Feld fehlt überall → keine Seite', seiteDer([{}, {}]), null)
}

// ---------- prime-meldung-riegel: adresseVerneint ----------
function pruefeAdresseVerneint(): void {
  const dp = 'https://www.amazon.de/dp/B0AAAAAAAA'
  const check = (extra: Partial<DubCheck> & Record<string, unknown>): DubCheck => ({ anilistId: 1, platform: 'primevideo', url: dp, ...extra }) as DubCheck
  const verneint = (checks: DubCheck[], id = 1, plattform = 'primevideo', adresse: string | null = dp) => adresseVerneint(checks, id, plattform, adresse)
  gleich('adresseVerneint: available false verneint', verneint([check({ available: false })]), true)
  gleich('adresseVerneint: dub false verneint', verneint([check({ dub: false })]), true)
  gleich('adresseVerneint: dub true verneint nicht', verneint([check({ dub: true })]), false)
  gleich('adresseVerneint: available true verneint nicht', verneint([check({ available: true, dub: true })]), false)
  gleich('adresseVerneint: ein Beleg ohne Urteil verneint nicht', verneint([check({})]), false)
  gleich('adresseVerneint: leere Liste', verneint([]), false)
  gleich('adresseVerneint: Nein-Beleg eines anderen Titels zählt nicht', verneint([check({ anilistId: 2, available: false })]), false)
  gleich('adresseVerneint: Nein-Beleg einer anderen Plattform zählt nicht', verneint([check({ platform: 'netflix', available: false })]), false)
  gleich('adresseVerneint: Nein-Beleg einer anderen Seite zählt nicht', verneint([check({ url: 'https://www.amazon.de/dp/B0BBBBBBBB', available: false })]), false)
  gleich('adresseVerneint: Nein-Beleg ohne Adresse zählt nicht', verneint([check({ url: '', available: false })]), false)
  gleich('adresseVerneint: Meldung ohne Adresse (null) wird nie verneint', verneint([check({ available: false })], 1, 'primevideo', null), false)
  gleich('adresseVerneint: Meldung mit leerer Adresse wird nie verneint', verneint([check({ available: false })], 1, 'primevideo', ''), false)
  gleich(
    'adresseVerneint: dieselbe Seite in anderer Schreibweise (gp/video/detail ohne www)',
    verneint([check({ url: 'https://amazon.de/gp/video/detail/B0AAAAAAAA', dub: false })]),
    true,
  )
  gleich(
    'adresseVerneint: jeder Beleg zählt, nicht nur der erste (Ja auf der Seite, Nein auf der Seite danach)',
    verneint([check({ dub: true }), check({ available: false })]),
    true,
  )
  gleich(
    'adresseVerneint: ein Ja derselben Seite hebt ein Nein nicht auf',
    verneint([check({ available: false }), check({ dub: true })]),
    true,
  )
  gleich(
    'adresseVerneint: erst ein fremder Titel, dann der eigene Nein-Beleg',
    verneint([check({ anilistId: 2, dub: true }), check({ dub: false })]),
    true,
  )
}

// ---------- prime-wartet-termin: nurWegOhneSeite ----------
function pruefeNurWegOhneSeite(): void {
  const seite = 'https://www.amazon.de/dp/B0AAAAAAAA'
  gleich('nurWegOhneSeite: keine Belege → false', nurWegOhneSeite([]), false)
  gleich('nurWegOhneSeite: ein „weg“ ohne Adresse', nurWegOhneSeite([{ available: false }]), true)
  gleich('nurWegOhneSeite: ein „weg“ mit leerer Adresse', nurWegOhneSeite([{ available: false, url: '' }]), true)
  gleich('nurWegOhneSeite: ein „weg“ mit Amazon-Suchseite (/s?k=)', nurWegOhneSeite([{ available: false, url: 'https://www.amazon.de/s?k=Chrono+Crusade' }]), true)
  gleich('nurWegOhneSeite: ein „weg“ mit Suchpfad (/search)', nurWegOhneSeite([{ available: false, url: 'https://www.primevideo.com/search?phrase=x' }]), true)
  gleich('nurWegOhneSeite: ein „weg“ mit bloßer Startseite', nurWegOhneSeite([{ available: false, url: 'https://www.amazon.de/' }]), true)
  gleich('nurWegOhneSeite: ein „weg“ mit unlesbarer Adresse', nurWegOhneSeite([{ available: false, url: 'keine adresse' }]), true)
  gleich('nurWegOhneSeite: ein „weg“ mit Titelseite → false', nurWegOhneSeite([{ available: false, url: seite }]), false)
  gleich('nurWegOhneSeite: ein Beleg „vorhanden“ → false', nurWegOhneSeite([{ available: true }]), false)
  gleich('nurWegOhneSeite: ein Beleg ohne Urteil → false', nurWegOhneSeite([{}]), false)
  gleich('nurWegOhneSeite: zwei „weg“ ohne Seite', nurWegOhneSeite([{ available: false }, { available: false, url: 'https://www.amazon.de/s?k=x' }]), true)
  gleich('nurWegOhneSeite: ein „weg“ ohne Seite, ein „weg“ mit Titelseite → false', nurWegOhneSeite([{ available: false }, { available: false, url: seite }]), false)
  gleich('nurWegOhneSeite: ein „weg“ ohne Seite, ein „vorhanden“ → false', nurWegOhneSeite([{ available: false }, { available: true }]), false)
  gleich('nurWegOhneSeite: „weg“ nur als dub false (available fehlt) → false', nurWegOhneSeite([{}, { available: false }]), false)
}

// ---------- pruefbare-adresse: istPruefbareAdresse ----------
function pruefeIstPruefbareAdresse(): void {
  gleich('istPruefbareAdresse: undefined', istPruefbareAdresse(undefined), false)
  gleich('istPruefbareAdresse: leer', istPruefbareAdresse(''), false)
  gleich('istPruefbareAdresse: https', istPruefbareAdresse('https://example.org/a'), true)
  gleich('istPruefbareAdresse: http', istPruefbareAdresse('http://example.org'), true)
  gleich('istPruefbareAdresse: Großschreibung des Schemas', istPruefbareAdresse('HTTPS://EXAMPLE.ORG'), true)
  gleich('istPruefbareAdresse: ftp ist nicht abrufbar', istPruefbareAdresse('ftp://example.org/a'), false)
  gleich('istPruefbareAdresse: mailto', istPruefbareAdresse('mailto:a@example.org'), false)
  gleich('istPruefbareAdresse: javascript', istPruefbareAdresse('javascript:alert(1)'), false)
  gleich('istPruefbareAdresse: file', istPruefbareAdresse('file:///etc/hosts'), false)
  gleich('istPruefbareAdresse: Text ohne Schema', istPruefbareAdresse('example.org/a'), false)
  gleich('istPruefbareAdresse: schemalose Adresse mit //', istPruefbareAdresse('//example.org/a'), false)
  gleich('istPruefbareAdresse: freier Text', istPruefbareAdresse('kein Link'), false)
}

// ---------- verzeichnis-buchstabe: buchstabenLabel ----------
function pruefeBuchstabenLabel(): void {
  gleich('buchstabenLabel: Ziffernschlüssel zeigt „0–9“ mit Halbgeviertstrich', buchstabenLabel('0-9'), '0–9')
  gleich('buchstabenLabel: a', buchstabenLabel('a'), 'A')
  gleich('buchstabenLabel: z', buchstabenLabel('z'), 'Z')
  gleich('buchstabenLabel: schon groß bleibt groß', buchstabenLabel('M'), 'M')
  gleich('buchstabenLabel: der Ziffernschlüssel mit Halbgeviertstrich ist kein Schlüssel und bleibt, wie er ist', buchstabenLabel('0–9'), '0–9')
  gleich('buchstabenLabel: ein anderer Ziffernschlüssel wird nur großgeschrieben', buchstabenLabel('1-9'), '1-9')
}

try {
  pruefeTeilImFenster()
  pruefeTeilMitAnker()
  pruefeMehrereTeile()
  pruefeJahrUndAuftrag()
  pruefeFolgentitelKern()
  pruefeFolgenzahlAusnahme()
  pruefeZaehlungDerStaffel()
  pruefeReiheJeTitel()
  pruefeSeiteDer()
  pruefeAdresseVerneint()
  pruefeNurWegOhneSeite()
  pruefeIstPruefbareAdresse()
  pruefeBuchstabenLabel()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-t: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-t: alle Prüfungen bestanden')
