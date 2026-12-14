/**
 * **Der Grund eines alten Nein nennt die Nachmessung, wenn sie die Frist neu gestartet hat** (07.12.2026).
 *
 * Anlass: Am 07.12. kamen 19 Prime-Titel zurück, 28 Tage nach Daniels Kanal-Meldung „kein Deutsch“ vom 09.11. (`nachgemessenAm`). Der Satz
 * lautete „Das „nein“ vom 2026-09-09 ist 89 Tage alt“ — die Meldung vom 09.11. kam darin nicht vor, die Einträge sahen falsch aus.
 * Jetzt: „Das „nein“ (zuerst 2026-09-09, zuletzt 2026-11-09) ist 28 Tage alt“. Ohne Nachmessung bleibt der Satz wie bisher.
 *
 * Seit 13.12.2026 kommt ein Prime-Nein nach dem Stichtag nie wegen Alters zurück (`NEIN_STICHTAG`, `nein-nur-mit-anlass.test.mjs`). Der
 * Alters-Satz gilt nur noch für Anbieter ohne Stichtag; die Kulisse läuft deshalb über Crunchyroll.
 */
import { neinWiedervorlage } from '../shared/nein-wiedervorlage.ts'
import { neinFaelleJeTitel, verdachtHinweis } from './verdacht.mjs'

let fehler = 0
const pruefe = (ok, text, info) => {
  console.log(`  ${ok ? 'ok  ' : 'FEHL'} ${text}`)
  if (!ok) {
    fehler++
    if (info !== undefined) console.log('      ', JSON.stringify(info).slice(0, 400))
  }
}

const jetzt = new Date('2026-12-06T23:17:20Z') /* der Bau, der die 19 fällig machte: 00:17 in Berlin */
const belege = [
  { anilistId: 112444, platform: 'crunchyroll', dub: false, url: 'https://www.crunchyroll.com/de/series/G1', checkedAt: '2026-09-09', nachgemessenAm: '2026-11-09' },
  { anilistId: 7, platform: 'crunchyroll', dub: false, url: 'https://www.crunchyroll.com/de/series/G7', checkedAt: '2026-09-09' },
]
const faelle = neinWiedervorlage(belege, [], jetzt)
const prime = neinWiedervorlage(belege.map((b) => ({ ...b, platform: 'primevideo' })), [], jetzt)
pruefe(!prime.some((f) => f.titleId === 112444), 'Prime: Nachmessung am 09.11. liegt nach dem Stichtag, kein Fall mehr', prime)
const appare = faelle.find((f) => f.titleId === 112444)
pruefe(appare?.zuletztAm === '2026-11-09' && appare.zuletztTage === 28, 'Fall mit Nachmessung trägt ihren Tag und 28 Tage', appare)
pruefe(appare?.alterTage === 89 && appare.messAm === '2026-09-09', 'Messdatum und Alter bleiben (Sortierung, Crunchyroll-Abruf)', appare)
const ohne = faelle.find((f) => f.titleId === 7)
pruefe(ohne && !('zuletztAm' in ohne), 'ohne Nachmessung kein Zusatzfeld', ohne)

const jeTitel = neinFaelleJeTitel(faelle, 'crunchyroll')
const satz = verdachtHinweis(jeTitel.get(112444))
pruefe(satz === 'Wiedervorlage: Das „nein“ (zuerst 2026-09-09, zuletzt 2026-11-09) ist 28 Tage alt — bitte erneut melden', 'Satz nennt beide Tage und das Alter ab der Nachmessung', satz)
pruefe(verdachtHinweis(jeTitel.get(7)) === 'Wiedervorlage: Das „nein“ vom 2026-09-09 ist 89 Tage alt — bitte erneut melden', 'ohne Nachmessung bleibt der Satz', verdachtHinweis(jeTitel.get(7)))
pruefe(jeTitel.get(112444)?.seit === '2026-09-09', '`seit` bleibt das Messdatum', jeTitel.get(112444))

pruefe(!neinWiedervorlage(belege, [], new Date('2026-12-06T22:36:00Z')).some((f) => f.titleId === 112444), 'eine Stunde vorher (23:36 in Berlin, 27 Tage) noch nicht fällig')

if (fehler) {
  console.log(`  ✖ ${fehler} Fehler`)
  process.exit(1)
}
console.log('  ✓ altes Nein nennt die Nachmessung')
