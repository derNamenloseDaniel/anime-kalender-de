import { log, warn, ROOT } from './util.ts'
import { zaehleSeiteFremd } from './meldung-seite.ts'
import { type Zaehler, zaehlzeile } from './unbekannte-seite.ts'
import { staffelNummern, type Reiheneintrag } from './staffel-nummern.ts'
import { quellenAdressen, trifftNochZu, schreibeAuffaelligkeiten, warnungsText } from './meldungs-auffaelligkeiten.ts'
import { resolve } from 'node:path'
import { appendFileSync } from 'node:fs'
import { type ListenTitel, type Pruefung } from './pruefungen-hilfen.ts'
import type { Besitz } from './beleg-fremd-zugeordnet.ts'

export function berichteLauf({ pruefungen, uebernommen, besitz, ausMeldungZugeordnet, selbstZugeordnet, ueberFolgentitel, ausSuchadresseZugeordnet, ueberGti, nachStaffelZugeordnet, nachFolgentitelZugeordnet, offenGeblieben, ausgelassenKanal, unbekanntZaehler, folgenUngeprueft, auffaellig, TROCKEN, reiheVon, liste, heute }: {
  pruefungen: Pruefung[]
  uebernommen: number
  besitz: Besitz
  ausMeldungZugeordnet: number
  selbstZugeordnet: number
  ueberFolgentitel: number
  ausSuchadresseZugeordnet: number
  ueberGti: number
  nachStaffelZugeordnet: number
  nachFolgentitelZugeordnet: number
  offenGeblieben: string[]
  ausgelassenKanal: number
  unbekanntZaehler: Zaehler
  folgenUngeprueft: string[]
  auffaellig: string[]
  TROCKEN: boolean
  reiheVon: Map<number, Reiheneintrag[]>
  liste: ListenTitel[]
  heute: string
}) {
log(
  `${pruefungen.length} Prüfungen abgeholt, ${uebernommen - besitz.verschoben} Einträge geschrieben` +
    (ausMeldungZugeordnet ? `, ${ausMeldungZugeordnet} von der Meldung selbst benannt` : '') +
    (selbstZugeordnet ? `, ${selbstZugeordnet} über den Namen zugeordnet` : '') +
    (ueberFolgentitel ? `, ${ueberFolgentitel} Folge(n) über den Folgentitel` : '') +
    (ueberGti ? `, ${ueberGti} über die gti der Seite` : '') +
    (ausSuchadresseZugeordnet
      ? `, ${ausSuchadresseZugeordnet} über den Titel in der Suchadresse`
      : '') +
    (nachStaffelZugeordnet
      ? `, ${nachStaffelZugeordnet} über die Staffelnummer an den Titel der Reihe`
      : '') +
    (nachFolgentitelZugeordnet
      ? `, ${nachFolgentitelZugeordnet} über den Folgentitel an die Nebenausgabe`
      : '') +
    (besitz.verschoben ? `, ${besitz.verschoben} Beleg(e) an der Adresse eines anderen Titels nicht geschrieben (Meldung bleibt liegen)` : '') +
    (zaehleSeiteFremd(offenGeblieben) ? `, ${zaehleSeiteFremd(offenGeblieben)} Meldung(en) von einer Seite, die nicht zum Titel gehört, nicht angehängt (bleiben liegen)` : '') +
    (ausgelassenKanal
      ? `, ${ausgelassenKanal} Kanal-Meldung(en) ohne Urteil ausgelassen (sie würden nur einen jüngeren Beleg verdecken)`
      : ''),
)
if (zaehlzeile(unbekanntZaehler)) log(zaehlzeile(unbekanntZaehler))
log([...folgenUngeprueft, `Folgenzahl nicht geprüft (mehrere Staffeln, Titelstaffel unbestimmbar): ${folgenUngeprueft.length} Adresse(n)`].join('\n'))
for (const o of offenGeblieben) warn(o)
for (const a of auffaellig) warn(`Auffällig: ${a}`)
if (!TROCKEN) {
  /* Momentaufnahme (19.10.2026): ein Eintrag bleibt, solange sein Befund am geladenen Bestand zutrifft, auch nach dem Abhaken der Meldung. */
  const staffelNr = (id: number): number | undefined => {
    const reihe = reiheVon.get(id)
    return reihe ? staffelNummern(reihe).get(id) : undefined
  }
  const quellen = quellenAdressen(liste)
  const offen = (text: string): boolean => trifftNochZu(text, liste, staffelNr, quellen)
  const { jetzt, neue } = schreibeAuffaelligkeiten(resolve(ROOT, 'data/meldungs-auffaelligkeiten.json'), auffaellig, heute, offen)
  if (process.env.GITHUB_ENV && neue.length) {
    const alt = process.env.DATEN_WARNUNG ? process.env.DATEN_WARNUNG + ' · ' : ''
    appendFileSync(process.env.GITHUB_ENV, `DATEN_WARNUNG=${alt}${warnungsText(neue.length, jetzt.length, neue)}\n`)
  }
}
}
