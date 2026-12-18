import { log, warn } from '../lib/util.ts'
import { type Title } from '../../shared/types.ts'
import { istDiscSuchausnahme, istSuchadresse } from '../../shared/pillen-ziel.ts'

export function entferneSuchadressen({ titles, crAdresseZu, beantworteteSuchen, suchOffen }: {
  titles: Map<number, Title>
  crAdresseZu: (name: string) => string | undefined
  beantworteteSuchen: Set<string>
  suchOffen: { id: number; titel: string; plattform: string; url: string; }[]
}) {
  /**
   * **Und was am Ende noch auf eine Suche zeigt, fliegt.**
   *
   * Die Reparatur weiter oben hat den Katalog gefragt, die Runden dazwischen
   * hatten jede Gelegenheit, eine echte Titelseite einzusetzen. Was hier noch
   * steht, ist eine Suche — und die ist als Auskunft schlechter als nichts:
   * Sie sieht aus wie ein Weg und endet auf „Es konnte nichts gefunden werden".
   *
   * Die Frage dahinter geht deshalb nicht verloren, sie wechselt den Ort:
   * `daniel-zum-abarbeiten/listen/18-suchadressen.md`.
   */
  let suchAdressen = 0
  let ausSuche = 0
  for (const title of titles.values()) {
    if (!title.streams?.length) continue
    const name = title.titleDe ?? title.titleEn ?? title.titleRomaji ?? ''
    title.streams = title.streams.filter((stream) => {
      /* Dieselbe Erkennung wie der Bau-Wächter (`suchadressenFehler`, 13-5): was hier durchrutscht, bräche dort den ganzen Bau ab
         (Prüfer-Befund an #7128, 18.12.2026). Vorher nur `/search`, `/s`, `k`, `q`; YouTube `results?search_query=` oder `/suche` kamen durch. */
      if (!istSuchadresse(stream.url)) return true
      /*
        **Auch hier wird erst repariert.** Die Suchadresse steht heute nicht
        mehr nur im Bau: Ein früherer Lauf hat sie aus dem Datensatz nach
        `data/crunchyroll-series-ids.json` übernommen, und von dort kommt sie
        zurück. Wer sie nur wegwirft, verliert den Verweis — obwohl der Katalog
        die Adresse kennt.
      */
      if (stream.platform === 'crunchyroll' && name) {
        const echte = crAdresseZu(name)
        if (echte) {
          stream.url = echte
          ausSuche++
          return true
        }
      }
      suchAdressen++
      /*
        Trägt der Titel beim selben Anbieter schon eine Titelseite, ist die Frage
        beantwortet — die Suche fällt weg, ohne auf der Liste zu landen (18.09.2026:
        fünf Suchen blieben offen, nachdem ihre Seiten in `verweise-von-hand.yaml`
        standen).
      */
      const hatSeite = title.streams.some((s) => s !== stream && s.platform === stream.platform && Boolean(s.url) && !istSuchadresse(s.url))
      if (!hatSeite && !beantworteteSuchen.has(`${title.id}|${stream.platform}`))
        suchOffen.push({ id: title.id, titel: name, plattform: stream.platform, url: stream.url })
      return false
    })
  }
  /* Auch Kauf- und Leihwege (`watchLinks`) prüft der Wächter; eine Suche dort fällt hier weg und steht auf derselben Liste. Ausnahme bis #7146:
     der Disc-Kauflink über die Amazon-Suche (`istDiscSuchausnahme`), den der Wächter zählt statt abbricht. */
  let linkSuchen = 0
  for (const title of titles.values()) {
    if (!title.watchLinks?.length) continue
    const name = title.titleDe ?? title.titleEn ?? title.titleRomaji ?? ''
    title.watchLinks = title.watchLinks.filter((w) => {
      if (!istSuchadresse(w.url) || (w.kind === 'buy' && istDiscSuchausnahme('disc', w.url))) return true
      linkSuchen++
      suchOffen.push({ id: title.id, titel: name, plattform: w.name, url: w.url })
      return false
    })
  }
  if (ausSuche) log(`${ausSuche} Suchadressen über den deutschen Katalog auf ihre Serienadresse gesetzt`)
  if (suchAdressen) log(`${suchAdressen} Suchadressen entfernt — eine Suche ist kein Weg zu einem Titel`)
  if (linkSuchen) log(`${linkSuchen} Kauf-/Leihwege mit Suchadresse entfernt (auf der Liste der offenen Suchen)`)
}

export function entferneStummeYoutubeWege({ titles, handAdressen, kanalZu, deutscheKanaele }: {
  titles: Map<number, Title>
  /** Adressen aus `watch-links.yaml` und `verweise-von-hand.yaml`: Fällt eine davon, wird sie genannt. */
  handAdressen: Set<string>
  kanalZu: (url: string) => string | undefined
  deutscheKanaele: Set<string>
}) {
  /**
   * **Ein YouTube-Verweis bleibt, wenn sein Umfang dransteht — nicht, wenn er groß genug ist.**
   *
   * Die erste Fassung vom 07.09.2026 zählte Folgen: unter zwei belegten flog
   * der Verweis, Anlass war „Kill Blue" („youtube hat nur untertitel, also weg
   * damit, wir führen nur >1 folge synchro pillen dort"). Sechzehn Verweise
   * gingen so.
   *
   * Am selben Abend kam die genauere Vorgabe, mit einem Gegenbeispiel: „season
   * 1 ep 1 date a live, deutsch komplett. füg es hinzu, schreib auch das es nur
   * diese ep unter diesem verweis gibt, sodass kein falscher eindruck
   * entsteht." Ein Verweis auf **eine** Folge ist also kein Problem — der
   * falsche Eindruck ist es. Und der entsteht nicht aus der Zahl, sondern
   * daraus, dass niemand sie sieht.
   *
   * Deshalb entscheidet jetzt, ob der Umfang **ausgewiesen** ist:
   *
   * - keine Bereiche → der Beleg gilt dem ganzen Weg, die Pille sagt „alle
   *   Folgen"; das war schon immer so und bleibt richtig, wo es stimmt;
   * - Bereiche, die bis zur letzten Folge reichen → die Pille nennt die Grenze
   *   („✓ DE nur Fg. 1"), und niemand kann sich verlesen;
   * - Bereiche, die **vor** der letzten Folge enden → genau die Lücke von
   *   „Kill Blue": Belegt sind acht von zwölf, über die übrigen vier sagt
   *   niemand etwas, und die Pille schwiege ebenfalls. Der Verweis fliegt.
   *
   * Ohne bekannte Folgenzahl gibt es nichts zu vergleichen; dann zählt der
   * Beleg, wie bisher.
   */
  let youtubeStumm = 0
  const handVerworfen: string[] = []
  for (const title of titles.values()) {
    if (!title.streams?.length) continue
    const vorher = title.streams.length
    title.streams = title.streams.filter((s) => {
      const grund = youtubeVerwerfGrund(s, title)
      if (!grund) return true
      if (handAdressen.has(s.url)) handVerworfen.push(`${title.id} ${s.url} — ${grund}${kanalZusatz(s, grund, kanalZu, deutscheKanaele)}`)
      return false
    })
    youtubeStumm += vorher - title.streams.length
  }
  if (youtubeStumm)
    log(`${youtubeStumm} YouTube-Verweise entfernt, deren Umfang unbekannt bleibt — dort führen wir nur ausgewiesene Wege`)
  /* Ein Handweg ist eine Zusage von Hand; fällt er hier, merkt es sonst niemand (N-398: Infamomo, 10019036). */
  if (handVerworfen.length) {
    warn(`${handVerworfen.length} YouTube-Handwege vom Bau verworfen — ohne Synchro-Beleg kein Weg (Handbeleg in data/dub-confirmed.yaml oder Kanal in data/curated/youtube-kanaele-deutsch.yaml mit Befund):`)
    for (const z of handVerworfen) warn(`  Handweg verworfen: ${z}`)
  }
}

/** Warum der Bau einen YouTube-Weg verwirft; `undefined`, wenn er bleibt. Ein Weg ohne `dub: true` fällt, ebenso einer, dessen Bereiche vor der letzten Folge enden. */
function youtubeVerwerfGrund(s: NonNullable<Title['streams']>[number], title: Title): string | undefined {
  if (s.platform !== 'youtube') return undefined
  if (s.dub !== true) return s.dub === false ? 'Synchro verneint (dub: false)' : 'ohne Synchro-Beleg (dub fehlt)'
  const bereiche = s.dubRanges ?? []
  if (!bereiche.length) return undefined
  const gesamt = title.episodes
  if (!gesamt) return undefined
  /* Reicht die Beschreibung bis zur letzten Folge? Dann steht der Umfang in der Pille. */
  const bisWohin = bereiche.reduce((n, r) => Math.max(n, r.to), 0)
  return bisWohin >= gesamt ? undefined : 'Folgenbereiche enden vor der letzten Folge'
}

/** Beim fehlenden Beleg: Kanal des Wegs und ob er in der Kanalliste steht (sagt, ob ein Handbeleg oder ein Befund fehlt). */
function kanalZusatz(s: { url: string }, grund: string, kanalZu: (url: string) => string | undefined, deutscheKanaele: Set<string>): string {
  if (!grund.startsWith('ohne Synchro-Beleg')) return ''
  const kanal = kanalZu(s.url)
  if (kanal === undefined) return ' · Kanal unbekannt (kein Befund in data/youtube-befunde.json)'
  return ` · Kanal ${kanal} ${deutscheKanaele.has(kanal) ? 'steht' : 'steht nicht'} in der Kanalliste`
}
