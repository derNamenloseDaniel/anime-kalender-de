/**
 * Die Liste der Disney+-Seiten, bei denen eine Prüfung noch etwas bringt.
 *
 * Dasselbe Prinzip wie bei Netflix (`extension-offene-liste.mjs`), zwei
 * Unterschiede:
 *
 * - **Zwei Adressformen.** Disney+ führt dieselbe Serie unter
 *   `/browse/entity-<uuid>` und unter `/series/<slug>/<id>`; unser Bestand hat
 *   27 der einen und 19 der anderen. Beide werden als Schlüssel eingetragen,
 *   damit die Erweiterung eine Seite wiedererkennt, egal über welchen Weg
 *   Daniel dort gelandet ist.
 * - **Keine Anbieter-Staffeln.** Bei Netflix stammen die aus früheren
 *   Meldungen. Für Disney+ gibt es die noch nicht; die Staffelzahlen kommen
 *   deshalb aus unserem eigenen Bestand und werden vom ersten Durchlauf
 *   berichtigt.
 *
 * Aufruf: node tools/extension-offene-disney.mjs
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// AK_ROOT: Kulissentest (tools/prueflisten-antwort-ab.test.mjs), wie bei den beiden anderen Erzeugern.
const wurzel = process.env.AK_ROOT ?? resolve(dirname(fileURLToPath(import.meta.url)), '..')
import { antwortAb, verdachtHinweis, verdachtRang, verdachtsfaelle } from './verdacht.mjs'
import { ausgeblendet, brauchtUrteil, eintragsInfo, ladeBestand, ladeCartoons, ladeFilme, nachRang, restStaffelWartet, wartet } from './pruef-bestand.mjs'
/** Verweise, denen eine zweite Quelle widerspricht — siehe `verdacht.mjs`. */
const verdaechtig = verdachtsfaelle(wurzel, 'disneyplus')
const titel = [...ladeBestand(wurzel), ...ladeCartoons(wurzel)]
titel.push(...ladeFilme(wurzel, 'disneyplus', titel, verdaechtig))

/**
 * Die Kennung einer Disney+-Adresse.
 *
 * `/browse/entity-8019edc8-…` → `8019edc8-…`
 * `/series/medalist/4LgC0zEd5JEx` → `4LgC0zEd5JEx`
 *
 * Beides sind Kennungen derselben Sorte Sache — eine Serienseite. Welche davon
 * in unserem Bestand steht, hängt daran, woher der Verweis stammt.
 */
export function kennung(url) {
  return (
    /\/browse\/entity-([0-9a-f-]{8,})/i.exec(url)?.[1] ??
    /\/(?:series|movies)\/[^/]+\/([A-Za-z0-9]{6,})/.exec(url)?.[1] ??
    null
  )
}

/** Reihenfolge der Staffeln: japanische Erstausstrahlung, nicht AniList-Kennung. */
const JAHRESZEIT = { WINTER: 0, SPRING: 1, SUMMER: 2, FALL: 3 }
const vergleiche = (a, b) =>
  (a.t.jpYear ?? 0) - (b.t.jpYear ?? 0) ||
  (JAHRESZEIT[a.t.jpSeason] ?? 0) - (JAHRESZEIT[b.t.jpSeason] ?? 0)

const jeAdresse = new Map()
for (const t of titel) {
  for (const s of t.streams ?? []) {
    if (s.platform !== 'disneyplus') continue
    const id = kennung(s.url)
    if (!id || ausgeblendet(t, 'disneyplus', s)) continue
    jeAdresse.set(id, [...(jeAdresse.get(id) ?? []), { t, dub: s.dub, url: s.url, wartet: wartet(wurzel, t, 'disneyplus', s) || restStaffelWartet(wurzel, t, 'disneyplus') }])
  }
}

/** Der Verdacht einer Adresse, falls einer ihrer Titel einen hat. */
const verdachtVon = (eintraege) => eintraege.map((e) => verdaechtig.get(e.t?.id ?? e.id)).find(Boolean)

/** Wiedervorlagen vor dem Rest, darin nach Alter der Messung (`verdachtRang`); sonst bleibt die Rang-Reihenfolge. */
function nachAlter(karte) {
  const rang = ([, eintraege]) => verdachtRang(verdachtVon(eintraege))
  return [...karte].sort((a, b) => rang(a)[0] - rang(b)[0] || rang(a)[1].localeCompare(rang(b)[1]))
}

const offen = {}
for (const [id, eintraege] of nachAlter(nachRang(jeAdresse, 'disneyplus'))) {
  const sortiert = [...eintraege].sort(vergleiche)
  const verdacht = verdachtVon(eintraege)
  /* Beantwortete Seiten stehen mit lauter `offen: false` drin: Der Melder darf dort berichtigen,
     Prüfliste und Durchgang zählen nur Einträge mit offener Staffel (`disney.js`). */
  offen[id] = {
    ...(verdacht ? { wiedervorlage: verdachtHinweis(verdacht), ...antwortAb(verdacht) } : {}),
    /* Ab wann eine Meldung die Wiedervorlage beantwortet — ältere zählen nicht (disney.js). */
    ...(verdacht?.seit ? { seit: verdacht.seit } : {}),
    titel: sortiert[0].t.titleDe ?? sortiert[0].t.titleEn ?? sortiert[0].t.titleRomaji ?? '',
    url: sortiert[0].url,
    ...eintragsInfo(sortiert[0].t, 'disneyplus', sortiert[0]),
    staffeln: sortiert.map((e, i) => ({
      nr: i + 1,
      /* Warum die Kennung mitreist: siehe `extension-offene-liste.mjs`. */
      id: e.t?.id ?? e.id ?? null,
      name: e.t.titleDe ?? e.t.titleEn ?? e.t.titleRomaji ?? '',
      folgen: e.t.episodes ?? 0,
      film: e.t.format === 'MOVIE',
      offen: brauchtUrteil(e) || verdaechtig.has(e.t?.id ?? e.id),
    })),
  }
}

const ziel = resolve(wurzel, 'extension/offene-disney.js')
writeFileSync(ziel, 'globalThis.AK_OFFENE_DISNEY = ' + JSON.stringify(offen) + '\n')
/**
 * Unsere Seiten, die nicht auf der Liste stehen: Filme, die JustWatch schon deutsch nennt (346 am 01.01.2027, `ladeFilme`).
 * Ohne sie hielte die Erweiterung (`disney-fremd.js`) „Encanto“ für eine unbekannte Seite und bäte um eine Meldung.
 */
const weitere = {}
for (const datei of ['titles', 'cartoons', 'animationsfilme']) {
  const pfad = resolve(wurzel, `public/data/${datei}.json`)
  for (const t of existsSync(pfad) ? Object.values(JSON.parse(readFileSync(pfad, 'utf8'))) : []) {
    for (const s of t.streams ?? []) {
      const id = s.platform === 'disneyplus' ? kennung(s.url ?? '') : null
      if (id && !offen[id]) weitere[id] ??= t.titleDe ?? t.titleEn ?? t.titleRomaji ?? ''
    }
  }
}
writeFileSync(resolve(wurzel, 'extension/offene-disney-weitere.js'), 'globalThis.AK_DISNEY_WEITERE = ' + JSON.stringify(weitere) + '\n')
const staffeln = Object.values(offen).reduce((n, o) => n + o.staffeln.filter((s) => s.offen).length, 0)
console.log(`${Object.keys(offen).length} Disney+-Adressen mit ${staffeln} offenen Staffeln`)
