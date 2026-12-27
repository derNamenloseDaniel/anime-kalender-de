/**
 * Zusicherungen zum Ende einer tv.de-Sendung (27.12.2026): Es ist der Beginn der nächsten Sendung der Seite, egal welcher Art.
 * Anlass: Yashahime stand am 18.11.2026 von 05:05 bis 16:40 im Bestand, weil nur der nächste Anime als Ende zählte; die TV-Karte
 * hätte elf Stunden lang „Läuft gerade“ gezeigt. Ohne folgende Sendung bleibt das Ende unbekannt (Ende = Beginn), geschätzt wird nichts.
 */
import { tvDeSendungen } from './fetch-tv-programm.ts'

let fehler = 0
let faelle = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`FEHLER: ${name}\n  ist:  ${JSON.stringify(ist)}\n  soll: ${JSON.stringify(soll)}`)
}

const eintrag = (zeit: string, reihe: string, art: string) =>
  `<section class="tw:flex tw:flex-row x"><span class="tw:uppercase y">${zeit}</span><a href="/sendung/r/s,7/"><header><h3>${reihe}<span>: Folge</span></h3></header><span>${art}</span></a></section>`
const ohneLink = (zeit: string) => `<section class="tw:flex tw:flex-row x"><span class="tw:uppercase y">${zeit}</span><p>Sendeschluss</p></section>`
const spannen = (html: string, tag = '2026-11-18') => tvDeSendungen(html, tag).map((s) => [s.titel, s.start.slice(5, 16), s.ende.slice(5, 16)])

gleich(
  'Nicht-Anime dazwischen beendet die Sendung, Anime direkt danach auch',
  spannen(eintrag('05:05', 'Yashahime', 'Animeserie') + eintrag('05:30', 'Infomercial', 'Werbesendung') + eintrag('16:40', 'Yashahime', 'Animeserie') + eintrag('17:05', 'One Piece', 'Animeserie') + eintrag('17:30', 'Sport', 'Magazin')),
  [
    ['Yashahime', '11-18T05:05', '11-18T05:30'],
    ['Yashahime', '11-18T16:40', '11-18T17:05'],
    ['One Piece', '11-18T17:05', '11-18T17:30'],
  ],
)
gleich('Ende nach Mitternacht trägt den nächsten Tag', spannen(eintrag('23:40', 'One Piece', 'Animeserie') + eintrag('00:05', 'Krimi', 'Serie')), [['One Piece', '11-18T23:40', '11-19T00:05']])
gleich('letzte Sendung der Seite: Ende unbekannt, nichts geschätzt', spannen(eintrag('18:00', 'Krimi', 'Serie') + eintrag('18:50', 'One Piece', 'Animeserie')), [['One Piece', '11-18T18:50', '11-18T18:50']])
gleich('auch ein Block ohne Verweis beendet die Sendung', spannen(eintrag('03:00', 'One Piece', 'Animeserie') + ohneLink('03:25') + eintrag('04:15', 'One Piece', 'Animeserie')).slice(0, 1), [['One Piece', '11-18T03:00', '11-18T03:25']])
const animeOhne = (zeit: string, teil: 'Verweis' | 'Titel') => {
  const ganz = eintrag(zeit, 'Boruto', 'Animeserie')
  return teil === 'Verweis' ? ganz.replace('href="/sendung/r/s,7/"', '') : ganz.replace(/<h3>.*<\/h3>/, '')
}
for (const teil of ['Verweis', 'Titel'] as const) {
  gleich(`Anime ohne ${teil}: kein Eintrag, beendet aber die Sendung davor`, spannen(eintrag('16:40', 'One Piece', 'Animeserie') + animeOhne('17:05', teil) + eintrag('17:30', 'One Piece', 'Animeserie')), [
    ['One Piece', '11-18T16:40', '11-18T17:05'],
    ['One Piece', '11-18T17:30', '11-18T17:30'],
  ])
}
gleich('Uhrzeit im Seitenkopf ist keine Sendung', spannen(`<span class="tw:uppercase">23:55</span>${eintrag('05:05', 'One Piece', 'Animeserie')}`), [['One Piece', '11-18T05:05', '11-18T05:05']])
gleich('Felder unverändert', Object.keys(tvDeSendungen(eintrag('18:50', 'One Piece', 'Animeserie'), '2026-11-18')[0]!), ['start', 'titel', 'folge', 'kennung', 'ende'])

if (fehler) {
  console.error(`${fehler} von ${faelle} Zusicherungen verletzt.`)
  process.exit(1)
}
console.log(`check-tv-de-ende: ${faelle} Zusicherungen erfüllt`)
