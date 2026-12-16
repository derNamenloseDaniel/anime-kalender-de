/**
 * Sprechertabellen aus de.wikipedia (Vorstufe, `pipeline/lib/wikipedia-sprecher.ts`): die 70 abgerufenen Abschnitte
 * „Synchronisation“ unter `pipeline/fixtures/wikipedia-sprecher/` (Stand 22.11.2026 und 26.11.2026) und Kleinstfälle für jede Weiche
 * des Parsers (Kopf mit rowspan/colspan, <br>, <small>, Strich als „kein Sprecher“, Verweise, Vorlagen, Links, keine deutsche Spalte).
 * Dazu die Handliste Seite → Titel. Kein Netzabruf. Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { liesSprechertabelle, type SprecherZeile } from './lib/wikipedia-sprecher.ts'
import { sprecherAusSeite } from './lib/wikipedia-sprecher-seite.ts'
import { istPlatzhalter, verwirfFalscheStimmen } from './lib/wikipedia-sprecher-waechter.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${ist === undefined ? '' : ` — gefunden: ${JSON.stringify(ist)}`}`)
}

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const fixture = (name: string): string => readFileSync(join(REPO, 'pipeline', 'fixtures', 'wikipedia-sprecher', `${name}.wikitext`), 'utf8')
const kurz = (z: SprecherZeile | undefined): string => (z ? `${z.rolle}=${z.deutsch.map((d) => `${d.sprecher}[${d.zusatz ?? ''}]`).join('+')}` : '–')
const zeile = (z: SprecherZeile[], rolle: string): SprecherZeile | undefined => z.find((x) => x.rolle === rolle)

console.log('Yū Yū Hakusho (einspaltig deutsch, Verweis mit Vorlage im Kopf)')
const yy = liesSprechertabelle(fixture('yu-yu-hakusho'))
pruefe('deutsche Spalte, 7 Rollen', yy.deutscheSpalte && yy.zeilen.length === 7, yy.zeilen.length)
pruefe('Urameshi: Link mit Klammerzusatz → Anzeigename', kurz(zeile(yy.zeilen, 'Yūsuke Urameshi')) === 'Yūsuke Urameshi=Tobias Müller[]', kurz(zeile(yy.zeilen, 'Yūsuke Urameshi')))
pruefe('Hiei und Botan', kurz(yy.zeilen[0]) === 'Hiei Jaganshi=Hannes Maurer[]' && kurz(zeile(yy.zeilen, 'Botan')) === 'Botan=Cathlen Gawlich[]', yy.zeilen.map(kurz))
pruefe('japanische Sprecher stehen nicht darin', !JSON.stringify(yy.zeilen).includes('Hiyama'))

console.log('Baki (zweizeiliger Kopf, zwei deutsche Spalten je Fassung)')
const baki = liesSprechertabelle(fixture('baki'))
pruefe('9 Rollen', baki.deutscheSpalte && baki.zeilen.length === 9, baki.zeilen.length)
pruefe('Baki Hanma: beide Fassungen mit Spaltenzusatz', kurz(zeile(baki.zeilen, 'Baki Hanma')) === 'Baki Hanma=Linus Kraus[1. Serie (2001)]+Karim El Kammouchi[2. Serie (2018)]', kurz(zeile(baki.zeilen, 'Baki Hanma')))
pruefe('Emi Akezawa: Strich in der 2. Serie → nur eine Stimme', kurz(zeile(baki.zeilen, 'Emi Akezawa')) === 'Emi Akezawa=Sabina Godec[1. Serie (2001)]', kurz(zeile(baki.zeilen, 'Emi Akezawa')))
pruefe('Biscuit Oliva: Strich in der 1. Serie → nur die 2.', kurz(zeile(baki.zeilen, 'Biscuit Oliva')) === 'Biscuit Oliva=Jo Vossenkuhl[2. Serie (2018)]', kurz(zeile(baki.zeilen, 'Biscuit Oliva')))
pruefe('Yūjirō: zusätzlich in japanischer Spalte genannter Name ist nicht deutsch', !JSON.stringify(baki.zeilen).includes('Ōtsuka') && !JSON.stringify(baki.zeilen).includes('Kikuchi'))

console.log('Ron Kamonohashi (nur japanische Sprecher)')
const ron = liesSprechertabelle(fixture('ron-kamonohashi'))
pruefe('keine deutsche Spalte, keine Zeilen', !ron.deutscheSpalte && ron.zeilen.length === 0, ron)

console.log('Ranma ½ (Fließtext vor der Tabelle, <br> und <small>)')
const ranma = liesSprechertabelle(fixture('ranma'))
pruefe('18 Rollen', ranma.deutscheSpalte && ranma.zeilen.length === 18, ranma.zeilen.length)
pruefe('Ranma ♂: zwei Stimmen mit Fassung aus <small>', kurz(zeile(ranma.zeilen, 'Ranma Saotome (♂)')) === 'Ranma Saotome (♂)=Clemens Ostermann[alte Serie u. Filme]+Florian Knorn[neue Serie]', kurz(zeile(ranma.zeilen, 'Ranma Saotome (♂)')))
pruefe('Ranma ♀: eine Stimme ohne Zusatz', kurz(zeile(ranma.zeilen, 'Ranma Saotome (♀)')) === 'Ranma Saotome (♀)=Angela Wiederhut[]', kurz(zeile(ranma.zeilen, 'Ranma Saotome (♀)')))
pruefe('Cologne: drei Stimmen', zeile(ranma.zeilen, 'Cologne')?.deutsch.map((d) => `${d.sprecher}[${d.zusatz}]`).join('+') === 'Ingeborg Lapsien[alte Serie]+Gisela Fritsch[Filme]+Marion Hartmann[neue Serie]', kurz(zeile(ranma.zeilen, 'Cologne')))
pruefe('Ukyō: Zusatz „Filme und neue Serie“', zeile(ranma.zeilen, 'Ukyō Kuonji')?.deutsch[1]?.zusatz === 'Filme und neue Serie', kurz(zeile(ranma.zeilen, 'Ukyō Kuonji')))
pruefe('Fließtext vor der Tabelle wird nicht zur Rolle', !ranma.zeilen.some((z) => z.rolle.includes('Synchronstudio') || z.rolle.includes('Laske')))

console.log('Kleinstfälle')
const tab = (kopf: string, ...zeilen: string[]): string => `{| class="wikitable"\n${kopf}\n${zeilen.map((z) => `|-\n${z}`).join('\n')}\n|}`
const einfach = liesSprechertabelle(tab('! Rolle !! Japanisch !! Deutsch', '| A || [[X]] || [[P|Anna]]', '| B || Y || Berta<ref name="q">{{Vorlage|a=b}}</ref>', '| C || Z || {{Vorlage|a=b}}'))
pruefe('Link, Verweis und Vorlage; Zeile ohne Sprecher entfällt', einfach.zeilen.map(kurz).join(';') === 'A=Anna[];B=Berta[]', einfach.zeilen.map(kurz))
const zwei = liesSprechertabelle(tab('! Rolle !! Deutsch (Serie) !! Deutsch (Film)', '| A || Anna || —', '| B || – || Berta', '| C || - || '))
pruefe('Striche und leere Zellen sind kein Sprecher; zwei deutsche Spalten ohne Unterkopf: die Klammer der Überschrift ist die Fassung (N-426)', zwei.zeilen.map(kurz).join(';') === 'A=Anna[Serie];B=Berta[Film]', zwei.zeilen.map(kurz))
const zweiKopf = liesSprechertabelle('{| class="wikitable"\n! rowspan="2"| Rolle !! colspan="2"| Deutsch\n|-\n! Alt !! Neu\n|-\n| A || Anna || Anja\n|}')
pruefe('rowspan/colspan: Rolle bleibt Spalte 0, Unterköpfe werden Zusatz', zweiKopf.zeilen.map(kurz).join(';') === 'A=Anna[Alt]+Anja[Neu]', zweiKopf.zeilen.map(kurz))
const zweiKopfSpalte = liesSprechertabelle('{| class="wikitable"\n! rowspan="2"| Rolle !! colspan="2"| Japanisch !! rowspan="2"| Deutsch\n|-\n! Alt !! Neu\n|-\n| A || Ja || Jo || Anna\n|}')
pruefe('rowspan in späterer Spalte verschiebt die Zeile der Unterköpfe', zweiKopfSpalte.zeilen.map(kurz).join(';') === 'A=Anna[]', zweiKopfSpalte.zeilen.map(kurz))
const zeilenKopf = liesSprechertabelle(tab('!Rolle\n!Japanisch', '|A\n|B'))
pruefe('Tabelle mit Kopfzellen je Zeile, ohne Deutsch', !zeilenKopf.deutscheSpalte, zeilenKopf)
const mehrere = liesSprechertabelle(`{| class="wikitable"\n! Rolle !! Japanisch\n|-\n| A || B\n|}\n\n${tab('! Rolle !! Deutscher Sprecher', '| A || Anna')}`)
pruefe('erste Tabelle ohne Deutsch wird übersprungen, die zweite gelesen', mehrere.deutscheSpalte && mehrere.zeilen.map(kurz).join(';') === 'A=Anna[]', mehrere)
pruefe('Kommentar im Wikitext ignoriert', liesSprechertabelle(`<!-- {| ! Deutsch -->\n${tab('! Rolle !! Deutsch', '| A || Anna')}`).zeilen.length === 1)
pruefe('leere Eingabe', !liesSprechertabelle('').deutscheSpalte)
const lesen = (wikitext: string): string => liesSprechertabelle(wikitext).zeilen.map(kurz).join(';')
pruefe('Tags, Kommentar, leerer Verweis, nbsp und einfacher Link in Rolle und Sprecher', lesen(tab('! Rolle !! Deutsch', '| <span style="x">[[Rolle A]]</span> || <span>Anna</span><!-- k -->&nbsp;Maria<ref name="a" />')) === 'Rolle A=Anna Maria[]', lesen(tab('! Rolle !! Deutsch', '| <span style="x">[[Rolle A]]</span> || <span>Anna</span><!-- k -->&nbsp;Maria<ref name="a" />')))
pruefe('Überschrift der Tabelle (|+) steht vor dem Kopf, mehrzeilige Zelle wird angehängt', lesen('{| class="wikitable"\n|+ Titel\n! Rolle !! Deutsch\n|-\n| A || Anna\nund Anja\n|}') === 'A=Anna und Anja[]')
pruefe('Zeile mit großgeschriebenem Namen ist eine zweite Stimme, <small> gehört zu ihr (Ranma, Stand 26.11.2026)', lesen('{| class="wikitable"\n! Rolle !! Deutsch\n|-\n| Genma || [[Thomas Rauscher (Synchronsprecher)|Thomas Rauscher]]\n[[Torsten Münchow]] <small>(ab Staffel 3)</small>\n|}') === 'Genma=Thomas Rauscher[]+Torsten Münchow[ab Staffel 3]')
pruefe('Komma am Ende einer Stimme fällt weg (Mushoku Tensei: „Samina König (1. Stimme),“)', lesen('{| class="wikitable"\n! Rolle !! Deutsch\n|-\n| K || Samina König (1. Stimme),\nDaniela Reidies (2. Stimme)\n|}') === 'K=Samina König (1. Stimme)[]+Daniela Reidies (2. Stimme)[]')
pruefe('Kopfzelle mit rowspan und colspan: beide Spalten werden in der Folgezeile übersprungen', lesen('{| class="wikitable"\n! rowspan="2" colspan="2"| Rolle !! Japanisch !! Deutsch\n|-\n! Jap !! Alt\n|-\n| A || x || J || Anna\n|}') === 'A=Anna[Alt]')
pruefe('rowspan 2 gilt nur für eine Folgezeile', lesen('{| class="wikitable"\n! rowspan="2"| Rolle !! Deutsch\n|-\n! Zeitraum\n|-\n! Alt\n|-\n| A || Anna\n|}') === 'A=Anna[Zeitraum]')
pruefe('rowspan 3: der letzte Unterkopf zählt', lesen('{| class="wikitable"\n! rowspan="3"| Rolle !! Deutsch\n|-\n! Zeitraum\n|-\n! Alt\n|-\n| A || Anna\n|}') === 'A=Anna[Alt]')
pruefe('rowspan in der Kopfzelle hinter der kürzeren Folgezeile endet nach einer Zeile', lesen('{| class="wikitable"\n! Rolle !! rowspan="2"| Deutsch\n|-\n! Sub\n|-\n! a !! b\n|-\n| A || Anna\n|}') === 'A=Anna[b]')
pruefe('Spaltenzusatz und <small> werden mit Komma verbunden', lesen('{| class="wikitable"\n! rowspan="2"| Rolle !! Deutsch\n|-\n! Alt\n|-\n| A || Anna <small>(Film)</small>\n|}') === 'A=Anna[Alt, Film]')

console.log('Kopfzellen: Abkürzungen, Fettdruck, Fortsetzungszeile mit ||')
pruefe('„Deu. Synchronsprecher“ (Made in Abyss) zählt als deutsche Spalte', lesen('{| class="wikitable"\n!Rolle\n!Jap. Synchronsprecher\n!Deu. Synchronsprecher\n|-\n|Riko\n|Ja\n|Anna\n|}') === 'Riko=Anna[]')
pruefe('„dt. Stimme“ unter „Anime“ (Mob Psycho 100) zählt, Bühnenstück und Realserie nicht', lesen('{| class="wikitable"\n! rowspan="2"| Rolle || colspan="2"| Anime || colspan="2"| Darsteller\n|-\n! jap. Stimme || dt. Stimme || Bühnenstück || Realserie\n|-\n| A || Ja || Anna || Bü || Re\n|}') === 'A=Anna[]')
pruefe('Kopfzelle in Fettdruck („\'\'\'Deutsche Stimme\'\'\'“) auf Fortsetzungszeile mit ||', lesen('{| class="wikitable" \n! Rolle || Japanische Stimme\n  || \'\'\'Deutsche Stimme\'\'\'\n|-\n| A || Ja\n| Anna\n|}') === 'A=Anna[]')
pruefe('Fortsetzungszeile mit !! in der Kopfzeile und zwei Zellen in einer Datenzeile', lesen('{| class="wikitable"\n! Rolle\n  !! Japanisch !! Deutsch\n|-\n| A\n  || Ja || Anna\n|}') === 'A=Anna[]')

console.log('Kaiju No. 8, Attack on Titan, Detektiv Conan (Beanstandung PR 5248, 27.11.2026)')
const kaiju = sprecherAusSeite(fixture('kaiju-no-8'))
const kaijuAoi = zeile(kaiju.zeilen, 'Aoi Kaguragi')
pruefe('Kaiju: Spalte „Rolle › Deutsch“ ist keine Stimme, Aoi = Rêzan Cheikhmous (Staffel 1)', kurz(kaijuAoi) === 'Aoi Kaguragi=Rêzan Cheikhmous[Staffel 1]+N. N.[Staffel 2]', kurz(kaijuAoi))
pruefe('Kaiju: colspan-Zelle gilt für beide Staffeln (Iharu = René Dawn-Claude 1 und 2)', kurz(zeile(kaiju.zeilen, 'Iharu Furuhashi')) === 'Iharu Furuhashi=René Dawn-Claude[Staffel 1]+René Dawn-Claude[Staffel 2]', kurz(zeile(kaiju.zeilen, 'Iharu Furuhashi')))
pruefe('Kaiju: keine Stimme gleich Rolle', kaiju.zeilen.every((z) => z.deutsch.every((d) => d.sprecher !== z.rolle)), kaiju.zeilen.filter((z) => z.deutsch.some((d) => d.sprecher === z.rolle)).map(kurz))
const attack = sprecherAusSeite(fixture('attack-on-titan'))
pruefe('Attack on Titan: Gruppenkopf „Zivilisten“ hängt an keiner Rolle', kurz(zeile(attack.zeilen, 'Eren Jäger')) === 'Eren Jäger=Max Felder[]' && !JSON.stringify(attack.zeilen).includes('Zivilisten'), kurz(zeile(attack.zeilen, 'Eren Jäger')))
const conan = sprecherAusSeite(fixture('detektiv-conan'))
pruefe('Detektiv Conan: Gruppenkopf „Protagonisten“ wird nicht Zusatz, colspan-Zelle nur einmal', kurz(zeile(conan.zeilen, 'Conan Edogawa')) === 'Conan Edogawa=Tobias Müller[]', kurz(zeile(conan.zeilen, 'Conan Edogawa')))
pruefe('Gruppenkopf zwischen den Datenzeilen und Rolle als deutsche Spalte (Kleinstfall)', lesen('{| class="wikitable"\n! colspan="2"| Rolle !! Deutsch\n|-\n! Name !! Jap\n|-\n| A || x || Anna\n|-\n! colspan="3"| Gruppe\n|-\n| B || y || Berta\n|}') === 'A=Anna[];B=Berta[]')

console.log('Wächter: Sprecher gleich Rolle und Platzhalter werden verworfen, gezählt, gemeldet')
const wz: SprecherZeile[] = [
  { rolle: 'Aoi Kaguragi', deutsch: [{ sprecher: 'Aoi Kaguragi', zusatz: null }, { sprecher: 'N. N.', zusatz: 'Staffel 2' }] },
  { rolle: 'B', deutsch: [{ sprecher: 'Berta', zusatz: null }, { sprecher: 'unbekannt', zusatz: null }, { sprecher: '?', zusatz: null }] },
  { rolle: 'Eren Jäger', deutsch: [{ sprecher: 'eren  jäger', zusatz: null }] },
]
const w = verwirfFalscheStimmen(wz)
pruefe('fünf falsche Stimmen verworfen, Zeile ohne Stimme entfällt, Berta bleibt', w.verworfen.length === 5 && w.zeilen.map(kurz).join(';') === 'B=Berta[]', w)
pruefe('Meldung nennt Rolle, Sprecher und Grund', w.verworfen[0] === 'Aoi Kaguragi → „Aoi Kaguragi“ (Sprecher gleich Rolle)' && w.verworfen[1] === 'Aoi Kaguragi → „N. N.“ (Platzhalter)', w.verworfen)
pruefe('echter Sprecher mit „N“ im Namen ist kein Platzhalter', !istPlatzhalter('Nils Nolte') && istPlatzhalter('N.N.') && istPlatzhalter('???'))

console.log('N-426: Kopf „Synchronsprecher“, zwei Fassungen in zwei Spalten, verrutschte Spalten (Seven Deadly Sins, Bleach, Strike Witches, Stand 16.12.2026)')
const sds = sprecherAusSeite(fixture('seven-deadly-sins'))
pruefe('Seven Deadly Sins: Kopf „Synchronsprecher“ neben japanischer Spalte gilt, 57 Rollen', sds.deutscheSpalte && sds.abschnitt === 'Synchronisation' && sds.zeilen.length === 57, sds.zeilen.length)
pruefe('Seven Deadly Sins: Meliodas und Hawk deutsch, kein japanischer Sprecher darunter', kurz(sds.zeilen[0]) === 'Meliodas=Patrick Bach[]' && kurz(zeile(sds.zeilen, 'Hawk')) === 'Hawk=Daniela Reidies[]' && !JSON.stringify(sds.zeilen).includes('Kaji'), sds.zeilen.slice(0, 2).map(kurz))
pruefe('Seven Deadly Sins: ohne Abschnitt wirkt der Kopf nur mit japanischer Spalte daneben (hier vorhanden)', liesSprechertabelle(fixture('seven-deadly-sins')).zeilen.length === 57)
pruefe('Kopf „Synchronsprecher“ allein ohne Abschnitt: keine deutsche Spalte (unklar, welche Sprache)', !liesSprechertabelle(tab('! Rolle !! Synchronsprecher', '| A || Anna')).deutscheSpalte)
pruefe('Kopf „Synchronsprecher“ allein im Abschnitt „Synchronisation“: deutsche Spalte', liesSprechertabelle(tab('! Rolle !! Synchronsprecher', '| A || Anna'), true).zeilen.map(kurz).join(';') === 'A=Anna[]')
pruefe('Kopf „Synchronsprecher (deutsch)“ neben „Seiyū“', lesen(tab('! Rolle !! Seiyū !! Synchronsprecher (deutsch)', '| A || Ja || Anna')) === 'A=Anna[]')
pruefe('Kopf „Synchronsprecher“ allein: die Seitenfunktion meldet den Abschnitt „Synchronisation“ an den Parser', sprecherAusSeite(`== Synchronisation ==\n${tab('! Rolle !! Synchronsprecher', '| A || Anna')}`).zeilen.map(kurz).join(';') === 'A=Anna[]')
pruefe('„Synchronsprecher (englisch)“ neben „Seiyū“ und im Abschnitt wird nicht gelesen (fremde Sprache, Auflage 6993)', !liesSprechertabelle(tab('! Rolle !! Seiyū !! Synchronsprecher (englisch)', '| A || Ja || Anna')).deutscheSpalte && !liesSprechertabelle(tab('! Rolle !! Synchronsprecher (Französisch)', '| A || Anna'), true).deutscheSpalte && liesSprechertabelle(tab('! Rolle !! Seiyū !! Synchronsprecher (deutsch)', '| A || Ja || Anna')).deutscheSpalte)
pruefe('„Japanische Synchronsprecher“ wird auch im Abschnitt nie deutsch', !liesSprechertabelle(tab('! Rolle !! Japanische Synchronsprecher', '| A || Ja'), true).deutscheSpalte)
const bleach = sprecherAusSeite(fixture('bleach'))
pruefe('Bleach: zwei deutsche Spalten, 47 Rollen', bleach.deutscheSpalte && bleach.zeilen.length === 47, bleach.zeilen.length)
pruefe('Bleach: Ichigo mit Fassung aus der Überschrift (1. und 2. Synchro)', kurz(zeile(bleach.zeilen, 'Ichigo Kurosaki')) === 'Ichigo Kurosaki=Konrad Bösherz[1. Synchro, 2008/2018]+Felix Mayer[2. Synchro, 2023/2024]', kurz(zeile(bleach.zeilen, 'Ichigo Kurosaki')))
pruefe('Bleach: gleicher Sprecher in beiden Fassungen bleibt zweimal, je mit seiner Fassung (Isshin)', kurz(zeile(bleach.zeilen, 'Isshin Kurosaki')) === 'Isshin Kurosaki=Hans Bayer[1. Synchro, 2008/2018]+Hans Bayer[2. Synchro, 2023/2024]', kurz(zeile(bleach.zeilen, 'Isshin Kurosaki')))
const gans = sprecherAusSeite(fixture('gans-im-gluck'))
pruefe('Gans im Glück: „Deutscher Sprecher (Kino)“ und „(Netflix)“ tragen die Fassung', kurz(zeile(gans.zeilen, 'Peng')) === 'Peng=Markus Pfeiffer[Kino]+Rainer Doering[Netflix]', kurz(zeile(gans.zeilen, 'Peng')))
pruefe('Klammern gleich oder fehlend: kein Zusatz erfunden', lesen(tab('! Rolle !! Deutsch (Serie) !! Deutsch (Serie)', '| A || Anna || Anja')) === 'A=Anna[]+Anja[]' && lesen(tab('! Rolle !! Deutsch (Serie) !! Deutsch', '| A || Anna || Anja')) === 'A=Anna[]+Anja[]')
pruefe('Ein Unterkopf geht der Klammer vor (Baki bleibt)', kurz(zeile(baki.zeilen, 'Baki Hanma')).includes('[1. Serie (2001)]'))
pruefe('Ein Unterkopf geht der Klammer vor (Kleinstfall: zwei Spalten mit Klammer und Unterkopf)', lesen('{| class="wikitable"\n! rowspan="2"| Rolle !! Deutsch (Serie) !! Deutsch (Film)\n|-\n! Alt !! Neu\n|-\n| A || Anna || Anja\n|}') === 'A=Anna[Alt]+Anja[Neu]')
pruefe('Eine einzelne deutsche Spalte mit Klammer behält keinen Zusatz („Deutsch (Serie)“ ist keine Fassung)', lesen(tab('! Rolle !! Deutsch (Serie)', '| A || Anna')) === 'A=Anna[]')
const strike = sprecherAusSeite(fixture('strike-witches'))
pruefe('Strike Witches: rowspan „Geschwader“ verschiebt die deutsche Spalte nicht, 11 Rollen', strike.deutscheSpalte && strike.zeilen.length === 11 && strike.verworfeneTabellen === 0, strike.zeilen.length)
pruefe('Strike Witches: Mio und Minna mit deutscher Sprecherin, keine „Staffel“-Zelle als Sprecher', kurz(zeile(strike.zeilen, 'Mio Sakamoto')) === 'Mio Sakamoto=Esra Vural[]' && kurz(zeile(strike.zeilen, 'Minna-Dietlinde Wilcke')) === 'Minna-Dietlinde Wilcke=Alice Bauer[]' && !JSON.stringify(strike.zeilen).includes('Staffel'), strike.zeilen.map(kurz))
const bullet = sprecherAusSeite(fixture('bullet-bullet'))
pruefe('Bullet/Bullet: rowspan in der japanischen Spalte, Navi nicht mehr verschluckt (38 statt 31 Rollen)', bullet.zeilen.length === 38 && kurz(zeile(bullet.zeilen, 'Navi')) === 'Navi=Annika Tenter[]', bullet.zeilen.length)
pruefe('rowspan in der Rollenspalte: die Rolle gilt auch in der Folgezeile', lesen(tab('! Rolle !! Deutsch', '| rowspan="2"| A || Anna', '| Berta')) === 'A=Anna[];A=Berta[]')
pruefe('rowspan im Kleinstfall: Folgezeile ohne die Zelle liest die Sprecherin aus der richtigen Spalte', lesen(tab('! Rolle !! Gruppe !! Japanisch !! Deutsch', '| A || rowspan="2"| G || Ja || Anna', '| B || Jo || Berta')) === 'A=Anna[];B=Berta[]')
const zuBreit = liesSprechertabelle(tab('! Rolle !! Japanisch !! Deutsch', '| A || x || Anna || Zugabe'))
pruefe('Datenzeile breiter als der Kopf: Tabelle verworfen und gezählt, keine Sprecher', !zuBreit.deutscheSpalte && zuBreit.zeilen.length === 0 && zuBreit.verworfeneTabellen === 1, zuBreit)
const zweiTabellen = sprecherAusSeite(`== Synchronisation ==\n${tab('! Rolle !! Japanisch !! Deutsch', '| A || x || Anna || Zugabe')}\n${tab('! Rolle !! Deutsch', '| B || Berta')}`)
pruefe('Nach einer verworfenen Tabelle wird die nächste gelesen, die verworfene bleibt gezählt', zweiTabellen.zeilen.map(kurz).join(';') === 'B=Berta[]' && zweiTabellen.verworfeneTabellen === 1, zweiTabellen)
pruefe('Seite mit nur verworfener Tabelle: keine deutsche Spalte, Zählung bleibt', sprecherAusSeite(`== Synchronisation ==\n${tab('! Rolle !! Japanisch !! Deutsch', '| A || x || Anna || Zugabe')}`).verworfeneTabellen === 1)

console.log('Handliste')
type Eintrag = { seite: string; fixture: string; titel: { id: number; fassung?: string; unsicher?: string }[] }
const liste = yaml.load(readFileSync(join(REPO, 'data', 'wikipedia-sprecher-seiten.yaml'), 'utf8')) as Eintrag[]
pruefe('70 Seiten, jede einmal, jede mit eigener Fixture-Datei', liste.length === 70 && new Set(liste.map((e) => e.seite)).size === 70 && new Set(liste.map((e) => e.fixture)).size === 70, liste.length)
pruefe('die vier ersten Seiten wie auf der Wikipedia', liste.slice(0, 4).map((e) => e.seite).join('|') === 'Yū Yū Hakusho|Grappler Baki|Meisterdetektiv Ron Kamonohashi|Ranma ½', liste.map((e) => e.seite))
pruefe('jede Fixture-Datei liegt vor und liefert Zeilen oder (Ron) keine deutsche Spalte', liste.every((e) => liesSprechertabelle(fixture(e.fixture.replace(/\.wikitext$/, ''))).deutscheSpalte === (e.seite !== 'Meisterdetektiv Ron Kamonohashi')))
pruefe('jedes Ziel hat eine Kennung', liste.every((e) => e.titel.length > 0 && e.titel.every((t) => Number.isInteger(t.id))))
const ziele = liste.flatMap((e) => e.titel)
pruefe('Kennungen eindeutig über die Liste, 120 Ziele (darf nur steigen)', new Set(ziele.map((t) => t.id)).size === ziele.length && ziele.length >= 120, ziele.length)
pruefe('jeder Eintrag mit `unsicher` nennt einen Grund, 16 Ziele ohne (Tabelle nennt den Titel selbst)', ziele.every((t) => t.unsicher === undefined || (typeof t.unsicher === 'string' && t.unsicher.length > 5)) && ziele.filter((t) => !t.unsicher).length === 16, ziele.filter((t) => !t.unsicher).length)
const ranmaFassungen = liste[3]!.titel.map((t) => t.fassung)
pruefe('Fassung jedes Ziels kommt in der Tabelle vor', liste.every((e) => e.titel.every((t) => !t.fassung || liesSprechertabelle(fixture(e.fixture.replace(/\.wikitext$/, ''))).zeilen.some((z) => z.deutsch.some((d) => d.zusatz?.includes(t.fassung!))))) && ranmaFassungen.length === 3)

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('\nWikipedia-Sprecher: 70 Fixtures, 70 Seiten in der Handliste, alle Prüfungen ok')
