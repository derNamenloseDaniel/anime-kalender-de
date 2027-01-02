/**
 * Bestandsteil von `check-cartoon-wege.ts`: Teilbereiche, Häkchen und Prüfliste der Cartoon-Wege in `cartoons.json`.
 * Liest `public/data` und gehört deshalb in `check:bestand`, nicht in `check:logic` (der Bestand liegt hinter neueren Rohdaten zurück;
 * PR-Ketten wurden daran rot, 12.10.2026). Die Einheitenprüfungen ohne Dateizugriff stehen in `check-cartoon-wege.ts`.
 */
import { existsSync } from 'node:fs'
import { readJson } from './lib/util.ts'
import { loadDubChecks } from './lib/dub-confirmed.ts'
import { staffelBereiche } from './lib/cartoon-wege.ts'
import { PRUEFLISTE, type StaffelPruefung } from './bau/cartoon-staffeln.ts'
import { jwKennzeichnungFehler } from './lib/jw-seite.ts'
import { adnShowJeCartoon, adnShowsLesen } from './bau/cartoon-adn.ts'
import type { CartoonEintrag } from './lib/cartoons.ts'
import { ohneTote } from './lib/cartoon-aufnahme.ts'
import { meldeTitel } from './lib/quarantaene.ts'
import type { StreamLink, Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (!ok) {
    fehler++
    console.error(`FEHLER: ${name} ${info}`)
  }
}

/** Zusicherung „keiner dieser Cartoons“, je betroffenem Titel mit Marke. */
function keiner(name: string, betroffen: Title[], info = ''): void {
  meldeTitel(betroffen.map((t) => t.id), 'cartoon-wege', `verletzt: ${name}`)
  pruefe(name, betroffen.length === 0, info)
}

/** Ein einzelner Weg, und derselbe Anbieter nennt an einer zweiten Adresse andere Folgen. */
const istTeilseite = (t: Title, [s, ...weitere]: StreamLink[]): boolean => !weitere.length && t.streams.some((o) => o.platform === s!.platform && o.url !== s!.url && o.dubRanges?.length)

/**
 * Jeder Teilbereich ist genau eine Staffel, keiner doppelt. Ohne Weg bleibt eine Staffel nur, wenn die Zählung aus JustWatch stammt (`fehltBeimAnbieter`
 * im Bau). Bewusst nicht gegen `justwatch-audio.json` gehalten: Der Sammler schreibt sie zwischen zwei Bauten fort, und jede neue Staffel machte
 * diese Prüfung rot, bis der Bestand neu gebaut ist.
 * Auch die Seite eines einzelnen Teils steht für genau eine Staffel, die übrigen führen dort andere Seiten (`bau/13-1-prime-teile.ts`).
 */
function staffelnStimmen(t: Title, wege: StreamLink[]): boolean {
  const staffeln = staffelBereiche(t.staffeln ?? [])
  const da = new Set(wege.map((s) => `${s.teilBereich?.von}-${s.teilBereich?.bis}`))
  const ohneWeg = staffeln.filter((b) => !da.delete(`${b.von}-${b.bis}`)).length
  return da.size === 0 && wege.length === staffeln.length - ohneWeg && (ohneWeg === 0 || t.staffelnQuelle === 'justwatch' || istTeilseite(t, wege))
}

/** Echter Bestand (nach einem Bau): Teilbereiche, Häkchen und Prüfliste stimmen zusammen. */
function pruefeBestand(titelListe: Title[]): void {
  const liste = new Set(readJson<StaffelPruefung[]>(PRUEFLISTE, []).map((p) => p.titleId))
  const belegt = new Set(loadDubChecks().filter((c) => c.anilistId < 0 && c.dub === true).map((c) => `${c.anilistId}|${c.platform}`))
  // Handliste + ADN-Folgen mit deutschem Ton (vde) tragen den ADN-Weg ohne Handbeleg (bau/cartoon-adn.ts)
  for (const id of adnShowJeCartoon(ohneTote(readJson<Record<string, CartoonEintrag>>('data/cartoons.json', {})), adnShowsLesen()).keys()) belegt.add(`${id}|adn`)
  const verteilt = titelListe.filter((t) => t.streams.some((s) => s.teilBereich))
  keiner('Bestand: Titel auf der Prüfliste behalten ihren ganzen Weg', verteilt.filter((t) => liste.has(t.id)))
  for (const t of verteilt) {
    const jeWeg = new Map<string, StreamLink[]>()
    for (const s of t.streams) jeWeg.set(`${s.platform}|${s.url}`, [...(jeWeg.get(`${s.platform}|${s.url}`) ?? []), s])
    for (const [weg, ss] of jeWeg) {
      if (!ss.some((s) => s.teilBereich)) continue
      keiner('Bestand: jede Staffel hat genau einen Weg; ohne Weg nur bei Staffeln aus JustWatch', staffelnStimmen(t, ss) ? [] : [t], `${t.id} ${weg}`)
      keiner('Bestand: ein verteilter Weg trägt in mindestens einer Staffel Haken oder JustWatch-Hinweis', ss.some((s) => s.dub === true || s.dubQuelle) ? [] : [t], `${t.id} ${weg}`)
    }
  }
  const alleWege = titelListe.flatMap((t) => t.streams.map((s) => ({ t, s })))
  const ohneBeleg = alleWege.filter(({ t, s }) => s.dub === true && !belegt.has(`${t.id}|${s.platform}`))
  keiner('Bestand: kein Cartoon-Häkchen ohne Handbeleg', ohneBeleg.map(({ t }) => t), ohneBeleg.map(({ t }) => t.id).slice(0, 5).join())
  const hakenFalsch = (s: StreamLink) => s.teilBereich && s.dub === true && !(s.dubRanges?.length && s.dubRanges.every((r) => r.from >= s.teilBereich!.von && r.to <= s.teilBereich!.bis))
  keiner('Bestand: Häkchen je Staffel nennt Folgenbereiche, die in der Staffel liegen', alleWege.filter(({ s }) => hakenFalsch(s)).map(({ t }) => t))
  const falsch = alleWege.filter(({ t, s }) => jwKennzeichnungFehler(t.staffelnQuelle, s))
  keiner('Bestand: JustWatch-Kennzeichnung (Flagge an der Seite, Staffel-Hinweis nur bei JustWatch-Staffeln)', falsch.map(({ t }) => t), falsch.slice(0, 5).map(({ t, s }) => `${t.id} ${s.platform}: ${jwKennzeichnungFehler(t.staffelnQuelle, s)}`).join('; '))
}

const OUT = 'public/data/cartoons.json'
if (existsSync(OUT)) pruefeBestand(readJson<Title[]>(OUT, []))

if (fehler) {
  console.error(`${fehler} Zusicherung(en) zu den Cartoon-Wegen am Bestand verletzt`)
  console.log(`VERSTÖSSE: ${fehler}`)
  process.exit(1)
}
console.log('Cartoon-Wege (Bestand): Zusicherungen erfüllt')
console.log('VERSTÖSSE: 0')
