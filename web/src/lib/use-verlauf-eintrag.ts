import { useEffect, useRef } from 'react'

/** Browser-Teile, die der Verlaufseintrag braucht (für Tests ersetzbar). */
export interface VerlaufUmgebung {
  history: Pick<History, 'state' | 'pushState' | 'replaceState' | 'back'> & Partial<Pick<History, 'scrollRestoration'>>
  location: Pick<Location, 'href'>
  addEventListener: (art: 'popstate', f: () => void) => void
  removeEventListener: (art: 'popstate', f: () => void) => void
}

let zaehler = 0
/** Das offene Fenster: seine Marke, die Adresse mit der Wahl darin und ob sein Eintrag gerade weggenommen wird (`nachFensterZu`). */
let fenster: { marke: number; adresse?: string; geht?: boolean } | undefined

/**
 * Zurück vom Fenster lässt die Seite stehen, wo sie ist. Sonst stellt der Browser die Rollstelle vom Öffnen her: Wer bei offenem Menü
 * weiterrollt (es schließt dabei), spränge zurück (27.12.2026). Gilt, bis der Eintrag unter dem Fenster wieder erreicht ist.
 */
function rollstelleHalten(marke: number, umg: VerlaufUmgebung): void {
  const vorher = umg.history.scrollRestoration
  umg.history.scrollRestoration = 'manual'
  const angekommen = () => {
    if (umg.history.state?.vorFenster !== marke) return
    umg.removeEventListener('popstate', angekommen)
    umg.history.scrollRestoration = vorher ?? 'auto'
  }
  umg.addEventListener('popstate', angekommen)
}

/**
 * Legt den Verlaufseintrag eines offenen Fensters an und gibt die Rücknahme zurück.
 * Ein Zurück zählt nur, wenn es beim Eintrag vor dem Fenster ankommt (er trägt dafür eine Marke), nicht bei einem Eintrag mit gleicher Adresse.
 *
 * **Was im Fenster gewählt wurde, bleibt** (27.12.2026): Ein Filter der Datenbank steht nur in der Adresse des Fenster-Eintrags (`navigiere`
 * ersetzt sie). Schließen ging bis dahin immer einen Eintrag zurück und verlor ihn.
 * - „Fertig“, Schleier, Escape: Mit neuer Adresse bleibt der Eintrag stehen, das nächste Zurück nimmt die Wahl zurück. Ohne neue Adresse verschwindet er.
 * - Zurück schließt nur: siehe `wahlUebernehmen`.
 */
export function oeffneVerlaufEintrag(schliessen: () => void, umg: VerlaufUmgebung = window): () => void {
  const marke = ++zaehler
  const vorher = umg.location.href
  umg.history.replaceState({ ...umg.history.state, vorFenster: marke }, '')
  rollstelleHalten(marke, umg)
  umg.history.pushState({ filter: 1 }, '')
  fenster = { marke }
  const zurueck = () => {
    if (umg.history.state?.vorFenster === marke) schliessen()
  }
  umg.addEventListener('popstate', zurueck)
  return () => {
    umg.removeEventListener('popstate', zurueck)
    /* Ist der Schritt zurück schon unterwegs, ginge ein zweiter über die Seite hinaus. */
    const geht = fenster?.marke === marke && fenster.geht
    fenster = undefined
    if (geht || !umg.history.state?.filter) return
    if (umg.location.href === vorher) umg.history.back()
    else umg.history.replaceState(null, '')
  }
}

/**
 * Führt aus dem Fenster weg (Reiter wechseln, ein weiteres Fenster öffnen, neu laden): erst seinen Eintrag wegnehmen, dann handeln. Sonst bliebe
 * er als Schritt im Verlauf, der nichts tut. Ohne offenes Fenster sofort.
 */
export function nachFensterZu(aktion: () => void, umg: VerlaufUmgebung = window): void {
  if (!fenster || !umg.history.state?.filter) return aktion()
  if (fenster.geht) return
  fenster.geht = true
  const weiter = () => {
    umg.removeEventListener('popstate', weiter)
    aktion()
  }
  umg.addEventListener('popstate', weiter)
  umg.history.back()
}

/**
 * Zurück bei offenem Fenster: Der Eintrag davor bekommt die Adresse mit der Wahl. Ruft der Router, bevor er die Adresse liest — ein eigener
 * Hörer am Fenster käme nach seinem und die Liste rechnete zweimal.
 */
export function wahlUebernehmen(verlauf: Pick<History, 'state' | 'replaceState'>): void {
  if (fenster && verlauf.state?.vorFenster === fenster.marke) verlauf.replaceState(verlauf.state, '', fenster.adresse)
}

/** Solange ein Fenster offen ist, steht dafür ein Verlaufseintrag: „Zurück" schließt es, statt die Seite zu verlassen. */
export function useVerlaufEintrag(offen: boolean, schliessen: () => void): void {
  const zu = useRef(schliessen)
  zu.current = schliessen
  /* Nach jeder Wahl gemerkt: Beim Zurück steht in der Leiste schon wieder die alte Adresse. */
  useEffect(() => {
    if (fenster) fenster.adresse = window.location.href
  })
  useEffect(() => {
    if (!offen) return
    return oeffneVerlaufEintrag(() => zu.current())
  }, [offen])
}
