/**
 * Sprechertabelle aus dem Wikitext eines de.wikipedia-Abschnitts „Synchronisation“ (Sammler `fetch-wikipedia-sprecher.ts`, Bau `bau/sprecher-wikipedia.ts`).
 * Quelle: de.wikipedia, Lizenz CC BY-SA 4.0 (Quellennennung mit Link auf die Versionsgeschichte der Seite).
 * Gelesen werden Wikitext-Tabellen mit einer Spalte „Deutsch…“ in der Kopfzeile (auch zweizeiliger Kopf mit
 * rowspan/colspan, mehrere deutsche Spalten je Fassung). Eine Datenzelle mit colspan deckt mehrere Spalten (Kaiju No. 8:
 * ein Sprecher für Staffel 1 und 2); Gruppenköpfe („! colspan=3 | Zivilisten“) zwischen den Datenzeilen sind kein Spaltenkopf.
 */

export interface DeutscheStimme {
  sprecher: string
  /** Fassung aus der Spaltenüberschrift (Baki) oder aus `<small>` in der Zelle (Ranma), sonst null. */
  zusatz: string | null
}

export interface SprecherZeile {
  rolle: string
  deutsch: DeutscheStimme[]
}

export interface SprecherTabelle {
  /** false: keine Tabelle mit deutscher Spalte (Ron Kamonohashi nennt nur Japanisch). */
  deutscheSpalte: boolean
  zeilen: SprecherZeile[]
  /** Tabellen mit deutscher Spalte, die verworfen wurden, weil eine Datenzeile breiter ist als der Kopf (Spalten nicht sicher zuzuordnen). */
  verworfeneTabellen: number
}

interface Zelle {
  text: string
  colspan: number
  rowspan: number
}
interface Zeile {
  kopf: boolean
  zellen: Zelle[]
}

const KEINE_STIMME = new Set(['', '—', '–', '-'])

function bereinige(wikitext: string): string {
  let t = wikitext.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref\b[^>]*\/>/g, '')
  t = t.replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/g, '')
  for (let alt = ''; alt !== t; ) {
    alt = t
    t = t.replace(/\{\{(?:(?!\{\{)[\s\S])*?\}\}/g, '')
  }
  return t.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1').replace(/&nbsp;/g, ' ')
}

function zelle(roh: string): Zelle {
  const m = /^((?:\s*[a-z]+="[^"]*")+)\s*\|(?!\|)([\s\S]*)$/.exec(roh)
  const attribute = m?.[1] ?? ''
  const zahl = (name: string): number => Number(new RegExp(`${name}="(\\d+)"`).exec(attribute)?.[1] ?? 1)
  return { text: (m ? m[2]! : roh).trim(), colspan: zahl('colspan'), rowspan: zahl('rowspan') }
}

function zeilenAusTabelle(tabelle: string): Zeile[] {
  const zeilen: Zeile[] = []
  let aktuell: Zeile | null = null
  for (const l of tabelle.split('\n')) {
    if (/^\|-/.test(l)) {
      aktuell = null
      continue
    }
    if (aktuell && /^\s+(\|\||!!)/.test(l)) {
      aktuell.zellen.push(...l.trim().slice(2).split(aktuell.kopf ? /!!|\|\|/ : '||').map(zelle))
      continue
    }
    const kopf = l.startsWith('!')
    if ((!kopf && !l.startsWith('|')) || l.startsWith('|+')) {
      const letzte = aktuell?.zellen.at(-1)
      if (letzte && l.trim()) letzte.text += `\n${l.trim()}`
      continue
    }
    if (!aktuell) zeilen.push((aktuell = { kopf, zellen: [] }))
    aktuell.zellen.push(...l.slice(1).split(kopf ? /!!|\|\|/ : '||').map(zelle))
  }
  return zeilen
}

/** Spaltenköpfe: die Kopfzeilen vor der ersten Datenzeile, ohne einzelne Zelle über mehrere Spalten (Gruppenkopf, Attack on Titan). */
function spaltenKoepfe(zeilen: Zeile[]): Zeile[] {
  const erste = zeilen.findIndex((z) => !z.kopf)
  return zeilen.slice(0, erste < 0 ? undefined : erste).filter((z, i) => i === 0 || !(z.zellen.length === 1 && z.zellen[0]!.colspan > 1))
}

/** Kopfzeilen zu Spaltenpfaden auflösen (rowspan trägt den Text in die Folgezeile, colspan über mehrere Spalten). */
function spaltenPfade(kopfzeilen: Zeile[]): string[][] {
  const pfade: string[][] = []
  const uebrig = new Map<number, number>()
  for (const z of kopfzeilen) {
    let spalte = 0
    const ueberspringe = (): void => {
      for (let r = uebrig.get(spalte) ?? 0; r > 0; r = uebrig.get(spalte) ?? 0) {
        uebrig.set(spalte++, r - 1)
      }
    }
    for (const c of z.zellen) {
      ueberspringe()
      for (let k = 0; k < c.colspan; k++) {
        pfade[spalte + k] ??= []
        pfade[spalte + k]!.push(c.text)
        uebrig.set(spalte + k, c.rowspan - 1)
      }
      spalte += c.colspan
    }
    ueberspringe()
  }
  return pfade
}

function stimmen(zellText: string, spaltenZusatz: string | null): DeutscheStimme[] {
  const aus: DeutscheStimme[] = []
  // Zweite Stimme auch auf eigener Zeile ohne <br>, wenn sie mit einem Namen beginnt (Ranma, Stand 26.11.2026:
  // „Thomas Rauscher\n[[Torsten Münchow]] <small>…“); kleingeschrieben setzt die Zeile die Stimme fort.
  for (const teil of zellText.split(/<[Bb][Rr]\s*\/?>|\n(?=\s*\p{Lu})/u)) {
    const klein = /<small>([\s\S]*?)<\/small>/i.exec(teil)?.[1]?.replace(/^\s*\(|\)\s*$/g, '').trim()
    const sprecher = teil.replace(/<small>[\s\S]*?<\/small>/gi, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/,$/, '').trim()
    if (KEINE_STIMME.has(sprecher)) continue
    const zusatz = [spaltenZusatz, klein].filter((x): x is string => !!x).join(', ')
    aus.push({ sprecher, zusatz: zusatz || null })
  }
  return aus
}

const DEUTSCH_KOPF = /^(?:deutsch|deu\.|dt\.)/i
/** Kopf „Synchronsprecher“ ohne „Deutsch“ davor (Seven Deadly Sins): nur mit japanischer Spalte daneben oder im Abschnitt „Synchronisation“. */
const SYNCHRON_KOPF = /^synchron(?:sprecher|stimme)(?!.*\((?:[^()]*\b)?(?:englisch|französisch|japanisch|koreanisch|chinesisch|italienisch|spanisch|russisch|portugiesisch|polnisch|türkisch|niederländisch|mandarin|kantonesisch|original|english|french|japanese)\b)/i // „(englisch)“ u. a.: fremde Sprache, nie deutsch
const JAPANISCH_KOPF = /^(?:jap|seiy)/i
const sauber = (p: string): string => p.replace(/'{2,}/g, '').trim()

interface DeutscheSpalte {
  spalte: number
  zusatz: string | null
  kopf: string
  /** Zusatz aus dem Unterkopf allein (ohne die Fassung aus der Überschrift). */
  unterkopf: string | null
}

/**
 * Mehrere deutsche Spalten ohne Unterkopf (Bleach: „Deutscher Sprecher (1. Synchro, 2008/2018)“ und „(2. Synchro, 2023/2024)“):
 * die Klammer der Überschrift ist die Fassung, aber nur, wenn sie die Spalten unterscheidet; sonst bleibt der Zusatz leer.
 */
function fassungAusKopf(spalten: DeutscheSpalte[]): void {
  if (spalten.length < 2 || spalten.some((s) => s.zusatz)) return
  const klammern = spalten.map((s) => /\(([^()]+)\)\s*$/.exec(s.kopf)?.[1]?.replace(/\s+/g, ' ').trim() ?? '')
  if (klammern.some((k) => !k) || new Set(klammern).size !== klammern.length) return
  spalten.forEach((s, i) => (s.zusatz = klammern[i]!))
}

function deutscheSpalten(pfade: string[][], imAbschnitt: boolean): DeutscheSpalte[] {
  const synchronOk = imAbschnitt || pfade.some((pfad) => pfad.some((p) => JAPANISCH_KOPF.test(sauber(p))))
  const aus: DeutscheSpalte[] = []
  pfade.forEach((pfad, spalte) => {
    if (spalte === 0) return // Spalte 0 ist die Rolle (Kaiju No. 8: „Rolle › Deutsch“ ist der Figurname, kein Sprecher)
    const i = pfad.findIndex((p) => DEUTSCH_KOPF.test(sauber(p)) || (synchronOk && SYNCHRON_KOPF.test(sauber(p))))
    if (i < 0) return
    const unter = pfad.slice(i + 1).at(-1)
    const zusatz = unter ? unter.replace(/\s+/g, ' ') : null
    aus.push({ spalte, zusatz, unterkopf: zusatz, kopf: pfad[i]! })
  })
  fassungAusKopf(aus)
  return aus
}

type Offen = Map<number, { zelle: Zelle; rest: number }>

/**
 * Zellen einer Datenzeile je Spalte; `rowspan` aus früheren Zeilen belegt seine Spalte weiter (Strike Witches: „Geschwader“
 * steht nur in der ersten Zeile, ohne Übertrag rutschte die deutsche Spalte um eins).
 */
function spaltenDerZeile(z: Zeile, offen: Offen): Zelle[] {
  const aus: Zelle[] = []
  let i = 0
  for (let s = 0; i < z.zellen.length || [...offen.keys()].some((k) => k >= s); ) {
    const o = offen.get(s)
    if (o) {
      aus[s++] = o.zelle
      if (--o.rest <= 0) offen.delete(s - 1)
      continue
    }
    const c = z.zellen[i++]
    if (!c) {
      aus[s++] = { text: '', colspan: 1, rowspan: 1 }
      continue
    }
    for (let k = 0; k < c.colspan; k++) {
      aus[s + k] = c
      if (c.rowspan > 1) offen.set(s + k, { zelle: c, rest: c.rowspan - 1 })
    }
    s += c.colspan
  }
  return aus
}

/** Liest die Datenzeilen; null, wenn eine Zeile mehr Spalten hat als der Kopf (colspan/rowspan nicht zu deuten): lieber nichts als falsche Sprecher. */
function liesZeilen(zeilen: Zeile[], spalten: DeutscheSpalte[], breite: number): SprecherZeile[] | null {
  const ergebnis: SprecherZeile[] = []
  const offen: Offen = new Map()
  for (const z of zeilen.filter((x) => !x.kopf)) {
    const jeSpalte = spaltenDerZeile(z, offen)
    if (jeSpalte.length > breite) return null
    const rolle = (jeSpalte[0]?.text ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
    // Eine Zelle über mehrere deutsche Spalten (Conan: „Serie“ und „Filme“ gleich) gilt für alle Fassungen: ohne Zusatz aus dem Kopf.
    const geteilt = (s: DeutscheSpalte): boolean => spalten.some((t) => t !== s && jeSpalte[t.spalte] === jeSpalte[s.spalte])
    const deutsch = spalten
      .flatMap((s) => stimmen(jeSpalte[s.spalte]?.text ?? '', geteilt(s) ? s.unterkopf : s.zusatz))
      .filter((d, i, alle) => alle.findIndex((x) => x.sprecher === d.sprecher && x.zusatz === d.zusatz) === i)
    if (rolle && deutsch.length > 0) ergebnis.push({ rolle, deutsch })
  }
  return ergebnis
}

/** `imAbschnitt`: der Text stammt aus einem Abschnitt „Synchron…“ (dann genügt der Kopf „Synchronsprecher“ als deutsche Spalte). */
export function liesSprechertabelle(wikitext: string, imAbschnitt = false): SprecherTabelle {
  let verworfeneTabellen = 0
  for (const [, tabelle] of bereinige(wikitext).matchAll(/^\{\|[^\n]*\n([\s\S]*?)^\|\}/gm)) {
    const zeilen = zeilenAusTabelle(tabelle!)
    const pfade = spaltenPfade(spaltenKoepfe(zeilen))
    const spalten = deutscheSpalten(pfade, imAbschnitt)
    if (spalten.length === 0) continue
    const gelesen = liesZeilen(zeilen, spalten, pfade.length)
    if (gelesen) return { deutscheSpalte: true, zeilen: gelesen, verworfeneTabellen }
    verworfeneTabellen++
  }
  return { deutscheSpalte: false, zeilen: [], verworfeneTabellen }
}
