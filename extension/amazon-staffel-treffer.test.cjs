/**
 * Suchauftrag „The Detective Is Already Dead: Staffel 2" (Daniel, 13.12.2026, v4.32.268, Bildschirm-Clip).
 *
 * Amazon liefert für die Reihe eine einzige Karte: B0BXVV5ZWT (Staffel 1, „2021 · 2 Staffeln"). Staffel 2 hat eine
 * eigene ASIN B0HKK8388T, erreichbar nur über den Staffelwähler der Detailseite (2026). Drei Fehler:
 *
 * a) Die Karte galt als „Anderes Werk", weil ihr Titel keine Staffel nennt (= Staffel 1).
 * b) Die Auswahl blieb an B0BXVV5ZWT; der Eintrag führte zu Staffel 1 und galt nach der Meldung von S2 weiter als offen.
 * c) Nach dem Wechsel im Staffelwähler (kein Neuladen) nannte der Kasten auf S2 das Jahr des alten Blocks (2021):
 *    „vermutlich ein anderes Werk". Auf S1 stand die Jahreswarnung zusätzlich zum Staffel-Hinweis.
 * d) „Elysium" (2003 gegen 2013) bleibt ein anderes Werk.
 *
 * Fester Zeitpunkt: kein Test hängt an der Uhr.
 */
const { readFileSync, existsSync } = require('node:fs')
const vm = require('node:vm')
const { amazonQuelltext } = require('./test-lader.cjs')

const quelltext = amazonQuelltext() + readFileSync(__dirname + '/prime-titel-abgleich.js', 'utf8')
vm.runInThisContext(readFileSync(__dirname + '/prime-treffer-kopf.js', 'utf8'))
const HELFER = __dirname + '/prime-staffel-treffer.js'
if (existsSync(HELFER)) vm.runInThisContext(readFileSync(HELFER, 'utf8'))

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
function schneide(name) {
  const start = quelltext.indexOf(`  function ${name}(`)
  if (start < 0) throw new Error(`${name} nicht gefunden`)
  return quelltext.slice(start, quelltext.indexOf('\n  }\n', start) + 4)
}
const kernQuelle = quelltext.slice(quelltext.indexOf('  const titelKern ='), quelltext.indexOf('  /**', quelltext.indexOf('  const wortFolgePasst =')))
const staffelQuelle = quelltext.slice(quelltext.indexOf('  const staffelImTitel ='), quelltext.indexOf('\n  }', quelltext.indexOf('  const staffelImTitel =')) + 4)
const { beurteileTreffer, suchTreffer } = new Function(
  'document',
  [
    quelltext.slice(quelltext.indexOf('  const ERGEBNISLISTE ='), quelltext.indexOf('\n', quelltext.indexOf('  const ERGEBNISLISTE ='))),
    'const seitenLage = () => ({ keineErgebnisse: false })',
    schneide('suchTreffer'),
    kernQuelle,
    staffelQuelle,
    ...['typPasstFuer', 'kernVorDemDoppelpunkt', 'ohneBeiwerk', 'suchBegriffVon', 'gleichNamigeTreffer', 'beurteileTreffer'].map(schneide),
    'return { beurteileTreffer, suchTreffer }',
  ].join('\n'),
)(globalThis.akTestDokument = { querySelectorAll: () => KARTEN })

/* Die Fixture aus dem Clip. */
const S1 = 'B0BXVV5ZWT'
const S2 = 'B0HKK8388T'
const SUCHE = 'https://www.amazon.de/s?k=Detective%20Is%20Already%20Dead%202&i=instant-video'
const auftrag = { titel: 'The Detective Is Already Dead: Staffel 2', folgen: 13, jahr: 2026, suchUrl: SUCHE }
/** Die Karte, wie `suchTreffer()` sie im DOM findet: Attribute, Verweis, sichtbarer Text. */
const domKarte = (titel, kennung, textInhalt) => ({
  getAttribute: (n) => ({ 'data-card-title': titel, 'data-card-entity-type': 'TV Show', 'data-card-entitlement': 'Entitled' })[n] ?? null,
  closest: () => ({ getAttribute: () => 'Beste Ergebnisse' }),
  querySelector: () => ({ getAttribute: () => `/gp/video/detail/${kennung}/ref=atv_sr_fle_c_Tn74RA_1_1_1?sr=1-1` }),
  textContent: textInhalt,
})
const KARTEN = [domKarte('The Detective Is Already Dead', S1, 'NEUE FOLGE The Detective Is Already Dead 2021 · 2 Staffeln · 16')]
/* Der Staffelwähler im Block der S1-Seite (`seiteAusKopf`): beide Staffeln, S1 gewählt. */
const STAFFELN = [
  { kennung: S1, name: 'Staffel 1', nummer: 1, gewaehlt: true, link: `/gp/video/detail/${S1}?ref_=atv_dp_season_select_s1` },
  { kennung: S2, name: 'Staffel 2', nummer: 2, gewaehlt: false, link: `/gp/video/detail/${S2}?ref_=atv_dp_season_select_s2` },
]
const BLOCK_S1 = { kennung: S1, jahr: 2021, staffel: 1, staffeln: STAFFELN }

console.log('a) Die Reihenkarte ist ein Treffer der Reihe')
{
  const gefunden = suchTreffer()
  pruefe('suchTreffer liest „2 Staffeln" von der Karte', gefunden.treffer[0]?.staffeln === 2, gefunden.treffer[0])
  const b = beurteileTreffer(auftrag, gefunden)
  pruefe('Karte B0BXVV5ZWT (2021, 2 Staffeln) gilt für Staffel 2 als „genau"', b.art === 'genau', b.art)
  pruefe('und steht in der Auswahl', (b.namensgleich ?? b.treffer ?? []).some((t) => t.url?.includes(S1)))
  const eineStaffel = { ...gefunden, treffer: [{ ...gefunden.treffer[0], staffeln: 1 }] }
  pruefe('mit nur einer Staffel bleibt sie „ähnlich" (Staffel 2 fehlt bei Prime)', beurteileTreffer(auftrag, eineStaffel).art === 'aehnlich')
  const ohneZahl = { ...gefunden, treffer: [{ ...gefunden.treffer[0], staffeln: null }] }
  pruefe('ohne Staffelzahl auf der Karte bleibt sie „ähnlich"', beurteileTreffer(auftrag, ohneZahl).art === 'aehnlich')
  const andereStaffel = { ...gefunden, treffer: [{ ...gefunden.treffer[0], titel: 'The Detective Is Already Dead Staffel 3', staffeln: 3 }] }
  pruefe('eine Karte, die selbst eine andere Staffel nennt, bleibt „ähnlich"', beurteileTreffer(auftrag, andereStaffel).art === 'aehnlich')
}

console.log('b) Die Auswahl bindet sich an die gesuchte Staffel')
{
  const binden = globalThis.akPrimeStaffelBindung
  pruefe('Helfer akPrimeStaffelBindung vorhanden', typeof binden === 'function')
  if (typeof binden === 'function') {
    const b = binden([S1], S1, STAFFELN, 2)
    pruefe('Wahl B0BXVV5ZWT → B0HKK8388T', JSON.stringify(b) === JSON.stringify({ liste: [S2], zu: S2 }), b)
    pruefe('weitere gewählte Karten bleiben', JSON.stringify(binden(['B0ANDERE01', S1], S1, STAFFELN, 2)?.liste) === JSON.stringify(['B0ANDERE01', S2]))
    pruefe('S2 schon gewählt: S1 fällt nur weg', JSON.stringify(binden([S1, S2], S1, STAFFELN, 2)?.liste) === JSON.stringify([S2]))
    pruefe('gesucht Staffel 1: keine Umbindung', binden([S1], S1, STAFFELN, 1) === null)
    pruefe('Staffel fehlt im Wähler: keine Umbindung', binden([S1], S1, STAFFELN, 3) === null)
    pruefe('nicht gewählt: keine Umbindung', binden(['B0ANDERE01'], S1, STAFFELN, 2) === null)
    const geteilt = STAFFELN.map((s) => ({ ...s, kennung: S1 }))
    pruefe('alle Staffeln unter einer ASIN: keine Umbindung (der Plan trennt sie über die Query)', binden([S1], S1, geteilt, 2) === null)
  }
  const plan = globalThis.akPrimeStaffelPlan
  pruefe('Helfer akPrimeStaffelPlan vorhanden', typeof plan === 'function')
  if (typeof plan === 'function') {
    const eintraege = [{ kennung: S2, eintrag: S2, nummer: 2 }, { kennung: 'B0S3XXXXXX', eintrag: 'B0S3XXXXXX', nummer: 3 }]
    pruefe('der Durchgang besucht nur die gesuchte Staffel', JSON.stringify(plan(eintraege, 2).map((e) => e.eintrag)) === JSON.stringify([S2]))
    pruefe('ohne passende Staffel bleibt der Plan', plan(eintraege, 5).length === 2)
    pruefe('Staffel 1 gesucht: Plan unverändert', plan(eintraege, 1).length === 2)
    const s2offen = STAFFELN.map((s) => ({ ...s, gewaehlt: s.nummer === 2 }))
    pruefe('offene Seite ist schon Staffel 2: nichts weiter planen', plan(eintraege, 2, s2offen).length === 0)
    pruefe('offene Seite Staffel 1: Staffel 2 planen', plan(eintraege, 2, STAFFELN).length === 1)
  }
  /* Den Ablauf im Durchgang (S1-Frame → Wahl an S2 → S2-Frame → nichts offen) spielt `amazon-durchgang.test.cjs`. */
}

console.log('c) Das Jahr gilt nur für die Staffel, deren Block es ist')
{
  const jahrZeilen = (seite, hier, staffelHier, falsch = false, gewaehlt = null) =>
    new Function('gesehen', 'asin', 'erwartungZu', 'kastenZeile', 'staffelNummer', 'staffelAbweichung', `${schneide('jahrZeilenFuer')}\nreturn jahrZeilenFuer`)(
      { seite },
      () => hier,
      () => gewaehlt,
      (klasse, text) => ({ klasse, text }),
      () => staffelHier,
      () => ({ falsch }),
    )
  const s2nachWechsel = jahrZeilen(BLOCK_S1, S2, 2)(auftrag)
  pruefe('S2 nach Wechsel im Staffelwähler (alter Block 2021): kein „anderes Werk"', s2nachWechsel.length === 0, s2nachWechsel)
  const s2frisch = jahrZeilen({ kennung: S2, jahr: 2026, staffel: 2, staffeln: STAFFELN.map((s) => ({ ...s, gewaehlt: s.nummer === 2 })) }, S2, 2)(auftrag)
  pruefe('S2 frisch geladen (2026): kein „anderes Werk"', s2frisch.length === 0, s2frisch)
  const geteilt = jahrZeilen({ kennung: S1, jahr: 2021, staffel: 1, staffeln: [] }, S1, 2)(auftrag)
  pruefe('eine ASIN für alle Staffeln, Adresse nennt S2, Block S1: kein „anderes Werk"', geteilt.length === 0, geteilt)
  const s1 = jahrZeilen(BLOCK_S1, S1, 1, true)(auftrag)
  pruefe('S1 der Reihe (falsche Staffel): nur der Staffel-Hinweis, keine Jahreswarnung', s1.length === 0, s1)

  /* d) Gleichnamiges echtes anderes Werk bleibt erkannt. */
  const elysium = { titel: 'Elysium', folgen: 1, jahr: 2003, suchUrl: 'https://www.amazon.de/s?k=Elysium&i=instant-video' }
  const hollywood = jahrZeilen({ kennung: 'B00ELYSIUM', jahr: 2013, staffel: null, staffeln: [] }, 'B00ELYSIUM', null)(elysium)
  pruefe('Elysium 2003 gegen 2013: „vermutlich ein anderes Werk" bleibt', hollywood.length === 1 && /2013.*2003.*anderes Werk/.test(hollywood[0].text), hollywood)
  const serieAnders = jahrZeilen({ kennung: 'B0FREMD001', jahr: 2005, staffel: 1, staffeln: [{ kennung: 'B0FREMD001', nummer: 1, gewaehlt: true }] }, 'B0FREMD001', 1)(auftrag)
  pruefe('fremde Serie gleichen Namens (2005, frischer Block): Warnung bleibt', serieAnders.length === 1, serieAnders)
  pruefe('von Daniel bestätigte Seite warnt weiter nicht', jahrZeilen({ kennung: 'B00ELYSIUM', jahr: 2013, staffeln: [] }, 'B00ELYSIUM', null, false, ['B00ELYSIUM'])(elysium).length === 0)
}

if (fehler.length) {
  console.error(`\n${fehler.length} Prüfung(en) rot`)
  process.exit(1)
}
console.log('\nalles grün')
