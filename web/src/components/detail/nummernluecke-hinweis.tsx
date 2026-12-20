import { Fragment, type ReactNode } from 'react'
import { lueckenSatz, type Nummernluecke } from '@shared/nummernluecke.ts'
import type { Translate } from '../../lib/i18n.tsx'

/**
 * Teilt einen Text an `*…*`: der Teil dazwischen ist ein tragendes Wort in Akzentfarbe und fett (die Farbe trägt nichts allein: fett und Wortlaut sagen dasselbe).
 * Gerade Stücke sind Text, ungerade die Hervorhebung.
 */
function mitAkzent(text: string): ReactNode {
  return text.split('*').map((stueck, i) => (i % 2 ? <b key={i} className="font-bold text-ak-akzent-text">{stueck}</b> : <Fragment key={i}>{stueck}</Fragment>))
}

/**
 * Erste Zeile im Tooltip einer Anbieter-Pille mit Nummernsprung (Daniel, 20.12.2026): das Ergebnis zuerst („Keine Folge fehlt“, grün und fett),
 * dann die Ursache in einem Satz, die Nummern in Akzentfarbe. Ohne Sprung `undefined`.
 */
export function nummernlueckeHinweis(luecke: Nummernluecke | undefined, anbieter: string, t: Translate): ReactNode {
  const satz = lueckenSatz(luecke)
  if (!satz) return undefined
  const schluessel = satz.art === 'eine' ? 'detail.nummernLueckeEine' : satz.art === 'bereich' ? 'detail.nummernLueckeBereich' : 'detail.nummernLueckeMehrere'
  const text = t(schluessel, { anbieter, nummern: satz.nummern, anbieterFolge: satz.anbieterFolge, unsereFolge: satz.unsereFolge })
  return (
    <span data-nummernluecke className="block">
      <b className="font-bold text-ak-gut-text">{t('detail.nummernLueckeKeine')}</b> {mitAkzent(text)}
    </span>
  )
}

/** Der Hinweis der Pille: die Kopfzeile (Nummernsprung) steht über dem bisherigen Text; ohne Kopf bleibt der Text unverändert. */
export function hinweisMitKopf(kopf: ReactNode, titel: string | undefined): ReactNode {
  return kopf ? <>{kopf}{titel}</> : titel
}
