/**
 * Die Titel, über die die Prüflisten der Erweiterung laufen (Netflix, Disney+, Prime).
 *
 * Drei Bestände: der Hauptbestand (`titles.json`), die Cartoons aus TMDB (`cartoons.json`, Kennung negativ) und die westlichen
 * Filme (`animationsfilme.json`, seit 27.12.2026, Regeln in `pipeline/lib/pruef-filme.ts`). Reihenfolge: `rangVon`. Alle tragen Anbieter-Pillen; bei den Cartoons fehlt jede
 * Sprachangabe, die Pillen haben dort weder Haken noch Folgenzahl (Messung 11.10.2026: 557 von 561
 * Netflix-, Prime- und Disney+-Wegen). Ihre Folgenzahl ist TMDBs Gesamtzahl — wie der Anbieter die
 * Staffeln schneidet, wissen wir nicht, daher der Hinweis am Eintrag (`eintragsInfo`).
 *
 * Gesteuert über `data/pruefliste-regeln.json`: `erweitert` schaltet Cartoons, Filme, Folgenzahl-Lücken und
 * Rangordnung zu (seit 11.10.2026 an); `vertrauen`/`ausblenden` blenden später Wege aus,
 * deren Angabe aus einer als vertrauenswürdig geprüften Quelle stammt. `PRUEFLISTE_ERWEITERT=1` bzw. `=0` schaltet
 * für eine Messung zu, ohne die Datei zu ändern. Wege der Cartoon-Stichprobe (`cartoon-jw-stichprobe.mjs`) tragen die
 * Quelle `cartoon-jw-stichprobe` und stehen bei `erweitert` vor allen anderen, ebenso gestartete Termine mit offener Sprache.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ladeNeinFaelle } from '../pipeline/lib/nein-wiedervorlage-lesen.ts'
import { faelligeTermine } from '../pipeline/lib/faellige-termine.ts'
import { istNeuerFilm, leseFilme, ohneGeteilteAdressen, waehleFilme } from '../pipeline/lib/pruef-filme.ts'
import { todayIso } from '../shared/time.ts'
import { PLATFORMS } from '../shared/types.ts'
import { istErweitert } from './pruef-schaltung.mjs'

export { brauchtUrteil, restStaffelWartet, wartet } from './offen-erschienen.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const zwischen = new Map()

/** Die Wege der JustWatch-Stichprobe für Cartoons (`tools/cartoon-jw-stichprobe.mjs`) als Schlüssel `Kennung|Anbieter`. */
function ladeStichprobe(wurzel) {
  try {
    const datei = JSON.parse(readFileSync(resolve(wurzel, 'data/cartoon-jw-stichprobe.json'), 'utf8'))
    return new Set(datei.eintraege.map((e) => `${e.id}|${e.plattform}`))
  } catch {
    return new Set()
  }
}

/** Wege, deren Termin vor höchstens 14 Tagen mit offener Sprache gestartet ist, als `Kennung|Anbieter`: Ob es Deutsch gibt, steht erst jetzt fest (GROTESQQQUE, 24.12.2026). */
export const offenGestartet = (events, heute = todayIso()) => new Set(faelligeTermine(events, heute).filter((e) => e.sprache === 'offen').map((e) => `${e.titleId}|${e.platform}`))

function ladeOffenGestartet(wurzel) {
  try {
    return offenGestartet(JSON.parse(readFileSync(resolve(wurzel, 'public/data/events.json'), 'utf8')))
  } catch {
    return new Set()
  }
}

/** Steht dieser Weg vor allen anderen? */
const zuerst = (t, plattform, r = regeln()) => inStichprobe(t, plattform, r) || Boolean(r.offenGestartet?.has(`${t.id}|${plattform}`))

/** Gehört dieser Cartoon-Weg zur Stichprobe? Nur bei `erweitert` (sonst ist die Menge leer). */
export const inStichprobe = (t, plattform, r = regeln()) => Boolean(t.cartoon && r.stichprobe?.has(`${t.id}|${plattform}`))

/** Die Regeln; fehlt die Datei, gilt die Liste wie bisher. */
export function regeln(wurzel = WURZEL) {
  if (zwischen.has(wurzel)) return zwischen.get(wurzel)
  let datei = {}
  try {
    datei = JSON.parse(readFileSync(resolve(wurzel, 'data/pruefliste-regeln.json'), 'utf8'))
  } catch {
    /* Ohne Regeldatei bleibt alles beim Alten. */
  }
  const erweitert = istErweitert(process.env.PRUEFLISTE_ERWEITERT, datei)
  const ergebnis = {
    erweitert,
    vertrauen: datei.vertrauen ?? {},
    ausblenden: datei.ausblenden ?? [],
    stichprobe: erweitert ? ladeStichprobe(wurzel) : new Set(),
    offenGestartet: erweitert ? ladeOffenGestartet(wurzel) : new Set(),
  }
  zwischen.set(wurzel, ergebnis)
  return ergebnis
}

function lies(wurzel, datei) {
  const roh = JSON.parse(readFileSync(resolve(wurzel, 'public/data', datei), 'utf8'))
  return Array.isArray(roh) ? roh : (roh.titles ?? Object.values(roh))
}

/** Die Anbieter, deren Prüfliste die Erweiterung führt. */
const LISTEN_ANBIETER = new Set(['netflix', 'primevideo', 'disneyplus'])

/** Prime-Listen führen Titelseiten (`/gp/video/detail/<ASIN>`); die aniSearch-Form `/dp/<ASIN>?tag=…` wird zu ihr. */
const titelseite = (url) => url.replace(/^https?:\/\/www\.amazon\.de\/dp\/([A-Z0-9]{10})\b.*$/, 'https://www.amazon.de/gp/video/detail/$1')

/**
 * Wege, die ein Nein aus dem Datensatz genommen hat und die neu gemessen werden sollen (`shared/nein-wiedervorlage.ts`).
 * Die Listen gehen von den Wegen eines Titels aus; ohne den Weg käme das Nein nie wieder vor. Der Weg trägt sein Nein
 * (`dub: false`) und die Adresse aus Beleg oder Gedächtnis; wie ein Verdachtsfall steht er trotz Urteil auf der Liste.
 */
function mitNeinWegen(titel, wurzel) {
  const faelle = ladeNeinFaelle(wurzel).filter((f) => f.url && LISTEN_ANBIETER.has(f.platform))
  return titel.map((t) => {
    const neu = faelle.filter((f) => f.titleId === t.id && !(t.streams ?? []).some((s) => s.platform === f.platform))
    if (!neu.length) return t
    return { ...t, streams: [...(t.streams ?? []), ...neu.map((f) => ({ platform: f.platform, url: titelseite(f.url), dub: false }))] }
  })
}

/** Der Hauptbestand, dazu die Wege mit einem Nein, das neu gemessen werden soll. */
export const ladeBestand = (wurzel) => mitNeinWegen(lies(wurzel, 'titles.json'), wurzel)

/** Die Cartoons, als solche gekennzeichnet; leer, solange die Regeln sie nicht zuschalten. */
export const ladeCartoons = (wurzel) =>
  regeln(wurzel).erweitert ? lies(wurzel, 'cartoons.json').map((t) => ({ ...t, cartoon: true })) : []

/**
 * Die Filme eines Anbieters mit den Wegen, die beantwortet sind oder jetzt gemessen werden sollen; leer, solange die Regeln sie nicht
 * zuschalten. `andere`: Hauptbestand und Cartoons (eine geteilte Adresse gehört ihnen), `erbeten`: Kennungen mit Wiedervorlage.
 * Liste und Prüfstand rufen beide hier auf, sonst zählte der Prüfstand wartende Filme als gemeldet.
 */
export function ladeFilme(wurzel, plattform, andere, erbeten) {
  const r = regeln(wurzel)
  if (!r.erweitert) return []
  const { filme, geteilt } = ohneGeteilteAdressen(leseFilme(wurzel), andere)
  const lautQuelle = (t, s) => r.ausblenden.includes(angabe(t, plattform, s, r).vertrauen)
  const { filme: gewaehlt, zahl } = waehleFilme(filme, plattform, { erbeten, lautQuelle })
  console.log(
    `Filme ${PLATFORMS[plattform].name}: ${zahl.offen} zu messen, ${zahl.wartend} warten auf einen Platz, ${zahl.lautQuelle} deutsch laut JustWatch (nicht auf der Liste), ` +
      `${zahl.beantwortet} beantwortet, ${zahl.ohneAdresse} ohne Adresse, ${geteilt.filter((s) => s.platform === plattform).length} an der Adresse eines anderen Titels`,
  )
  return gewaehlt
}

const ANBIETER_NAME = { netflix: /netflix/i, primevideo: /prime|amazon/i, disneyplus: /disney/i }

/**
 * Woher die Angabe zu diesem Weg stammt: JustWatch nennt den Anbieter mit deutschem Ton, TMDB führt ihn nur auf,
 * der Datensatz trägt ein Urteil. Ohne Urteil (`dub` fehlt) gibt es nichts, dem man trauen könnte: `keine` — außer bei
 * `dubQuelle: 'justwatch'` (JustWatch nennt „de“ an genau der Seite des Wegs, jeder Anbieter, `pipeline/lib/jw-seite.ts`;
 * mit `dubHintOnly` nur Hinweis): `justwatch-regel`. `weg` ist der Weg (`{ dub, dubQuelle }`), auch ein Listeneintrag mit diesen Feldern.
 */
function quelleVon(t, plattform, weg) {
  /* Nur der Anbieter selbst: „Amazon Video“ (Kauf) ist eine andere Seite als der Prime-Weg. */
  if (t.westfilm) return t.dubHinweis?.anbieter.includes(PLATFORMS[plattform].name) ? 'film-justwatch' : 'tmdb'
  if (!t.cartoon) {
    if (weg.dub !== undefined) return 'datensatz'
    return weg.dubQuelle === 'justwatch' ? 'justwatch-regel' : 'keine'
  }
  const genannt = (t.dubHinweis?.anbieter ?? []).some((n) => ANBIETER_NAME[plattform]?.test(n))
  return genannt ? 'justwatch' : 'tmdb'
}

/**
 * Quelle und Vertrauensstufe der Angabe, dazu die Warnung bei unscharfer Staffelzuordnung
 * (Daniel, 11.10.2026: „Avatar S?“ — unsere Staffel ≠ Staffeln des Anbieters).
 */
function angabe(t, plattform, weg, r) {
  const quelle = inStichprobe(t, plattform, r) ? 'cartoon-jw-stichprobe' : quelleVon(t, plattform, weg)
  return { quelle, vertrauen: quelle === 'keine' ? 'ungeprueft' : (r.vertrauen[quelle] ?? 'ungeprueft') }
}

/** Die Felder am Listeneintrag; ohne `erweitert` bleibt der Eintrag, wie er war. */
export function eintragsInfo(t, plattform, weg = {}, r = regeln()) {
  if (!r.erweitert) return {}
  const unscharf = t.cartoon && t.episodes > 1
  return {
    ...angabe(t, plattform, weg, r),
    ...(unscharf
      ? {
          staffelUnscharf: true,
          hinweis: `Staffeln unklar: TMDB zählt ${t.episodes} Folgen insgesamt, der Anbieter kann sie anders schneiden`,
        }
      : {}),
  }
}

/** Soll dieser Weg wegen einer vertrauenswürdigen Quelle nicht auf die Liste? Für Filme entscheidet das schon `ladeFilme`. */
export const ausgeblendet = (t, plattform, weg = {}, r = regeln()) => r.erweitert && !t.westfilm && r.ausblenden.includes(angabe(t, plattform, weg, r).vertrauen)

/**
 * Der Rang eines Titels: Hauptbestand, neue Filme (`istNeuerFilm`), Cartoons, ältere Filme; darin laufende und aktuelle zuerst, dann neuere vor älteren.
 * Ohne bekanntes Ende gilt ein Hauptbestandstitel als laufend, ein Cartoon als aktuell ab dem Vorjahr.
 * `vorn` (`zuerst`) steht vor allem anderen, damit Daniel die 100 zuerst abarbeitet.
 */
export function rangVon(t, heute = todayIso(), vorn = false) {
  if (vorn) return [-1, 0, -(t.jpYear ?? 0)]
  const jahr = Number(heute.slice(0, 4))
  const aktuell = t.jpEnd ? t.jpEnd >= heute : t.cartoon ? (t.jpYear ?? 0) >= jahr - 1 : true
  const bestand = t.westfilm ? (istNeuerFilm(t, heute) ? 1 : 3) : t.cartoon ? 2 : 0
  return [bestand, aktuell ? 0 : 1, -(t.jpYear ?? 0)]
}

const vergleicheRang = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

/** Die Einträge einer Karte `Adresse → [{ t, … }]` in Rang-Reihenfolge (nur erweitert); gleicher Rang behält die Reihenfolge. */
export function nachRang(karte, plattform) {
  if (!regeln().erweitert) return [...karte]
  const rang = (e) => rangVon(e.t, undefined, zuerst(e.t, plattform))
  const bester = (eintraege) => eintraege.map(rang).sort(vergleicheRang)[0]
  return [...karte].sort((a, b) => vergleicheRang(bester(a[1]), bester(b[1])))
}

/** Die Einträge einer fertigen Liste (`[Schlüssel, Eintrag]`) in Rang-Reihenfolge; Netflix-Schlüssel sind Zahlen und behalten sonst ihre Zahlenfolge. */
export function sortiereListe(liste, titel, plattform) {
  if (!regeln().erweitert) return liste
  const nachId = new Map(titel.map((t) => [t.id, t]))
  const rang = ([, wert]) =>
    (wert.staffeln ?? wert.eintraege ?? [])
      .map((x) => nachId.get(x.id))
      .filter(Boolean)
      .map((t) => rangVon(t, undefined, zuerst(t, plattform)))
      .sort(vergleicheRang)[0] ?? [4, 0, 0]
  return [...liste].sort((a, b) => vergleicheRang(rang(a), rang(b)))
}
