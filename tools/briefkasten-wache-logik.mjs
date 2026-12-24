/**
 * Urteil der Briefkasten-Wache: welche ungelisteten Adressen sind liegengeblieben?
 * Eigene Datei, damit die Entscheidung ohne Netz getestet werden kann (`briefkasten-wache.test.mjs`).
 */

/** Älteste `gemeldet_am` je Adresse aus der Listenabfrage. */
export function aeltesteJeAdresse(meldungen) {
  const aelteste = new Map()
  for (const m of meldungen) {
    const bisher = aelteste.get(m.url)
    if (!bisher || m.gemeldet_am < bisher) aelteste.set(m.url, m.gemeldet_am)
  }
  return aelteste
}

/**
 * Ungelistete Adressen, deren älteste Meldung vor `jetzt - stunden` liegt. Eine Adresse, die in
 * `meldungen` fehlt (Antwort abgeschnitten), hat kein bekanntes Alter und zählt nicht als alt.
 */
export function liegengeblieben(fehlend, meldungen, jetzt, stunden) {
  const grenze = new Date(jetzt - stunden * 36e5).toISOString()
  const aelteste = aeltesteJeAdresse(meldungen)
  return fehlend.filter((u) => aelteste.has(u) && aelteste.get(u) < grenze)
}

/**
 * Übernahme-Stau (18.10.2026): Vom 11. bis 18.10. kam keine Meldung im Datensatz an, und kein Lauf wurde rot. Befund, wenn die
 * jüngste Übernahme (`zuletzt` aus `data/meldungen-uebernahme.json`) älter als `stunden` ist und eine zuzuordnende Meldung
 * (Adresse in `fehlend`, also nicht in der Liste) seit mehr als `stunden` wartet. Liegende Meldungen stehen in der Liste und
 * zählen nicht; ohne Stempel kein Befund. Rückgabe: Alter der Übernahme in Stunden und Zahl der Wartenden, sonst null.
 */
export function uebernahmeStau(zuletzt, fehlend, meldungen, jetzt, stunden) {
  const grenze = jetzt - stunden * 36e5
  if (!zuletzt || Date.parse(zuletzt) >= grenze) return null
  const offen = new Set(fehlend)
  const wartend = meldungen.filter((m) => offen.has(m.url) && Date.parse(m.gemeldet_am) < grenze)
  return wartend.length ? { stunden: Math.floor((jetzt - Date.parse(zuletzt)) / 36e5), wartend: wartend.length } : null
}

export const OHNE_GRUND_TAGE = 7

/**
 * **Meldungen ohne Übernahme und ohne Grund** (24.12.2026, Issue 8065): Adressen, unter denen eine offene Meldung älter als
 * `tage` Tage liegt, die `data/meldungen-liegen.json` (`liegen.liegt`: Grund → Meldungsnummern) nicht nennt. `meldungen` ist die
 * Listenabfrage, also nur, was wirklich noch nicht übernommen ist; `bekannt` sind zurückgestellte Adressen mit eigenem Grund.
 */
export function ohneGrund(meldungen, liegen, bekannt, jetzt, tage = OHNE_GRUND_TAGE) {
  const mitGrund = new Set(Object.values(liegen.liegt ?? {}).flat())
  const grenze = new Date(jetzt - tage * 864e5).toISOString()
  return [...new Set(meldungen.filter((m) => !mitGrund.has(m.id) && !bekannt.has(m.url) && m.gemeldet_am < grenze).map((m) => m.url))]
}

/** Arten, die nur mitzählen oder einen Kalenderhinweis tragen, sind kein Fehler der Erweiterung. */
const KEIN_FEHLER = new Set(['wochenprogramm', 'durchgang-zaehlung'])
export const HAEUFUNG_AB = 3

/**
 * Gehäufte Vorfälle der Erweiterung (24.12.2026): gleiche Art beim gleichen Anbieter, gestern und heute zusammen mindestens `HAEUFUNG_AB`-mal.
 * `tage` aus `data/vorfall-zaehler.json` (`pipeline/lib/vorfall-zaehler.ts`). Einzelne Vorfälle sind normal.
 */
export function vorfallHaeufungen(tage, jetzt) {
  const summe = new Map()
  for (const tag of [jetzt - 864e5, jetzt].map((t) => new Date(t).toISOString().slice(0, 10)))
    for (const [k, n] of Object.entries(tage[tag] ?? {})) summe.set(k, (summe.get(k) ?? 0) + n)
  return [...summe]
    .map(([k, anzahl]) => ({ art: k.split('|')[0], anbieter: k.split('|')[1], anzahl }))
    .filter((h) => h.anzahl >= HAEUFUNG_AB && !KEIN_FEHLER.has(h.art))
    .sort((a, b) => b.anzahl - a.anzahl)
}

/** Anbieterlisten der Erweiterung; Netflix führt statt der Adresse die Titelnummer als Schlüssel. */
export const PRUEFLISTEN = [
  { datei: 'extension/offene-disney.js', adresse: (_, x) => x.url },
  { datei: 'extension/offene-netflix.js', adresse: (nr) => `https://www.netflix.com/title/${nr}` },
  { datei: 'extension/offene-amazon.js', adresse: (_, x) => x.url },
]

/** Ab welchem Tag eine Meldung den Eintrag beantwortet; die Wache und der Prüfstand (`tools/pruefstand.mjs`) rechnen gleich. */
export const antwortTagVon = (x) => x?.antwortAb ?? x?.seit ?? x?.faellig

/** Liest eine Liste (`globalThis.AK_… = {…}`) und gibt die erneut vorgelegten Einträge mit Adresse und Antworttag zurück. */
export function erneutVorgelegte(text, adresse) {
  const liste = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  return Object.entries(liste)
    .filter(([, x]) => x.wiedervorlage || x.erneut)
    .map(([k, x]) => ({ url: adresse(k, x), titel: x.titel, grund: x.wiedervorlage ?? x.erneut, ab: antwortTagVon(x), ...(x.auch ? { auch: x.auch } : {}) }))
    .filter((e) => e.url)
}

/**
 * **Gemeldet, aber wieder auf der Liste** (24.12.2026): Descendants kam viermal zurück, obwohl jede Meldung ankam. Kein Lauf wurde rot,
 * gefunden hat es Daniel. Befund ist ein Eintrag, zu dem seit dem Tag, ab dem eine Meldung ihn beantwortet, eine Meldung vorliegt, die älter
 * als `stunden` ist: Der Bestandslauf hatte Zeit, sie zu übernehmen. `antworten`: Adresse → Antwort von `?gemeldet-liste=`. Gezählt wird auch
 * jede andere Adresse derselben Seite (`auch`, Issue 8047): Die Meldung kommt nicht immer unter der Adresse der Liste an.
 */
export function gemeldetUndTrotzdemOffen(eintraege, antworten, jetzt, stunden) {
  const grenze = new Date(jetzt - stunden * 36e5).toISOString()
  return eintraege.flatMap((e) => {
    if (!e.ab) return []
    const am = [e.url, ...(e.auch ?? [])].flatMap((u) => antworten[u]?.paare ?? []).map((p) => p.am).filter((t) => t && t.slice(0, 10) >= e.ab && t < grenze).sort().at(-1)
    return am ? [{ ...e, am }] : []
  })
}
