import { AboEinstellungen } from './abo-einstellungen.tsx'
import { Card } from './static-bausteine.tsx'
import { AnmeldeFormular } from './newsletter-kaesten.tsx'
import { useAnmeldung } from './newsletter-zustand.ts'
import { type DataMeta } from '@shared/types.ts'
import { type AbmeldeState } from './AboBeenden.tsx'
import { type Translate } from '../lib/i18n.tsx'
import type { NewsletterVerbindung } from '../lib/newsletterSync.ts'
import type { Dispatch, SetStateAction } from 'react'

/**
 * Ein verbundener Browser sieht seinen Stand, kein Anmeldeformular. Wer die Adresse wechseln will,
 * klappt das Formular wieder auf: Eine neue Adresse ist eine neue Anmeldung samt Bestätigung.
 */
export function AboOderAnmeldung({ verbindung, adresseWechseln, meta, setAdresseWechseln, abmeldeState, setAbmeldeState, anmeldung, t, favorites, autoSync }: {
  verbindung: NewsletterVerbindung
  adresseWechseln: boolean
  meta: DataMeta
  setAdresseWechseln: Dispatch<SetStateAction<boolean>>
  abmeldeState: AbmeldeState
  setAbmeldeState: Dispatch<SetStateAction<AbmeldeState>>
  anmeldung: ReturnType<typeof useAnmeldung>
  t: Translate
  favorites: Set<number>
  autoSync: boolean
}) {
  return (
    <>
      {verbindung.verbunden && !adresseWechseln ? (
        <AboEinstellungen meta={meta} onWechseln={() => setAdresseWechseln(true)} abmeldeState={abmeldeState} setAbmeldeState={setAbmeldeState} />
      ) : (
      <Card>
        <AnmeldeFormular
          submit={anmeldung.submit}
          t={t}
          email={anmeldung.email}
          setEmail={anmeldung.setEmail}
          frequency={anmeldung.frequency}
          setFrequency={anmeldung.setFrequency}
          favorites={favorites}
          autoSync={autoSync}
          meta={meta}
          platforms={anmeldung.platforms}
          setPlatforms={anmeldung.setPlatforms}
          consent={anmeldung.consent}
          setConsent={anmeldung.setConsent}
          state={anmeldung.state}
          message={anmeldung.message}
        />
      </Card>
      )}
    </>
  )
}
