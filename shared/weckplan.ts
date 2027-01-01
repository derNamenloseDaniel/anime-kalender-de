/**
 * **Wann welcher Datenlauf gestartet wird** — der Plan des Cloudflare-Weckers (`worker/src/wecker.ts`). Steht in `shared/`, damit `check:logic` ihn prüft, ohne den
 * Worker (und dessen Cloudflare-Typen) zu laden.
 *
 * Zeiten in UTC (der Worker-Cron feuert zur vollen Stunde); `wochentag`: 1 = Montag … 7 = Sonntag.
 */
export interface Weckplan {
  workflow: string
  /** Fremdes Repo (`besitzer/name`), in dem der Workflow liegt; fehlt es, gilt dieses Repo. Die Wecker-Wache (läuft nur hier) deckt fremde Einträge nicht ab. */
  repo?: string
  /** Leer = jede Stunde. */
  stunden?: number[]
  wochentag?: number
  /** Tag im Monat (UTC); fehlt er, gilt der Eintrag an jedem Tag. */
  tagImMonat?: number
  /** Mit `tagImMonat`: gilt ab diesem Tag bis zum Monatsende, solange der letzte nicht abgebrochene Start älter als `abstandMin` ist (Nachholen eines abgebrochenen Monatslaufs). */
  nachholen?: boolean
  /** Mindestabstand zum letzten Start desselben Workflows in Minuten — schützt vor Doppelstarts (gemessen 05.10.2026: zwei Starts im Abstand von zehn Sekunden). Der Workflow-Name ist Schlüssel für Abstand und Nachholen und muss über alle Repos eindeutig sein (`daten.yml` gibt es hier nicht). */
  abstandMin: number
  /** Der Wecker prüft den Eintrag auch im 5-Minuten-Cron, nicht nur zur vollen Stunde; wirklicher Takt dann `abstandMin`, aufgerundet auf ein Vielfaches von 5 Minuten. Ohne das Feld startet nur der Stunden-Cron. */
  auchImFuenfMinutenCron?: boolean
  /** Ereignisarten (`event` der Läufe-API), die für Sperre und Abstand nicht zählen; fehlt das Feld, zählt jeder Lauf. */
  ereignisseOhneSperre?: string[]
  /** Eingaben des `workflow_dispatch`; der Workflow muss sie auf main schon kennen, sonst antwortet GitHub mit 422. */
  eingaben?: Record<string, string>
}

export const WECKPLAN: Weckplan[] = [
  { workflow: 'refresh-hourly.yml', abstandMin: 40 },
  // Nacht-Merger (ab 01.11.2026, F99): alle 20 min (F131: Abstand 15, weil der Start Sekunden nach dem Takt liegt; auch im 5-Minuten-Cron des Weckers); mergt höchstens drei freigegebene PRs je Lauf und endet nach wenigen Minuten (timeout 20).
  { workflow: 'nacht-merger.yml', abstandMin: 15, auchImFuenfMinutenCron: true, ereignisseOhneSperre: ['workflow_run'] },
  // Vorher 04:17 / 05:41 / 06:00 nach GitHub-Cron; der Tageslauf endet nach höchstens 75 Minuten, bevor der aniSearch-Katalog um 06:00 beginnt.
  { workflow: 'refresh-data.yml', stunden: [4], abstandMin: 600 },
  { workflow: 'refresh-weekly.yml', stunden: [5], wochentag: 1, abstandMin: 4320 },
  // freenet-Sprachsammler (ab 29.11.2026): Samstag 22 UTC, Lauf bis ~03 Uhr; `Crawl-delay: 300` der robots.txt verlangt 300 s zwischen zwei Abrufen, alle Filme sind in einem Lauf dran.
  { workflow: 'freenet-sprache.yml', stunden: [22], wochentag: 6, abstandMin: 4320 },
  { workflow: 'adn-laufende.yml', stunden: [2, 8, 14, 20], abstandMin: 240 },
  { workflow: 'claude-verpasst-recherche.yml', stunden: [11], abstandMin: 600 },
  // Alle zwei Stunden ab 24.12.2026 (vorher stündlich seit 07.11.): anime2you.de wies den Feed-Abruf oft mit HTTP 403 ab. Ungerade Stunden, damit der Abruf nicht in den Tageslauf (04) fällt, der anime2you.de voll liest.
  // Der Feed reicht weit darüber hinaus (50 Artikel, gemessen höchstens 38 in 24 h). Ohne neue Artikel endet der Lauf nach dem Feed-Abruf ohne Claude.
  { workflow: 'claude-anime2you-extraktion.yml', stunden: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23], abstandMin: 50 },
  { workflow: 'claude-wache-urteil.yml', stunden: [9], abstandMin: 600 },
  { workflow: 'anisearch-katalog.yml', stunden: [6], abstandMin: 600 },
  // Ladezeiten am Handy auf dem GitHub-Rechner (ab 12.10.2026, Eichung der Grenzen); 16 Uhr, zu der Stunde läuft kein anderer Tageslauf.
  { workflow: 'ladezeiten.yml', stunden: [16], abstandMin: 600 },
  // Nachtprüfung (ab 18.11.2026): die aus der PR-Kette verschobenen langsamen Prüfungen (tools/pruefung-ort.json) gegen main; 01 Uhr, vor dem Tageslauf (04).
  { workflow: 'nacht-pruefung.yml', stunden: [1], abstandMin: 600 },
  // Seiten-Detektiv (ab 22.12.2026): 07 Uhr, nach Tageslauf (04) und aniSearch-Katalog (06). Am ersten Tag kam GitHubs Zeitplan (08:50) bis 13:55 UTC nicht.
  { workflow: 'seiten-detektiv.yml', stunden: [7], abstandMin: 600 },
  // Meldungen offizieller Anime-Websites (ab 13.10.2026): 13 Uhr, nach Tageslauf (04), aniSearch-Katalog (06) und Anime2You-Auswertung (11, alle zwei Stunden), vor den Ladezeiten (16).
  { workflow: 'offizielle-news.yml', stunden: [13], abstandMin: 600 },
  // Meldungskopie (ab 14.10.2026): D1-Export der drei Meldungstabellen, 03 Uhr (kein anderer Tageslauf; ein Export blockiert die D1 kurz). Spätestens nach 33 h nachgeholt (wecker-wache), Grenze 36 h. Abstand 13 h: ein Handlauf um 12 Uhr (15 h vor 03 Uhr) darf den nächsten Wecker-Start nicht sperren (16.10.2026 fehlte er so).
  { workflow: 'meldungskopie.yml', stunden: [3], abstandMin: 780 },
  // Nativ-Repo (ab 25.10.2026): GitHubs Zeitplan schaltet sich dort nach 60 Ruhetagen ab und feuert unpünktlich; das Wecker-Token gilt für beide Repos.
  { workflow: 'daten.yml', repo: 'derNamenloseDaniel/anime-kalender-nativ', abstandMin: 40 },
  // Monatskontingent der Streaming Availability API (Reset am Ersten). Vorher nur GitHubs Cron: ein abgebrochener Lauf blieb ohne Nachhol-Start (`motn` am 08.10.2026 36 Tage still).
  { workflow: 'tonspuren-monatlich.yml', stunden: [4], tagImMonat: 2, nachholen: true, abstandMin: 20160 },
  // Sammelzug (ab 01.12.2026): Einsteigeschluss zu jeder geraden UTC-Stunde; der Start friert den Zug als Schnappschuss ein. Abfahrt: auf dem schnellen Weg (Zug-Stand
  // schon geprüft, main bringt nur Daten; ab 07.12.2026) im selben Lauf, Vorlauf wenige Minuten (Ziel ≤ 5); sonst nach grüner Kette auf dem Fahrt-PR (~30 min).
  // Der Wecker startet nur bei Fracht (zug vor main). Urteilsläufe (workflow_run) zählen nicht (23.12.2026: zwei Fahrten fielen aus); gegen Doppelstarts schützen
  // concurrency-Gruppe und `start` (bricht bei laufender Fahrt ab). `ausloeser: takt` trennt den Wecker vom Start von Hand (28.12.2026, tools/zug-abfahrt.mjs);
  // die Stunden stehen dort noch einmal (`TAKT_STUNDEN_UTC`).
  { workflow: 'zug-fahrt.yml', stunden: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22], eingaben: { ausloeser: 'takt' }, abstandMin: 10, ereignisseOhneSperre: ['workflow_run'] },
]

/** Mindestabstand eines Workflows in Minuten (Vorgabe 30 für Unbekannte). */
export const abstandMin = (workflow: string, plan: Weckplan[] = WECKPLAN): number => plan.find((p) => p.workflow === workflow)?.abstandMin ?? 30

/** Die Plan-Einträge, die zu diesem Zeitpunkt (UTC) starten sollen. */
export function faelligeEintraege(jetzt: Date, plan: Weckplan[] = WECKPLAN, nurFuenfMinutenCron = false): Weckplan[] {
  const stunde = jetzt.getUTCHours()
  const wochentag = jetzt.getUTCDay() === 0 ? 7 : jetzt.getUTCDay()
  return plan.filter((p) => (!nurFuenfMinutenCron || p.auchImFuenfMinutenCron === true) && (!p.stunden || p.stunden.includes(stunde)) && (!p.wochentag || p.wochentag === wochentag) && (!p.tagImMonat || (p.nachholen ? jetzt.getUTCDate() >= p.tagImMonat : p.tagImMonat === jetzt.getUTCDate())))
}

/** Die Workflows, die zu diesem Zeitpunkt (UTC) starten sollen. */
export const faelligeLaeufe = (jetzt: Date, plan: Weckplan[] = WECKPLAN): string[] => faelligeEintraege(jetzt, plan).map((p) => p.workflow)

/** Ein Lauf, wie ihn die GitHub-API liefert (neuester zuerst). */
export interface LaufStand {
  created_at?: string
  status?: string | null
  conclusion?: string | null
  /** Ereignisart des Starts (`workflow_dispatch`, `schedule`, `workflow_run`, …). */
  event?: string
}

/** So lange nach einem Abbruch (z. B. durch Concurrency) startet der Wecker denselben Workflow nicht gleich neu. */
const ABBRUCH_SCHUTZ_MIN = 30

/**
 * Darf der Wecker diesen Workflow jetzt starten? Ein laufender oder wartender Lauf sperrt (außer ausgenommene Ereignisse). Sonst zählt der neueste Lauf, den kein Abbruch ersetzt (Schutz vor Doppelstarts);
 * abgebrochene Läufe zählen nur in den ersten `ABBRUCH_SCHUTZ_MIN` Minuten, bei `nachholen` nie — so holt der nächste Tag einen abgebrochenen Monatslauf nach, ein Lauf im selben Monat wird nicht wiederholt.
 * `null` im Altersfall (keine Läufe) heißt: starten.
 */
export function startErlaubt(workflow: string, alleLaeufe: LaufStand[], jetzt: Date, plan: Weckplan[] = WECKPLAN): boolean {
  // Ausgenommene Ereignisläufe (`ereignisseOhneSperre`) sperren nicht und setzen den Abstand nicht neu: sie ersetzen den Wecker-Start nicht (11.12.2026: Merger über eine Stunde ohne Start).
  const ohne = plan.find((p) => p.workflow === workflow)?.ereignisseOhneSperre ?? []
  const laeufe = alleLaeufe.filter((l) => !ohne.includes(l.event ?? ''))
  const nachholen = plan.find((p) => p.workflow === workflow)?.nachholen === true
  if (laeufe.some((l) => l.status === 'in_progress' || l.status === 'queued' || l.status === 'pending' || l.status === 'waiting')) return false
  // Abgebrochen = unvollständig, nicht leer (28.11.2026: 7 von 8 Jobs grün, doch der Abbruch sperrte den Montagslauf über 3 Tage). Preis: der Slot fährt nach einem fast vollständigen Lauf alle Familien erneut.
  // Nur junge Abbrüche (Doppelstart-Schutz) zählen. Rot zählt weiter, die Wache holt es einmal nach. Ein in `queued` hängender Lauf sperrt, bis GitHub ihn abbricht (~24 h; job-haenger zählt queued nicht).
  const massgeblich = laeufe.find((l) => l.conclusion !== 'cancelled' || (nachholen ? false : (jetzt.getTime() - Date.parse(l.created_at ?? '')) / 60000 < ABBRUCH_SCHUTZ_MIN))
  // Ein Monatslauf im laufenden Monat genügt: der Abstand allein startete am 23.10. einen zweiten (Handlauf 08.10. + 14 Tage) und leerte das Kontingent.
  if (nachholen && massgeblich?.created_at?.slice(0, 7) === jetzt.toISOString().slice(0, 7)) return false
  const t = Date.parse(massgeblich?.created_at ?? '')
  return !Number.isFinite(t) || (jetzt.getTime() - t) / 60000 >= abstandMin(workflow, plan)
}
