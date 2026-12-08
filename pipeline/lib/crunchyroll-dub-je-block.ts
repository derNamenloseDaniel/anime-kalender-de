import type { Title } from '../../shared/types.ts'
import { deutscheFolgenNachDemEnde, type CrSerie, type CrStaffel, type Urteil } from './crunchyroll-dub.ts'

/*
  Gekürzt wird auf Kleinbuchstaben und Ziffern. „PSYCHO-PASS 3: First
  Inspector" und „PSYCHO-PASS 3 FIRST INSPECTOR" sind danach dasselbe; die
  Zusätze „(German Dub)" und „(Dt. Opening)" fallen weg, weil sie über die
  Tonspur reden, nicht über den Titel.
*/
const kurzBlock = (t: string | undefined | null) =>
  (t ?? '')
    .toLowerCase()
    .replace(/\((german dub|dt\. opening|deutscher dub)\)/g, '')
    .replace(/[^a-z0-9]/g, '')

function urteilEinzigeSerie(bloecke: CrStaffel[], unsere: Title[]): Urteil[] | null {
  /**
   * **Eine einzelne Serie an der Adresse braucht keinen Namensvergleich.**
   *
   * Ist genau **ein** Titel offen und ist er eine Serie, dann gehören ihm die
   * deutschen Folgen dieser Adresse — welcher Block sie führt, ändert daran
   * nichts. Gemessen am 27.08.2026 an den Fällen, die der Namensvergleich
   * liegen ließ:
   *
   * | Unser Titel | Blöcke | warum der Name nicht half |
   * |---|---|---|
   * | Durarara!! (24) | „Durarara (German Dub)": 25 deutsch | Zusatz im Namen |
   * | One-Punch Man (12) | „Season 1": 12 deutsch | Block heißt nur „Season 1" |
   * | Sound! Euphonium (13) | „Sound! Euphonium": 14 deutsch | 13 ≠ 14 |
   *
   * **Specials und Filme sind ausgenommen**, und das ist der Kern der Regel:
   * Sie stehen in keinem der Blöcke. „Fairy Tail: Phoenix Priestess" ist ein
   * Film an einer Adresse, deren Blöcke 175 deutsche Serienfolgen führen — der
   * Film selbst könnte trotzdem untertitelt sein. „Sword Art Online EXTRA
   * EDITION" genauso.
   *
   * Bleiben mehrere Titel offen, entscheidet weiterhin der Name: Bei „Free!"
   * hängen vier Specials an einer Adresse, und nur einer der Blöcke führt
   * Deutsch.
   */
  const serien = unsere.filter((t) => t.format === 'TV' || t.format === 'ONA')
  if (serien.length === 1 && unsere.length === 1) {
    const deutscher = bloecke.find((b) => (b.deutscheFolgen?.length ?? b.deutsch ?? 0) > 0)
    if (deutscher && !deutscheFolgenNachDemEnde(bloecke, serien[0]!.episodes)) {
      return [
        {
          titleId: serien[0]!.id,
          dub: true,
          grund: `einzige Serie an dieser Adresse; Block „${deutscher.name}" führt deutsche Folgen`,
        },
      ]
    }
  }
  return null
}

function urteileSonderblock(bloecke: CrStaffel[], unsere: Title[]): Urteil[] {
  const raus: Urteil[] = []

  /*
    **Ein OVA-Block gehört den OVAs — wenn die Summe exakt aufgeht.**

    Crunchyroll führt Sonderfolgen in einem eigenen Block „OVAs" oder
    „Specials". Der Namensabgleich weiter unten findet ihn nie: Unser Titel
    heißt „Mob Psycho 100 Reigen: Der Unbekannte Typ mit Kräften", der Block
    schlicht „OVAs".

    Zugeordnet wird deshalb über die **Folgenzahl**, und zwar mit derselben
    Strenge wie bei den ADN-Staffelblöcken: Ergeben unsere OVA- und
    Special-Titel an dieser Adresse zusammen exakt die Folgenzahl des Blocks,
    ist die Zuordnung eindeutig. Geht sie nicht auf, bleibt der Block lieber
    unzugeordnet, als einen fremden Titel mitzubringen.

    Gemessen am 28.08.2026: vier Titel in zwei Reihen (Dragon Maid, Mob Psycho
    100), jeweils zwei OVAs à einer Folge gegen einen Block mit zwei Folgen,
    beide deutsch.

    **Serien bleiben außen vor.** Ein TV-Titel darf nie über einen OVA-Block
    beurteilt werden — das wäre genau die Vererbung, die der Kommentar weiter
    unten als Fehler beschreibt.
  */
  const sonderTitel = unsere.filter((t) => t.format === 'OVA' || t.format === 'SPECIAL')
  if (sonderTitel.length) {
    const sonderBlock = bloecke.find((b) => /^\s*(ovas?|specials?)\s*$/i.test((b.name ?? '').trim()))
    const summe = sonderTitel.reduce((n, t) => n + (t.episodes ?? 0), 0)
    const deutsch = sonderBlock ? (sonderBlock.deutscheFolgen?.length ?? sonderBlock.deutsch ?? 0) : 0
    if (sonderBlock && summe > 0 && summe === (sonderBlock.folgen ?? -1) && deutsch > 0) {
      for (const t of sonderTitel) {
        raus.push({
          titleId: t.id,
          dub: true,
          grund: `Block „${sonderBlock.name}" mit ${sonderBlock.folgen} Folgen, ${deutsch} deutsch; unsere Sonderfolgen ergeben zusammen genau diese Zahl`,
        })
      }
    }
  }
  return raus
}

function urteileFilme(serie: CrSerie, bloecke: CrStaffel[], unsere: Title[], bisher: Urteil[]): Urteil[] {
  const raus: Urteil[] = []

  /*
    **Ein Film mit eigenem Block wird über ihn beurteilt — auch verneinend.**

    Die Verneinung weiter oben gilt der ganzen Serie: „deutscher Katalog führt in
    N Blöcken keine deutsche Fassung". Ein Film an einer Serienadresse fällt
    durch, sobald irgendein Block der Reihe Deutsch führt — bei „Rascal Does Not
    Dream of a Sister Venturing Out" ist die Serie deutsch, der Film nicht.

    Trägt der Film einen **gleichnamigen** Block und stammt die Auskunft aus dem
    **deutschen** Katalog, ist das derselbe Beleggrad wie bei der Serie: Der
    Katalog kennt den Block und nennt keine deutsche Fassung.

    Zwei Bedingungen halten das eng: der Namenstreffer muss exakt sein (nach der
    Kürzung), und `katalog === 'de'` — aus dem US-Katalog wird nie ein Nein,
    das ist die Regel seit dem 22.08.2026.
  */
  if (serie.katalog === 'de') {
    for (const film of unsere.filter((t) => t.format === 'MOVIE')) {
      if (bisher.some((u) => u.titleId === film.id) || raus.some((u) => u.titleId === film.id)) continue
      const namen = [film.titleRomaji, film.titleEn, film.titleDe].map(kurzBlock).filter((n) => n.length >= 4)
      const eigener = bloecke.filter((b) => namen.includes(kurzBlock(b.name)))
      if (eigener.length !== 1) continue
      const block = eigener[0]!
      const deutsch = block.deutscheFolgen?.length ?? block.deutsch ?? 0
      if (deutsch > 0) continue
      raus.push({
        titleId: film.id,
        dub: false,
        grund: `eigener Block „${block.name}" im deutschen Katalog, ${block.folgen} Folgen, keine davon deutsch`,
      })
    }
  }
  return raus
}

function urteilNachName(serie: CrSerie, bloecke: CrStaffel[], titel: Title): Urteil | null {
  const namen = [titel.titleRomaji, titel.titleEn, titel.titleDe].map(kurzBlock).filter((n) => n.length >= 4)
  if (!namen.length) return null

  /*
    **Nur exakte Gleichheit — ein Präfix reicht nicht.** Sonst erbte jedes
    Special das Urteil seiner Hauptserie („Sword Art Online EXTRA EDITION" den
    Block „Sword Art Online"); es ist ein eigenes Werk mit eigener Tonspur-Frage.
    Was sich im Zusatz unterscheidet, fällt heraus — die richtige Seite zum Irren.
  */
  const treffer = bloecke.filter((b) => {
    const bn = kurzBlock(b.name)
    if (bn.length < 4) return false
    return namen.some((n) => bn === n)
  })
  if (!treffer.length) return null
  /* Passen zwei Blöcke gleich gut, ist die Zuordnung mehrdeutig. */
  if (treffer.length > 1) return null
  const block = treffer[0]!
  const deutsch = block.deutscheFolgen?.length ?? block.deutsch ?? 0
  /* Auch über den Namen nicht, wenn die deutschen Folgen hinter unserem Ende liegen (Captain Tsubasa). */
  if (deutsch > 0 && deutscheFolgenNachDemEnde([block], titel.episodes)) return null
  if (deutsch > 0) {
    return {
      titleId: titel.id,
      dub: true,
      grund: `Block „${block.name}“: ${deutsch} deutsche Folgen, ueber den Namen zugeordnet`,
    }
  }
  /**
   * **Und der gleichnamige Block ohne deutsche Folge belegt das Nein.**
   *
   * Freigegeben von Daniel am 30.08.2026 (Beispiele „Fruits Basket", „Bofuri").
   * Gleicher Beleggrad wie bei `beurteile()`: Der **deutsche** Katalog kennt
   * den Block und führt keine deutsche Fassung. Bedingungen:
   *
   * - `katalog === 'de'` — aus dem US-Katalog belegt ein fehlendes `de-DE` nichts.
   * - Name exakt gleich (oben geprüft).
   * - **Folgenzahl exakt gleich**: ein gleichnamiger Block kann eine andere
   *   Ausgabe derselben Serie sein; dann wird nichts behauptet.
   *
   * Ein Nein entfernt den Verweis, deshalb die strengste Prüfung des Laufs.
   */
  if (serie.katalog !== 'de') return null
  if (!titel.episodes || !block.folgen || titel.episodes !== block.folgen) return null
  return {
    titleId: titel.id,
    dub: false,
    grund:
      `Block „${block.name}“ im deutschen Katalog: ${block.folgen} Folgen wie unser Eintrag, ` +
      `keine davon deutsch`,
  }
}

export function beurteileJeBlock(serie: CrSerie, unsere: Title[]): Urteil[] {
  const bloecke = serie.staffeln ?? []
  if (!bloecke.length) return []

  const einzige = urteilEinzigeSerie(bloecke, unsere)
  if (einzige) return einzige

  const raus: Urteil[] = urteileSonderblock(bloecke, unsere)
  raus.push(...urteileFilme(serie, bloecke, unsere, raus))

  for (const titel of unsere) {
    /* Wer schon über den Sonderblock beurteilt ist, wird nicht zweimal gewertet. */
    if (raus.some((u) => u.titleId === titel.id)) continue
    const urteil = urteilNachName(serie, bloecke, titel)
    if (urteil) raus.push(urteil)
  }
  return raus
}
