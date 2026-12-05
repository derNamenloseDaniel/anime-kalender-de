/**
 * Direkte Tests für fünf bisher nur mittelbar geprüfte Funktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib):
 * `aboOhneDeutsch`, `jwKeinTreffer`, `jwOhneStream` (`ohne-weg-belege.ts`) sowie `hinweisAngaben` und `hinweisWiderspruch` (`kalender-hinweis-termin.ts`).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Stichtag fest (`HEUTE`), kein Zugriff auf `public/data`. Aufruf: `npm run check:logic`.
 */
import { aboOhneDeutsch, jwKeinTreffer, jwOhneStream } from './lib/ohne-weg-belege.ts'
import { hinweisAngaben, hinweisWiderspruch } from './lib/kalender-hinweis-termin.ts'
import type { JwBefund } from './lib/jw-vertrauen.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const HEUTE = '2026-11-18'
type Angebot = { art?: string; audio?: string[] }
const befund = (extra: Partial<JwBefund> = {}, angebote: Angebot[] = []): JwBefund => ({
  geprueftAm: '2026-11-17',
  angebote: angebote.map((a) => ({ anbieter: 'X', ...a })),
  ...extra,
})
const staffel = (angebote: { art: string; audio: string[] }[]) => ({ nr: 1, angebote: angebote.map((a) => ({ anbieter: 'Y', ...a })) })

// ---- aboOhneDeutsch: jedes Abo-Angebot nennt einen Ton, keiner ist Deutsch ----
pruefe('aboOhneDeutsch: ein Abo, nur Japanisch -> ja', aboOhneDeutsch(befund({}, [{ art: 'FLATRATE', audio: ['ja'] }])))
pruefe('aboOhneDeutsch: ein Abo mit Deutsch -> nein', !aboOhneDeutsch(befund({}, [{ art: 'FLATRATE', audio: ['ja', 'de'] }])))
pruefe('aboOhneDeutsch: Tonliste fehlt = unbekannt -> nein', !aboOhneDeutsch(befund({}, [{ art: 'FLATRATE' }])))
pruefe('aboOhneDeutsch: leere Tonliste = unbekannt -> nein', !aboOhneDeutsch(befund({}, [{ art: 'FLATRATE', audio: [] }])))
pruefe('aboOhneDeutsch: kein Angebot -> nein', !aboOhneDeutsch(befund()))
pruefe('aboOhneDeutsch: zwei Abos ohne Deutsch -> ja', aboOhneDeutsch(befund({}, [{ art: 'FLATRATE', audio: ['ja'] }, { art: 'ADS', audio: ['en'] }])))
pruefe('aboOhneDeutsch: zweites Abo mit Deutsch kippt es -> nein', !aboOhneDeutsch(befund({}, [{ art: 'FLATRATE', audio: ['ja'] }, { art: 'ADS', audio: ['de'] }])))
pruefe('aboOhneDeutsch: zweites Abo ohne Tonangabe kippt es -> nein', !aboOhneDeutsch(befund({}, [{ art: 'FLATRATE', audio: ['ja'] }, { art: 'FREE' }])))
pruefe('aboOhneDeutsch: leere Tonliste neben Liste ohne de -> nein', !aboOhneDeutsch(befund({}, [{ art: 'FLATRATE', audio: ['ja'] }, { art: 'FLATRATE', audio: [] }])))
for (const art of ['FLATRATE', 'ADS', 'FREE', 'FAST']) pruefe(`aboOhneDeutsch: Art ${art} zählt als Abo`, aboOhneDeutsch(befund({}, [{ art, audio: ['ja'] }])))
pruefe('aboOhneDeutsch: nur Kauf mit Ton ohne de -> nein (kein Abo)', !aboOhneDeutsch(befund({}, [{ art: 'BUY', audio: ['ja'] }])))
pruefe('aboOhneDeutsch: Kino zählt nicht als Abo -> nein', !aboOhneDeutsch(befund({}, [{ art: 'CINEMA', audio: ['ja'] }])))
pruefe('aboOhneDeutsch: Art fehlt zählt nicht als Abo -> nein', !aboOhneDeutsch(befund({}, [{ audio: ['ja'] }])))
pruefe('aboOhneDeutsch: Kauf mit Deutsch neben Abo ohne Deutsch stört nicht -> ja', aboOhneDeutsch(befund({}, [{ art: 'FLATRATE', audio: ['ja'] }, { art: 'BUY', audio: ['de'] }])))
pruefe('aboOhneDeutsch: Staffel-Abo mit Deutsch kippt es -> nein', !aboOhneDeutsch(befund({ staffeln: [staffel([{ art: 'FLATRATE', audio: ['de'] }])] }, [{ art: 'FLATRATE', audio: ['ja'] }])))
pruefe('aboOhneDeutsch: Staffel-Abo ohne Deutsch neben Befund-Abo -> ja', aboOhneDeutsch(befund({ staffeln: [staffel([{ art: 'ADS', audio: ['en'] }])] }, [{ art: 'FLATRATE', audio: ['ja'] }])))
pruefe('aboOhneDeutsch: nur Staffel-Abo, ohne Deutsch -> ja', aboOhneDeutsch(befund({ staffeln: [staffel([{ art: 'FLATRATE', audio: ['ja'] }])] })))

// ---- jwKeinTreffer: frischer Befund „ohne Treffer“, kein Namensvetter, nicht verfehlt, unter 28 Tagen ----
const kein = (extra: Partial<JwBefund>) => jwKeinTreffer(befund({ ohneTreffer: true, ...extra }), HEUTE)
pruefe('jwKeinTreffer: frischer Befund ohne Treffer -> ja', kein({}))
pruefe('jwKeinTreffer: heute geprüft (Alter 0) -> ja', kein({ geprueftAm: HEUTE }))
pruefe('jwKeinTreffer: kein Befund -> nein', !jwKeinTreffer(undefined, HEUTE))
pruefe('jwKeinTreffer: Befund mit Treffer (ohneTreffer fehlt) -> nein', !jwKeinTreffer(befund({ jwId: '1' }), HEUTE))
pruefe('jwKeinTreffer: ohneTreffer false -> nein', !jwKeinTreffer(befund({ ohneTreffer: false }), HEUTE))
pruefe('jwKeinTreffer: verfehlt -> nein', !kein({ verfehltAm: '2026-11-17' }))
pruefe('jwKeinTreffer: gleichnamiger Kandidat -> nein', !kein({ namenTreffer: { gleicherName: true, jwId: '9' } }))
pruefe('jwKeinTreffer: Namensvetter ohne gleichen Namen sperrt nicht -> ja', kein({ namenTreffer: { jwId: '9' } }))
pruefe('jwKeinTreffer: gleicherName false sperrt nicht -> ja', kein({ namenTreffer: { gleicherName: false } }))
pruefe('jwKeinTreffer: Alter 27 Tage -> ja', kein({ geprueftAm: '2026-10-22' }))
pruefe('jwKeinTreffer: Alter 28 Tage -> nein', !kein({ geprueftAm: '2026-10-21' }))
pruefe('jwKeinTreffer: Alter 29 Tage -> nein', !kein({ geprueftAm: '2026-10-20' }))
pruefe('jwKeinTreffer: Monat statt Tag -> nein', !kein({ geprueftAm: '2026-11' }))
pruefe('jwKeinTreffer: Tag einstellig -> nein', !kein({ geprueftAm: '2026-11-7' }))
pruefe('jwKeinTreffer: Zeitstempel statt Tag -> nein', !kein({ geprueftAm: '2026-11-17T10:00:00Z' }))
pruefe('jwKeinTreffer: Angebote sprechen nicht dagegen (nur ohneTreffer zählt) -> ja', jwKeinTreffer(befund({ ohneTreffer: true }, [{ art: 'FLATRATE', audio: ['de'] }]), HEUTE))

// ---- jwOhneStream: jung, nicht verfehlt, ohne Namensvetter, nur Kauf/Leihe, und (ohneTreffer oder Kennung nicht geteilt) ----
const ohne = (b: JwBefund | undefined, geteilt: string[] = []) => jwOhneStream(b, new Set(geteilt), HEUTE)
const treffer = (extra: Partial<JwBefund> = {}, angebote: Angebot[] = []) => befund({ jwId: 'tm1', ...extra }, angebote)
pruefe('jwOhneStream: kein Befund -> nein', !ohne(undefined))
pruefe('jwOhneStream: ohneTreffer, frisch -> ja', ohne(befund({ ohneTreffer: true })))
pruefe('jwOhneStream: ohneTreffer, Alter 27 -> ja', ohne(befund({ ohneTreffer: true, geprueftAm: '2026-10-22' })))
pruefe('jwOhneStream: ohneTreffer, Alter 28 -> nein', !ohne(befund({ ohneTreffer: true, geprueftAm: '2026-10-21' })))
pruefe('jwOhneStream: ohneTreffer trotz fremder geteilter Kennung -> ja', ohne(befund({ ohneTreffer: true }), ['tm1']))
pruefe('jwOhneStream: Treffer ohne Angebot, Kennung ungeteilt -> ja', ohne(treffer()))
pruefe('jwOhneStream: Treffer, Kennung gehört einem zweiten Titel -> nein', !ohne(treffer(), ['tm1']))
pruefe('jwOhneStream: Treffer, andere Kennung geteilt -> ja', ohne(treffer(), ['tm2']))
pruefe('jwOhneStream: Treffer, Alter 27 -> ja', ohne(treffer({ geprueftAm: '2026-10-22' })))
pruefe('jwOhneStream: Treffer, Alter 28 -> nein', !ohne(treffer({ geprueftAm: '2026-10-21' })))
pruefe('jwOhneStream: Befund ohne Kennung und ohne ohneTreffer -> nein', !ohne(befund({})))
pruefe('jwOhneStream: verfehlt (ohneTreffer) -> nein', !ohne(befund({ ohneTreffer: true, verfehltAm: '2026-11-17' })))
pruefe('jwOhneStream: verfehlt (Treffer) -> nein', !ohne(treffer({ verfehltAm: '2026-11-17' })))
pruefe('jwOhneStream: Namensvetter sperrt (ohneTreffer)', !ohne(befund({ ohneTreffer: true, namenTreffer: { gleicherName: true } })))
pruefe('jwOhneStream: Namensvetter sperrt auch ohne gleichen Namen', !ohne(befund({ ohneTreffer: true, namenTreffer: { jwId: '9' } })))
pruefe('jwOhneStream: Namensvetter sperrt (Treffer)', !ohne(treffer({ namenTreffer: { gleicherName: false } })))
pruefe('jwOhneStream: Prüftag ohne vollen Tag -> nein', !ohne(befund({ ohneTreffer: true, geprueftAm: '2026-11' })))
pruefe('jwOhneStream: nur Kauf -> ja', ohne(treffer({}, [{ art: 'BUY' }])))
pruefe('jwOhneStream: Kauf und Leihe -> ja', ohne(treffer({}, [{ art: 'BUY' }, { art: 'RENT' }])))
pruefe('jwOhneStream: Kauf plus Abo -> nein', !ohne(treffer({}, [{ art: 'BUY' }, { art: 'FLATRATE' }])))
for (const art of ['FLATRATE', 'ADS', 'FREE', 'FAST', 'CINEMA']) pruefe(`jwOhneStream: Art ${art} -> nein`, !ohne(treffer({}, [{ art }])))
pruefe('jwOhneStream: Angebot ohne Art -> nein', !ohne(treffer({}, [{}])))
pruefe('jwOhneStream: veraltetes Abo trotz ohneTreffer -> nein', !ohne(befund({ ohneTreffer: true }, [{ art: 'FLATRATE' }])))
pruefe('jwOhneStream: Abo nur in einer Staffel -> nein', !ohne(treffer({ staffeln: [staffel([{ art: 'FLATRATE', audio: ['ja'] }])] }, [{ art: 'BUY' }])))

// ---- hinweisAngaben: Wochentage (0 = Montag) und Uhrzeiten des Hinweistextes ----
const angaben = (h: string) => {
  const a = hinweisAngaben(h)
  return { tage: [...a.tage].sort((x, y) => x - y), zeiten: [...a.zeiten].sort() }
}
gleich('hinweisAngaben: samstags und Uhrzeit', angaben('Anime2You nennt samstags um 18:30 Uhr'), { tage: [5], zeiten: ['18:30'] })
gleich('hinweisAngaben: Singular und Plural gleich', angaben('Montag, Montags'), { tage: [0], zeiten: [] })
gleich('hinweisAngaben: Großschreibung egal', angaben('SONNTAG'), { tage: [6], zeiten: [] })
gleich('hinweisAngaben: alle sieben Tage', angaben('montag dienstag mittwoch donnerstag freitag samstag sonntag'), { tage: [0, 1, 2, 3, 4, 5, 6], zeiten: [] })
gleich('hinweisAngaben: Kürzel zählt nicht', angaben('Mo und Sa'), { tage: [], zeiten: [] })
gleich('hinweisAngaben: Tag im längeren Wort zählt nicht', angaben('Freitagabend, Sonntagsfolge'), { tage: [], zeiten: [] })
gleich('hinweisAngaben: Wort „Samstagen“ zählt nicht', angaben('an Samstagen'), { tage: [], zeiten: [] })
gleich('hinweisAngaben: einstellige Stunde wird aufgefüllt', angaben('ab 9:05'), { tage: [], zeiten: ['09:05'] })
gleich('hinweisAngaben: zwei Uhrzeiten', angaben('21:00 und 9:30'), { tage: [], zeiten: ['09:30', '21:00'] })
gleich('hinweisAngaben: gleiche Uhrzeit in zwei Schreibweisen einmal', angaben('9:00 und 09:00'), { tage: [], zeiten: ['09:00'] })
gleich('hinweisAngaben: einstellige Minute ist keine Uhrzeit', angaben('um 10:5'), { tage: [], zeiten: [] })
gleich('hinweisAngaben: dreistellige Stunde ist keine Uhrzeit', angaben('123:45'), { tage: [], zeiten: [] })
gleich('hinweisAngaben: dreistellige Minute ist keine Uhrzeit', angaben('12:345'), { tage: [], zeiten: [] })
gleich('hinweisAngaben: leerer Hinweis', angaben(''), { tage: [], zeiten: [] })

// ---- hinweisWiderspruch: ab drei Termine; 2026-12-04, -11, -18 sind Freitage, -05 ein Samstag, -06 ein Sonntag ----
const FR = [{ date: '2026-12-04' }, { date: '2026-12-11' }, { date: '2026-12-18' }]
const mitZeit = (zeit: string) => FR.map((t) => ({ ...t, time: zeit }))
const SA_TEXT = 'Hinweis nennt samstags, kein Termin liegt darauf'
gleich('hinweisWiderspruch: Hinweis Samstag, Termine Freitag', hinweisWiderspruch('läuft samstags', FR), [SA_TEXT])
gleich('hinweisWiderspruch: Hinweis Freitag, Termine Freitag', hinweisWiderspruch('läuft freitags', FR), [])
gleich('hinweisWiderspruch: Hinweis ohne Angabe', hinweisWiderspruch('läuft wöchentlich', FR), [])
gleich('hinweisWiderspruch: zwei Termine sind kein Takt', hinweisWiderspruch('läuft samstags', FR.slice(0, 2)), [])
gleich('hinweisWiderspruch: kein Termin', hinweisWiderspruch('läuft samstags', []), [])
gleich('hinweisWiderspruch: ein Termin auf dem Hinweistag genügt', hinweisWiderspruch('läuft samstags', [...FR.slice(0, 2), { date: '2026-12-05' }]), [])
gleich('hinweisWiderspruch: Freitag stimmt, Sonntag nicht', hinweisWiderspruch('Freitag und Sonntag', FR), ['Hinweis nennt sonntags, kein Termin liegt darauf'])
gleich('hinweisWiderspruch: Reihenfolge der Wochentage Montag vor Sonntag', hinweisWiderspruch('sonntag oder montag', FR), [
  'Hinweis nennt montags, kein Termin liegt darauf',
  'Hinweis nennt sonntags, kein Termin liegt darauf',
])
gleich('hinweisWiderspruch: Uhrzeit weicht ab', hinweisWiderspruch('um 19:30', mitZeit('18:00')), ['Hinweis nennt 19:30 Uhr, kein Termin hat sie'])
gleich('hinweisWiderspruch: Uhrzeit stimmt', hinweisWiderspruch('um 18:00', mitZeit('18:00')), [])
gleich('hinweisWiderspruch: einstellige Stunde im Hinweis gegen „09:30“', hinweisWiderspruch('ab 9:30', mitZeit('09:30')), [])
gleich('hinweisWiderspruch: Termine ohne Uhrzeit: nichts zu vergleichen', hinweisWiderspruch('um 19:30', FR), [])
gleich('hinweisWiderspruch: leere Uhrzeit zählt nicht als Zeit', hinweisWiderspruch('um 19:30', FR.map((t) => ({ ...t, time: '' }))), [])
gleich('hinweisWiderspruch: eine Uhrzeit unter den Terminen reicht zum Vergleich', hinweisWiderspruch('um 19:30', [{ ...FR[0]!, time: '18:00' }, FR[1]!, FR[2]!]), ['Hinweis nennt 19:30 Uhr, kein Termin hat sie'])
gleich('hinweisWiderspruch: Uhrzeit eines anderen Termins genügt', hinweisWiderspruch('um 19:30', [{ ...FR[0]!, time: '18:00' }, { ...FR[1]!, time: '19:30' }, FR[2]!]), [])
gleich('hinweisWiderspruch: Tag und Uhrzeit, Tag zuerst', hinweisWiderspruch('samstags 19:30', mitZeit('18:00')), [SA_TEXT, 'Hinweis nennt 19:30 Uhr, kein Termin hat sie'])
gleich('hinweisWiderspruch: zwei Uhrzeiten, eine stimmt', hinweisWiderspruch('18:00 und 20:15', mitZeit('18:00')), ['Hinweis nennt 20:15 Uhr, kein Termin hat sie'])
gleich('hinweisWiderspruch: Hinweis-Reihenfolge der Uhrzeiten bleibt', hinweisWiderspruch('20:15 und 19:30', mitZeit('18:00')), [
  'Hinweis nennt 20:15 Uhr, kein Termin hat sie',
  'Hinweis nennt 19:30 Uhr, kein Termin hat sie',
])

if (fehler.length) {
  for (const f of fehler) console.error(`  ✖ ${f}`)
  console.error(`\n${fehler.length} Prüfung(en) verletzt.`)
  process.exit(1)
}
console.log('✓ check-lib-belege-hinweis: aboOhneDeutsch, jwKeinTreffer, jwOhneStream, hinweisAngaben, hinweisWiderspruch')
