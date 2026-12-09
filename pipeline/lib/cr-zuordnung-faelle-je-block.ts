/** Zusicherungen für `beurteileJeBlock()` (Teil von `pipeline/check-crunchyroll-zuordnung.ts`). */
import { beurteileJeBlock } from './crunchyroll-dub-je-block.ts'
import { pruefe } from './cr-zuordnung-pruefe.ts'

const mitBloecken = {
  url: 'https://www.crunchyroll.com/de/series/TEST/fairy-tail',
  seriesId: 'TEST',
  quelle: 'api' as const,
  katalog: 'de' as const,
  geprueftAm: '2026-08-27',
  deutschImAngebot: true,
  staffeln: [{ name: 'Fairy Tail', folgen: 175, kacheln: 175, deutsch: 175, fremd: 0 }],
}
const mach = (id: number, name: string, folgen: number, format: string) =>
  ({ id, titleRomaji: name, titleEn: name, episodes: folgen, format, streams: [] }) as never

/**
 * Die dritte Stufe: je Titel der passende Block.
 *
 * Sie setzt ausschließlich `true` und nur bei Namensgleichheit. Der gefährliche
 * Fehlgriff ist die Vererbung: Ein Special, dessen Name mit dem der Serie
 * beginnt, darf **nicht** deren Urteil bekommen. Genau das tat der erste
 * Anlauf — „Sword Art Online EXTRA EDITION" erbte den Block „Sword Art Online",
 * und aus 23 richtigen Urteilen wurden 33 mit zehn falschen (26.08.2026).
 */
export function fallDritteStufe(): void {
  const serie = {
    url: 'https://www.crunchyroll.com/de/series/TEST/sword-art-online',
    seriesId: 'TEST',
    quelle: 'api' as const,
    katalog: 'de' as const,
    geprueftAm: '2026-08-26',
    deutschImAngebot: true,
    staffeln: [
      { name: 'Sword Art Online', folgen: 25, kacheln: 25, deutsch: 25, fremd: 0 },
      { name: 'Sword Art Online II', folgen: 24, kacheln: 24, deutsch: 24, fremd: 0 },
    ],
  }
  const titel = (id: number, name: string, folgen: number) =>
    ({ id, titleRomaji: name, titleEn: name, episodes: folgen, streams: [] }) as never

  const urteile = beurteileJeBlock(serie as never, [
    titel(1, 'Sword Art Online', 25),
    titel(2, 'Sword Art Online EXTRA EDITION', 1),
    titel(3, 'Sword Art Online II', 24),
  ])
  const ids = urteile.map((u) => u.titleId).sort()

  pruefe('die Serie selbst bekommt ihr Urteil', ids.includes(1), ids)
  pruefe('die zweite Staffel auch', ids.includes(3), ids)
  pruefe('ein Special erbt NICHT von der Hauptserie', !ids.includes(2), ids)
  pruefe('nur true, nie false', urteile.every((u) => u.dub === true), urteile)

  /* Ein Block, der zu keinem Titel passt, setzt nichts. */
  const fremd = beurteileJeBlock(serie as never, [titel(9, 'Attack on Titan', 25)])
  pruefe('ein fremder Titel bekommt nichts', fremd.length === 0, fremd)

  /* Zwei gleich benannte Blöcke sind mehrdeutig. */
  const doppelt = {
    ...serie,
    staffeln: [
      { name: 'Durarara', folgen: 24, kacheln: 24, deutsch: 0, fremd: 24 },
      { name: 'Durarara', folgen: 25, kacheln: 25, deutsch: 25, fremd: 0 },
    ],
  }
  pruefe(
    'zwei gleich benannte Blöcke setzen nichts',
    beurteileJeBlock(doppelt as never, [titel(4, 'Durarara!!', 24)]).length === 0,
  )

  /*
    Und der Fall, um den es ging: Der Block hat eine Folge mehr als unser Titel.
    Für die Frage „gibt es das auf Deutsch" ist das ohne Belang.
  */
  const eineMehr = {
    ...serie,
    staffeln: [{ name: 'Durarara (German Dub)', folgen: 25, kacheln: 25, deutsch: 25, fremd: 0 }],
  }
  pruefe(
    'eine abweichende Folgenzahl verhindert kein true',
    beurteileJeBlock(eineMehr as never, [titel(5, 'Durarara!!', 24)]).length === 1,
  )
}

/**
 * Die einzige Serie an der Adresse bekommt den Block — ein Film nicht.
 *
 * Ist genau ein Titel offen und ist er eine Serie, gehören ihm die deutschen
 * Folgen dieser Adresse. Der gefährliche Teil ist die Ausnahme: „Fairy Tail:
 * Phoenix Priestess" ist ein Film an einer Adresse, deren Blöcke 175 deutsche
 * Serienfolgen führen — der Film selbst kann trotzdem untertitelt sein.
 */
export function fallEinzigeSerie(): void {
  const serie = beurteileJeBlock(mitBloecken as never, [mach(1, 'Fairy Tail', 175, 'TV')])
  pruefe('die einzige Serie bekommt den Block', serie.length === 1 && serie[0]!.dub === true, serie)

  const film = beurteileJeBlock(mitBloecken as never, [
    mach(2, 'Fairy Tail: Phoenix Priestess', 1, 'MOVIE'),
  ])
  pruefe('ein Film an derselben Adresse bekommt nichts', film.length === 0, film)

  const special = beurteileJeBlock(mitBloecken as never, [
    mach(3, 'Fairy Tail OVA', 5, 'OVA'),
  ])
  pruefe('ein OVA-Block bekommt nichts', special.length === 0, special)

  /*
    **Liegen die deutschen Folgen laufend hinter dem Ende, gehören sie einem späteren Teil.**
    Captain Tsubasa 2018 (17.09.2026): Block mit Serie 1–52 und „Junior Youth",
    dessen Nummern neu bei 1 beginnen; deutsch sind laufend 53–91.
  */
  const tsubasa = (laufend: boolean) => ({
    ...mitBloecken,
    staffeln: [
      {
        name: 'Captain Tsubasa 2018',
        folgen: 52,
        kacheln: 67,
        deutsch: 39,
        fremd: 0,
        deutscheFolgen: Array.from({ length: 39 }, (_, i) => ({
          nummer: i + 1,
          guid: `G${i}`,
          ...(laufend ? { laufend: 53 + i } : {}),
        })),
      },
    ],
  })
  const spaeter = beurteileJeBlock(tsubasa(true) as never, [mach(4, 'Captain Tsubasa 2018', 52, 'TV')])
  pruefe('deutsche Folgen hinter dem Ende geben der Serie kein Ja', spaeter.length === 0, spaeter)
  const ohneLaufend = beurteileJeBlock(tsubasa(false) as never, [mach(4, 'Captain Tsubasa', 52, 'TV')])
  pruefe('ohne laufende Nummern bleibt die Einzelserien-Regel wie bisher', ohneLaufend.length === 1, ohneLaufend)
}

/** Der Blockname „OVAs"/„Specials" gilt als ganzes Wort (Fund 07.12.2026: wörtliches `s` statt `\s` in der Regex). */
export function fallOvaBlockName(): void {
  const fremdName = {
    staffeln: [
      { name: 'Mob Psycho 100', folgen: 12, deutsch: 12 },
      { name: 'sOVAs', folgen: 2, deutsch: 2 },
    ],
  }
  const keinOva = beurteileJeBlock(fremdName as never, [
    mach(14, 'Mob Psycho 100 Reigen', 1, 'OVA'),
    mach(15, 'Mob Psycho 100 II OVA', 1, 'OVA'),
  ])
  pruefe('ein Block „sOVAs" ist kein OVA-Block', keinOva.length === 0, keinOva)
  const keinOvaHinten = beurteileJeBlock(
    { staffeln: [{ name: 'OVAss', folgen: 2, deutsch: 2 }] } as never,
    [mach(18, 'Irgendwas C', 1, 'OVA'), mach(19, 'Irgendwas D', 1, 'OVA')],
  )
  pruefe('ein Block „OVAss" ist kein OVA-Block', keinOvaHinten.length === 0, keinOvaHinten)
  const mitRand = beurteileJeBlock(
    { staffeln: [{ name: ' Specials ', folgen: 2, deutsch: 2 }] } as never,
    [mach(16, 'Irgendwas A', 1, 'SPECIAL'), mach(17, 'Irgendwas B', 1, 'SPECIAL')],
  )
  pruefe('ein Block „ Specials " mit Rand bleibt ein OVA-Block', mitRand.length === 2, mitRand)
}

/** Ein OVA-Block mit exakter Summe und ein Film mit eigenem Block. */
export function fallOvaUndFilmBlock(): void {
  /*
    **Aber ein OVA-Block, dessen Zahl exakt aufgeht, bekommt seine Titel.**

    Der Namensabgleich findet ihn nie: Unser Titel heißt „Mob Psycho 100 Reigen:
    Der Unbekannte Typ mit Kräften", der Block schlicht „OVAs". Vier Titel in
    zwei Reihen standen deshalb am 28.08.2026 ohne Urteil da, obwohl der Block
    beide Folgen als deutsch führte.

    Die Strenge ist dieselbe wie bei den ADN-Staffelblöcken: Geht die Summe nicht
    exakt auf, bleibt der Block unzugeordnet — das ist der Fall darüber, wo
    „Fairy Tail OVA" mit fünf Folgen gegen einen Block mit zweien steht.
  */
  {
    const mitOvaBlock = {
      staffeln: [
        { name: 'Mob Psycho 100', folgen: 12, deutsch: 12 },
        { name: 'OVAs', folgen: 2, deutsch: 2 },
      ],
    }
    const zwei = beurteileJeBlock(mitOvaBlock as never, [
      mach(10, 'Mob Psycho 100 Reigen', 1, 'OVA'),
      mach(11, 'Mob Psycho 100 II OVA', 1, 'OVA'),
    ])
    pruefe(
      'zwei OVAs zu je einer Folge bekommen den Block mit zwei Folgen',
      zwei.length === 2 && zwei.every((u) => u.dub === true),
      zwei,
    )

    const eine = beurteileJeBlock(mitOvaBlock as never, [
      mach(12, 'Mob Psycho 100 Reigen', 1, 'OVA'),
    ])
    pruefe('eine einzelne OVA gegen zwei Folgen bekommt nichts', eine.length === 0, eine)

    const serieDarfNicht = beurteileJeBlock(mitOvaBlock as never, [
      mach(13, 'Etwas ganz anderes', 2, 'TV'),
    ])
    /*
      Die Serie bekommt hier den **Serien**block über die Regel „einzige Serie an
      dieser Adresse" — das ist richtig. Falsch wäre, wenn sie ihr Urteil aus dem
      OVA-Block bezöge; die Begründung sagt, woher es kommt.
    */
    pruefe(
      'eine Serie bezieht ihr Urteil nicht aus dem OVA-Block',
      serieDarfNicht.every((u) => !/OVAs/.test(u.grund)),
      serieDarfNicht,
    )
  }
    /*
      **Ein Film mit eigenem Block bekommt sein Nein aus dem deutschen Katalog.**

      Bei „Rascal Does Not Dream of a Sister Venturing Out" ist die Serie deutsch,
      der Film nicht — die Verneinung für die ganze Serie greift deshalb nie.
    */
    const mitFilmBlock = {
      katalog: 'de',
      deutschImAngebot: true,
      staffeln: [
        { name: 'Rascal Does Not Dream of Bunny Girl Senpai', folgen: 13, deutsch: 13 },
        { name: 'Rascal Does Not Dream of a Sister Venturing Out', folgen: 1, deutsch: 0 },
      ],
    }
    const film2 = beurteileJeBlock(mitFilmBlock as never, [
      mach(20, 'Rascal Does Not Dream of a Sister Venturing Out', 1, 'MOVIE'),
    ])
    pruefe('der Film bekommt sein Nein aus dem eigenen Block', film2.length === 1 && film2[0].dub === false, film2)

    /* Aus dem US-Katalog wird nie ein Nein — die Regel seit dem 22.08.2026. */
    const film3 = beurteileJeBlock({ ...mitFilmBlock, katalog: 'us' } as never, [
      mach(21, 'Rascal Does Not Dream of a Sister Venturing Out', 1, 'MOVIE'),
    ])
    pruefe('aus dem US-Katalog kommt kein Nein', !film3.some((u) => u.dub === false), film3)
}

/** Zwei offene Titel und das Nein aus dem gleichnamigen Block. */
export function fallZweiOffeneUndNein(): void {
  /* Zwei offene Titel: dann entscheidet wieder der Name. */
  const zwei = beurteileJeBlock(mitBloecken as never, [
    mach(4, 'Fairy Tail', 175, 'TV'),
    mach(5, 'Fairy Tail Final Season', 51, 'TV'),
  ])
  pruefe(
    'bei zwei offenen Titeln greift nur der Namensvergleich',
    zwei.length === 1 && zwei[0]!.titleId === 4,
    zwei,
  )

  /*
    **Seit dem 30.08.2026 belegt der gleichnamige Block auch das Nein.**

    Bis dahin galt „ohne deutsche Folgen kein Urteil" — die Sperre, die am
    29.08. zwei belegbare Fälle offen ließ („Fruits Basket" 25 Folgen, „Bofuri"
    12, beide mit gleichnamigem Block ohne eine deutsche Folge). Daniel hat sie
    freigegeben, mit der **Folgenzahl als Bedingung**.

    Drei Riegel bleiben, und die drei Gegenproben darunter prüfen jeden einzeln.
  */
  const ohneDeutsch = {
    ...mitBloecken,
    staffeln: [{ name: 'Fairy Tail', folgen: 175, kacheln: 175, deutsch: 0, fremd: 175 }],
  }
  const nein = beurteileJeBlock(ohneDeutsch as never, [mach(6, 'Fairy Tail', 175, 'TV')])
  pruefe(
    'gleicher Name, gleiche Folgenzahl, keine deutsche Folge → Nein',
    nein.length === 1 && nein[0]!.dub === false,
    nein,
  )

  /* Folgenzahl weicht ab: dann ist es nicht derselbe Umfang, also kein Urteil. */
  pruefe(
    'abweichende Folgenzahl belegt nichts',
    beurteileJeBlock(ohneDeutsch as never, [mach(7, 'Fairy Tail', 51, 'TV')]).length === 0,
  )

  /* Ohne Folgenzahl an unserem Eintrag fehlt die Bedingung ganz. */
  pruefe(
    'ohne Folgenzahl im Bestand kein Nein',
    beurteileJeBlock(ohneDeutsch as never, [mach(8, 'Fairy Tail', 0, 'TV')]).length === 0,
  )

  /* Und aus dem US-Katalog weiterhin nichts — dort belegt ein fehlendes de-DE nie. */
  pruefe(
    'aus dem US-Katalog kein Nein über den Namen',
    beurteileJeBlock({ ...ohneDeutsch, katalog: 'us' } as never, [mach(9, 'Fairy Tail', 175, 'TV')]).length === 0,
  )
}
