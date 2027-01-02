/**
 * Holt die Prüfergebnisse ab, die Daniel im Browser abgeschickt hat.
 *
 * Der Weg (21.08.2026): Er öffnet einen Titel beim Anbieter, die Erweiterung in
 * `extension/` blendet einen Knopf ein, der Klick schickt die gelesenen
 * Tonspuren an den Worker. Dieses Skript holt sie von dort und trägt sie in
 * `data/dub-confirmed.yaml` ein — die Datei bleibt die maßgebliche Fassung, der
 * Worker ist nur der Briefkasten dazwischen.
 *
 * Warum das kein Scraping ist: Die Seiten hat er selbst geöffnet, die
 * Erweiterung liest nur, was der Player ohnehin geladen hat. Für Netflix ist das
 * der einzige erlaubte Weg — deren `robots.txt` untersagt jeden automatisierten
 * Abruf.
 *
 * Aufruf: npm run data:pruefungen
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { hatGemessenesJa, nichtGefuehrtZeilen } from './lib/beleg-nicht-gefuehrt.ts'
import { wegGiltGanzerAdresse, wegWiderspruchtSich } from './lib/weg-entwerten.ts'
import { echteAmazonAdresse } from './lib/amazon-adresse.js'
import { resolve } from 'node:path'
import {
  beschreibeBereiche,
  begrenzeAufFolgenzahl,
  bildeBereiche
} from './lib/folgenbereiche.ts'
import { bereicheDerStaffel, bereicheJeAdnTitel } from './lib/meldungen-bereiche.ts'
import { ladeAdnStaffelzuordnung } from './lib/adn-staffelzuordnung.ts'
import { leseAnbieterStaffeln, staffelnAusMeldungen, summeFuerGruppe } from './lib/staffelsumme-gruppe.ts'
import { ergaenzeUmEntfernte, mitEntfernten, staffelnMitAdresse } from './lib/entfernte-verweise.ts'
import { log, readJson, ROOT, warn } from './lib/util.ts'
import { type ReiheUrteil } from './lib/anbieterstaffeln-reihe.ts'
import { ordneOhneNummer } from './lib/pruefungen-staffel-unbekannt.ts'
import { adressKern, loadDubChecks } from './lib/dub-confirmed.ts'
import { haengeBelegeAn } from './lib/belege-anhaengen.ts'
import { kanalOhneAussage, ladeKanalJa } from './lib/kanal-nachmessung-laden.ts'
import { schluesselAdresse, titelSchluessel } from './lib/zuordnung.ts'
import { ratePerName } from './lib/namens-zuordnung.ts'
import { istUnbekannteSeite, katalogTreffer, neuerZaehler, urteileUnbekannt, widerspruchZumTitel } from './lib/unbekannte-seite.ts'
import { reiheJeTitel, staffelNummern, type Reiheneintrag } from './lib/staffel-nummern.ts'
import { verteileMeldungen } from './lib/meldungen-verteilen.ts'
import { waehleTitel, type TitelWahl } from './lib/titel-unter-mehreren.ts'
import { liegenGeblieben, schreibeMeldungenListe, type OhneZuordnung } from './lib/meldungen-liste.ts'
import { bezuegeJeMeldung, grundNirgends, gruendeJeMeldung, GRUND_UMLEITUNG, schreibeLiegen, type Verworfen } from './lib/meldungen-liegen.ts'
import { seiteFremd } from './lib/meldung-seite.ts'
import { passtGrob, passtZuAndererStaffel } from './lib/folgenzahl-andere-staffel.ts'
import { ladePruefTitel } from './lib/pruef-titel.ts'
import { KEIN_GTI_URTEIL, ladeGtiLage, titelDerPruefung } from './lib/prime-gti-titel.ts'
import { OFFEN, PRUEFUNGEN_ABHAKEN, quittiereGemerkte } from './lib/spaeter-quittieren.ts'
import { schalterOderAbbruch } from './lib/schalter.ts'
import { gemeldeteFolgen, pruefeFolgenzahl, titelMitName } from './lib/meldungs-auffaelligkeiten.ts'
import { ladeMeldungen, legeAbhakenAb, sperreAufPruefungen } from './lib/meldungen-stapel.ts'
import { baueNachUrl, summePasstNicht, type WeitereVerweise } from './lib/nach-url.ts'
import { berlinDatum, ladeBesitz, zieheFremdeBelegeZurueck } from './lib/beleg-fremd-zugeordnet.ts'
import { type ListenTitel, type Pruefung, ausSuchadresse, gruppenSchluessel, staffelnDerAdresse } from './lib/pruefungen-hilfen.ts'
import { berichteLauf } from './lib/pruefungen-bericht.ts'
import { urteilsZeilenDerGruppe } from './lib/pruefungen-eintrag.ts'
import { kopfZeilenDerGruppe } from './lib/pruefungen-eintrag-kopf.ts'
import { staffelEinsFremdeSeite } from './lib/pruefungen-staffel-eins.ts'
import { nimmStaffelseiten } from './lib/pruefungen-staffelseite.ts'
import { ordneNachAnbieterStaffeln } from './lib/pruefungen-nicht-gefuehrt.ts'
import { hakeAngekommeneAb, ordneJeStaffel } from './lib/pruefungen-je-staffel.ts'
import { ueberAbschnitt } from './lib/pruefungen-abschnitt.ts'
import { eineStaffelAndersLang, warumOffen } from './lib/pruefungen-offen.ts'
import { meldungsArchiv, ohneNachgelesene } from './lib/meldungen-nachlesen.ts'
import { merkeAnbieterStruktur } from './lib/anbieter-struktur-merken.ts'
import { ergaenzeVorschlagsAdressen } from './lib/pruefungen-adressen-ergaenzen.ts'
import { ordneNachFolgentitel } from './lib/folgentitel-nebenausgabe.ts'
import { sammleAmazonGti } from './lib/amazon-gti-sammeln.ts'
import { ladeRoh, schreibeRoh } from './lib/anbieter-roh-datei.ts'
import { erbtStaffelliste, uebernimmRoh, type RohMeldung } from './lib/anbieter-roh.ts'
import { berichtZeilen, ladeRiegel, meldeRiegel, riegelAufPruefungen } from './lib/netflix-ohne-staffel-wege.ts'
import { INDEX_DATEI, indexText, merkeFolgenStaffeln, type StaffelIndex } from './lib/netflix-folgen-staffel.ts'

const WORKER = process.env.LAUF_WORKER ?? 'https://newsletter.animekalender.workers.dev'
const TOKEN = process.env.LAUF_TOKEN
/** Nur zeigen, was entstünde — nichts schreiben, nichts abhaken. */
schalterOderAbbruch(['--trocken', '--abhaken-spaeter', '--nur-abhaken'])
const TROCKEN = process.argv.includes('--trocken')
/*
  **Abgehakt wird erst, wenn der Bau die neuen Belege angenommen hat** (17.09.2026).
  Der Abruf legt die Kennungen immer in eine Datei (seit 17.10.2026 auch ohne
  `--abhaken-spaeter`, das nur noch geduldet wird), `--nur-abhaken` schickt sie ab, sobald
  `tools/commit-data.sh` sie nach dem Commit freigegeben hat (`lib/spaeter-quittieren.ts`).
  Verwirft der Bau die Belege, bleibt die Datei ungenutzt und die Meldungen liegen weiter im Briefkasten.
*/

if (!TOKEN) {
  warn('LAUF_TOKEN fehlt — ohne das Token gibt der Worker die Prüfungen nicht heraus.')
  process.exit(0)
}

if (process.argv.includes('--nur-abhaken')) {
  await quittiereGemerkte({ datei: PRUEFUNGEN_ABHAKEN, url: `${WORKER}/pruefung`, methode: 'POST', feld: 'uebernommen', token: TOKEN })
  process.exit(0)
}

const antwort = await ladeMeldungen(`${WORKER}/pruefung`, TOKEN)
if (!antwort.ok) {
  warn(`Prüfungen nicht abrufbar: HTTP ${antwort.status}`)
  /*
    **Ein nicht erreichbarer Briefkasten ist eine Störung, kein Befund** (24.09.2026). Ab 19:45
    antwortete der Worker mit HTTP 500 — D1s Tageskontingent an gelesenen Zeilen war aufgebraucht,
    bis Mitternacht UTC. Mit Exit 1 wäre jeder Bestandslauf bis dahin rot geworden, obwohl nichts
    am Bestand falsch war. Die Meldungen bleiben im Briefkasten und kommen mit dem nächsten Lauf;
    die Statusanzeige wird gelb und nennt den Grund.
  */
  if (antwort.status >= 500) {
    if (process.env.GITHUB_ENV) {
      const alt = process.env.DATEN_WARNUNG ? process.env.DATEN_WARNUNG + ' · ' : ''
      appendFileSync(process.env.GITHUB_ENV, `DATEN_WARNUNG=${alt}Briefkasten nicht erreichbar (HTTP ${antwort.status}) — Meldungen kommen mit dem nächsten Lauf\n`)
    }
    process.exit(0)
  }
  process.exit(1)
}
const { pruefungen: offene, gesperrt, zurueckgestellt } = sperreAufPruefungen(((await antwort.json()) as { pruefungen: Pruefung[] }).pruefungen)
/* Netflix ohne Staffel: nur sicher Zugeordnetes geht weiter, der Rest bleibt liegen und wird je Adresse gemeldet. */
const riegel = riegelAufPruefungen(offene, ladeRiegel())
const pruefungen = riegel.zeilen
/* Vom Riegel berührte Meldungen: nur sie stehen schon im Original im Rohbestand. */
const riegelIds = new Set([...riegel.zurueck, ...riegel.zugeordnet].map((x) => x.id))
meldeRiegel('Meldungen', riegel.jeAdresse)
/* Meldungen mit geerbter Staffelliste: am Eingang bestimmt, der Riegel füllt Staffeln nach. */
const geerbt = new Set(offene.filter(erbtStaffelliste).map((x) => x.id))

/*
  **Welche gti trägt die gemeldete Amazon-Seite?** (gti-Brücke, 17.09.2026)
  Die Erweiterung schreibt sie seit 4.20.25 als `gti=` in die Notiz. Gesammelt wird
  unabhängig davon, ob die Meldung ein Urteil ergibt; der Bau stellt einen Verweis nur
  um, wenn diese gti mit JustWatchs übereinstimmt.
*/
sammleAmazonGti({ pruefungen, TROCKEN })

if (!offene.length && !gesperrt.length) {
  log('Keine neuen Prüfungen.')
  process.exit(0)
}

/**
 * Von der Adresse zum Titel.
 *
 * Die Erweiterung meldet die Adresse, die im Browser stand. Unser Datensatz
 * führt dieselbe Adresse an einem oder mehreren Titeln — bei Demon Slayer teilen
 * sich fünf AniList-Einträge eine Netflix-Adresse, und eine Prüfung belegt dann
 * alle fünf.
 */
const liste: ListenTitel[] = ladePruefTitel(ROOT)

const weitereVerweise: WeitereVerweise = new Map()
const nachUrl = baueNachUrl(liste, weitereVerweise)

const entferntJeAdresse = ergaenzeUmEntfernte(nachUrl, resolve(ROOT, 'data/verweise-entfernt.json')) // Staffeln ohne deutschen Ton

/**
 * **Auch eine vorgeschlagene Adresse ist eine Adresse.**
 *
 * Die Prüfliste enthält nicht nur Titel mit Verweis, sondern auch Vorschläge
 * aus `data/anbieter-vorschlaege.json` — Titel, von denen wir vermuten, dass
 * Prime sie führt. Ihre Suchadresse baut der Listengenerator aus dem Namen,
 * und genau unter dieser Adresse meldet die Erweiterung.
 *
 * Der Bau kannte sie nicht: `nachUrl` entstand allein aus `titles.json`.
 * Meldungen zu Vorschlägen fanden deshalb keinen Anker und landeten in
 * `data/prime-unzugeordnet.json` — am 31.08.2026 waren das 887 Einträge.
 * „Hamatora: The Animation" stand am 30.08. als geprüft gemeldet und am
 * nächsten Tag unverändert auf der Prüfliste.
 *
 * Die Adresse wird hier **genauso** gebildet wie dort. Zwei Fassungen derselben
 * Formel liefen garantiert auseinander, deshalb steht die Begründung an beiden
 * Stellen.
 */
{
  ergaenzeVorschlagsAdressen({ nachUrl })
}

/**
 * Der Rückweg von einem Namen zu unseren Kennungen.
 *
 * Nur für Meldungen, deren Adresse nichts trifft — und nur als Vorschlag.
 */
const nachTitel = new Map<string, number[]>()
for (const t of liste.filter((x) => !x.westfilm)) {
  for (const name of [t.titleDe, t.titleEn, t.titleRomaji]) {
    if (!name) continue
    const k = titelSchluessel(name)
    if (!k) continue
    nachTitel.set(k, [...(nachTitel.get(k) ?? []), t.id])
  }
}

const heute = berlinDatum(new Date().toISOString())
const handbelege = loadDubChecks()
const kanalJa = ladeKanalJa(handbelege, ROOT)
const gtiLage = ladeGtiLage({ titel: liste, belege: handbelege, fuerRohfolgen: false })
/** Meldungen, deren Titel nur die gti der Seite nannte (`lib/prime-gti-titel.ts`). */
let ueberGti = 0
const zeilen: string[] = []
/** Kanal-Meldungen ohne Urteil und ohne neue Adresse — sie würden nur verdecken. */
let ausgelassenKanal = 0
let uebernommen = 0
let selbstZugeordnet = 0
/** Meldungen, die über ihre Staffelnummer an den richtigen Titel der Reihe gingen. */
let nachStaffelZugeordnet = 0
let nachFolgentitelZugeordnet = 0
/** Meldungen, deren Suchadresse den Titel im Klartext trug. */
let ausSuchadresseZugeordnet = 0
/** Wie viele Adressen die Meldung selbst zugeordnet hat — der Weg ohne Raten. */
let ausMeldungZugeordnet = 0
const offenGeblieben: string[] = []
/** Meldungen aus dem Kasten „Nicht auf der Prüfliste" (`unbekannt=1`): wohin jede ging. */
const unbekanntZaehler = neuerZaehler()
/*
  **Was nach einem Fehler der Erweiterung aussieht, wird sichtbar** (Daniel,
  17.09.2026: „bau es so, das wir direkt mitbekommen wenn die extension schuld
  ist"). Nichts davon hält den Import auf; der Lauf wird gelb, und die Liste
  steht in `data/meldungs-auffaelligkeiten.json`.
*/
const auffaellig: string[] = []
const folgenUngeprueft: string[] = []
/** Meldungen, deren Adresse unser Datensatz nicht kennt — samt Namensvorschlag. */
/**
 * Wie der Anbieter seine Staffeln selbst einteilt, je Adresse.
 *
 * Das ist die einzige verlässliche Grundlage für die Frage „welche Folge soll
 * ich anklicken": Netflix führt BAKI-DOU als **eine** Staffel mit 25 Folgen,
 * unser Datensatz als zwei mit 13 und 12. Und bei My Hero Academia zählt
 * Netflix über alle Staffeln durch — Staffel 7 beginnt bei Folge 146.
 *
 * Wer hier rät, schickt jemanden zu einer Folge, die es nicht gibt.
 */
const anbieterStruktur: Record<string, unknown> = existsSync(resolve(ROOT, 'data/anbieter-staffeln.json'))
  ? JSON.parse(readFileSync(resolve(ROOT, 'data/anbieter-staffeln.json'), 'utf8'))
  : {}

/** Was der Anbieter zeigt, unverändert (`data/anbieter-roh.json`, `lib/anbieter-roh.ts`). */
const anbieterRoh = ladeRoh()
/* Der Rohbestand hält auch Zurückgehaltenes und Umgeschriebenes im Original fest. */
for (const x of [...riegel.zurueck, ...riegel.zugeordnet]) uebernimmRoh(anbieterRoh, x as unknown as RohMeldung)
const ohneZuordnung: OhneZuordnung[] = []
const besitz = ladeBesitz(ROOT, liste)
/** Kennungen der Meldungen, die wirklich eingetragen wurden. */
const erledigteIds = new Set<number>(gesperrt)
/** Endgültig verworfen und je Gruppe der Beginn ihrer Gründe in der Arbeitsliste (`lib/meldungen-liegen.ts`). */
const verworfen: Verworfen[] = []
const abschnitte: { gruppe: Pruefung[]; ab: number }[] = []

/* „Nur diese Staffelseite ist gesperrt“ geht nicht durch die Gruppen: Dort verneinte ein „weg“ den ganzen Weg der Serie. */
const staffelseiten = nimmStaffelseiten({ pruefungen, liste, handbelege, nachUrl, zugeordnet: besitz.zugeordnet, zeilen, erledigteIds, verworfen, heute, log })
uebernommen += staffelseiten.geschrieben

/**
 * Meldungen zur selben Adresse gehören zusammen.
 *
 * Bis zum 22.08.2026 schrieb jede Meldung ein `dub` für die **ganze** Reihe.
 * Daniel prüfte sieben Folgen einer Serie, sechs davon ohne deutschen Ton — am
 * Ende stand „kein Deutsch", obwohl er die deutsche Fassung gesehen hatte. Sein
 * Urteil: „wenn die extension alle 7 auf kein deutsch gesetzt hat ist die logik
 * komplett schlecht". Deshalb wird jetzt erst gebündelt, dann gefolgert.
 */
const jeAdresse = new Map<string, Pruefung[]>()
for (const p of staffelseiten.rest) {
  /*
    **Und die Seitenkennung gehört dazu — sonst frisst die zweite Ausgabe die
    erste.**

    Eine Suchadresse steht für einen Auftrag, nicht für ein Angebot: Prime führt
    „Death Note: Relight" als zwei Kauftitel (`B0FVDZ286F`, `B0FWYWSS3M`), und
    beide Meldungen tragen dieselbe `url`. Ohne die Kennung landeten sie in
    einer Gruppe, aus der genau **ein** Beleg entsteht — der der jüngeren
    Meldung. Gemessen am 09.09.2026: Daniel meldete beide, im Bestand stand
    danach nur `B0FWYWSS3M`.

    Das ist dieselbe Trennung, die `loadDubChecks()` seit dem 07.09.2026 beim
    **Lesen** zieht („Ein Beleg gehört einer Ausgabe, nicht einem Titel", Date a
    Live IV). Beim Schreiben fehlte sie.

    **Meldungen ohne Kennung bleiben beieinander** (leerer Zusatz): Das sind die
    Folgen-Meldungen einer Reihe, und für die ist die Bündelung der Zweck dieser
    Gruppe.
  */
  /*
    **Bei Netflix trennt die Staffel, wo sie bekannt ist** (18.09.2026). Netflix führt
    alle Staffeln unter einer Adresse und hat keine Seitenkennung je Staffel; ohne
    diesen Zusatz landeten Staffel 1 und 2 von „The Quintessential Quintuplets" in
    einer Gruppe und damit in **einem** Beleg. Eine Meldung ohne Staffel bleibt bei den
    übrigen ihrer Adresse — für sie ist die Bündelung weiter der Zweck.
  */
  const schluessel = gruppenSchluessel(p)
  jeAdresse.set(schluessel, [...(jeAdresse.get(schluessel) ?? []), p])
}

/** Wie viele Meldungen der Folgentitel zugeordnet hat — steht am Ende im Protokoll. */
let ueberFolgentitel = 0

/** Die Reihe je Titel, aus dem gebauten Datensatz. */
const archiv = meldungsArchiv(`${WORKER}/pruefung`, TOKEN)
const reiheVon = reiheJeTitel(JSON.parse(readFileSync(resolve(ROOT, 'public/data/franchises.json'), 'utf8')) as Record<string, Reiheneintrag[]>)
for (const gruppe of jeAdresse.values()) {
  abschnitte.push({ gruppe, ab: ohneZuordnung.length })
  const p = gruppe[gruppe.length - 1]!
  /**
   * **Die Meldung sagt selbst, für welches Werk sie gemeldet wurde.**
   *
   * Alles Weitere unten ist Rekonstruktion: die Adresse im Datensatz suchen, die
   * Suchadresse zerlegen, zuletzt Namen vergleichen. Das war nötig, solange die
   * Erweiterung nur meldete, *was* sie gesehen hat, und nicht, *wofür*.
   *
   * Anbieter führen denselben Anime unter mehreren Kennungen — Jujutsu Kaisen
   * meldete sich als `title/80237957`, bei uns steht `title/81278456`. Die
   * Adresse kann die Frage deshalb grundsätzlich nicht beantworten; der Auftrag
   * kann es immer. Am 02.09.2026 warteten 36 Meldungen in
   * `daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md` auf eine Bestätigung,
   * die niemand hätte geben müssen.
   *
   * Seit dem 02.09.2026 tragen alle drei Melder `titelId` mit (staffelgenau aus
   * ihrer Auftragsliste), der Worker speichert sie in `pruefung.titel_id`, und
   * hier steht sie an erster Stelle. Was von vorher liegen blieb, geht weiter
   * über die Wege darunter — die bleiben, für Meldungen ohne Auftrag und für den
   * Altbestand.
   */
  const ausMeldung = gruppe
    .map((m) => (m as { titel_id?: number | null }).titel_id)
    .filter((n): n is number => Number.isFinite(n as number))
  /* Über den Folgentitel gebunden: genau dieser Titel, sonst verteilte die Folgennummer ihn auf die Adresse. */
  let ids = p.ankerTitel ? [p.titel_id!] : ausMeldung.length ? mitEntfernten(ausMeldung, entferntJeAdresse.get(schluesselAdresse(p.url))) : (nachUrl.get(schluesselAdresse(p.url)) ?? [])
  /* Weitere Staffel-Verweise desselben Titels an dieser Adresse (`nach-url.ts`); zählt nur, solange die Titel von der Adresse kommen. */
  const idsDerAdresse = ausMeldung.length ? null : ids
  if (ausMeldung.length) ausMeldungZugeordnet++
  if (!ids.length && p.url.includes('/s?k=')) {
    const ausAdresse = ausSuchadresse(nachTitel, p.url)
    if (ausAdresse.length) {
      ids = ausAdresse
      ausSuchadresseZugeordnet++
    }
  }
  const gti = ids.length ? KEIN_GTI_URTEIL : titelDerPruefung(p, gtiLage)
  if (gti.art === 'titel') {
    ids = [gti.id]
    ueberGti++
  } else if (gti.art === 'offen' && gti.ids.some((id) => id < 0)) {
    liegenGeblieben(offenGeblieben, ohneZuordnung, p, gti.grund, gti.ids, 'Titel der Ausgabe von Hand wählen')
    continue
  }
  const unbekannt = istUnbekannteSeite(gruppe.map((m) => m.notiz))
  /* Mehrere oder nur ähnliche Namen: ein zweites Merkmal der Meldung entscheidet (`titel-unter-mehreren.ts`). */
  let wahl: TitelWahl | null = null
  if (unbekannt && ids.length) unbekanntZaehler.ueberAdresse++
  if (!ids.length) {
    // Der Titel ist die letzte Chance — und nur ein Vorschlag: Ein Name ist
    // eine Ähnlichkeit, kein Beleg.
    /**
     * Der Namensvergleich darf unscharf sein, der Vorschlag bleibt ein Vorschlag (`ratePerName`). Ein **exakter**
     * Treffer auf genau einen Titel entscheidet selbst (Daniel, 23.08.2026: „NANA", „Saiki K."): da gibt es nichts
     * zu entscheiden, nur etwas einzutragen. Vorgelegt wird, was mehrdeutig ist: mehrere Treffer, ein ungefährer, keiner.
     */
    const name = p.serientitel ?? p.titel ?? ''
    const unserName = (id: number) => liste.find((x) => x.id === id)?.titleDe ?? liste.find((x) => x.id === id)?.titleEn ?? ''
    const { treffer: eindeutig, exakt } = ratePerName(name, nachTitel, unserName)
    // Seite ohne Auftrag (`unbekannt=1`): exakt zählt nur, wenn Folgenzahl, Format und Reihe passen (`widerspruchZumTitel`).
    const gemeldet = Math.max(0, ...gruppe.map((x) => (typeof x.folgen === 'number' ? x.folgen : 0)))
    const widerspruch = exakt && unbekannt ? widerspruchZumTitel(gemeldet, liste.find((x) => x.id === eindeutig[0]), reiheVon.get(eindeutig[0]!)?.length ?? 1) : null
    if (!exakt && !unbekannt && gti.art === 'keiner') {
      wahl = await waehleTitel({ gruppe, name, vorschlag: eindeutig, nachTitel, nachUrl, liste, reiheVon, adnStaffeln: ladeAdnStaffelzuordnung, katalog: () => katalogTreffer(ROOT, name), archiv: (passt) => archiv(p.plattform, passt as never) as never })
    }
    const vorschlag = wahl?.art === 'katalog' ? [] : eindeutig
    if (wahl?.art === 'titel') ids = wahl.ids
    else if (exakt && !widerspruch) {
      // Der Name stimmt **genau** — da gibt es nichts zu entscheiden, nur
      // etwas einzutragen. Die Adresse ist neu und kommt gleich mit.
      ids = eindeutig
      selbstZugeordnet++
      if (unbekannt) unbekanntZaehler.eindeutig++
    } else if (grundNirgends(gruppe, unbekannt, vorschlag)) {
      for (const x of gruppe) {
        erledigteIds.add(x.id)
        verworfen.push({ id: x.id, url: x.url, plattform: x.plattform, grund: grundNirgends(gruppe, unbekannt, vorschlag)!, am: heute })
      }
      continue
    } else {
      // Kasten „Nicht auf der Prüfliste": Grund und Zähler statt der Standardzeile (`urteileUnbekannt`).
      const urteil = unbekannt || wahl?.art === 'katalog' ? urteileUnbekannt(vorschlag, katalogTreffer(ROOT, name), widerspruch) : null
      if (urteil && unbekannt) unbekanntZaehler[urteil.art]++
      ohneZuordnung.push({ url: p.url, name, plattform: p.plattform, befund: p.befund, vorschlag: urteil?.vorschlag ?? eindeutig, ...(urteil && { zuTun: urteil.zuTun }), ...(wahl?.art === 'offen' && { zuTun: wahl.zuTun }), ...(gti.art === 'offen' && { zuTun: `Nicht zugeordnet: ${gti.grund}` }) })
      offenGeblieben.push(
        `${p.url} — im Datensatz nicht gefunden${eindeutig.length ? ` (Vorschlag: ${eindeutig.join(', ')})` : ''}`,
      )
      continue
    }
  }
  if (seiteFremd(gruppe, ids, liste, offenGeblieben, ohneZuordnung)) continue

  /**
   * **Eine Staffel gehört ihrem Titel, nicht dem Kopf der Reihe.**
   *
   * Prime nennt jede Staffel von „Tokyo Ghoul" schlicht „Tokyo Ghoul", also
   * fand der Namensabgleich immer nur AniList 20605. Am 31.08.2026 standen
   * daraufhin die Belege für Staffel 2, 3 und 4 unter der **ersten** Staffel,
   * während „Tokyo Ghoul √A" und „Tokyo Ghoul:re" weiter auf der Prüfliste
   * warteten. Daniel: „das sind staffel 2 und 3, beides ist gemeldet,
   * zuordnung passiert seperat, stell sicher das es korrekt klappt."
   *
   * Die Meldung sagt, welche Staffel gemeint ist; der Bestand kennt die Reihe
   * über `franchiseId`. Beides zusammen ergibt den Titel — sortiert nach
   * japanischer Erstausstrahlung, wie in `staffelnDerAdresse` auch.
   *
   * **Die Folgenzahl ist der Gegentest.** Zugeordnet wird nur, wenn die
   * gemeldeten Folgen ab dieser Staffel **glatt aufgehen**. Prime führt „Tokyo
   * Ghoul" Staffel 3 in zwei Ausgaben: eine mit 12 Folgen (das ist `:re`) und
   * eine mit 24 (das sind `:re` **und** `:re 2`). Die erste deckt einen
   * Titel, die zweite zwei — beide ohne Rest. Bleibt etwas übrig, war die
   * Annahme falsch, und es bleibt beim Reihenkopf.
   *
   * Angefasst wird nur der Fall **ein** Titel: Hängen schon mehrere an der
   * Adresse, hat die Adresse selbst die bessere Auskunft, und `verteileAufStaffeln`
   * arbeitet damit weiter wie bisher.
   */
  const nebenausgabe = ordneNachFolgentitel(gruppe, p, ids, liste, nachUrl)
  if (nebenausgabe) {
    ids = nebenausgabe
    nachFolgentitelZugeordnet++
  }

  /*
    **Die Staffel aus der Adresse entscheidet — über den Namen, nicht über die Summe.**

    Am 17.09.2026 machten Daniels Meldungen aller Staffeln jeden Deploy rot.
    Zwei Wege führten an den Reihenkopf: Die Erweiterung schickt `titelId` aus
    dem Auftrag, auch nachdem auf der Seite eine andere Staffel gewählt wurde
    (Golden Kamuy Staffel 4 landete als „Folgen 1–12" auf Staffel 1 und 2). Und
    der alte Weg ordnete nur zu, wenn die Folgen glatt aufgingen — Prime führt
    Schleim Staffel 3 mit 26 Folgen, wir mit 24, also blieb der Beleg am Kopf.
    Seitdem zählt `staffelBeschriftungen()` (dieselbe Rechnung wie im Panel),
    ergänzt um Namen wie „Golden Kamuy 4". Lässt sich die Staffel nicht
    bestimmen, wird die Meldung nicht geschrieben und bleibt im Briefkasten.
  */
  /* Die Staffelliste des Anbieters hat Titel und Bereiche bestimmt (`anbieterstaffeln-reihe.ts`). */
  let ausReihe: ReiheUrteil | undefined
  /* Ein fertiges Urteil je Folge (`wahl`) geht der Staffelnummer vor: Amazons Teil 2 ist nicht unsere Staffel 2. */
  const gewaehlt = wahl?.art === 'titel' ? wahl.jeTitel : undefined
  if (!gewaehlt) {
    /*
      **Nur, wenn die ganze Gruppe eine Staffel meint** (18.09.2026). Eine Gruppe ist
      alles zu einer Adresse; bei Prime ist das eine Staffel, bei Netflix die ganze
      Reihe. „The Quintessential Quintuplets" wurde mit S1 und S2 gemeldet, beide unter
      `/title/81152346` — der Block nahm die erste Staffelnummer ab 2 für alle 24
      Meldungen und hängte sie an Staffel 2. Staffel 1 war danach abgehakt und stand
      nirgends. Mehrere Staffeln verteilt der Weg über die Anbieterstaffeln weiter
      unten, je Meldung.
    */
    const staffelnDerGruppe = new Set(
      gruppe.map((x) => x.staffel).filter((n): n is number => typeof n === 'number' && Number.isFinite(n)),
    )
    const staffelNr =
      staffelnDerGruppe.size === 1
        ? [...staffelnDerGruppe].find((n) => n >= 2 && n <= 50)
        : undefined
    const fremdeSeite = staffelEinsFremdeSeite(p, staffelnDerGruppe, ids[0], reiheVon.get(ids[0] ?? -1))
    if (fremdeSeite) {
      liegenGeblieben(offenGeblieben, ohneZuordnung, p, `Staffel 1 der Seite ${fremdeSeite} gehört nicht zum Auftragstitel`, ids, `Seite ${fremdeSeite} als Verweis an ihren Staffel-Titel eintragen`)
      continue
    }
    const reihe = staffelNr ? reiheVon.get(ids[0] ?? -1) : undefined
    if (staffelNr && reihe) {
      const nummern = staffelNummern(reihe)
      const ziel = [...nummern].filter(([, n]) => n === staffelNr).map(([id]) => id)
      for (const tid of ausMeldung) {
        const n = nummern.get(tid)
        if (n != null && n !== staffelNr) {
          auffaellig.push(`Meldung ${gruppe.map((x) => x.id).join(',')}: ${titelMitName(tid, liste)} ist Staffel ${n}, die Seite ${p.seiten_kennung ?? p.url} Staffel ${staffelNr}`)
        }
      }
      const schonRichtig = ziel.length > 0 && ids.every((id) => ziel.includes(id))
      /*
        **Die Folgenzahl muss zur Zielstaffel passen** (19.09.2026, JoJo): Prime-Staffel 3
        der Sammelseite (Diamond is Unbreakable, 39 Folgen) wäre nach unserer Zählung
        „Staffel 3“ = Battle in Egypt mit 24 geworden. Weicht die gemeldete Zahl um mehr
        als die Hälfte ab, gilt die Nummer nicht — die Meldung bleibt liegen.
      */
      /* Prime meldet eine gemischte Staffel je Folge (`folgen: 1`): dann zählen die Zeilen mit Folgennummer (24.12.2026). */
      const gemeldetZahl = gemeldeteFolgen(gruppe, staffelNr) ?? 0
      const zielFolgen = ziel.map((id) => liste.find((x) => x.id === id)?.episodes ?? 0).reduce((a, b) => a + b, 0)
      if (ziel.length && gemeldetZahl && zielFolgen && !passtGrob(gemeldetZahl, zielFolgen)) {
        liegenGeblieben(offenGeblieben, ohneZuordnung, p, `Staffel ${staffelNr}: ${gemeldetZahl} Folgen gemeldet, Zielstaffel hat ${zielFolgen}`, ids, `Staffel ${staffelNr} prüfen: Folgenzahl passt nicht`)
        continue
      }
      if (ziel.length && !schonRichtig) {
        log(`Staffel ${staffelNr} von ${p.url} gehört zu ${ziel.join(', ')} statt ${ids.join(', ')}`)
        ids = ziel
        nachStaffelZugeordnet++
      } else if (!ziel.length && ids.some((id) => nummern.has(id))) {
        const u = await ordneOhneNummer({ p, gruppe, ids, staffelNr, reihe, liste, archiv, nachUrl, gtiLage, anbieterStruktur, belege: handbelege })
        if (u.art === 'titel' || u.art === 'reihe') {
          ids = u.ids
          if (u.art === 'reihe') ausReihe = u.urteil
          nachStaffelZugeordnet++
        } else if (u.art === 'schon') {
          for (const x of gruppe) erledigteIds.add(x.id)
          continue
        } else if (u.art === 'offen') {
          liegenGeblieben(offenGeblieben, ohneZuordnung, p, u.grund, ids, u.zuTun)
          continue
        }
      }
    }
  }

  if (passtZuAndererStaffel(gruppe, ids, liste, reiheVon, offenGeblieben, ohneZuordnung)) continue

  /* Folgenzahl der Meldung gegen den Titel — nur grobe Abweichungen, Prime schneidet oft anders zu. */
  if (ids.length === 1) {
    const t = liste.find((x) => x.id === ids[0])
    const f = pruefeFolgenzahl(gruppe, t, t && reiheVon.has(t.id) ? staffelNummern(reiheVon.get(t.id)!).get(t.id) : undefined, liste, p.seiten_kennung ?? p.url)
    if (f.ungeprueft) folgenUngeprueft.push(`Folgenzahl nicht geprüft: ${p.url} nennt mehrere Staffeln, die des Titels ${ids[0]} ist nicht bestimmbar`)
    if (f.befund) auffaellig.push(f.befund)
  }

  /**
   * **Ein „weg" hebt alles auf — aber nur, solange nichts Jüngeres widerspricht.**
   *
   * Was der Anbieter nicht mehr zeigt, hat keine Folgenbereiche mehr. Der Satz
   * stimmt; die Umsetzung fragte nur nicht, **wann** das gemeldet wurde.
   *
   * Am 31.08.2026 hat Daniel „Die Schatzinsel: Das große Abenteuer der Tiere"
   * um 14:39 als „nicht bei Prime" gemeldet, den Titel eine Minute später unter
   * einem anderen Suchbegriff gefunden und um 14:40 mit deutscher Tonspur
   * gemeldet. Herausgekommen wäre `available: false` — die ältere, widerlegte
   * Auskunft hätte gewonnen, und der Titel stünde als verschwunden im Bestand.
   *
   * Ein Nachschlagen ist eine Momentaufnahme. Die jüngere ist die bessere.
   */
  const jueng = [...gruppe].sort((a, b) => (a.gemeldet_am < b.gemeldet_am ? -1 : 1))
  if (wegWiderspruchtSich(jueng[jueng.length - 1])) {
    liegenGeblieben(offenGeblieben, ohneZuordnung, p, '„nicht verfügbar“ nennt selbst eine deutsche Tonspur (Panel einer anderen Seite?)', ids, 'Meldung prüfen und verwerfen')
    continue
  }
  /*
    **Ein „weg" für eine Staffel streicht nicht den ganzen Weg**.

    Prime führt Fairy Tail unter einer Adresse: Staffel 1 regionsgesperrt, 2 bis 9 zum Kauf.
    Eine Meldung zu Staffel 1 als letzte hätte den ganzen Prime-Weg entfernt. Die Regel steht
    in `lib/weg-entwerten.ts` und ist dort zugesichert.
  */
  const weitere = ids === idsDerAdresse ? (weitereVerweise.get(schluesselAdresse(p.url)) ?? 0) : 0
  const weg = wegGiltGanzerAdresse(jueng, ids.length + weitere) ? jueng[jueng.length - 1] : undefined

  const meldungen = gruppe
    .filter((x) => x.befund !== 'weg' && x.folge_nr != null)
    .map((x) => ({ folge: x.folge_nr as number, dub: x.befund === 'dub' }))
  const { bereiche, widersprueche } = meldungen.length
    ? bildeBereiche(meldungen)
    : { bereiche: [], widersprueche: [] as number[] }

  const sprachen = p.sprachen ? (JSON.parse(p.sprachen) as string[]) : []
  /**
   * Eine durchgezählte Folgennummer gehört genau **einer** Staffel.
   *
   * Netflix zählt Jujutsu Kaisen durch bis 59. Unser Datensatz führt
   * dieselbe Adresse an drei AniList-Einträgen. Vorher bekamen alle drei
   * denselben Befund — eine Prüfung an Folge 59 hätte also auch Staffel 1 als
   * geprüft ausgewiesen, obwohl niemand sie angesehen hat.
   */
  /*
    **Abgehakt wird nur, was auch angekommen ist.**

    Bis zum 26.08.2026 hakte diese Funktion am Ende **jede** Gruppe ab, ganz
    gleich ob ein Eintrag entstanden war. An dem Abend meldete der Lauf „54
    Prüfungen abgeholt, 0 Einträge geschrieben" — und leerte den Briefkasten
    trotzdem. 508 Disney-Meldungen aus Daniels Arbeit eines ganzen Abends waren
    damit unerreichbar, und die Prüfliste bot dieselben Titel erneut an.

    Der Worker macht es richtig: Er hakt nur ab, was die Pipeline nennt (siehe
    dort, 22.08.2026). Genannt wurde nur zu viel.

    Bleibt eine Meldung liegen, taucht sie beim nächsten Lauf wieder auf — mit
    derselben Warnung. Das ist gewollt: Eine Meldung, die niemand zuordnen kann,
    ist ein offener Punkt und kein erledigter.
  */
  let geschrieben = 0
  const von = zeilen.length
  let staffeln = staffelnDerAdresse(liste, ids)

  /**
   * Was der Anbieter selbst über seine Staffeln sagt — wenn er es gesagt hat.
   *
   * Seit Erweiterung v0.23.0 liest der Browser die Metadaten der Seite mit und
   * schickt die Aufteilung mit. Sie schlägt jede Rechnung: Netflix zählt bei
   * Jujutsu Kaisen über die Staffeln hinweg durch (bis 59), bei Sword Art
   * Online fängt jede Staffel wieder bei 1 an. Wer das umrechnet statt es zu
   * lesen, schreibt Befunde an die falsche Staffel.
   */
  /* Eine eigene Liste geht der geerbten vor (`erbtStaffelliste`). */
  const eigene = leseAnbieterStaffeln(gruppe.filter((x) => !geerbt.has(x.id)))
  const gemeldet = eigene ?? leseAnbieterStaffeln(gruppe)
  const anbieterStaffeln = gemeldet ?? staffelnAusMeldungen(gruppe, staffeln)
  staffeln = staffelnMitAdresse(anbieterStaffeln, staffeln, staffelnDerAdresse(liste, nachUrl.get(schluesselAdresse(p.url)) ?? []))
  /* Beginnt die Liste nicht bei Staffel 1, ordnet die Staffelsumme zu, wenn Folgentitel sie bestätigen (F100). */
  let summe = summeFuerGruppe(gruppe, anbieterStaffeln, staffeln)

  /**
   * Die Meldungen den Staffeln zuschlagen, je eine Liste von Bereichen.
   *
   * Ohne die Aufteilung des Anbieters bleibt es beim alten Weg: Bereiche über
   * die ganze Reihe, danach über die Folgenzahlen verteilt.
   */
  const { jeStaffel, notizJeStaffel, ueberFolgentitel: ueberTitel, alleUeberFolgentitel, ohneOrt, zuPruefen } = verteileMeldungen(gruppe, anbieterStaffeln, staffeln, undefined, summe?.ok ? summe.versatz : undefined)
  ueberFolgentitel += ueberTitel

  /**
   * Unsere Einträge, für die der Anbieter gar keine Staffel führt.
   *
   * Bei Sword Art Online meldet Netflix zwei Staffeln (25 und 24 Folgen),
   * unser Datensatz führt vier Einträge an derselben Adresse. Die beiden
   * „War of Underworld"-Staffeln laufen dort also nicht — der Verweis zeigt
   * auf eine Seite, die sie nicht enthält. Das ist Netflix' eigene Auskunft,
   * kein Rückschluss, und wird wie die Tonspuren behandelt.
   */
  if (eigene || !gemeldet) merkeAnbieterStruktur({ p, anbieterStaffeln: eigene, anbieterStruktur, heute, gruppe })
  /* Roh 1:1 festhalten, auch wenn die Zuordnung gleich scheitert: jede Meldung der Gruppe mit der Nummer des Anbieters. */
  for (const x of gruppe) if (!riegelIds.has(x.id)) uebernimmRoh(anbieterRoh, x as unknown as RohMeldung)

  /* Ein Cartoon mit vielen Disney+-Staffeln: jede zählt für sich, statt alle übereinander (Die Simpsons, 27.12.2026). */
  const { cartoon: jeEigener, nichtAngekommen } = ausReihe ? { cartoon: ausReihe, nichtAngekommen: [] } : ordneJeStaffel({ gruppe, ids, liste, staffeln, anbieterStaffeln })
  const summenGrund = staffeln.length === 1 && !jeEigener && !alleUeberFolgentitel ? summePasstNicht(staffeln[0]!.folgen, anbieterStaffeln, weitere) : null

  const geordnet = ordneNachAnbieterStaffeln({ anbieterStaffeln, staffeln })
  const { zuordnung } = geordnet
  /* Aus einer geerbten Liste folgt kein „führt er nicht" (`erbtStaffelliste`). */
  const nichtGefuehrt: typeof geordnet.nichtGefuehrt = anbieterStaffeln && !eigene ? new Set() : geordnet.nichtGefuehrt

  const adnJeTitel = gewaehlt ?? (p.plattform === 'adn' ? bereicheJeAdnTitel(gruppe, staffeln, ladeAdnStaffelzuordnung()) : undefined)
  const offen = jeEigener ? null : warumOffen({ gruppe, ids, anbieterStaffeln, jeStaffel, nichtGefuehrt, zuordnung, summenGrund, summeTraegt: Boolean(summe?.ok), titelTragen: staffeln.length === 1 && alleUeberFolgentitel, zuPruefen })
  /* Passt die Liste als Ganzes nicht, sucht jede Anbieter-Staffel für sich ihren Abschnitt bei uns (`staffel-abschnitt.ts`). */
  /* Fanden nur einige Folgen eines Titels über ihren Folgentitel hin, bleiben die übrigen im Briefkasten. */
  const rest = staffeln.length === 1 && !jeEigener ? ohneOrt : []
  const suche = offen || rest.length > 0 || (!jeEigener && !alleUeberFolgentitel && eineStaffelAndersLang(anbieterStaffeln, staffeln))
  const abschnitt = suche ? ueberAbschnitt({ p, gruppe, ids, liste, reiheVon, anbieterStaffeln: anbieterStaffeln ?? [], ohneListe: !gemeldet, belege: handbelege }) : null
  if (abschnitt?.art === 'schon') {
    for (const x of gruppe) erledigteIds.add(x.id)
    continue
  }
  if (offen && abschnitt?.art !== 'titel') {
    liegenGeblieben(offenGeblieben, ohneZuordnung, p, [offen.grund, abschnitt?.grund].filter(Boolean).join(' — '), ids, abschnitt?.zuTun ?? offen.zuTun)
    continue
  }
  const imAbschnitt = abschnitt?.art === 'titel' ? abschnitt : undefined
  const bleibtLiegen = imAbschnitt ? [] : [...nichtAngekommen, ...rest]
  for (const grund of imAbschnitt ? [] : zuPruefen) liegenGeblieben(offenGeblieben, ohneZuordnung, p, `Folgentitel widersprechen sich — ${grund}`, ids, 'Meldung des Blocks prüfen')
  const cartoon = imAbschnitt?.cartoon ?? jeEigener
  if (imAbschnitt) {
    ids = [imAbschnitt.id]
    summe = imAbschnitt.umrechnung
  }

  const verteilbar = adnJeTitel !== undefined || (bereiche.length > 0 && staffeln.length > 1 && !anbieterStaffeln)

  for (const id of ids) {
    const t = liste.find((x) => x.id === id)
    /** Die Bereiche dieser Staffel, in ihrer eigenen Zählung. */
    let eigene = bereiche
    const widerspruch = cartoon?.widersprueche ?? adnJeTitel?.get(id)?.widersprueche ?? widersprueche
    if (nichtGefuehrt.has(id)) {
      // Der Anbieter führt diese Staffel nicht — dann ist der Verweis falsch,
      // und über den deutschen Ton ist damit nichts gesagt.
      if (hatGemessenesJa(handbelege, id, p.plattform)) {
        // Ein gemessenes Ja trägt den Weg; ein Nein ohne Adresse löschte ihn ganz (Issue 7671).
        log(`  ${id} (${p.plattform}): Staffel nicht beim Anbieter, gemessenes Ja bleibt — nur Rohmeldung, kein available: false`)
        uebernommen++
        continue
      }
      const name = t?.titleDe || t?.titleEn ? (t.titleDe ?? t.titleEn) : undefined
      zeilen.push(...nichtGefuehrtZeilen(id, name, p.plattform, berlinDatum(p.gemeldet_am), anbieterStaffeln!.length))
      uebernommen++
      geschrieben++
      continue
    }
    if (cartoon) eigene = cartoon.bereiche
    else if (anbieterStaffeln) {
      const meldungen = jeStaffel.get(id)
      if (!meldungen?.length) continue
      eigene = bildeBereiche(meldungen).bereiche
    } else if (verteilbar) {
      eigene = adnJeTitel ? (adnJeTitel.get(id)?.bereiche ?? []) : bereicheDerStaffel(bereiche, staffeln, id)
      // Keine geprüfte Folge in dieser Staffel — dann gibt es auch nichts zu
      // melden. Schweigen ist hier die richtige Antwort.
      if (!eigene.length) continue
    }
    /* Summenseite (Haikyu!! Staffel 4, 20.10.2026): Bereiche über die Folgenzahl des Titels hinaus gehören anderen Titeln. */
    const gekappt = begrenzeAufFolgenzahl(eigene, t?.episodes)
    if (gekappt !== eigene) warn(`Titel ${id}: ${beschreibeBereiche(eigene)} über der Folgenzahl ${t?.episodes} — ${gekappt.length ? 'gekappt' : 'verworfen'}`)
    if ((cartoon || gekappt !== eigene) && !gekappt.length) continue
    eigene = gekappt
    /* Der Beleg aus der Staffelliste gilt der Serie: Er steht an ihrer Adresse, beim Folgetitel an der gelesenen Seite. */
    const belegP = ausReihe && !ausReihe.eigeneSeite ? { ...p, seiten_kennung: null } : p

    /**
     * **Ein Eintrag ohne Aussage darf gar nicht erst entstehen.**
     *
     * Bei einem Kanal-Titel ohne eigenen Beleg gibt es kein Urteil (richtig so),
     * und der Ersatz — die Adresse — entfällt, wenn unser Datensatz sie schon
     * kennt. Übrig bleibt ein Eintrag aus Kennung, Titel und Datum, den der Bau
     * mit einer Warnung überspringt.
     *
     * **Und ein übersprungener Eintrag verschwindet nicht, er verdeckt.** Am
     * 30.08.2026 hat das den Wochenlauf rot gemacht: Sechs Verweise trugen einen
     * Beleg vom 24. bis 28.08., während der jüngste vom 30.08. übersprungen
     * wurde — die Zusicherung „es gilt immer der jüngste" schlug zu Recht an.
     * Derselbe Fehler wie am 29.08. bei „Fullmetal Alchemist", damals nur an
     * einer Stelle behoben.
     *
     * Hier steht die Prüfung vor dem Schreiben: Wo weder Urteil noch Adresse
     * herauskommen, wird der ganze Eintrag ausgelassen. Der ältere Beleg bleibt
     * gültig, und das ist die richtige Auskunft — die Kanal-Meldung hat ihn ja
     * nicht widerlegt.
     */
    /*
      **Eine Kanal-Meldung mit deutschem Ton ist eine Aussage** (Daniel,
      17.09.2026: „Unsere Meldung per Extension sollte höchste Confidence
      haben"). Ausgelassen wird nur noch das Nein aus einem Kanal — sonst legt
      die Prüfliste dieselbe Seite endlos wieder vor.
    */
    /* Auf einer Adresse mit altem Kanal-Ja wird auch ein Nein geschrieben: Es löst die Angabe ab (`kanalMessung`, 12.10.2026). */
    const bekannt = nachUrl.has(schluesselAdresse(p.url)) && !kanalJa.has(adressKern(p.url))
    const ohneAussage = kanalOhneAussage(weg, gruppe, echteAmazonAdresse(p), bekannt, eigene.length)
    if (ohneAussage) {
      ausgelassenKanal++
      /*
        **Ausgelassen heißt abgehakt — sonst liest sie jeder Lauf wieder** (05.09.2026: 16 Meldungen lagen wochenlang). Die
        Entscheidung ist endgültig: Kanal-Angebot (Amazons Sprachangabe belegt nichts), Adresse bekannt, kein Folgenbefund.
        Abgehakt wird im Bestandslauf erst nach dem Commit (`--abhaken-spaeter`, Schritt „Meldungen abhaken“). Was nur heute
        nicht zuzuordnen ist, bleibt liegen (`11-meldungen-ohne-zuordnung.md`) und belegt einen Platz im Fenster des
        Briefkastens (`OFFEN_FENSTER`, 18.10.2026: 5000); eine Meldung, an der die Handbeleg-Prüfung scheitert, stellt
        `tools/meldungen-eingrenzen.mjs` allein zurück; bleibt die Übernahme ganz aus, meldet es `tools/briefkasten-wache.mjs`.
      */
      for (const x of gruppe) erledigteIds.add(x.id)
      continue
    }

    kopfZeilenDerGruppe({ zeilen, id, t, p: belegP, gruppe })
    urteilsZeilenDerGruppe({ gruppe, eigene, p, weg, zeilen, t, verteilbar, adnJeTitel, sprachen, widerspruch, notizJeStaffel, id, summe, staffelnGemessen: cartoon?.staffeln })
    uebernommen++
    geschrieben++
  }
  /* Nichts geschrieben und nicht abgehakt (der Kanal-Zweig oben hakt selbst ab): sonst läge die Meldung unbemerkt im Briefkasten (Kengan Ashura, 11.10.2026). */
  geschrieben -= zieheFremdeBelegeZurueck(besitz, zeilen, von, gruppe, p, offenGeblieben, ohneZuordnung)
  if (geschrieben) hakeAngekommeneAb({ gruppe, nichtAngekommen: bleibtLiegen, erledigteIds, offenGeblieben, ohneZuordnung, ids })
  else if (!erledigteIds.has(gruppe[0]!.id) && !besitz.gruppen.has(gruppe[0]!.id)) liegenGeblieben(offenGeblieben, ohneZuordnung, p, 'keine Folge der Meldung fällt in die Zielstaffeln', ids, 'Staffelaufteilung der Seite prüfen')
}

/* Zurückgehaltene erscheinen in der Arbeitsliste, mit Grund in meldungen-liegen.json und in den Auffälligkeiten. */
for (const a of riegel.jeAdresse.filter((x) => x.zurueck)) {
  const gruppe = riegel.zurueck.filter((x) => x.url === a.url)
  abschnitte.push({ gruppe, ab: ohneZuordnung.length })
  liegenGeblieben(offenGeblieben, ohneZuordnung, gruppe[0]!, `Netflix ohne Staffel: ${a.zurueck} Folgen von ${a.name} zurückgehalten`, [], 'Mit Staffel neu melden')
  auffaellig.push(...berichtZeilen([a]))
}

if (!TROCKEN) haengeBelegeAn({ datei: resolve(ROOT, 'data/dub-confirmed.yaml'), zeilen, meldungen: pruefungen, heute, log, warn })

if (!TROCKEN) schreibeMeldungenListe(ohneZuordnung, liste, heute)
const gruende = new Map([...gruendeJeMeldung(abschnitte, ohneZuordnung, erledigteIds), ...zurueckgestellt.map((id) => [id, GRUND_UMLEITUNG] as const)])
if (!TROCKEN) schreibeLiegen(gruende, verworfen, undefined, bezuegeJeMeldung(abschnitte, ohneZuordnung, gruende))

if (Object.keys(anbieterStruktur).length && !TROCKEN) {
  writeFileSync(
    resolve(ROOT, 'data/anbieter-staffeln.json'),
    JSON.stringify(anbieterStruktur, null, 1) + '\n',
  )
  log(`Staffelaufteilung von ${Object.keys(anbieterStruktur).length} Adressen gesichert`)
}

if (!TROCKEN) schreibeRoh(anbieterRoh)

/* Die Staffel je Folgenkennung für spätere Meldungen ohne Staffel. */
const folgenStaffeln = readJson<StaffelIndex>(resolve(ROOT, INDEX_DATEI), {})
if (merkeFolgenStaffeln(folgenStaffeln, offene) && !TROCKEN) writeFileSync(resolve(ROOT, INDEX_DATEI), indexText(folgenStaffeln))

berichteLauf({ pruefungen, uebernommen, besitz, ausMeldungZugeordnet, selbstZugeordnet, ueberFolgentitel, ausSuchadresseZugeordnet, ueberGti, nachStaffelZugeordnet, nachFolgentitelZugeordnet, offenGeblieben, ausgelassenKanal, unbekanntZaehler, folgenUngeprueft, auffaellig, TROCKEN, reiheVon, liste, heute })
if (TROCKEN) {
  console.log(zeilen.join('\n'))
  log(String(erledigteIds.size) + " Meldungen waeren abgehakt worden (Trockenlauf: der Briefkasten bleibt, wie er ist)")
  process.exit(0)
}
if (ohneNachgelesene(erledigteIds, pruefungen).size) {
  legeAbhakenAb(resolve(ROOT, OFFEN, PRUEFUNGEN_ABHAKEN), erledigteIds)
  log(`${erledigteIds.size} Meldungen werden nach dem Commit abgehakt`)
}
if (offenGeblieben.length) {
  warn(`${offenGeblieben.length} Meldung(en) bleiben im Briefkasten, bis sie zugeordnet sind.`)
}
