/**
 * Zusicherung (Daniel 20.12.2026: „film-reihen brauchen auch eine flap anzeige ähnlich wie serien … um schnell zwischen den neon evangelion
 * filmen zu switchen“): Ein Film einer Reihe mit mindestens zwei Filmen trägt Reiter „1, 2, 3 …“ in Erscheinungsreihenfolge; ein Klick wechselt
 * den Titel. Gezählt wird in der Zählgruppe des Films (Evangelion Rebuild 1–4), Zusammenschnitte, Werbung, eigene Serien und zweite
 * Fassungen zählen nicht, Serien behalten ihre Staffelreiter. Feste Fälle, kein Bestand (`public/data` liest nur `check-reihen-reiter-bestand.ts`).
 * Aufruf: npx tsx pipeline/check-film-reiter.ts (läuft in `check:logic`).
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FranchiseMember, Title } from '../shared/types.ts'
import { titelAlsReiter } from '../web/src/components/detail/anbieter-staffel.ts'
import { filmReiterVon, reihenFilme } from '../web/src/components/detail/film-reiter-liste.ts'
import { ReihenReiterZeile } from '../web/src/components/detail/reihen-reiter.tsx'
import { reihenReiterVon } from '../web/src/components/detail/reihen-reiter-liste.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-20'
const film = (id: number, name: string, jpYear: number | undefined, mehr: Partial<FranchiseMember> = {}): FranchiseMember => ({ id, name, format: 'MOVIE', jpYear, episodes: 1, ...mehr }) as FranchiseMember
const serie = (id: number, name: string, jpYear: number): FranchiseMember => ({ id, name, format: 'TV', jpYear, episodes: 26 }) as FranchiseMember
const titelVon = (m: FranchiseMember): Title => ({ id: m.id, format: m.format, titleDe: m.name }) as Title
const reiterVon = (teile: FranchiseMember[], id: number, today = HEUTE) => {
  const alle = teile.map(titelVon)
  return reihenReiterVon(alle.find((t) => t.id === id)!, teile, 'Reihe', alle, today)
}
const labels = (l: { label: string }[]) => l.map((r) => r.label).join()
const ids = (l: { id: number }[]) => l.map((r) => r.id).join()

/* Evangelion, wie `franchises.json` es am 20.12.2026 führt (Kennung 30): Serie, zwei Filme von 1997, vier Rebuild-Filme; die Rebuild-Folge beginnt eine Unterreihe. */
const EVA = (): FranchiseMember[] => [
  serie(30, 'Neon Genesis Evangelion', 1995),
  film(31, 'Neon Genesis Evangelion: Death & Rebirth', 1997, { jpStart: '1997-03-15', beiwerk: true }),
  film(32, 'Neon Genesis Evangelion: The End of Evangelion', 1997, { jpStart: '1997-07-19' }),
  film(2759, 'Evangelion: 1.11 - You Are (Not) Alone.', 2007, { jpStart: '2007-09-01', neueZaehlung: true }),
  film(3784, 'Evangelion: 2.22 - You Can (Not) Advance.', 2009, { jpStart: '2009-06-27' }),
  film(3785, 'Evangelion: 3.33 - You Can (Not) Redo.', 2012, { jpStart: '2012-11-17' }),
  film(3786, 'Evangelion: 3.0+1.01 Thrice upon a Time', 2021, { jpStart: '2021-03-08' }),
]
console.log('Evangelion (Anlassfall):')
pruefe('Rebuild: 3.33 zeigt 1–4 für die vier Rebuild-Filme, in Erscheinungsreihenfolge', labels(reiterVon(EVA(), 3785)) === '1,2,3,4' && ids(reiterVon(EVA(), 3785)) === '2759,3784,3785,3786', ids(reiterVon(EVA(), 3785)))
pruefe('Rebuild: 1.11 und Thrice upon a Time zeigen dieselbe Leiste', ids(reiterVon(EVA(), 2759)) === ids(reiterVon(EVA(), 3786)))
pruefe('Original-Filme von 1997 zählen für sich (Zählgruppe davor), nicht mit den Rebuild-Filmen', ids(reiterVon(EVA(), 32)) === '31,32' && labels(reiterVon(EVA(), 32)) === '1,2', ids(reiterVon(EVA(), 32)))
const ohneUnterreihe = EVA().map((m) => ({ ...m, neueZaehlung: undefined }))
pruefe('ohne Unterreihen-Eintrag zählen alle sechs Filme in einer Leiste (nichts geht verloren)', labels(reiterVon(ohneUnterreihe, 3785)) === '1,2,3,4,5,6', labels(reiterVon(ohneUnterreihe, 3785)))
pruefe('die Serie behält ihre Reihe: kein Film-Reiter, keine Staffelreiter bei einer Staffel', reiterVon(EVA(), 30).length === 0)
pruefe('Tooltip nennt Titel und Jahr, aria-Beschriftung die Art', reiterVon(EVA(), 3785)[2]!.name === 'Evangelion: 3.33 - You Can (Not) Redo. (2012)' && reiterVon(EVA(), 3785).every((r) => r.art === 'film'), reiterVon(EVA(), 3785)[2]!.name)

console.log('\nAuswahl und Reihenfolge:')
const zwei = [film(1, 'Zwei: Eins', 2001), film(2, 'Zwei: Zwei', 2003)]
pruefe('genau zwei Filme: Reiter 1, 2 an beiden Filmen', labels(reiterVon(zwei, 1)) === '1,2' && labels(reiterVon(zwei, 2)) === '1,2')
pruefe('ein einzelner Film: keine Reiter', reiterVon([film(1, 'Allein', 2001)], 1).length === 0)
pruefe('ein Film und eine Serie: keine Reiter', reiterVon([serie(1, 'S', 2000), film(2, 'F', 2001)], 2).length === 0)
const durcheinander = [film(9, 'Z neu', 2020, { jpStart: '2020-05-01' }), film(7, 'A alt', 2001), film(8, 'M mitte', 2010, { jpStart: '2010-02-02' }), film(5, 'Ohne Datum', undefined)]
pruefe('Reihenfolge nach Erscheinen, nicht nach Eingabe oder Kennung; ohne Datum ans Ende', ids(reiterVon(durcheinander, 9)) === '7,8,9,5', ids(reiterVon(durcheinander, 9)))
pruefe('Gleichstand beim Datum: nach Kennung', ids(reiterVon([film(4, 'B', 2005), film(3, 'A', 2005)], 3)) === '3,4')
const conan = Array.from({ length: 35 }, (_, i) => film(100 + i, `Detektiv Conan: Film ${i + 1}`, 1997 + i))
pruefe('große Reihe (35 Filme wie Detektiv Conan): 1–35, jede Beschriftung einmal', labels(reiterVon(conan, 120)) === Array.from({ length: 35 }, (_, i) => i + 1).join() && new Set(reiterVon(conan, 120).map((r) => r.label)).size === 35)
pruefe('Serie mit Filmen behält ihre Staffelreiter und bekommt keine Film-Reiter', (() => {
  const reihe = [serie(1, 'Reihe', 2000), { ...serie(2, 'Reihe 2nd Season', 2002) }, film(3, 'Reihe: Film 1', 2003), film(4, 'Reihe: Film 2', 2004)]
  const a = reiterVon(reihe, 1)
  const f = reiterVon(reihe, 3)
  return ids(a) === '1,2' && a.every((r) => r.art === undefined) && ids(f) === '3,4' && f.every((r) => r.art === 'film')
})())
pruefe('Film in einer Reihe mit Staffeln: nie Staffelreiter, nur die Filme', ids(reiterVon([serie(1, 'R', 2000), serie(2, 'R 2', 2002), film(3, 'F1', 2003), film(4, 'F2', 2004)], 4)) === '3,4')

console.log('\nWas nicht zählt:')
const mit = (extra: FranchiseMember) => [film(1, 'Reihe: Film 1', 2001), film(2, 'Reihe: Film 2', 2003), extra]
pruefe('Werbung (PV) zählt nicht', ids(reiterVon(mit(film(3, 'Reihe Film PV', 2002)), 2)) === '1,2')
pruefe('Zusammenschnitt („Recap“, „Compilation“, „Zusammenfassung“) zählt nicht', ['Reihe: Recap Movie', 'Reihe Compilation Film', 'Reihe: Zusammenfassung'].every((n) => ids(reiterVon(mit(film(3, n, 2002)), 2)) === '1,2'))
pruefe('eigene Serie der Reihe (eigenesWerk) zählt nicht', ids(reiterVon(mit(film(3, 'Reihe: Spin-off', 2002, { eigenesWerk: true })), 2)) === '1,2')
pruefe('ein ONA oder Special zählt nicht, nur das Format Film', ids(reiterVon(mit({ id: 3, name: 'Reihe OVA', format: 'OVA', jpYear: 2002 } as FranchiseMember), 2)) === '1,2')
pruefe('zweite Fassung („Director’s Cut“) neben der Grundfassung zählt nicht doppelt', ids(reiterVon(mit(film(3, 'Reihe: Film 2 - Director’s Cut', 2004)), 2)) === '1,2')
pruefe('Fassung ohne Grundfassung in der Reihe zählt als Film', ids(reiterVon([film(1, 'A', 2001), film(2, 'B - Director’s Cut', 2003)], 1)) === '1,2')
pruefe('ein ausgeschlossener Film (Zusammenschnitt) öffnen: keine Reiter', reiterVon(mit(film(3, 'Reihe: Recap', 2002)), 3).length === 0)
pruefe('Namensvergleich der Fassung ohne Groß-/Kleinschreibung', reihenFilme([film(1, 'Der Film', 2001), film(2, 'DER FILM (Extended Edition)', 2001)]).length === 1)

console.log('\nAnzeige-Zustände:')
const kommt = [film(1, 'K1', 2020), film(2, 'K2', 2027, { jpStart: '2027-03-01', ohneSynchro: true }), film(3, 'K3', 2022, { ohneSynchro: true })]
const kl = reiterVon(kommt, 1)
pruefe('angekündigter Film ist „noch nicht erschienen“ (gestrichelt), kein „ohne Synchro“', kl.find((r) => r.id === 2)!.nochNichtErschienen && !kl.find((r) => r.id === 2)!.ohneSynchro, kl.find((r) => r.id === 2))
pruefe('erschienener Film ohne Synchro trägt das Flag, der mit Synchro nicht', kl.find((r) => r.id === 3)!.ohneSynchro && !kl.find((r) => r.id === 1)!.ohneSynchro && !kl.find((r) => r.id === 1)!.nochNichtErschienen)
const mitTitel = new Map<number, Title>([[1, { id: 1, titleDe: 'Deutscher Name', format: 'MOVIE' } as Title]])
pruefe('deutscher Titel, wo vorhanden, sonst der Name der Reihe', filmReiterVon(titelVon(zwei[0]!), zwei, mitTitel, HEUTE)[0]!.name === 'Deutscher Name (2001)' && filmReiterVon(titelVon(zwei[0]!), zwei, mitTitel, HEUTE)[1]!.name === 'Zwei: Zwei (2003)')
pruefe('Reihenliste behält die Filme (nur Staffelreiter fehlen dort)', titelAlsReiter(reiterVon(EVA(), 3785)).size === 0 && titelAlsReiter([{ id: 5, label: '1', name: 'S', ohneSynchro: false, nochNichtErschienen: false }]).has(5))

console.log('\nReiterzeile (statisch):')
const html = renderToStaticMarkup(h(ReihenReiterZeile, { reiter: reiterVon(EVA(), 3785), aktiv: 3785, lagen: new Map(), farbe: '', kennung: 'f', beiWahl() {} }))
pruefe('tablist heißt „Filme der Reihe“, aria-label „Film 3: …“, nur der gewählte Reiter per Tab', html.includes('aria-label="Filme der Reihe"') && html.includes('aria-label="Film 3: Evangelion: 3.33 - You Can (Not) Redo. (2012)"') && (html.match(/tabindex="0"/g) ?? []).length === 1, html.slice(0, 300))

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\ncheck-film-reiter: ok')
process.exit(verletzt ? 1 : 0)
