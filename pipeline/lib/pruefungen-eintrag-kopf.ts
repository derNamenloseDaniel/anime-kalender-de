import { echteAmazonAdresse } from './amazon-adresse.js'
import { wegAusMeldung } from './weg-aus-meldung.js'
import { type ListenTitel, type Pruefung } from './pruefungen-hilfen.ts'

export function kopfZeilenDerGruppe({ zeilen, id, t, p, gruppe }: {
  zeilen: string[]
  id: number
  t: ListenTitel | undefined
  p: Pruefung
  gruppe: Pruefung[]
}) {
  zeilen.push('')
  zeilen.push(`- anilistId: ${id}`)
  if (t?.titleDe || t?.titleEn) zeilen.push(`  title: ${JSON.stringify(t.titleDe ?? t.titleEn)}`)
  zeilen.push(`  platform: ${p.plattform}`)
  /**
   * **Die Adresse steht immer dabei — seit dem 10.09.2026.**
   *
   * Vorher wurde sie nur geschrieben, wenn unser Datensatz sie **nicht**
   * kannte. Der Gedanke war: Was ohnehin bekannt ist, muss nicht wiederholt
   * werden. Genau umgekehrt wird ein Beleg gebraucht — er sagt, **woran**
   * gemessen wurde, und das ist bei einer bekannten Adresse genauso wichtig
   * wie bei einer neuen.
   *
   * **Der Fall ist real eingetreten.** 854 Belege nennen in ihrer Notiz eine
   * Amazon-Kennung („Amazon-Seite B07L1CMH2D: alle 0 Folgen geprüft"), 497
   * davon ohne `url`-Feld — und ohne das gilt der Befund für **jede**
   * Adresse dieser Plattform, auch für später hinzukommende. Bei 47 ist das
   * folgenreich, weil ihr Urteil den Verweis **entfernt**. „Haikyu!! 3rd
   * Season" bekam am 10.09.2026 die Prime-Adresse `B0D544CDK6`, und ein
   * Beleg vom 25.08. zu einer ganz anderen Seite warf sie sofort wieder
   * hinaus.
   *
   * **Warum das gefahrlos ist:** `loadDubChecks()` unterscheidet seit dem
   * 07.09.2026 selbst, was die Adresse im Beleg bedeutet — bei einem Titel
   * mit **einem** Verweis dieser Plattform ist sie eine **Korrektur**, ab
   * zwei Wegen eine **Unterscheidung**. Ein erster, strengerer Anlauf hätte
   * damals 60 Belege weggeworfen, darunter lauter berechtigte Korrekturen;
   * die Leseseite trägt beide Fälle also längst.
   */
  const echte = echteAmazonAdresse(p)
  /*
    `wegAusMeldung()` löst eine Suchadresse über die `seiten_kennung` auf — die
    Kennung der Seite, auf der wirklich nachgesehen wurde. Ohne sie stünde im
    Beleg eine Amazon-Suche, und die beantwortet die Frage nicht, die dieses
    Projekt stellt.
  */
  zeilen.push(`  url: ${echte ?? wegAusMeldung(p)}`)
  /*
    Der Teilbereich steht vor dem Befund: Er sagt, worüber der Befund
    überhaupt spricht. Gemeldet wird er einmal je Adresse; die neueste
    Meldung gewinnt, wie bei allem anderen hier auch.
  */
  const teil = gruppe.map((x) => x).reverse().find((x) => x.teil_von && x.teil_bis)
  if (teil) zeilen.push(`  teilBereich: { von: ${teil.teil_von}, bis: ${teil.teil_bis} }`)
}
