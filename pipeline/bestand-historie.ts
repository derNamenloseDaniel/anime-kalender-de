/**
 * Was jeder Lauf am Bestand wirklich verändert hat — Zeile für Zeile.
 *
 * ## Warum es das braucht
 *
 * Am 26.08.2026 gingen an einem Abend zweimal Meldungen verloren, ohne dass es
 * jemand bemerkt hätte: Der Übernahme-Lauf hakte 508 Disney-Meldungen ab und
 * schrieb daraus einen einzigen Eintrag, und 216 One-Piece-Meldungen wurden
 * abgehakt, ohne je zu einem Urteil zu werden. Beide Male sah der Lauf grün aus.
 * Gefunden hat es Daniel, weil ihm eine Zahl in der Oberfläche komisch vorkam.
 *
 * Sein Auftrag danach: „stell sicher, dass wann immer automatische läufe unseren
 * bestand aktualisieren eine historie angelegt wird von dem tatsächlichen delta,
 * und du es dir für die nächsten paar tage vornimmst dieses delta zu überwachen."
 *
 * ## Was hier steht
 *
 * Je Lauf eine Zeile in `data/bestand-historie.jsonl` mit den Kennzahlen und
 * dem Unterschied zur vorigen. Eine Zeile ist billig, und die Datei ist damit
 * das Gedächtnis, das dem Datensatz selbst fehlt: Er kennt nur seinen jetzigen
 * Zustand, nie den Weg dorthin.
 *
 * **Auffälliges wird benannt, nicht nur gezählt.** Ein Bestand, der schrumpft,
 * ist der Normalfall bei aufgeräumten Verweisen und der Alarmfall bei
 * verlorenen Belegen — beides sieht in einer Zahl gleich aus. Deshalb steht in
 * `auffaellig` im Klartext, was zu prüfen wäre.
 *
 * **Jeder verlorene Weg wird einzeln eingeordnet (24.12.2026, `lib/bestand-verluste.ts`), in jedem Lauf.** Summen verschwiegen 12
 * verlorene Joyn-Wege, weil 12 andere dazukamen. Dafür trägt die Zeile `stand` (Prüfsumme der Titeldatei, gegen die der nächste Lauf
 * vergleicht), `verloren` (was ohne Beleg fehlt) und `zurueck` (früher Verlorenes, das wieder da ist).
 *
 * **Verworfene Läufe zählen nicht (19.10.2026).** Die Zeile entsteht vor der Entscheidung von `commit-data.sh`. Wird der Bau
 * danach nicht ausgeliefert oder ohne Titel neu gebaut, markieren `--verwerfen` bzw. `--ersetzen` sie mit `verworfen: true`;
 * Vergleich und Wache überspringen sie (`pipeline/lib/historie-zeilen.ts`).
 *
 * ## Aufruf
 *
 *   npx tsx pipeline/bestand-historie.ts [--lauf <name>] [--verwerfen | --ersetzen]
 *
 * Läuft nach `data:build`, liest nur den ausgelieferten Datensatz und schreibt
 * eine Zeile an. `--verwerfen` markiert nur die letzte Zeile des laufenden Laufs,
 * `--ersetzen` markiert sie und misst den Bestand neu.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Title } from '../shared/types.ts'
import { belegGruende, entfernterBelegSchluessel, findeAuffaelliges, kanalTitelMenge, messen, neueBelege, type Kennzahlen, type LinkAbgaenge } from './lib/bestand-delta.ts'
import { kuerzeZeilen, staffelParameter } from './lib/bestand-betroffen.ts'
import { ausHead, verschwunden, type Stand } from './lib/bestand-fehlt.ts'
import { abgangsGrund, seitenOhneWeiterleitung } from './lib/bestand-seiten.ts'
import { ladeAlteSeiten, ladeEigeneAk } from './lib/alte-seiten.ts'
import { ladeUmzug } from './bau/umzug.ts'
import type { DataMeta } from '../shared/meta-typ.ts'
import { bestandAusCommit, handBelegFuer, linkAbgaenge, linkLage } from './lib/bestand-link-abgang.ts'
import { betroffeneZeilen, klassifiziereVerluste, verlorenAus, verlustBefunde, wiederDa, type ProtokollEintrag, type Quellen, type Verluste } from './lib/bestand-verluste.ts'
import { vergleichsstand } from './lib/bestand-vergleichsstand.ts'
import { ladeGewollteWege } from './lib/wege-gewollt-entfernt.ts'
import { juengsteJeKern, type LinkBefund } from './lib/link-befund.ts'
import { ladeGewerteteBefunde } from './lib/netflix-404-gate.ts'
import { todayIso, toIsoDate } from '../shared/time.ts'
import { ladeVonHandBelegtAm } from './lib/verweise-von-hand.ts'
import { ladeBelegeEntfernt, sperrKern, type BelegEntfernt } from './lib/belege-entfernt.ts'
import { fehlendeTitelIds, titelAusCommit, umgeleiteteKennungen, verschobeneTitel, zusammengelegteTitel } from './lib/bestand-verschoben.ts'
import { aufschluesselStand, bestandsSumme, kopfCommit } from './lib/historie-basis.ts'
import { geltendeZeilen, letzteVerwerfen, offeneVerluste } from './lib/historie-zeilen.ts'
import { adressKern, ladeHandbelege } from './lib/dub-confirmed.ts'
import { mitGesperrten } from './lib/staffelseite-gesperrt.ts'
import { ROOT } from './lib/util.ts'

const DATEI = resolve(ROOT, 'data/bestand-historie.jsonl')
const DATEI_BELEGE_ENTFERNT = resolve(ROOT, 'data/belege-entfernt.yaml')
const DATEI_GEWOLLT = resolve(ROOT, 'data/wege-gewollt-entfernt.yaml')

const args = process.argv.slice(2)
const laufName = args[args.indexOf('--lauf') + 1] ?? process.env.GITHUB_WORKFLOW ?? 'lokal'
/** Nur im Actions-Lauf gesetzt; ohne sie gilt jede letzte Zeile als die des eigenen Laufs. */
const laufId = process.env.GITHUB_RUN_ID

function lies<T>(pfad: string, vorgabe: T): T {
  const p = resolve(ROOT, pfad)
  if (!existsSync(p)) return vorgabe
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as T
  } catch {
    return vorgabe
  }
}

/** Liest beim ersten Aufruf und behält das Ergebnis für den Lauf. */
function einmal<T>(laden: () => T): () => T {
  let wert: { t: T } | undefined
  return () => (wert ??= { t: laden() }).t
}

/** Der ausgelieferte Hauptbestand. */
const titelJetzt = einmal((): Title[] => {
  const roh = lies<Title[] | Record<string, Title>>('public/data/titles.json', [])
  return Array.isArray(roh) ? roh : Object.values(roh)
})
/** Der Hauptbestand in `HEAD`, also vor diesem Bau. */
const titelAusgeliefert = einmal(() => ausHead<Title>(ROOT, 'titles'))
const summeJetzt = einmal(() => bestandsSumme(ROOT))
/** Samt gesperrter Staffelseiten: Gefragt wird hier nach genau einer Adresse oder nach Kanal-Titeln, nie nach „nicht verfügbar“ je Anbieter. */
const handbelege = einmal(() => mitGesperrten(ladeHandbelege()))
const gewollteWege = einmal(() => ladeGewollteWege(DATEI_GEWOLLT))
/** Beide Listen gewollter Entzüge: `belege-entfernt.yaml` sperrt den Beleg, `wege-gewollt-entfernt.yaml` erklärt nur. */
const entzogene = einmal((): BelegEntfernt[] => [...ladeBelegeEntfernt(DATEI_BELEGE_ENTFERNT), ...gewollteWege().gueltig])
const protokoll = einmal(() => lies<{ verweise?: ProtokollEintrag[]; belegWege?: ProtokollEintrag[] }>('data/verweise-entfernt.json', {}))
const linkBefunde = einmal(() => juengsteJeKern(ladeGewerteteBefunde(todayIso()).befunde))

function messenAusDateien(): Kennzahlen {
  return messen({
    titel: titelJetzt(),
    releases: lies<unknown[]>('public/data/releases.json', []),
    termine: lies<unknown[]>('public/data/events.json', []),
    entfernt: protokoll(),
    kanal: kanalTitelMenge(handbelege()),
    belegeEntfernt: entzogene(),
  })
}

/** Titel und Grund der gewollt entfernten Belege, für die ℹ-Zeilen der Wache. */
function belegGruendeAusDateien(): Record<string, string> {
  return belegGruende(entzogene(), titelJetzt())
}

/** Was einen Verlust dieses Laufs erklären kann, aus den Dateien; teure Quellen erst, wenn ein Weg danach fragt. */
function verlustQuellen(jetzt: Kennzahlen, vorher: Kennzahlen & { zeitpunkt: string }): Quellen {
  const neu = new Set(neueBelege(jetzt, vorher))
  const neuEntzogen = entzogene().filter((e) => neu.has(entfernterBelegSchluessel(e)))
  const gleicherWeg = (a: string, b: string) => sperrKern(a) === sperrKern(b) && staffelParameter(a) === staffelParameter(b)
  const hand = einmal(() => ({ belege: handbelege(), vonHandBelegtAm: ladeVonHandBelegtAm() }))
  return {
    handNein: (id, anbieter, url) => {
      const b = handBelegFuer(handbelege().filter((x) => x.anilistId === id && staffelParameter(x.url) === staffelParameter(url)), id, anbieter, url)
      return b && (b.available === false || b.dub === false) ? `Handbeleg ${b.checkedAt ?? 'ohne Datum'}: ${b.available === false ? 'nicht verfügbar' : 'kein Deutsch'}` : undefined
    },
    entzogen: (id, url) => neuEntzogen.find((e) => e.anilistId === id && gleicherWeg(e.url, url))?.grund,
    linkTot: (id, anbieter, url) => {
      const { b, tot } = linkLage(linkBefunde(), hand(), id, anbieter, url)
      return tot ? `link-check ${b?.status} am ${b?.geprueftAm ?? '?'}` : undefined
    },
    kanal: kanalTitelMenge(handbelege()),
    protokoll: [...(protokoll().verweise ?? []), ...(protokoll().belegWege ?? [])],
    seit: toIsoDate(new Date(vorher.zeitpunkt)),
    ohneSynchro: einmal(() => new Set(lies<Title[]>('public/data/ohne-synchro.json', []).map((t) => t.id))),
    umgeleitet: einmal(() => new Set(umgeleiteteKennungen(lies<{ titel?: number[][] }>('data/kennungen.json', {}).titel ?? []))),
  }
}

/** Die Verluste seit der vorigen Zeile, Weg für Weg; `passt` heißt, der Vergleichsstand trägt genau deren Zahlen. Dieselbe Titeldatei wie zuletzt (die meisten Läufe) hat keine. */
function verlusteSeit(jetzt: Kennzahlen, vorher: Kennzahlen & { zeitpunkt: string; stand?: unknown }): { verluste: Verluste; passt: boolean } {
  if (vorher.stand && vorher.stand === summeJetzt()) return { verluste: { wege: [], titel: [], ohneJa: [], neinOffen: [] }, passt: true }
  const { bestand, passt } = vergleichsstand(ROOT, vorher)
  return { verluste: klassifiziereVerluste(bestand, titelJetzt(), verlustQuellen(jetzt, vorher)), passt }
}

/** Was die Wache nicht prüfen konnte, steht als Hinweis in der Zeile; ohne Lücke leer. */
function luecken(seit: ReturnType<typeof verlusteSeit> | undefined): string[] {
  const aus = gewollteWege().maengel.map((m) => `wege-gewollt-entfernt.yaml zählt nicht: ${m}`)
  if (seit && !seit.passt) {
    const offen = verlorenAus(seit.verluste).length
    aus.push(`Wege nicht einzeln eingeordnet: kein lesbarer Stand passt zur vorigen Zeile, nur Zähler verglichen${offen ? ` (gegen den Ersatzstand fehlen ${offen} ohne Beleg)` : ''}`)
  }
  return aus
}

/** Titel, die seit dem letzten Commit aus dem Hauptbestand fehlen: verschoben nach `ohne-synchro.json`, gewollt zusammengelegt (`zuAk`) und die Kennungen aller; gelesen wird nur, wenn der Hauptbestand schrumpfte. */
function abgangSeitCommit(schrumpft: boolean, stand: string): { verschoben: string[]; zusammengelegt: string[]; weg: number[] } {
  if (!schrumpft) return { verschoben: [], zusammengelegt: [], weg: [] }
  const vorher = titelAusCommit(ROOT, stand)
  const kennungen = lies<{ titel?: number[][] }>('data/kennungen.json', {}).titel ?? []
  return {
    verschoben: verschobeneTitel(vorher, titelJetzt(), lies<Title[]>('public/data/ohne-synchro.json', [])),
    zusammengelegt: zusammengelegteTitel(vorher, titelJetzt(), kennungen),
    weg: fehlendeTitelIds(vorher, titelJetzt()),
  }
}

/** Synchro-Belege, die seit dem letzten Commit fehlen, nach Linkprüfung begründet oder nicht; gelesen wird nur, wenn die Urteile sanken. */
function linkAbgangSeitCommit(sinkt: boolean, stand: string): LinkAbgaenge {
  if (!sinkt) return { begruendet: [], unerklaert: [] }
  const hand = { belege: handbelege(), vonHandBelegtAm: ladeVonHandBelegtAm() }
  return linkAbgaenge(bestandAusCommit(ROOT, stand), titelJetzt(), ladeGewerteteBefunde(todayIso()).befunde, hand)
}

/** Titel, Anbieter und Änderung hinter einem roten Befund (höchstens 20 Zeilen); gelesen wird nur bei Befund. */
function betroffen(rot: boolean, verluste: Verluste | undefined): string[] | undefined {
  if (!rot || !verluste) return undefined
  const jeKern = juengsteJeKern(lies<Record<string, LinkBefund>>('data/link-check.json', {}))
  const befundZu = (url: string) => {
    const b = jeKern.get(adressKern(url))
    return b ? `link-check: ${b.status} am ${b.geprueftAm ?? '?'}` : undefined
  }
  const zeilen = kuerzeZeilen(betroffeneZeilen(verluste, befundZu))
  return zeilen.length ? zeilen : undefined
}

/** Titel und kommende Termine, die gegenüber dem ausgelieferten Stand (`HEAD`) fehlen, je mit Grund. */
function verschwundenSeitAuslieferung(): string[] {
  const vorher: Stand = { titel: titelAusgeliefert(), releases: ausHead(ROOT, 'releases') }
  const jetzt: Stand = { titel: titelJetzt(), releases: lies<Stand['releases']>('public/data/releases.json', []) }
  const kennungen = lies<{ titel?: number[][] }>('data/kennungen.json', {}).titel ?? []
  const erklaert = new Set([...lies<Title[]>('public/data/ohne-synchro.json', []).map((x) => x.id), ...umgeleiteteKennungen(kennungen)])
  return verschwunden({ vorher, jetzt, erklaert, zurueckgestellt: lies<Partial<DataMeta>>('public/data/meta.json', {}).quarantaene ?? [], heute: todayIso() })
}

/** Titelseiten, die es gegenüber dem ausgelieferten Stand (`HEAD`) nicht mehr gibt und die nirgendwohin führen. */
function seitenSeitAuslieferung(): ReturnType<typeof seitenOhneWeiterleitung> {
  const westlich = [...lies<Title[]>('public/data/cartoons.json', []), ...lies<Title[]>('public/data/animationsfilme.json', [])]
  const kennungen = lies<{ titel?: number[][] }>('data/kennungen.json', {}).titel ?? []
  return seitenOhneWeiterleitung({
    vorher: [...titelAusgeliefert(), ...ausHead<Title>(ROOT, 'cartoons'), ...ausHead<Title>(ROOT, 'animationsfilme')],
    jetzt: [...titelJetzt(), ...westlich],
    erreichbar: new Set([...umgeleiteteKennungen(kennungen), ...[...titelJetzt(), ...westlich, ...lies<Title[]>('public/data/ohne-synchro.json', [])].map((t) => t.id)]),
    umzug: ladeUmzug(),
    alteSeiten: ladeAlteSeiten(),
    akJeTitel: ladeEigeneAk(),
    grund: abgangsGrund(lies('data/cartoons.json', {}), lies('data/animationsfilme.json', {}), todayIso()),
  })
}

const dateiText = () => (existsSync(DATEI) ? readFileSync(DATEI, 'utf8') : '')

/** Markiert die letzte Zeile des laufenden Laufs als verworfen; sonst bleibt die Datei, wie sie ist. */
function verwirfLetzte(): void {
  const text = dateiText()
  const neu = letzteVerwerfen(text, laufId)
  if (neu !== text) writeFileSync(DATEI, neu)
  console.log(neu !== text ? '[historie] letzte Zeile als verworfen markiert' : '[historie] keine Zeile dieses Laufs zu verwerfen')
}

if (args.includes('--verwerfen') || args.includes('--ersetzen')) verwirfLetzte()

if (!args.includes('--verwerfen')) {
  const jetzt = messenAusDateien()
  const bisher = geltendeZeilen(dateiText())
  const vorher = (bisher.at(-1) ?? null) as (Kennzahlen & { zeitpunkt: string }) | null
  const seit = vorher ? verlusteSeit(jetzt, vorher) : undefined
  const einzeln = seit?.passt ? seit.verluste : undefined
  /* Rückfall auf die Zähler: Nur dann werden die Erklärungen dafür gelesen. */
  const nurZaehler = !!vorher && !einzeln
  const stand = aufschluesselStand(ROOT, vorher)
  const abgang = abgangSeitCommit(nurZaehler && jetzt.titel < vorher.titel, stand)
  const link = linkAbgangSeitCommit(nurZaehler && jetzt.mitUrteil < vorher.mitUrteil, stand)
  const { auffaellig, erklaert } = findeAuffaelliges(jetzt, vorher, abgang.verschoben, belegGruendeAusDateien(), link, abgang.zusammengelegt, einzeln && verlustBefunde(einzeln))
  erklaert.push(...luecken(seit))
  auffaellig.push(...verschwundenSeitAuslieferung())
  const seiten = seitenSeitAuslieferung()
  auffaellig.push(...seiten.auffaellig)
  erklaert.push(...seiten.erklaert)
  const titelWeg = einzeln ? einzeln.titel.map((t) => t.id).slice(0, 10) : abgang.weg
  const verloren = einzeln ? verlorenAus(einzeln) : []
  const zurueck = wiederDa(offeneVerluste(bisher), titelJetzt())

  const zeile = {
    zeitpunkt: new Date().toISOString(),
    lauf: laufName,
    laufId,
    basis: kopfCommit(ROOT),
    stand: summeJetzt(),
    ...jetzt,
    delta: vorher
      ? {
          titel: jetzt.titel - vorher.titel,
          verweise: jetzt.verweise - vorher.verweise,
          mitUrteil: jetzt.mitUrteil - vorher.mitUrteil,
          ohneUrteil: jetzt.ohneUrteil - vorher.ohneUrteil,
          titelMitSynchro: jetzt.titelMitSynchro - vorher.titelMitSynchro,
          releases: jetzt.releases - vorher.releases,
          termine: jetzt.termine - vorher.termine,
        }
      : null,
    auffaellig: auffaellig.length ? auffaellig : undefined,
    erklaert: erklaert.length ? erklaert : undefined,
    betroffen: betroffen(auffaellig.length > 0, seit?.verluste),
    titelWeg: titelWeg.length ? titelWeg : undefined,
    verloren: verloren.length ? verloren : undefined,
    zurueck: zurueck.length ? zurueck : undefined,
  }

  appendFileSync(DATEI, JSON.stringify(zeile) + '\n')

  const d = zeile.delta
  console.log(
    `[historie] ${jetzt.titel} Titel, ${jetzt.mitUrteil} Urteile, ${jetzt.ohneUrteil} offen` +
      (d
        ? ` — Delta: Titel ${d.titel >= 0 ? '+' : ''}${d.titel}, Urteile ${d.mitUrteil >= 0 ? '+' : ''}${d.mitUrteil}, offen ${d.ohneUrteil >= 0 ? '+' : ''}${d.ohneUrteil}`
        : ' — erste Zeile'),
  )
  if (erklaert.length) console.log(`[historie] ℹ  erklärt: ${erklaert.join('; ')}`)
  if (auffaellig.length) console.log(`[historie] ⚠  ${auffaellig.join('; ')}`)
}
