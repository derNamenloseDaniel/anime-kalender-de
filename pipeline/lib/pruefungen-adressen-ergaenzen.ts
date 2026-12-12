import { resolve } from 'node:path'
import { ROOT } from './util.ts'
import { existsSync, readFileSync } from 'node:fs'
import { schluesselAdresse } from './zuordnung.ts'

export function ergaenzeVorschlagsAdressen({ nachUrl }: {
  nachUrl: Map<string, number[]>
}) {
  const datei = resolve(ROOT, 'data/anbieter-vorschlaege.json')
  if (existsSync(datei)) {
    const vorschlaege = JSON.parse(readFileSync(datei, 'utf8')) as Array<{
      id: number
      titel: string
      anbieter?: string[]
    }>
    for (const v of vorschlaege) {
      if (!v.anbieter?.includes('primevideo') || !v.titel || !v.id) continue
      const k = schluesselAdresse(
        'https://www.amazon.de/s?k=' + encodeURIComponent(v.titel) + '&i=instant-video',
      )
      const bisher = nachUrl.get(k) ?? []
      if (!bisher.includes(v.id)) nachUrl.set(k, [...bisher, v.id])
    }
  }

  /*
    **Und dieselbe Brücke für die Wiedervorlagen mit eigener Adresse.**

    `tools/extension-offene-amazon.mjs` führt unter `ERNEUT` Adressen, die
    unser Datensatz **nicht** kennt — eine zweite Prime-Ausgabe etwa, die es
    dort gibt und bei uns nicht. Die Erweiterung meldet unter genau dieser
    Adresse, und der Lauf fand keinen Anker: „B0GPD4GNLL — im Datensatz nicht
    gefunden", die Meldung vom 01.09.2026 blieb liegen.

    Der Eintrag nennt seine `anilistId` selbst; sie steht dort, weil sie sich
    aus der Adresse nicht ableiten lässt.
  */
  const listenDatei = resolve(ROOT, 'extension/offene-amazon.js')
  if (existsSync(listenDatei)) {
    try {
      const roh = readFileSync(listenDatei, 'utf8')
      const daten = JSON.parse(roh.slice(roh.indexOf('{'), roh.lastIndexOf('}') + 1)) as Record<
        string,
        { url?: string; anilistId?: number; eintraege?: { id?: number | null }[] }
      >
      /*
        **Die Kennung steht zweimal in dieser Datei, und meistens nur an einer Stelle.**

        `anilistId` auf der äußeren Ebene trägt ein Auftrag nur, wenn sie von Hand
        ergänzt wurde — sie ist der Sonderfall für Adressen, die sich sonst nicht
        auflösen lassen. Der Regelfall ist `eintraege[].id`: Dort steht, welche
        Werke unter dieser Adresse zu prüfen sind, und das ist die Kennung, die der
        Bau braucht.

        **Derselbe Griff hat schon einmal drei Tage gekostet.** Am 28.08.2026 sendete
        die Erweiterung ein Feld `titelId`, das sie aus `eintrag?.id` las — auch dort
        die äußere Ebene, auch dort immer `undefined` (CLAUDE.md, „Ein neues Feld ist
        erst eingebaut, wenn es am Ziel angekommen ist"). Hier stand der gleiche
        Zugriff noch, und er ist am 02.09.2026 aufgefallen, als „Karakai Jouzu no
        Takagi-san 2" gemeldet wurde: saubere Meldung, Adresse in keinem Verweis des
        Datensatzes, Kennung 107068 im Auftrag — und niemand las sie.

        Gelesen werden deshalb beide. Mehrere Werke unter einer Adresse sind der
        Normalfall (eine Serienseite führt alle Staffeln); welches gemeint ist,
        entscheidet danach die Folgenzahl, nicht diese Liste.
      */
      for (const eintrag of Object.values(daten)) {
        if (!eintrag?.url) continue
        const k = schluesselAdresse(eintrag.url)
        const kennungen = [
          ...(eintrag.anilistId ? [eintrag.anilistId] : []),
          ...(eintrag.eintraege ?? []).map((e) => e?.id).filter((n): n is number => Number.isFinite(n)),
        ]
        if (!kennungen.length) continue
        const bisher = nachUrl.get(k) ?? []
        nachUrl.set(k, [...bisher, ...kennungen.filter((id) => !bisher.includes(id))])
      }
    } catch {
      /* Ohne lesbare Liste bleibt es bei den Ankern aus dem Datensatz. */
    }
  }
}
