import { alarmZeit, FASSUNG, SERIE_BEGINN, typDerNachricht } from './ereignisse-buendeln.ts'

/**
 * Der Kanal, über den die Statusanzeige sofort erfährt, dass sich etwas
 * geändert hat.
 *
 * Daniel am 30.08.2026: „status app muss automatisch mitbekommen wenn es sich
 * ändert. bau ein eventing system ein, sodass es sofort benachrichtigt wird
 * (websocket oder sonstiges)."
 *
 * Vorher fragte die Anzeige nach: alle fünf Sekunden, solange ein Lauf lief,
 * sonst einmal je Minute — die Prüfliste sogar nur einmal je Minute. Wer
 * meldet und gleich danach hinsieht, sieht deshalb den Stand von vorhin.
 *
 * **Warum ein Durable Object und nicht der Worker selbst.** Ein Worker lebt je
 * Anfrage; er kann keine Verbindung halten, die eine zweite Anfrage
 * benachrichtigt. Ein Durable Object ist genau das: eine Stelle, die es einmal
 * gibt und die weiß, wer gerade zuhört. Auf Cloudflare ist es der einzige Weg
 * zu echtem Push.
 *
 * **Hibernation.** Die Sockets werden über `acceptWebSocket` angenommen, nicht
 * über `accept()`. Damit darf Cloudflare das Objekt aus dem Speicher nehmen,
 * während niemand etwas sendet — die Verbindungen bleiben trotzdem offen. Eine
 * Anzeige, die den ganzen Tag auf dem zweiten Bildschirm steht, kostet so
 * nichts außer den Ereignissen selbst.
 */
export class Ereignisse implements DurableObject {
  constructor(private readonly state: DurableObjectState) {}

  /** Nachricht an alle offenen Verbindungen; zählt die erreichten. Eine tote Verbindung hält den Rest nicht auf. */
  private verteilen(nachricht: string): number {
    let erreicht = 0
    for (const socket of this.state.getWebSockets()) {
      try {
        socket.send(nachricht)
        erreicht++
      } catch {
        /* Tot; `webSocketClose` räumt sie ab. */
      }
    }
    return erreicht
  }

  /**
   * Ein Ereignis `pruefung` vormerken und den Alarm setzen; der Beginn der Serie bleibt im Speicher. Jeder neue
   * Zeitpunkt des Abrufs wird angekündigt (`{typ:'pruefung-wartet', ab}`), damit die Anzeige herunterzählen kann.
   */
  private async buendeln(jetzt: number): Promise<void> {
    const erster = (await this.state.storage.get<number>(SERIE_BEGINN)) ?? jetzt
    await this.state.storage.put(SERIE_BEGINN, erster)
    const vorige = (await this.state.storage.get<number>(FASSUNG)) ?? 0
    const ab = alarmZeit(jetzt, erster, vorige)
    const bisher = await this.state.storage.getAlarm()
    await this.state.storage.setAlarm(ab)
    if (ab !== bisher) this.verteilen(JSON.stringify({ typ: 'pruefung-wartet', ab }))
  }

  /** Die erste Nachricht einer neuen Verbindung: aktuelle Fassung und, falls Meldungen warten, der Zeitpunkt des Abrufs. */
  async begruessung(): Promise<string> {
    const v = await this.state.storage.get<number>(FASSUNG)
    const wartet = (await this.state.storage.get<number>(SERIE_BEGINN)) !== undefined
    const ab = wartet ? ((await this.state.storage.getAlarm()) ?? undefined) : undefined
    return JSON.stringify({ typ: 'verbunden', v, ab })
  }

  /**
   * Der Alarm einer Serie: genau ein Ereignis `{typ:'pruefung', v}` an alle. `v` ist die neue Fassung (ms, immer
   * größer als die vorige) und wird vor dem Versand gespeichert — wer sofort mit `&v=` nachfragt, findet sie gültig.
   */
  async alarm(): Promise<void> {
    const vorige = (await this.state.storage.get<number>(FASSUNG)) ?? 0
    const v = Math.max(Date.now(), vorige + 1)
    await this.state.storage.put(FASSUNG, v)
    await this.state.storage.delete(SERIE_BEGINN)
    this.verteilen(JSON.stringify({ typ: 'pruefung', v }))
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    /*
      Der Broadcast kommt vom Worker, nicht von außen: Er erreicht dieses
      Objekt nur über den Stub, den allein der Worker hat. Ein Client kann
      diesen Pfad nicht ansprechen — er landet am öffentlichen Endpunkt, und
      der leitet nur den Upgrade-Wunsch hierher.
    */
    if (url.pathname === '/senden') {
      const nachricht = await request.text()
      /* Meldungen kommen in Serien: gebündelt, nicht einzeln (Kopf von `ereignisse-buendeln.ts`). */
      if (typDerNachricht(nachricht) === 'pruefung') {
        await this.buendeln(Date.now())
        return new Response('gebuendelt')
      }
      return new Response(String(this.verteilen(nachricht)))
    }

    /* Die aktuelle Fassung des Prüfstands (ms), leer vor dem ersten Alarm: `fassungGueltig` im Worker fragt hier. */
    if (url.pathname === '/fassung') {
      return new Response(String((await this.state.storage.get<number>(FASSUNG)) ?? ''))
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('WebSocket erwartet', { status: 426 })
    }

    const paar = new WebSocketPair()
    const [zumClient, hier] = Object.values(paar)
    this.state.acceptWebSocket(hier!)
    /*
      Ein erstes Lebenszeichen, damit die Anzeige weiß, dass der Kanal steht —
      und nicht erst beim ersten Ereignis, das Stunden später kommen kann.
    */
    try {
      hier!.send(await this.begruessung())
    } catch {
      /* Sendet sie nicht, merkt es der Client am ausbleibenden Ereignis. */
    }
    return new Response(null, { status: 101, webSocket: zumClient })
  }

  /**
   * Antwortet auf `ping`.
   *
   * Cloudflare schließt eine Verbindung, über die lange nichts läuft. Der
   * Client schickt deshalb regelmäßig ein Lebenszeichen; ohne diese Antwort
   * wüsste er nicht, ob die Leitung noch steht oder nur nichts passiert.
   */
  webSocketMessage(socket: WebSocket, nachricht: string | ArrayBuffer): void {
    if (typeof nachricht === 'string' && nachricht === 'ping') {
      try {
        socket.send('pong')
      } catch {
        /* Dann ist sie zu, und `webSocketClose` räumt gleich auf. */
      }
    }
  }

  webSocketClose(socket: WebSocket, code: number, grund: string): void {
    try {
      socket.close(code === 1006 ? 1000 : code, grund)
    } catch {
      /* Schon zu. */
    }
  }

  webSocketError(): void {
    /* Nichts zu tun — Cloudflare räumt die Verbindung selbst ab. */
  }
}

/**
 * Ein Ereignis an alle offenen Anzeigen schicken.
 *
 * Immer über `ctx.waitUntil` aufrufen: Die Meldung, die das Ereignis auslöst,
 * soll nicht darauf warten. Schlägt der Versand fehl, ist das kein Grund, eine
 * angekommene Meldung als Fehler zu quittieren — die Anzeige fragt ohnehin
 * weiter nach, nur langsamer.
 */
export async function ereignisSenden(
  env: { EREIGNISSE?: DurableObjectNamespace },
  typ: string,
  daten: Record<string, unknown> = {},
): Promise<void> {
  if (!env.EREIGNISSE) return
  /*
    Ein einziges Objekt für alle Zuhörer. `idFromName` mit festem Namen ist der
    Weg dahin; ohne den läge je Aufruf ein anderes Objekt vor, und niemand
    bekäme etwas zu hören.
  */
  const stub = env.EREIGNISSE.get(env.EREIGNISSE.idFromName('status'))
  await stub.fetch('https://ereignisse/senden', {
    method: 'POST',
    body: JSON.stringify({ typ, ...daten, zeit: new Date().toISOString() }),
  })
}
