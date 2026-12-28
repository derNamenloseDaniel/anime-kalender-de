/**
 * Zusicherungen zur Saison-Ansicht auf den gebauten Daten (28.12.2026), gerechnet wie der Bau (`baueSaisonDateien`), nicht aus der schon erzeugten `saison.json`:
 * 1. „Synchro angekündigt“ steht in Saison, News und Titelansicht gleich: Wer angekündigt ist, ist in der Saison nie „noch offen“ (One Punch Man, Sekiro).
 * 2. Keine Serie fällt aus allen Reitern: heute, am letzten Tag der Saison, am ersten der nächsten und drei Tage danach, am ersten Tag auch mit den Dateien vom Vortag.
 *    Mit belegter oder angekündigter Synchro bleibt sie bis zum Ende der folgenden Saison („Letzte“), eine offene bis zum Ende ihrer eigenen („Aktuelle“),
 *    eine westliche ohne Saison unter ihrem Jahr, solange die letzte Saison darin liegt.
 */
import { readFileSync } from 'node:fs'
import { synchroOhneTagGilt, titelSynchroAngekuendigt } from '../shared/ankuendigung.ts'
import { saisonDesTitels } from '../shared/saison-titel.ts'
import { deutscherTermin, gleicheSaison, hatDeutsch, istSerie, saisonVon, saisonZeitraum, versetzt } from '../shared/saison.ts'
import { addDays, todayIso } from '../shared/time.ts'
import { synchroBelegt } from '../shared/vermutung-beleg.ts'
import type { FranchiseMember, NewsEintrag, Release, Title } from '../shared/types.ts'
import { ausblickGruppen } from '../web/src/lib/saison-ausblick.ts'
import { zeilenDerSaison, type SaisonZeile } from '../web/src/lib/saison.ts'
import { baueSaisonDateien } from './bau/saison-datei.ts'
import { releasesNachTitel } from './bau/saison-deutsch.ts'
import { meldeTitel } from './lib/quarantaene.ts'
import { spaetesterTag } from './lib/start-tag.ts'

let fehler = 0
const name = (t: Title): string => `${t.titleDe ?? t.titleEn ?? t.titleRomaji} (${t.id})`
function pruefe(was: string, falsch: Title[], zusatz: (t: Title) => unknown = () => ''): void {
  if (falsch.length === 0) return void console.log(`  ✓ ${was}`)
  fehler++
  meldeTitel(falsch.map((t) => t.id), 'saison-ankuendigung', 'Saison-Ansicht widerspricht der Ankündigung oder lässt den Titel aus')
  console.error(`  ✖ ${was} — ${falsch.length}: ${falsch.slice(0, 30).map((t) => `${name(t)} ${zusatz(t)}`.trim()).join('; ')}`)
}

const lies = <T>(name: string): T => JSON.parse(readFileSync(`public/data/${name}`, 'utf8')) as T
/* Der Bau kennt den Japan-Tag am Titel; ausgeliefert steht er in der Reihe und in `saison.json`. */
const jpTag = new Map<number, string>()
for (const teile of Object.values(lies<Record<string, FranchiseMember[]>>('franchises.json'))) for (const m of teile) if (m.jpStart?.length === 10) jpTag.set(m.id, m.jpStart)
for (const [id, tag] of Object.entries(lies<{ jp: Record<string, string> }>('saison.json').jp)) jpTag.set(Number(id), tag)

const titles = lies<Title[]>('titles.json').map((t) => ({ ...t, jpStartTag: jpTag.get(t.id) }))
const ohneSynchro = lies<Title[]>('ohne-synchro.json')
const kern = lies<Title[]>('titles-core.json')
const releases = lies<Release[]>('releases.json')
const nachTitel = releasesNachTitel(releases)
const kernIds = new Set(kern.map((t) => t.id))
const ohneIds = new Set(ohneSynchro.map((t) => t.id))
const dateienAm = (tag: string) => baueSaisonDateien({ titles, releases, ohneSynchro, kern: kernIds, heute: tag })

/** Alle Zeilen aller Reiter am Tag `heute`, mit den Dateien des Tages `gebaut`. */
function reiterAm(heute: string, gebaut: string): SaisonZeile[] {
  const { saison, ausblick } = dateienAm(gebaut)
  const jetzt = saisonVon(heute)
  return [
    ...zeilenDerSaison(kern, nachTitel, jetzt, saison, heute),
    ...zeilenDerSaison(kern, nachTitel, versetzt(jetzt, -1), saison, heute),
    ...ausblickGruppen(kern, nachTitel, saison, ausblick.katalog, heute).flatMap((g) => g.zeilen),
  ]
}

/** Gehört die Serie an `heute` in einen Reiter? Saison ab „Letzte“, offene ab „Aktuelle“; ohne Saison eine, deren Start noch bevorstehen kann. */
function erwartet(t: Title, heute: string): boolean {
  if (!istSerie(t.format)) return false
  if (t.westlich && !t.jpSeason) return (t.jpYear ?? 0) >= versetzt(saisonVon(heute), -1).jahr
  const offen = !titelSynchroAngekuendigt(t) && !hatDeutsch(t) && !deutscherTermin(t, nachTitel.get(t.id))
  const start = t.jpStart ?? t.jpStartTag
  const saison = saisonDesTitels(t, nachTitel.get(t.id), start && start.length >= 7 ? start : undefined, heute)
  if (saison) return saisonZeitraum(saison)[0] >= saisonZeitraum(offen ? saisonVon(heute) : versetzt(saisonVon(heute), -1))[0]
  return start !== undefined && spaetesterTag(start) >= saisonZeitraum(versetzt(saisonVon(heute), 1))[0]
}

const alle = [...new Map([...ohneSynchro, ...kern, ...titles].map((t) => [t.id, t])).values()]
const heute = todayIso()
const erster = saisonZeitraum(versetzt(saisonVon(heute), 1))[0]
const letzter = addDays(erster, -1)
const tage: [string, string][] = [[heute, heute], [letzter, letzter], [erster, letzter], [erster, erster], [addDays(erster, 3), addDays(erster, 3)]]

console.log('Alle Serien über den Saisonwechsel')
for (const [tag, gebaut] of tage) {
  const zeilen = reiterAm(tag, gebaut)
  const anzahl = new Map<number, number>()
  for (const z of zeilen) anzahl.set(z.id, (anzahl.get(z.id) ?? 0) + 1)
  const soll = alle.filter((t) => erwartet(t, tag))
  pruefe(`${tag}, Dateien vom ${gebaut}: jede der ${soll.length} Serien steht in genau einem Reiter`, soll.filter((t) => anzahl.get(t.id) !== 1), (t) => `${anzahl.get(t.id) ?? 0}-mal`)
  const laufend = zeilenDerSaison(kern, nachTitel, saisonVon(tag), dateienAm(gebaut).saison, tag)
  const offene = soll.filter((t) => ohneIds.has(t.id) && !titelSynchroAngekuendigt(t) && t.jpStart !== undefined && gleicheSaison(saisonVon(t.jpStart), saisonVon(tag)))
  const unten = new Set(laufend.slice(laufend.findLastIndex((z) => z.stufe !== 'offen') + 1).map((z) => z.id))
  pruefe(`${tag}: die ${offene.length} offenen Serien der laufenden Saison stehen in „Aktuelle“ ganz unten`, offene.filter((t) => !unten.has(t.id)))
  const stufen = new Map(zeilen.map((z) => [z.id, z.stufe]))
  const angekuendigt = alle.filter((t) => stufen.has(t.id) && titelSynchroAngekuendigt(t))
  pruefe(`${tag}: keine der ${angekuendigt.length} angekündigten Synchros heißt „noch offen“`, angekuendigt.filter((t) => ['offen', 'termin', 'ungeklaert'].includes(stufen.get(t.id)!)), (t) => stufen.get(t.id))
}

console.log('Saison, News und Titelansicht')
{
  const stufen = new Map(reiterAm(heute, heute).map((z) => [z.id, z.stufe]))
  /* Nur geltende Meldungen, und nur, solange kein deutscher Weg da ist: Dann trägt der Bau die Ankündigung nicht mehr (`urteilSynchroAnkuendigung`). */
  const inNews = new Set(lies<NewsEintrag[]>('news.json').flatMap((e) => e.meldungen.flatMap((m) => (!m.zurueckgezogen && synchroOhneTagGilt(m, e.am, heute) ? [m.teilId ?? e.titelId] : []))))
  const beide = alle.filter((t) => stufen.has(t.id) && inNews.has(t.id) && !synchroBelegt(t))
  pruefe(`keine der ${beide.length} Serien mit der Meldung „Synchro angekündigt“ heißt in der Saison „noch offen“`, beide.filter((t) => stufen.get(t.id) === 'offen'))
  pruefe('und die Titelansicht sagt bei ihnen dasselbe oder nennt schon den Termin', beide.filter((t) => !titelSynchroAngekuendigt(t) && !deutscherTermin(t, nachTitel.get(t.id))))
  const ohneTag = alle.filter((t) => stufen.has(t.id) && t.synchroAnkuendigung && titelSynchroAngekuendigt(t))
  pruefe(`jede der ${ohneTag.length} Ankündigungen ohne Tag steht auch in den News`, ohneTag.filter((t) => !inNews.has(t.id)))
  const nurSaison = alle.filter((t) => stufen.get(t.id) === 'angekuendigt' && !titelSynchroAngekuendigt(t) && !deutscherTermin(t, nachTitel.get(t.id)))
  pruefe('kein Titel heißt nur in der Saison „Deutsch angekündigt“', nurSaison)
}

if (fehler) {
  console.error(`${fehler} Zusicherung(en) verletzt.`)
  console.log(`VERSTÖSSE: ${fehler}`)
  process.exit(1)
}
console.log('Alle Zusicherungen halten.')
console.log('VERSTÖSSE: 0')
