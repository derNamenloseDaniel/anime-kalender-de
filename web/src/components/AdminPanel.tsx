import { useState } from 'react'
import { adminAnfrage } from '../lib/admin-aufruf.ts'
import { Button, SectionTitle } from './ui.tsx'

const WORKER_URL = import.meta.env.VITE_NEWSLETTER_API ?? ''

interface Action {
  label: string
  path: string
  hint: string
  danger?: boolean
}

const ACTIONS: Action[] = [
  {
    label: 'Tagesdigest jetzt senden',
    path: '/debug/digest?frequency=daily',
    hint: 'Geht an alle mit täglichem Rhythmus. Umgeht die Tagessperre.',
    danger: true,
  },
  {
    label: 'Wochendigest jetzt senden',
    path: '/debug/digest?frequency=weekly',
    hint: 'Geht an alle mit wöchentlichem Rhythmus.',
    danger: true,
  },
  {
    label: 'Seiten prüfen',
    path: '/debug/monitor',
    hint: 'Prüft alle Seiten. Mail nur, wenn etwas gestört ist.',
  },
  {
    label: 'Störungsmail erzwingen',
    path: '/debug/monitor?mail=alert',
    hint: 'Schickt die Störungsmail, auch wenn alles läuft.',
    danger: true,
  },
  {
    label: 'Wochenübersicht erzwingen',
    path: '/debug/monitor?mail=weekly',
    hint: 'Schickt die Wochenübersicht sofort.',
    danger: true,
  },
  { label: 'Status abrufen', path: '/status', hint: 'Letzter Stand aller Seiten, ohne Mail.' },
  { label: 'Erreichbarkeit (48 h)', path: '/verlauf', hint: 'Antwortzeiten von anime-kalender.de je Stunde (alle 5 Minuten gemessen) und Alarme.' },
]

export function AdminPanel({ token }: { token: string }) {
  const [busy, setBusy] = useState<string>()
  const [output, setOutput] = useState<string>()

  const run = async (action: Action) => {
    if (action.danger && !window.confirm(`${action.label}?\n\n${action.hint}`)) return
    setBusy(action.path)
    setOutput(undefined)
    try {
      const res = await fetch(...adminAnfrage(WORKER_URL, action.path, token))
      setOutput(JSON.stringify(await res.json(), null, 2))
    } catch (err) {
      setOutput(`Fehlgeschlagen: ${(err as Error).message}`)
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <div className="rounded-xl border border-ak-warnung/40 bg-ak-warnung-grund p-5">
      <SectionTitle>Nur für den Betreiber</SectionTitle>
      <p className="mb-3 text-xs text-ak-leise">
        Sichtbar, weil die Adresse einen gültigen Schlüssel enthält. Der Schlüssel gilt für diese
        Browsersitzung und ist danach wieder weg. Nicht weitergeben — wer ihn hat, kann Mails an
        alle Abonnenten auslösen.
      </p>

      <div className="flex flex-wrap gap-2">
        {ACTIONS.map((action) => (
          <Button key={action.path} size="sm" title={action.hint} onClick={() => run(action)}>
            {busy === action.path ? '…' : action.label}
          </Button>
        ))}
      </div>

      {output && (
        <pre className="mt-3 max-h-72 overflow-auto rounded-lg bg-ak-flaeche p-3 text-[11px] leading-relaxed text-ak-text">
          {output}
        </pre>
      )}
    </div>
  )
}
