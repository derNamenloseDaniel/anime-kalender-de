// Führt einen Befehl aus und misst Wanduhr, CPU-Zeit (cgroup) und Spitzen-RAM der Browserprozesse (PSS, alle 100 ms).
import { spawn, execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, readlinkSync, writeFileSync, mkdirSync } from 'node:fs'

const BROWSER = /chrome|chromium|headless_shell|blood-browser/

function lies(pfad) {
  try {
    return readFileSync(pfad, 'utf8')
  } catch {
    return ''
  }
}

/** Summe der anteiligen Speicherseiten (PSS) aller laufenden Browserprozesse in MB. */
function browserPss() {
  let kb = 0
  for (const pid of readdirSync('/proc')) {
    if (!/^[0-9]+$/.test(pid)) continue
    let exe = ''
    try {
      exe = readlinkSync(`/proc/${pid}/exe`)
    } catch {
      continue
    }
    if (!BROWSER.test(exe)) continue
    kb += Number(lies(`/proc/${pid}/smaps_rollup`).match(/^Pss:\s+([0-9]+)/m)?.[1] ?? 0)
  }
  return kb / 1024
}

let nummer = 0

export function messe(befehl, args, { env = {}, frist = 240_000 } = {}) {
  const gruppe = `/sys/fs/cgroup/messung-${process.pid}-${nummer++}`
  execFileSync('sudo', ['mkdir', gruppe])
  return new Promise((fertig) => {
    const start = performance.now()
    // Die Shell tritt der cgroup bei, bevor sie sich durch den Befehl ersetzt: alle Kinder zählen mit.
    const kind = spawn('bash', ['-c', `echo $$ | sudo tee ${gruppe}/cgroup.procs >/dev/null; exec "$@"`, 'x', befehl, ...args], {
      env: { ...process.env, ...env },
      detached: true,
    })
    let aus = ''
    let pss = 0
    kind.stdout.on('data', (d) => (aus += d))
    kind.stderr.on('data', (d) => (aus += d))
    const takt = setInterval(() => (pss = Math.max(pss, browserPss())), 100)
    let abgelaufen = false
    const ende = setTimeout(() => {
      abgelaufen = true
      process.kill(-kind.pid, 'SIGKILL')
    }, frist)
    kind.on('close', (code) => {
      clearInterval(takt)
      clearTimeout(ende)
      const sekunden = (performance.now() - start) / 1000
      const cpu = Number(lies(`${gruppe}/cpu.stat`).match(/usage_usec ([0-9]+)/)?.[1] ?? 0) / 1e6
      fertig({ code: abgelaufen ? 'Frist' : code, sekunden, cpu, pss, aus })
    })
  })
}

export const median = (werte) => [...werte].sort((a, b) => a - b)[werte.length >> 1]

export function ablegen(name, inhalt) {
  mkdirSync('ergebnis', { recursive: true })
  writeFileSync(`ergebnis/${name}`, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt, null, 1))
}
