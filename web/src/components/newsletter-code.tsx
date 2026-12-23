import { useState, type FormEvent } from 'react'
import type { Translate } from '../lib/i18n.tsx'
import { loeseCodeEin } from '../lib/geraet-code.ts'

/** Der Code aus der Mail; er verbindet genau die App oder den Browser, in dem er eingegeben wird. */
export function CodeEingabe({ t, email, verbinde, zurueck }: {
  t: Translate
  email: string
  verbinde: (token: string) => void
  zurueck: () => void
}) {
  const [code, setCode] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState('')

  const absenden = async (e: FormEvent) => {
    e.preventDefault()
    if (laeuft) return
    setLaeuft(true)
    setFehler('')
    try {
      verbinde(await loeseCodeEin(email, code))
    } catch (err) {
      setFehler((err as Error).message)
      setLaeuft(false)
    }
  }

  return (
    <>
      <p role="status" className="mt-3 rounded-lg bg-ak-gut-grund px-3 py-2 text-sm text-ak-gut-text">
        {t('news.restoreSent')}
      </p>
      <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={absenden}>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-ak-leise">
          {t('news.codeLabel')}
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            pattern="\s*[0-9]{4}\s*[0-9]{4}\s*"
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="1234 5678"
            aria-invalid={fehler ? true : undefined}
            aria-describedby={fehler ? 'geraet-code-fehler' : undefined}
            className="min-h-11 w-full rounded-lg border border-ak-rand bg-ak-flaeche px-3 py-2 text-base tracking-widest text-ak-text"
          />
        </label>
        <button
          type="submit"
          disabled={laeuft}
          className="min-h-11 cursor-pointer rounded-lg bg-ak-flaeche-2 px-4 py-2 text-sm font-medium text-ak-text transition hover:bg-ak-flaeche-3 disabled:cursor-default disabled:opacity-45"
        >
          {t(laeuft ? 'news.sending' : 'news.codeSubmit')}
        </button>
      </form>
      {fehler && (
        <p id="geraet-code-fehler" role="alert" className="mt-2 text-sm text-ak-warnung-text">
          {fehler}
        </p>
      )}
      <button type="button" onClick={zurueck} className="mt-1 min-h-11 cursor-pointer text-[13px] text-ak-link underline underline-offset-2">
        {t('news.codeNeu')}
      </button>
    </>
  )
}
