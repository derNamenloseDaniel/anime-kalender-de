import { urteilsZeilen, mitWegVermerk, urteilsMeldung } from './weg-entwerten.ts'
import { berlinDatum } from './beleg-fremd-zugeordnet.ts'
import { beschreibeBereiche, type Folgenbereich } from './folgenbereiche.ts'
import { type ListenTitel, type Pruefung } from './pruefungen-hilfen.ts'
import type { AdnTitelBereiche } from './meldungen-bereiche.ts'
import type { Urteil } from './staffelsumme.ts'

export function urteilsZeilenDerGruppe({ gruppe, eigene, p, weg, zeilen, t, verteilbar, adnJeTitel, sprachen, widerspruch, notizJeStaffel, id, summe, staffelnGemessen }: {
  gruppe: Pruefung[]
  eigene: Folgenbereich[]
  p: Pruefung
  weg: Pruefung | undefined
  zeilen: string[]
  t: ListenTitel | undefined
  verteilbar: boolean
  adnJeTitel: Map<number, AdnTitelBereiche> | undefined
  sprachen: string[]
  widerspruch: number[]
  notizJeStaffel: Map<number, string>
  id: number
  summe: Urteil | null
  /** Nur Cartoons bei Disney+ (`cartoon-je-staffel.ts`): unsere Staffeln, die gemessen sind. */
  staffelnGemessen?: number[]
}) {
  /*
    **Aus einem Kanal-Titel wird nie ein Nein.** Prime führt eigene Inhalte und Kanal-Abos (ADN, aniverse,
    Crunchyroll) unter einer Oberfläche; Amazon zeigt dort die Sprachen des **Kanals**, nicht der Folge
    („Kill Blue“, 24.08.2026: Amazon 12 deutsche Folgen, ADN und Netflix je 4). Am 29.08.2026 trugen 239
    Handbelege die Kanal-Warnung, 19 davon ein `dub: false`, und ein Nein entfernt den Verweis („Fullmetal
    Alchemist“ verlor so seinen letzten Weg). Ein Ja aus dem Kanal belegt seit dem 11.10.2026 ebenfalls nichts
    (lib/kanal-titel.ts). Ohne `dub`-Zeile bleibt der Verweis mit „🇩🇪 ?“ stehen: besser als ein erfundenes Ja
    und besser als ein Nein, das einen richtigen Weg löscht.
  */
  const ueberKanal = gruppe.some((x) => /Kanal-Titel/.test(x.notiz ?? ''))
  /* Zwei Titel auf einer Seite: Die letzte Meldung (`p`) gehört nur einem davon, für den anderen zählen seine Bereiche (Captain Tsubasa, 02.01.2027). */
  const neinAusKanal = ueberKanal && !eigene.some((b) => b.dub) && (eigene.length > 0 || p.befund !== 'dub')

  if (weg) {
    zeilen.push('  available: false')
  } else if (neinAusKanal) {
    /* Kein Urteil, aber ein gültiger Eintrag: Ein übersprungener Eintrag (weder `dub`, `available` noch `url`) würde einen älteren verdecken und die Zusicherung „es gilt immer der jüngste“ brechen (Fullmetal Alchemist, 29.08.2026); die Adresse sagt, welche Seite angesehen wurde. */
    /* Die Adresse steht seit dem 10.09.2026 weiter oben — bei jedem Beleg. */
  } else if (eigene.length) {
    const ganz = eigene.length === 1 && eigene[0]!.von === 1 && eigene[0]!.bis === (t?.episodes ?? -1)
    zeilen.push(`  dub: ${eigene.some((b) => b.dub)}`)
    // Deckt ein einziger Bereich die Staffel vollständig, sagt `dub` schon
    // alles — dann wären Bereiche nur Rauschen.
    if (!ganz) {
      zeilen.push('  dubRanges:')
      for (const b of eigene) {
        zeilen.push(`    - from: ${b.von}`)
        zeilen.push(`      to: ${b.bis}`)
        zeilen.push(`      dub: ${b.dub}`)
        if (b.belegt.length) zeilen.push(`      checked: [${b.belegt.join(', ')}]`)
      }
    }
  } else {
    zeilen.push(...urteilsZeilen(gruppe))
  }
  if (staffelnGemessen?.length && !weg) zeilen.push(`  staffelnGemessen: [${staffelnGemessen.join(', ')}]`)
  // Ortszeit, nicht UTC: Eine Meldung um 00:41 Uhr trug sonst das Datum
  // des Vortags (22.08.2026).
  if (ueberKanal && !weg) zeilen.push(`  kanalMessung: ${neinAusKanal ? 'nein' : 'ja'}`)
  zeilen.push(`  checkedAt: '${berlinDatum(p.gemeldet_am)}'`)
  const notiz = [
    eigene.length ? beschreibeBereiche(eigene) : '',
    verteilbar && !adnJeTitel ? `Anbieter zählt durch, hier auf die Staffel umgerechnet` : '',
    sprachen.length ? `Tonspuren: ${sprachen.join(', ')}` : '',
    widerspruch.length ? `Widersprüchliche Meldungen zu Folge ${widerspruch.join(', ')}` : '',
    mitWegVermerk(notizJeStaffel.get(id) ?? p.notiz ?? '', !weg && !urteilsMeldung(gruppe)),
    summe?.ok ? summe.vermerk : '',
  ]
    .filter(Boolean)
    .join(' — ')
  if (notiz) zeilen.push(`  note: ${JSON.stringify(notiz)}`)
}
