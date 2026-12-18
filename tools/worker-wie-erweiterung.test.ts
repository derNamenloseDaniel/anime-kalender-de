/**
 * **Prüfstand (Worker) und Erweiterung zählen dieselbe Arbeit** (13.12.2026).
 *
 * Anlass (Daniel, 13.12.2026 18:12, mit Bildern): Nach „alle durchgehen“ auf allen drei Seiten zeigte die Erweiterung Netflix 0,
 * Disney+ 0 offen („1 zurückgestellt bis 20.12.“), Amazon 2 offen + 4 Suchen. Die Laufstatus-Pillen (`?stand=1`) sagten dagegen
 * „Disney+ 1 Titel“ und „Amazon 4 Titel“; der Amazon-Klick führte zu „A Wild Last Boss Appeared! Staffel 2 · …K2XKR3“, schon gemeldet.
 *
 * Drei Fälle, je eine gemeinsame Fixture für beide Seiten:
 * 1. **Prime-Zwillinge:** Dieselbe Seite unter zwei Adressen (gleicher Grund, gleicher Titelkern) ist für die Erweiterung ein Auftrag
 *    (`akPrimeZwillinge`, `akPrimeOhneZwillinge`, `fertig()` in `amazon.js`). Der Worker zählte beide und wies auf den zweiten,
 *    nachdem der erste gemeldet war.
 * 2. **Disney+-Zurückstellung:** Die Erweiterung stellt Titel lokal 7 Tage zurück (`disney-durchgang.js`) und zählt sie nicht
 *    (`akDisneyZaehlung`); der Worker kannte nur Netflix-Zurückstellungen. Jetzt meldet `disney-zurueck-melden.js` die Menge.
 * 3. **Wiedervorlage, gemeldet, nicht übernommen:** Eine Meldung nach `seit`, die noch im Briefkasten wartet, erledigt die
 *    Wiedervorlage auch dann, wenn sie vor dem stündlichen Prüfstand-Bau kam. Die Prime-Erweiterung folgt den Zielen des Workers.
 *
 * Aufruf: `npx tsx tools/worker-wie-erweiterung.test.ts`
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import vm from 'node:vm'
import { rechnePruefstand, type Anbieter, type Zeile, type ZurueckZeile } from './worker-pruefstand-attrappe.ts'
import { pruefeZurueck } from '../worker/src/pruefung-zurueck.ts'
/* Prime-`ziel` trägt `autoplay=0` (F177, PR 6772); verglichen wird über dieselbe Funktion. */
import { primeUebersicht } from '../shared/prime-uebersicht.ts'
import { fileURLToPath } from 'node:url'

let fehler = 0
const pruefe = (bedingung: boolean, text: string) => {
  console.log(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}`)
  if (!bedingung) fehler++
}

const ordner = fileURLToPath(new URL('../extension', import.meta.url))
const lies = (datei: string) => readFileSync(join(ordner, datei), 'utf8')
const ERZEUGT = '2026-12-13T14:14:48.594Z'
const JETZT = Date.parse('2026-12-13T17:10:00Z')

/* ---------- 1. Prime-Zwillinge ---------- */
console.log('1. Prime: Zwillinge zählen einmal, ein gemeldeter Zwilling erledigt den anderen')
const BOSS_GRUND = 'Synchro läuft noch: am 2026-12-04 deutsch bis Folge 7 — bitte erneut melden'
const NACHT_GRUND = 'Wiedervorlage: Eine zweite Quelle nannte hier seit 2026-08-30 deutschen Ton und tut es seit 2026-09-02 nicht mehr — bitte gegenprüfen'
const BOSS = 'A Wild Last Boss Appeared! Staffel 2 (A Wild Last Boss Appeared! Season 2)'
const prime = (k: string) => `https://www.amazon.de/gp/video/detail/${k}`
const PRIME_ZIELE = [
  { url: prime('B0HJK2XKR3'), titel: `${BOSS} · …K2XKR3`, erneut: BOSS_GRUND, seit: '2026-12-11' },
  { url: prime('0OPTCDPN7UYNAUNUCD1KACDL6P'), titel: `${BOSS} · …ACDL6P`, erneut: BOSS_GRUND, seit: '2026-12-11' },
  { url: prime('0HGZCX1WR9YH6FJX0HXEO8182Y'), titel: 'Call of the Night · …O8182Y', erneut: NACHT_GRUND, seit: '2026-09-02' },
  { url: prime('B0B6FVJXST'), titel: 'Call of the Night · …FVJXST', erneut: NACHT_GRUND, seit: '2026-09-02' },
  { url: prime('B0TEST0001'), titel: 'Ohne Grund' },
  { url: prime('B0TEST0002'), titel: 'Anderer Titel', erneut: BOSS_GRUND, seit: '2026-12-11' },
]
/* Prime führt immer eine Suchliste (`suchAdressen`); dann ist `offen` Titel + Suchen, wie der Knopf der Erweiterung. */
const primeAnbieter: Anbieter = { name: 'Amazon', plattform: 'primevideo', offen: 6, gesamt: 6, gemeldet: 0, ziele: PRIME_ZIELE, suchAdressen: [] }
/* Der Durchgang meldete den Boss unter der zweiten Adresse, nach dem Prüfstand. */
const primeZeilen: Zeile[] = [{ plattform: 'primevideo', url: prime('0OPTCDPN7UYNAUNUCD1KACDL6P'), staffel: 2, uebernommen: 0, gemeldet_am: '2026-12-13T16:55:00Z' }]

/** Die Prime-Erweiterung im Sandkasten; `ziele` ist das gepackte Paket (`AK_OFFENE_AMAZON`), wie es beide Zwillinge kennt. */
function primeErweiterung(stand: unknown, paket: { url: string; titel: string; erneut?: string }[]) {
  const k: Record<string, any> = {
    Date: class extends Date {
      static now() {
        return JETZT
      }
    },
    Set,
    Map,
    Array,
    Object,
    String,
    Math,
    Number,
    Promise,
    JSON,
    WORKER: 'https://w.example/pruefung',
    BRIEFKASTEN_FRIST_MS: 60_000,
    briefkastenGeholtAm: 0,
    standZiele: null,
    frischGemeldet: new Set<string>(),
    suchliste: {},
    suchErledigt: {},
    liste: Object.fromEntries(paket.map((z) => [z.url.split('/').pop(), { titel: z.titel, url: z.url, eintraege: [], ...(z.erneut ? { erneut: z.erneut } : {}) }])),
    erledigt: {},
    briefkastenSeiten: null,
    briefkastenAdressen: null,
    briefkastenSuchen: null,
    briefkastenErwartungen: null,
    speicherSchreiben: async () => {},
    uebersichtZeichnen: () => {},
    nichtAngekommen: () => false,
    wiedervorlage: () => null,
    fetch: async (adresse: string) => {
      if (String(adresse).includes('zaehlen=1')) return { ok: true, json: async () => ({ adressen: [], gemeldet: [] }) }
      return { ok: true, json: async () => stand }
    },
  }
  k.globalThis = k
  k.akGemeldetSeit = async () => {}
  k.akPruefstandAm = ERZEUGT
  k.akPrimeAufraeumen = () => ({ bereinigt: {}, entfernt: 0 })
  const ctx = vm.createContext(k)
  for (const datei of ['pruefstand-zeit.js', 'prime-such-bruecke.js', 'prime-titelseite.js', 'prime-stand-ziele.js', 'prime-briefkasten.js', 'prime-listen-zeilen.js']) {
    vm.runInContext(lies(datei), ctx)
  }
  const q = lies('amazon.js')
  const schneide = (kopf: string) => {
    const a = q.indexOf(`\n  ${kopf}`)
    if (a < 0) throw new Error(`${kopf} nicht in amazon.js`)
    return q.slice(a, q.indexOf('\n  }\n', a) + 4)
  }
  const offeneZahl = /\n {2}const offeneZahl = .*\n/.exec(q)?.[0]
  const fertig = /\n {2}function fertig\(a\) .*\n/.exec(q)?.[0]
  if (!offeneZahl || !fertig) throw new Error('offeneZahl/fertig nicht in amazon.js')
  vm.runInContext([schneide('async function briefkastenHolen('), fertig, schneide('function fertigSelbst('), offeneZahl].join('\n'), ctx)
  return {
    holen: () => vm.runInContext('briefkastenHolen(true)', ctx) as Promise<void>,
    zahl: () => vm.runInContext('offeneZahl()', ctx) as number,
  }
}

{
  const worker = (await rechnePruefstand(primeZeilen, [primeAnbieter], ERZEUGT, [], [], JETZT)).anbieter[0]!
  const erw = primeErweiterung({ anbieter: [worker], pruefstandAm: ERZEUGT }, PRIME_ZIELE)
  await erw.holen()
  /* Erweiterung: Boss erledigt (Zwilling gemeldet), Call of the Night einmal, zwei Einzeltitel = 3. */
  pruefe(erw.zahl() === 3, `Erweiterung zählt 3 offene Prime-Titel: ${erw.zahl()}`)
  pruefe(worker.titel === erw.zahl(), `Worker-Titelzahl = Erweiterung: Worker ${worker.titel}, Erweiterung ${erw.zahl()}`)
  pruefe(worker.offen === erw.zahl(), `Worker-offen (ohne Suchen) = Erweiterung: ${worker.offen}`)
  pruefe(worker.ziel !== primeUebersicht(prime('B0HJK2XKR3')), `Ziel ist nicht der schon gemeldete Zwilling …K2XKR3: ${worker.ziel}`)
  pruefe(worker.ziel === primeUebersicht(prime('0HGZCX1WR9YH6FJX0HXEO8182Y')), `Ziel ist der erste offene Titel (Call of the Night): ${worker.ziel}`)
  pruefe(worker.ziele.some((z) => z.url === prime('B0HJK2XKR3')), 'der Zwilling bleibt in `ziele` (die Erweiterung hielte sonst seine Adresse für erledigt)')
  pruefe(worker.ziele.some((z) => z.url === prime('B0B6FVJXST')), 'der zweite offene Zwilling bleibt in `ziele`')
}

/* ---------- 2. Disney+-Zurückstellung ---------- */
console.log('2. Disney+: zurückgestellte Titel zählen beim Worker wie in der Erweiterung nicht')
const TAG = 24 * 3600 * 1000
const disney = (pfad: string) => `https://www.disneyplus.com/de-de/${pfad}`
const DISNEY_ZIELE = [
  { url: disney('movies/children-of-the-sea/PPmmokvapG3T'), titel: 'Children of the Sea', seit: '2026-11-11' },
  { url: disney('browse/entity-5973d358-1997-47d0-942d-e85b455ed9db'), titel: 'Fire Force: Staffel 3', seit: '2026-11-09' },
  { url: disney('series/aoashi/27OVvACG0ySD'), titel: 'Aoashi', seit: '2026-11-09' },
]
const disneyAnbieter: Anbieter = { name: 'Disney+', plattform: 'disneyplus', offen: 3, gesamt: 3, gemeldet: 0, ziele: DISNEY_ZIELE }
/* Der Durchgang stellte zwei Titel heute zurück (Startseite bzw. „nicht in deinem Gebiet“), einen vor acht Tagen (abgelaufen). */
const gedaechtnis: Record<string, number> = {
  [DISNEY_ZIELE[0]!.url]: JETZT - 3600 * 1000,
  [DISNEY_ZIELE[1]!.url]: JETZT - 2 * 3600 * 1000,
  [DISNEY_ZIELE[2]!.url]: JETZT - 8 * TAG,
}
const dauer = { getItem: (k: string) => (k === 'ak-disney-zurueck' ? JSON.stringify(gedaechtnis) : null), setItem: () => {} }
const dk: Record<string, any> = { JSON, Math, Date, Intl, Object, Array, Number, String }
dk.globalThis = dk
vm.runInNewContext(lies('disney-durchgang.js'), dk)
try {
  vm.runInNewContext(lies('disney-zurueck-melden.js'), dk)
} catch (e) {
  console.log(`  (disney-zurueck-melden.js nicht ladbar: ${(e as Error).message})`)
}
{
  const eintraege = DISNEY_ZIELE.map((z) => ({ ...z, offen: 1, staffeln: [{ offen: true, folgen: 1 }] }))
  const zaehlung = dk.akDisneyZaehlung(eintraege, () => false, (u: string) => dk.akDisneyZurueckBis(dauer, u, JETZT))
  pruefe(zaehlung.offen === 1 && zaehlung.zurueck === 2, `Erweiterung: 1 offen, 2 zurückgestellt: ${JSON.stringify(zaehlung)}`)
  const rumpf = typeof dk.akDisneyZurueckRumpf === 'function' ? dk.akDisneyZurueckRumpf(dauer, JETZT) : null
  pruefe(rumpf?.plattform === 'disneyplus', `Erweiterung baut eine Meldung für Disney+: ${JSON.stringify(rumpf)}`)
  const geprueft = pruefeZurueck(rumpf ?? {}, JETZT)
  pruefe(!('status' in geprueft), `Worker nimmt die Disney+-Meldung an: ${JSON.stringify(geprueft).slice(0, 120)}`)
  const zeilen: ZurueckZeile[] = 'status' in geprueft ? [] : [{ plattform: geprueft.plattform, daten: JSON.stringify(geprueft.eintraege) }]
  const worker = (await rechnePruefstand([], [disneyAnbieter], ERZEUGT, [], zeilen, JETZT)).anbieter[0]!
  pruefe(worker.titel === zaehlung.offen, `Worker-Titelzahl = Erweiterung: Worker ${worker.titel}, Erweiterung ${zaehlung.offen}`)
  pruefe(worker.zurueck === zaehlung.zurueck, `Worker zählt die Zurückgestellten wie die Erweiterung: ${worker.zurueck}`)
  pruefe(worker.ziel === DISNEY_ZIELE[2]!.url, `Ziel ist der nicht zurückgestellte Titel (Aoashi): ${worker.ziel}`)
  pruefe(worker.ziele.length === 3, 'kein Ziel geht verloren (Zurückgestellte am Ende)')
}

/* ---------- 3. Wiedervorlage: gemeldet, noch nicht übernommen ---------- */
console.log('3. Wiedervorlage: wartende Meldung nach `seit` erledigt, ältere nicht')
{
  const ziele = [
    { url: prime('B0WIEDER01'), titel: 'Gemeldet vor dem Prüfstand', erneut: 'Wiedervorlage: Das „nein“ vom 2026-11-11 ist 32 Tage alt — bitte erneut melden', seit: '2026-11-11' },
    { url: prime('B0WIEDER02'), titel: 'Alte wartende Meldung', erneut: 'Wiedervorlage: Das „nein“ vom 2026-11-12 ist 31 Tage alt — bitte erneut melden', seit: '2026-11-12' },
  ]
  const zeilen: Zeile[] = [
    /* Nach `seit`, vor dem Prüfstand-Bau, noch nicht übernommen: Daniel hat geantwortet. */
    { plattform: 'primevideo', url: prime('B0WIEDER01'), staffel: 1, uebernommen: 0, gemeldet_am: '2026-12-13T12:00:00Z' },
    /* Vor `seit` und nie übernommen („7 statt 9“): beantwortet die Wiedervorlage nicht. */
    { plattform: 'primevideo', url: prime('B0WIEDER02'), staffel: 1, uebernommen: 0, gemeldet_am: '2026-10-01T12:00:00Z' },
  ]
  const anbieter: Anbieter = { name: 'Amazon', plattform: 'primevideo', offen: 2, gesamt: 2, gemeldet: 0, ziele }
  const worker = (await rechnePruefstand(zeilen, [anbieter], ERZEUGT, [], [], JETZT)).anbieter[0]!
  pruefe(worker.titel === 1, `Worker: nur die Wiedervorlage ohne neue Antwort ist offen: ${worker.titel}`)
  pruefe(worker.ziel === primeUebersicht(prime('B0WIEDER02')), `Ziel ist nicht der schon gemeldete Titel: ${worker.ziel}`)
  const erw = primeErweiterung({ anbieter: [worker], pruefstandAm: ERZEUGT }, ziele)
  await erw.holen()
  pruefe(erw.zahl() === worker.titel, `Erweiterung folgt: ${erw.zahl()} = Worker ${worker.titel}`)
}

if (fehler) {
  console.log(`\n${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
console.log('\nPrüfstand und Erweiterung zählen gleich (alle Fälle ok).')
