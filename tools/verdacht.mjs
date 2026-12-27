/**
 * **Verdachtsfälle gehören in die Prüfliste, nicht in eine Markdown-Datei.**
 *
 * `pipeline/tonspur-verdacht.ts` findet Verweise, bei denen die Streaming
 * Availability API ihre eigene Aussage **zurückgenommen** hat: früher deutscher
 * Ton, jetzt keiner mehr. Bis zum 31.08.2026 landeten sie nur in
 * `daniel-zum-abarbeiten/listen/13-tonspur-verdacht.md` — einer Datei, die Daniel
 * neben der Erweiterung hätte abarbeiten müssen.
 *
 * **Ein Schweigen ist kein Verdacht.** Die erste Fassung fragte, ob die Quelle
 * unserem Bestand gerade widerspricht — das ergab 57 Dauerfälle, darunter
 * Dorohedoro, vollständig gemeldet und trotzdem als offen dargestellt. Daniels
 * Vorgabe: „motn sagt es gibt keine deutsche synchro -> nächster motn lauf sagt
 * auch keine de -> keine wiedervorlage."
 *
 * Sein Einwand: „das kann doch alles auf die prüfliste und mit extension
 * gecheckt werden oder nicht?" Kann es, und genau dort gehört es hin: Ein
 * Eintrag, der die Frage mitbringt und die Antwort in einem Klick entgegennimmt,
 * ist billig — einer, den man in einer zweiten Liste suchen muss, ist teuer.
 *
 * Die Listengeneratoren zeigen sonst nur, was **kein** Urteil hat
 * (`dub === undefined`). Ein Verdachtsfall hat eines, es ist nur womöglich
 * überholt. Deshalb dieser Umweg statt einer Änderung am Grundfilter.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { regeln } from './pruef-bestand.mjs'
import { ladeNeinFaelle } from '../pipeline/lib/nein-wiedervorlage-lesen.ts'
import { hoechsteEchteFolge } from '../pipeline/lib/dub-confirmed.ts'
import { belegBegrenzbar } from '../pipeline/lib/bereich-begrenzen.ts'
import { endetOhneDeutsch } from '../pipeline/bau/13-0-stand-vor-hinweis.ts'
import { jwDeutschSeit, trageDeutschSeitNach } from '../pipeline/lib/jw-deutsch-seit.ts'
import { todayIso } from '../shared/time.ts'
import { ladeUngemesseneFolgen, ungemessenHinweis } from './verdacht-ungemessene-folgen.mjs'

/**
 * **Vierte Quelle: von Hand erbetene Wiedervorlage** (`data/erneut-melden.yaml`, 21.09.2026).
 * Ein Eintrag gilt, bis eine Meldung nach seinem `seit` angekommen ist — dann trägt der neue
 * Beleg die Antwort, und der Titel fällt von selbst heraus. Trägt `raus` ein.
 * Das gilt auch für eine Meldung, die den vorhandenen Beleg nur wiederholt: `haengeBelegeAn` rückt dessen `checkedAt` vor
 * (`pipeline/lib/beleg-datum-vorruecken.ts`, 06.12.2026; vorher blieb sie wirkungslos, Kabaneri). Kreislauftest: `wiedervorlage-schliesst.test.mjs`.
 */
function vonHandErbetene(wurzel, plattform, raus) {
  try {
    const liste = yaml.load(readFileSync(resolve(wurzel, 'data/erneut-melden.yaml'), 'utf8')) ?? []
    const belege = yaml.load(readFileSync(resolve(wurzel, 'data/dub-confirmed.yaml'), 'utf8')) ?? []
    for (const w of liste) {
      if (w.platform !== plattform || raus.has(w.anilistId)) continue
      const zu = belege.filter((b) => b.anilistId === w.anilistId && b.platform === plattform)
      const neuer = zu.some((b) => gemessenAm(b) >= w.seit)
      if (neuer) continue
      /*
        Ein Kanal-Titel ist über Prime nicht zu klären — 139 der 367 Einträge, sonst eine Schleife (30.09.2026).
        Ausnahme `kanal: true` (Nachmessung 12.10.2026): Die Meldung schreibt jetzt `kanalMessung`, auch als Nein, und beendet die Wiedervorlage.
      */
      if (!w.kanal && zu.length && zu.every((b) => /Kanal-Titel|kein Beleg/i.test(String(b.note ?? '')))) continue
      /* `url`: eine belegte Titelseite, für einen Titel ohne Weg und ohne Termin beim Anbieter (20763, Issue 8043). */
      raus.set(w.anilistId, { wiedervorlage: w.grund, seit: w.seit, ...(w.vorrang ? { vorrang: w.vorrang } : {}), ...(w.url ? { url: w.url } : {}) })
    }
  } catch {
    /* Ohne Datei keine Wiedervorlage. */
  }
}

/** Erste Quelle: offene Einträge aus `data/tonspur-verdacht.json`. */
function ausTonspurVerdacht(wurzel, plattform, raus) {
  try {
    const roh = JSON.parse(readFileSync(resolve(wurzel, 'data/tonspur-verdacht.json'), 'utf8'))
    let belege = []
    try {
      belege = yaml.load(readFileSync(resolve(wurzel, 'data/dub-confirmed.yaml'), 'utf8')) ?? []
    } catch {
      /* Ohne Belegdatei schließt nichts. */
    }
    for (const v of Array.isArray(roh) ? roh : []) {
      if (v.erledigt || v.platform !== plattform) continue
      /* Eine Meldung nach `seit` beantwortet den Verdacht, wie bei der erbetenen Wiedervorlage (06.12.2026): `erledigt` setzt sonst nur eine Quelle, die wieder Deutsch nennt. */
      if (v.seit && belege.some((b) => b.anilistId === v.titleId && b.platform === plattform && gemessenAm(b) >= v.seit)) continue
      raus.set(v.titleId, { von: v.von, bis: v.bis, vorherSeit: v.vorherSeit, seit: v.seit })
    }
  } catch {
    /* Ohne Datei gibt es keine Verdachtsfälle — die Liste bleibt, wie sie war. */
  }
}

/**
 * **Zweite Quelle: Kanal-Meldungen, denen JustWatch widerspricht.**
 *
 * `pipeline/kanal-gegenprobe.ts` macht aus einer Kanal-Meldung ohne Deutsch
 * plus einer schweigenden zweiten Quelle ein belegtes Nein. Findet JustWatch
 * dort aber **deutschen Ton**, ist die Meldung ein Falschnegativ — der Fall, vor dem CLAUDE.md
 * warnt: Ohne Kanal-Abo zeigt Amazon die deutsche Tonspur gar nicht (14 von 45 solcher Meldungen
 * waren am 07.09.2026 falsch).
 *
 * Solche Titel gehören zurück auf die Prüfliste: ein Urteil, dem eine Quelle widerspricht.
 *
 * **Eigene Datei, nicht `tonspur-verdacht.json`:** Die schreibt ein anderer
 * Lauf komplett neu, und ein Eintrag darin wäre beim nächsten Durchgang weg —
 * dieselbe Falle, die am 09.09.2026 schon `data/adn-adressen.yaml` erwischt
 * hat.
 */
function ausKanalWiderspruch(wurzel, plattform, raus) {
  try {
    const roh = JSON.parse(readFileSync(resolve(wurzel, 'data/kanal-widerspruch.json'), 'utf8'))
    for (const v of Array.isArray(roh?.faelle) ? roh.faelle : []) {
      /*
        Eine zweite Ausgabe mit Deutsch ist kein Widerspruch zur Kanal-Seite —
        die erneut vorzulegen zeigt wieder kein Deutsch. Sie wird gesucht
        (`extension-offene-amazon.mjs`, 14.09.2026).
      */
      if (v.platform !== plattform || raus.has(v.titleId) || v.art === 'andere-ausgabe') continue
      raus.set(v.titleId, { kanalWiderspruch: v.quelle ?? 'JustWatch', seit: v.seit })
    }
  } catch {
    /* Noch kein Lauf, keine Widersprüche. */
  }
}

/**
 * **Dritte Quelle: Belege, deren Folgen über den Titel hinausreichen.**
 *
 * Ein Handbeleg „Folge 1–22" an einem Titel mit 21 Folgen trägt die Zählung des Anbieters, nicht
 * unsere (FGO Babylonia: Netflix zählt Episode 0 mit). Aufgelöst wird das über die Folgentitel —
 * und die schickt die Erweiterung nur für Seiten, die über die Prüfliste geöffnet werden. Am
 * 13.09.2026 standen acht solcher Belege seit Tagen als „wartet auf Folgentitel" im Footer.
 *
 * Gerechnet wird dasselbe wie in `check:logic` — ist ein Fall zugeordnet, fällt er dort heraus
 * und damit hier von selbst von der Liste.
 */
function ausAnbieterZaehlung(wurzel, plattform, raus) {
  try {
    const titel = JSON.parse(readFileSync(resolve(wurzel, 'public/data/titles.json'), 'utf8'))
    const nachId = new Map((Array.isArray(titel) ? titel : Object.values(titel)).map((t) => [t.id, t]))
    const belege = yaml.load(readFileSync(resolve(wurzel, 'data/dub-confirmed.yaml'), 'utf8')) ?? []
    /*
      Es gilt der jüngste Beleg je Titel und Adresse (Solo Leveling, 17.09.2026):
      Ein alter Beleg mit Folgen bis 13 hielt den Titel auf der Liste, obwohl drei
      neuere Meldungen die ganze Staffel belegten — Daniel sollte endlos neu melden.
    */
    const juengster = new Map()
    for (const b of belege) {
      if (b.platform !== plattform) continue
      const k = `${b.anilistId} ${String(b.url ?? '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/(gp\/video\/detail|dp)\//, '/')}`
      const alt = juengster.get(k)
      if (!alt || String(b.checkedAt ?? '') >= String(alt.checkedAt ?? '')) juengster.set(k, b)
    }
    for (const b of juengster.values()) {
      if (raus.has(b.anilistId)) continue
      const n = nachId.get(b.anilistId)?.episodes ?? 0
      /* Sonderfolgen des Anbieters (Higurashi Kai Folge 25) zählen nicht, wie in `check:logic`. */
      const bis = Math.max(0, ...(b.dubRanges ?? []).map((r) => hoechsteEchteFolge(r, b.sonderfolgen ?? [])))
      /* Nur eine Zusatzfolge mehr (Miraculous, Disney+ 27 statt 26): Der Bau begrenzt den Bereich, eine neue Messung ergäbe dieselbe Zahl. */
      if (n > 0 && bis > n && !belegBegrenzbar(b, nachId)) raus.set(b.anilistId, { anbieterZaehlung: { bis, folgen: n } })
    }
  } catch {
    /* Ohne Titel oder Belege gibt es nichts zu vergleichen. */
  }
}

/** Fünfte Quelle: laufende Synchro (`laufendeSynchro`), nur für Titel ohne früheren Fall. */
function ausLaufenderSynchro(wurzel, plattform, raus) {
  try {
    const titel = JSON.parse(readFileSync(resolve(wurzel, 'public/data/titles.json'), 'utf8'))
    const belege = yaml.load(readFileSync(resolve(wurzel, 'data/dub-confirmed.yaml'), 'utf8')) ?? []
    const heute = todayIso()
    for (const [id, fall] of laufendeSynchro(belege, Array.isArray(titel) ? titel : Object.values(titel), plattform, heute)) {
      if (!raus.has(id)) raus.set(id, fall)
    }
  } catch {
    /* Ohne Titel oder Belege gibt es nichts nachzusehen. */
  }
}

/**
 * Offene Verdachtsfälle je Anbieter, als Menge von AniList-Kennungen.
 *
 * @param {string} wurzel Repo-Wurzel
 * @param {string} plattform `netflix`, `primevideo`, `disneyplus`
 * @returns {Map<number, {von: number, bis: number, seit: string}>}
 */
export function verdachtsfaelleBisher(wurzel, plattform) {
  const raus = new Map()
  ausTonspurVerdacht(wurzel, plattform, raus)
  ausKanalWiderspruch(wurzel, plattform, raus)
  ausAnbieterZaehlung(wurzel, plattform, raus)
  vonHandErbetene(wurzel, plattform, raus)
  ausLaufenderSynchro(wurzel, plattform, raus)
  for (const [id, fall] of justwatchWiderspruch(wurzel, plattform)) if (!raus.has(id)) raus.set(id, fall)
  return raus
}

/**
 * **Ein altes Nein, dem eine neuere Quelle widerspricht, gehört zurück auf die Prüfliste.**
 *
 * Ein Handbeleg hat Vorrang vor allem, was rät — auch dann, wenn er veraltet ist. „Rooster
 * Fighter" stand seit dem 26.08.2026 als „Disney+ meldet: nicht in deinem Gebiet verfügbar" im
 * Bestand; JustWatch nannte ab dem 17.09. Disney+ mit deutschem Ton, aniSearch die fertige
 * Synchro. Weil niemand neu prüfte, stand „0 von 12 erschienen" über einer vollständigen Synchro.
 * Hier wird nicht entschieden, wer recht hat — der Titel kommt auf die Liste, und die nächste
 * Meldung entscheidet.
 *
 * **„Neuer" heißt: neu gesagt, nicht neu abgerufen** (`jw-deutsch-seit.ts`, 24.12.2026). Bis dahin zählte das Datum des Abrufs,
 * und Descendants kam alle vier Wochen mit derselben, längst beantworteten Auskunft zurück.
 *
 * @returns {Map<number, {gegenauskunft: string, seit: string}>}
 */
export function justwatchWiderspruch(wurzel, plattform) {
  try {
    const belege = yaml.load(readFileSync(resolve(wurzel, 'data/dub-confirmed.yaml'), 'utf8')) ?? []
    return widerspruchInDaten(belege, ladeJwAuskunft(resolve(wurzel, 'data')), plattform)
  } catch {
    /* Ohne Belege oder JustWatch-Befunde gibt es nichts zu vergleichen. */
    return new Map()
  }
}

/** `justwatch-audio.json` samt dem belegten Beginn aus `jw-deutsch-seit.yaml` (fehlt die Datei, gilt das Abrufdatum). */
export function ladeJwAuskunft(datenOrdner) {
  const jw = JSON.parse(readFileSync(resolve(datenOrdner, 'justwatch-audio.json'), 'utf8'))
  const nachtrag = resolve(datenOrdner, 'jw-deutsch-seit.yaml')
  if (existsSync(nachtrag)) trageDeutschSeitNach(jw, yaml.load(readFileSync(nachtrag, 'utf8')))
  return jw
}

/**
 * Wann zuletzt nachgesehen wurde. Bei Kanal-Titeln ist die erneute Meldung „kein Deutsch“ kein Beleg und setzt nur `nachgemessenAm`
 * (`pipeline/lib/nein-nachmessung.ts`); die Frage ist damit trotzdem beantwortet (DRAMAtical Murder, 24.12.2026). Der Tag eines Artikels zählt nicht (`nurArtikel`).
 */
export function gemessenAm(b) {
  const [am, nach] = [b.nurArtikel ? '' : String(b.checkedAt ?? ''), String(b.nachgemessenAm ?? '')]
  return nach > am ? nach : am
}

/** Was unser Beleg sagt, für den Satz in der Erweiterung: nicht verfügbar, kein Deutsch, oder ab welcher Folge es fehlt. */
function neinStand(b) {
  if (b.available === false) return 'nicht verfügbar'
  const letzter = [...(b.dubRanges ?? [])].sort((x, y) => y.to - x.to)[0]
  if (!letzter) return 'kein Deutsch'
  return letzter.from === letzter.to ? `Folge ${letzter.to} ohne Deutsch` : `Folge ${letzter.from}–${letzter.to} ohne Deutsch`
}

/** Der Vergleich von `justwatchWiderspruch` an schon gelesenen Daten. */
export function widerspruchInDaten(belege, jw, plattform) {
  const raus = new Map()
  const jeTitel = new Map()
  for (const b of belege) {
    if (b.platform !== plattform || (b.dub === undefined && b.available === undefined)) continue
    jeTitel.set(b.anilistId, [...(jeTitel.get(b.anilistId) ?? []), b])
  }
  for (const [id, liste] of jeTitel) {
    const juengster = liste.reduce((a, b) => (String(b.checkedAt ?? '') >= String(a.checkedAt ?? '') ? b : a))
    /* Ein Stand mit Bereichsende Nein („Folgen 1-154 ja, 155-170 nein“) ist ein Nein wie `dub: false`: Black Clover hat `dub: true` und endet ohne Deutsch (N-828). */
    if (!endetOhneDeutsch(juengster) && juengster.available !== false) continue
    const seit = jwDeutschSeit(jw[String(id)], plattform)
    if (seit && seit > gemessenAm(juengster)) raus.set(id, { gegenauskunft: 'JustWatch', seit, stand: neinStand(juengster) })
  }
  return raus
}

/**
 * **Sechste Quelle: ein Nein, das neu gemessen werden soll** (`shared/nein-wiedervorlage.ts`, 12.10.2026).
 *
 * Ein belegtes Nein nahm den Verweis aus dem Datensatz, und damit fiel der Titel aus jeder Prüfliste: Kam die Synchro
 * später doch, merkte es niemand („Snowball Earth“). Der Titel kommt zurück, sobald der Kalender einen Termin des Anbieters zeigt
 * oder eine Ankündigung nach dem Nein deutschen Ton nennt; nach 28 Tagen nur, wenn das Nein vor dem Stichtag des Anbieters liegt
 * (13.12.2026, `NEIN_STICHTAG`). Der Beleg bleibt gültig; eine Meldung nach `seit` löst ihn ab oder bestätigt ihn.
 *
 * @param {import('../shared/nein-wiedervorlage.ts').NeinFall[]} faelle
 * @returns {Map<number, {neinFrist: {messAm: string, alterTage: number, grund: string, kachelAm?: string, anlass?: object, vorStichtag?: object}, seit: string, url?: string}>}
 */
export function neinFaelleJeTitel(faelle, plattform) {
  const raus = new Map()
  for (const f of faelle) {
    if (f.platform !== plattform || raus.has(f.titleId)) continue
    const { messAm, alterTage, grund, kachelAm, anlass, vorStichtag, url, zuletztAm, zuletztTage } = f
    const zuletzt = zuletztAm ? { zuletztAm, zuletztTage } : {}
    const neinFrist = { messAm, alterTage, grund, ...(kachelAm ? { kachelAm } : {}), ...(anlass ? { anlass } : {}), ...(vorStichtag ? { vorStichtag } : {}), ...zuletzt }
    raus.set(f.titleId, { neinFrist, seit: messAm, ...(url ? { url } : {}) })
  }
  return raus
}

/**
 * Wo ein Titel mit Wiedervorlage auf der Prüfliste steht: erst die laufende Synchro (ihr Nein ist eine Momentaufnahme,
 * die jede neue Folge widerlegt), dann nach Alter der Messung, das älteste zuerst; ohne Wiedervorlage danach.
 * @returns {[number, string]} Rang und Messdatum, aufsteigend sortieren
 */
export function verdachtRang(v) {
  if (!v) return [2, '']
  if (v.laufendeSynchro) return [0, v.laufendeSynchro.am]
  return [1, v.neinFrist?.messAm ?? v.seit ?? '']
}

const TAG = 86_400_000
const plusTage = (iso, n) => new Date(Date.parse(iso) + n * TAG).toISOString().slice(0, 10)

/**
 * **Fünfte Quelle: eine Synchro, die noch erscheint** (26.09.2026).
 *
 * Ein Handbeleg „Folge 1–2 deutsch, 3–13 nicht" friert eine wöchentlich erscheinende Synchro
 * ein: Der Titel hat ein Urteil, fällt aus der Prüfliste, und die Erweiterung zeigt „alles
 * gemeldet". Snowball Earth stand so bei Disney+ vom 20.09. an auf 1–2, bis Daniel am 26.09.
 * von selbst nachsah — deutsch bis Folge 6.
 *
 * Wieder vorgelegt wird, was **vorne deutsch und hinten nicht** ist, sieben Tage nach dem
 * jüngsten Beleg. Jede neue Meldung schiebt die Frist um eine Woche; ist die Synchro komplett,
 * endet der letzte Bereich deutsch und der Titel bleibt weg. Ausgenommen sind Titel, deren
 * japanische Ausstrahlung über ein Jahr zurückliegt — dort ist eine halbe Synchro ein
 * Endzustand, keine laufende.
 *
 * @returns {Map<number, {laufendeSynchro: {bis: number, am: string}, seit: string}>}
 */
export function laufendeSynchro(belege, titel, plattform, heute) {
  const jpEnde = new Map(titel.map((t) => [t.id, t.jpEnd ?? null]))
  const juengster = new Map()
  for (const b of belege) {
    if (b.platform !== plattform || !b.checkedAt) continue
    const k = `${b.anilistId} ${String(b.url ?? '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/(gp\/video\/detail|dp)\//, '/')}`
    const alt = juengster.get(k)
    if (!alt || String(b.checkedAt) >= String(alt.checkedAt)) juengster.set(k, b)
  }
  /*
    **Der jüngste Beleg des Titels schlägt einen älteren, der keine Adresse nennt.**

    Ein Beleg ohne Adresse spricht über den ganzen Weg — er ist die ungenauere Aussage, und
    eine jüngere, adressierte Aussage überholt ihn. Ohne diesen Schritt führte derselbe Titel
    zwei Spuren, und die ältere hielt die Wiedervorlage am Leben: Kill Blue stand als
    „Synchro läuft noch: am 2026-09-07 deutsch bis Folge 8" auf der Netflix-Liste, obwohl der
    Beleg vom 26.09. (mit Adresse) „Folgen 1–12 mit deutschem Ton" sagt. Daniel am 28.09.2026:
    „kill blue ist auf prüfliste, ist aber bereits gemeldet, also wie damit umgehen?"
  */
  const juengsteJeTitel = new Map()
  for (const b of belege) {
    if (b.platform !== plattform || !b.checkedAt) continue
    const alt = juengsteJeTitel.get(b.anilistId)
    if (!alt || String(b.checkedAt) >= String(alt.checkedAt)) juengsteJeTitel.set(b.anilistId, b)
  }
  const raus = new Map()
  for (const b of juengster.values()) {
    if (!b.url && juengsteJeTitel.get(b.anilistId) !== b) continue
    const bereiche = [...(b.dubRanges ?? [])].sort((x, y) => x.from - y.from)
    if (bereiche.length < 2 || bereiche[0].dub !== true || bereiche.at(-1).dub !== false) continue
    if (!jpEnde.has(b.anilistId)) continue
    const ende = jpEnde.get(b.anilistId)
    if (ende && ende < plusTage(heute, -365)) continue
    const faellig = plusTage(String(b.checkedAt), 7)
    if (faellig > heute) continue
    const bis = Math.max(...bereiche.filter((r) => r.dub).map((r) => r.to ?? 0))
    raus.set(b.anilistId, { laufendeSynchro: { bis, am: String(b.checkedAt) }, seit: faellig })
  }
  return raus
}

/** Die Felder eines Listeneintrags der Prime-Liste: der Satz im Kasten und, wo gesetzt, der Vorrang im Durchgang (1 = zuerst). */
export function verdachtsFelder(v) {
  return { erneut: verdachtHinweis(v), ...antwortAb(v), ...(v.vorrang ? { vorrang: v.vorrang } : {}) }
}

/**
 * Ab welchem Tag eine Meldung den Eintrag beantwortet. `tools/briefkasten-wache.mjs` findet damit Titel, die gemeldet sind und trotzdem
 * auf der Liste stehen. Die Meldung, aus der ein Nein stammt, beantwortet dessen Wiedervorlage nicht: Dort zählt erst der Anlass, der Tag
 * der verlässlichen Version oder der Tag nach der Messung. Eine Folgenzahl kann erst fehlen, seit der Titel beim Anbieter läuft.
 */
export function antwortAb(v) {
  if (v.folgenzahlFehlt) return { antwortAb: v.start ?? '2026-01-01' }
  if (v.neinFrist) return { antwortAb: neinAntwortAb(v.neinFrist) }
  return v.seit ? { antwortAb: v.seit } : {}
}

function neinAntwortAb({ messAm, zuletztAm, kachelAm, anlass, vorStichtag }) {
  return kachelAm ?? anlass?.am ?? vorStichtag?.ab ?? plusTage(zuletztAm ?? messAm, 1)
}

/** Je Titel der jüngste Starttag bei diesem Anbieter: Staffeln teilen sich eine Adresse, eine Meldung davor galt der vorigen. */
function starttage(wurzel, plattform) {
  const raus = new Map()
  const datei = resolve(wurzel, 'public/data/releases.json')
  if (!existsSync(datei)) return raus
  for (const r of JSON.parse(readFileSync(datei, 'utf8'))) {
    const tag = r.platform === plattform ? r.schedule?.firstEpisodeDate : undefined
    if (tag && tag > (raus.get(r.titleId) ?? '')) raus.set(r.titleId, tag)
  }
  return raus
}

/** Der Satz, der im Kasten der Erweiterung steht. */
export function verdachtHinweis(v) {
  /*
    Ein Kanal-Widerspruch ist die andere Richtung: Die Meldung sagte „kein
    Deutsch", eine zweite Quelle findet welches. Der Satz muss sagen, was zu tun
    ist — mit Kanal-Abo nachsehen.
  */
  if (v.wiedervorlage) return `Wiedervorlage: ${v.wiedervorlage} — bitte erneut melden`
  if (v.folgenzahlFehlt) return 'Folgenzahl fehlt: bitte alle Folgen melden, damit die Pille „N Fg.“ zeigt'
  if (v.ungemessen) return ungemessenHinweis(v.ungemessen)
  if (v.laufendeSynchro) {
    return `Synchro läuft noch: am ${v.laufendeSynchro.am} deutsch bis Folge ${v.laufendeSynchro.bis} — bitte erneut melden`
  }
  if (v.anbieterZaehlung) {
    return (
      `Zuordnung: Der Beleg nennt Folgen bis ${v.anbieterZaehlung.bis}, unser Titel hat ${v.anbieterZaehlung.folgen} — ` +
      `bitte die Folgen hier melden, damit ihre Titel zeigen, welche Folge wohin gehört`
    )
  }
  if (v.neinFrist) {
    const { messAm, alterTage, grund, kachelAm, anlass, vorStichtag, zuletztAm, zuletztTage } = v.neinFrist
    if (grund === 'kachel') return `Wiedervorlage: Unser Beleg vom ${messAm} sagt „nein“, seit ${kachelAm} nennt der Kalender hier einen Termin — bitte erneut melden`
    const nein = zuletztAm ? `„nein“ (zuerst ${messAm}, zuletzt ${zuletztAm})` : `„nein“ vom ${messAm}`
    if (grund === 'ankuendigung') return `Wiedervorlage: ${anlass.quelle} kündigt am ${anlass.am} deutschen Ton an (unser ${nein}) — bitte erneut melden`
    /* Ein Alter allein ist kein Grund mehr (13.12.2026), nur ein Nein aus der Zeit vor der verlässlichen Version kommt einmal zurück. */
    if (vorStichtag) return `Wiedervorlage: Das ${nein} stammt aus der Zeit vor Version ${vorStichtag.version}, bitte einmal nachmessen`
    /* Nach einer Nachmessung zählt die Frist von dort (07.12.2026: „vom 2026-09-09 ist 89 Tage alt“ verschwieg die Meldung vom 09.11.). */
    return zuletztAm
      ? `Wiedervorlage: Das „nein“ (zuerst ${messAm}, zuletzt ${zuletztAm}) ist ${zuletztTage} Tage alt — bitte erneut melden`
      : `Wiedervorlage: Das „nein“ vom ${messAm} ist ${alterTage} Tage alt — bitte erneut melden`
  }
  if (v.gegenauskunft) return `Wiedervorlage: Unser Beleg sagt „${v.stand ?? 'nicht da'}“, ${v.gegenauskunft} nennt hier seit ${v.seit} deutschen Ton — bitte erneut melden`
  if (v.kanalWiderspruch) {
    return (
      `Wiedervorlage: Die Meldung sagt „kein Deutsch", ${v.kanalWiderspruch} findet deutschen Ton — ` +
      `bei einem Kanal-Titel zeigt Prime ohne Abo keine deutsche Tonspur, bitte mit Abo gegenprüfen`
    )
  }
  return (
    `Wiedervorlage: Eine zweite Quelle nannte hier seit ${v.vorherSeit} deutschen Ton ` +
    `und tut es seit ${v.seit} nicht mehr — bitte gegenprüfen`
  )
}

/**
 * Offene Verdachtsfälle je Anbieter (Titelkennung → Fall): die bisherigen Quellen plus, wo die Regeln
 * `erweitert` schalten, die Pillen mit Haken und ohne Folgenzahl (`pipeline/pillen-luecken.ts`).
 *
 * @param {string} wurzel Repo-Wurzel
 * @param {string} plattform `netflix`, `primevideo`, `disneyplus`
 */
export function verdachtsfaelle(wurzel, plattform) {
  const raus = verdachtsfaelleBisher(wurzel, plattform)
  for (const [id, fall] of neinFaelleJeTitel(ladeNeinFaelle(wurzel), plattform)) if (!raus.has(id)) raus.set(id, fall)
  if (!regeln(wurzel).erweitert) return raus
  for (const [id, fall] of ladeUngemesseneFolgen(wurzel, plattform, todayIso())) if (!raus.has(id)) raus.set(id, fall)
  try {
    const start = starttage(wurzel, plattform)
    for (const l of JSON.parse(readFileSync(resolve(wurzel, 'data/pillen-luecken.json'), 'utf8'))) {
      /* Mit `handGrund` kann eine Meldung die Lücke nicht schließen (`pipeline/lib/pillen-luecken-hand.ts`): Handliste, keine Wiedervorlage. */
      if (l.plattform === plattform && !l.handGrund && !raus.has(l.titleId)) raus.set(l.titleId, { folgenzahlFehlt: true, start: start.get(l.titleId) })
    }
  } catch {
    /* Ohne die Messdatei gibt es keine Folgenzahl-Lücken. */
  }
  return raus
}
