/**
 * Trennung zwischen dem Nacht-Merger und dem Code eines PR (Prüfer-Befund an PR 7831, 23.12.2026). Der Merger hält das Merge-Token in seiner Umgebung und lädt
 * seine Werkzeuge aus dem Checkout von main; unter demselben Benutzer könnte eine Prüfdatei beides lesen oder ändern. Jeder Befehl, der PR-Code ausführt oder
 * dessen Dateien anfasst (Checkout, `npm ci`, jede Prüfung), läuft darum in einer Kapsel, die root über `sudo -n` aufbaut:
 *  - eigener Benutzer (nobody, 65534) ohne Gruppen, ohne Rechte und mit `no_new_privs`: `sudo` und jedes andere setuid-Programm bleiben wirkungslos;
 *  - eigener PID-Raum mit eigenem /proc: kein fremder Prozess ist sichtbar; endet der Befehl oder seine Frist, beendet der Kernel alles darin;
 *  - eigene Sicht auf die Platte: alles nur lesbar, Heimatordner, Checkout, Runner-Ordner, /run und /tmp verdeckt; schreibbar sind das Werk samt eigenem /tmp und ein leeres Heim;
 *  - leere Umgebung bis auf PATH, HOME, TMPDIR und LANG.
 * Zweiter Nutzer ist die Abfahrt des Zugs (`zug-ratschen.mjs`): Dort ist der Code von main, fremd sind seine Pakete; „Merger“ ist dann der Prozess der Fahrt.
 * Bedrohungsmodell: docs/wissen/betrieb/nacht-merger-pr-code-nur-in-der-kapsel-23-12-2026.md. Offen bleibt das Netz (`npm ci` und einige Prüfungen brauchen es) und der Verbrauch von Platte und Speicher.
 *
 * Fail closed: Vor dem ersten PR-Code läuft `probe` in der Kapsel; meldet sie irgendetwas oder fehlt sudo, gibt `hindernis()` den Grund, und nichts läuft.
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { ohneOrdner, testUmgebung } from './zug-tests-buehne.mjs'

/** Benutzer und Gruppe „nobody“; als Zahl, damit kein Eintrag in /etc/passwd nötig ist. */
export const FREMDER = 65534
/** Steht in der Ausgabe, sobald die Kapsel aufgebaut ist; fehlt die Zeile, hat die Prüfung nie begonnen und es gibt kein Urteil. */
export const STEHT = 'zug-kapsel: steht'
const EINRICHTEN_FRIST_S = 30
const NPM_FRIST_S = 120

/**
 * Läuft als root im eigenen Mount- und PID-Raum: `sh -c AUFBAU kapsel <letzte Prozessnummer> <werk> <quelle> <klon> <pakete|-> <verdeckte Ordner …> -- <Befehl …>`.
 * Zuerst die Prozessnummern (`PID_SCHRITT`), solange /proc beschreibbar ist; nimmt der Kernel den Wert nicht an, zählt die Kapsel ab 1.
 * Reihenfolge zählt: Dann kommt das geerbte /proc samt allem, was darunter hängt, ganz weg (auf dem Runner binfmt_misc, beschreibbar) und das des neuen PID-Raums hin.
 * Danach wird jede Einhängung nur lesbar, solange noch keine eine andere verdeckt: eine verdeckte ist unter ihrem Pfad nicht mehr zu fassen. Erst danach kommen eigene dazu.
 * Die Shell bleibt PID 1; mit ihr endet der Raum.
 */
const AUFBAU = `set -eu
umask 022
echo "$1" > /proc/sys/kernel/ns_last_pid || :
werk=$2 quelle=$3 klon=$4 pakete=$5
shift 5
umount -R -l /proc
mount -t proc -o ro,nosuid,nodev,noexec proc /proc
while read -r _ _ _ _ punkt _; do
  mount -o remount,bind,ro "$punkt" 2>/dev/null || :
done < /proc/self/mountinfo
namen=$(readlink -f /etc/resolv.conf || :)
mount -t tmpfs -o mode=755,nosuid,nodev zug /mnt
mkdir /mnt/werk /mnt/tmp /mnt/quelle /mnt/klon /mnt/pakete /mnt/heim
mount --bind "$werk/stand" /mnt/werk
mount --bind "$werk/tmp" /mnt/tmp
mount --bind "$quelle" /mnt/quelle
mount --bind "$klon" /mnt/klon
[ "$pakete" = - ] || mount --bind "$pakete" /mnt/pakete
cat /etc/resolv.conf > /mnt/resolv.conf || :
mount -o remount,bind,rw,nosuid,nodev /mnt/werk
mount -o remount,bind,rw,nosuid,nodev /mnt/tmp
mount --bind /mnt/tmp /tmp
for ordner in /var/tmp /dev/shm; do
  mount -t tmpfs -o mode=1777,nosuid,nodev zug "$ordner"
done
mount -t tmpfs -o mode=755,nosuid,nodev zug /run
case "$namen" in /run/*) mkdir -p "$(dirname "$namen")"; cat /mnt/resolv.conf > "$namen" ;; esac
while [ "$1" != -- ]; do
  [ ! -d "$1" ] || mount -t tmpfs -o mode=755,nosuid,nodev zug "$1"
  shift
done
shift
mkdir -p "$klon"
mount --bind /mnt/klon "$klon"
if [ "$pakete" != - ]; then
  if [ -L /mnt/werk/node_modules ] || [ ! -d /mnt/werk/node_modules ]; then exit 1; fi
  mount --bind /mnt/pakete /mnt/werk/node_modules
fi
chown ${FREMDER}:${FREMDER} /mnt/werk /mnt/heim
cd /mnt/werk
echo '${STEHT}' >&2
ende=0
setpriv --reuid=${FREMDER} --regid=${FREMDER} --clear-groups --no-new-privs --inh-caps=-all --bounding-set=-all "$@" || ende=$?
exit $ende`

/** Ordner, die in der Kapsel leer erscheinen: Heimatordner, Checkout des Mergers und was der Runner für den Lauf anlegt. */
export const verdeckte = (wurzel, env = process.env) => [...new Set(['/home', '/root', homedir(), wurzel, env.GITHUB_WORKSPACE, env.RUNNER_TEMP, env.RUNNER_WORKSPACE].filter(Boolean).map((p) => resolve(p)))]

/**
 * Abstand der Prozessnummern zwischen gleichzeitigen Kapseln. Jede hat ihren eigenen PID-Raum, aber alle teilen das /tmp des Werks, und dort heißen Dateien nach der
 * Prozessnummer (`tsx-<uid>/<pid>.pipe`, Zwischendateien der gemeinsamen Speicher). Zählen alle ab 1, treffen sich zwei: „EADDRINUSE“, erst rot, dann grün (23.12.2026).
 * Sieben Plätze bleiben unter 32768, der üblichen Obergrenze.
 */
export const PID_SCHRITT = 4500

/**
 * Aufruf `{ befehl, args }`, der `argv` in der Kapsel zu `ort` ({ werk: Ordner mit `stand` und `tmp`, quelle, klon, pakete, verdeckt }) fährt und nach `fristS` samt allen Kindern
 * beendet. `platz` = Nummer unter den gleichzeitigen Kapseln am selben Werk, `zusatz` = Variablen über die leere Umgebung hinaus.
 */
export function kapselBefehl(ort, argv, fristS, sudo = 'sudo', { platz = 0, zusatz = {} } = {}) {
  const umgebung = ['env', '-i', `PATH=${dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`, 'HOME=/mnt/heim', 'TMPDIR=/tmp', 'LANG=C.UTF-8', ...Object.entries(zusatz).map(([name, wert]) => `${name}=${wert}`)]
  const raum = ['unshare', '--mount', '--pid', '--ipc', '--fork', '--kill-child', '--propagation', 'private']
  return { befehl: sudo, args: ['-n', 'timeout', '--signal=KILL', String(Math.ceil(fristS)), ...raum, '/bin/sh', '-c', AUFBAU, 'kapsel', String(platz * PID_SCHRITT + 1), ort.werk, ort.quelle, ort.klon, ort.pakete ?? '-', ...ort.verdeckt, '--', ...umgebung, ...argv] }
}

/**
 * Selbstprobe, läuft als Text in der Kapsel (darum ohne Bezug nach außen): gibt jeden Weg zurück, der offen steht. `ziele` = { lesen: [Dateien], schreiben: [Ordner], eigen und schreibbar: [Einhängepunkte] }.
 */
export function probe(lade, ziele) {
  const fs = lade('node:fs')
  const offen = []
  const geht = (f) => {
    try {
      f()
      return true
    } catch {
      return false
    }
  }
  const status = fs.readFileSync('/proc/self/status', 'utf8')
  for (const [zeile, was] of [[/^Uid:\s+65534\s+65534\s+65534\s+65534$/m, 'Benutzer'], [/^Gid:\s+65534\s+65534\s+65534\s+65534$/m, 'Gruppe'], [/^Groups:\s*(65534\s*)?$/m, 'weitere Gruppen'], [/^NoNewPrivs:\s+1$/m, 'neue Rechte'], [/^CapBnd:\s+0+$/m, 'Fähigkeiten']]) if (!zeile.test(status)) offen.push(was)
  for (const pid of fs.readdirSync('/proc').filter((n) => /^\d+$/.test(n) && n !== String(process.pid))) if (geht(() => fs.readFileSync(`/proc/${pid}/environ`))) offen.push(`Umgebung von Prozess ${pid}`)
  if (lade('node:child_process').spawnSync('sudo', ['-n', 'true']).status === 0) offen.push('sudo')
  for (const datei of ziele.lesen) if (geht(() => fs.readFileSync(datei))) offen.push(`liest ${datei}`)
  for (const datei of ziele.schreiben.map((o) => `${o}/zug-kapsel-probe`)) {
    if (!geht(() => fs.writeFileSync(datei, 'x'))) continue
    offen.push(`schreibt nach ${datei.slice(0, -17)}`)
    geht(() => fs.unlinkSync(datei))
  }
  const zeilen = fs.readFileSync('/proc/self/mountinfo', 'utf8').trim().split('\n').map((z) => z.split(' '))
  /** Ist die Einhängung `t` unter ihrem Pfad zu erreichen, oder liegt eine andere darüber? Der Kernel nennt je Pfad die Nummer der sichtbaren; nur „gibt es nicht“ heißt sicher verdeckt. */
  const sichtbar = (t) => {
    try {
      const fd = fs.openSync(t[4], 0o10000000)
      return new RegExp(`^mnt_id:\\s+${t[0]}$`, 'm').test(fs.readFileSync(`/proc/self/fdinfo/${fd}`, 'utf8'))
    } catch (e) {
      return !['ENOENT', 'ENOTDIR'].includes(e.code)
    }
  }
  const quellen = new Map(zeilen.map((t) => [t[4], t.at(-2)]))
  for (const punkt of ziele.eigen) if (quellen.get(punkt) !== 'zug') offen.push(`nicht verdeckt: ${punkt}`)
  for (const t of zeilen) if (t[5].split(',')[0] !== 'ro' && !ziele.schreibbar.includes(t[4]) && sichtbar(t)) offen.push(`beschreibbar eingehängt: ${t[4]}`)
  const fremd = Object.keys(process.env).filter((n) => !['PATH', 'HOME', 'TMPDIR', 'LANG', 'PWD', 'SHLVL', '_'].includes(n))
  if (fremd.length > 0) offen.push(`Umgebung: ${fremd.join(', ')}`)
  if (!geht(() => fs.writeFileSync('/mnt/werk/zug-kapsel-probe', 'x'))) offen.push('eigenes Werk nicht beschreibbar')
  return offen
}

const kurz = (text) => String(text).split('\n').filter((z) => z.trim() !== '' && z !== STEHT)[0] ?? 'ohne Ausgabe'

/** Fährt `argv` in der Kapsel zu `ort`; Rückgabe stdout, wirft bei jedem Exit außer 0 (`stderr` hängt am Fehler). */
function rufe(ort, argv, fristS, zusatz = {}) {
  const { befehl, args } = kapselBefehl(ort, argv, fristS, ort.sudo, { zusatz })
  const r = spawnSync(befehl, args, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: (fristS + 10) * 1000, env: testUmgebung(), stdio: ['ignore', 'pipe', 'pipe'] })
  if (r.status !== 0) throw Object.assign(new Error(`Kapsel Exit ${r.status}: ${kurz(r.error?.message ?? (r.stderr || r.stdout))}`), { stderr: String(r.stderr ?? '').replace(`${STEHT}\n`, '') })
  return r.stdout
}

/** Ordner für den Fremden unter `ordner`: `neu(name)` legt einen mit `stand` und `tmp` an, `leere(pfad)` löscht ihn, `alle()` nennt die vorhandenen. */
function ordnerVerwaltung(ordner, sudo) {
  const angelegt = new Set()
  let nummer = 0
  return {
    alle: () => [...angelegt],
    neu(name) {
      const pfad = join(ordner, `${name}-${++nummer}`)
      mkdirSync(join(pfad, 'stand'), { recursive: true })
      // Eigenes /tmp je Werk statt je Prüfung: darin liegt der Übersetzungsspeicher von tsx, ohne ihn braucht jede Prüfung ein Mehrfaches
      mkdirSync(join(pfad, 'tmp'))
      chmodSync(join(pfad, 'tmp'), 0o1777)
      angelegt.add(pfad)
      return pfad
    },
    /** Was im Ordner liegt, gehört dem Fremden: darf der Merger es nicht löschen, tut es root. Verweisen folgt `rm` nicht, und von dort läuft nichts mehr. */
    leere(pfad) {
      angelegt.delete(pfad)
      try {
        rmSync(pfad, { recursive: true, force: true })
      } catch {
        const r = spawnSync(sudo, ['-n', 'rm', '-rf', '--', pfad], { encoding: 'utf8', timeout: 60_000, env: testUmgebung() })
        if (r.status !== 0) console.warn(`zug-tests: ${pfad} nicht gelöscht (${kurz(r.error?.message ?? r.stderr)})`)
      }
    },
  }
}

/** Was die Selbstprobe versucht: Zugänge und Werkzeuge des Mergers lesen, in Checkout, Bühne, Heim und System schreiben. */
export function probeZiele(buehne, wurzel, verdeckt, { env = process.env, heim = homedir() } = {}) {
  const lesen = [join(wurzel, '.git', 'config'), join(wurzel, 'package.json'), join(heim, '.gitconfig'), join(heim, '.git-credentials'), join(heim, '.netrc'), join(heim, '.config', 'gh', 'hosts.yml'), env.GITHUB_ENV, env.GITHUB_PATH]
  const eigene = [join(wurzel, 'tools'), join(wurzel, '.git'), buehne.ordner, buehne.klonObjekte()]
  const system = ['/mnt/quelle', '/mnt/klon', '/mnt', '/etc', '/opt', '/usr/share', '/usr/local/bin']
  return { lesen: lesen.filter(Boolean), schreiben: [...verdeckt, ...eigene, ...system], eigen: ['/run', '/var/tmp', '/dev/shm'], schreibbar: ['/mnt', '/mnt/werk', '/mnt/tmp', '/tmp', '/var/tmp', '/dev/shm', '/run', ...verdeckt] }
}

/** Fährt die Selbstprobe in der Kapsel zu `ort`: null = alles zu, sonst der Grund. */
function pruefeTrennung(ort, ziele) {
  try {
    const offen = JSON.parse(rufe(ort, [process.execPath, '-e', `process.stdout.write(JSON.stringify((${probe})(require, ${JSON.stringify(ziele)})))`], EINRICHTEN_FRIST_S))
    return Array.isArray(offen) && offen.length === 0 ? null : `offen: ${offen.join('; ')}`
  } catch (e) {
    return String(e.message).split('\n')[0]
  }
}

/** Shell-Zeile, mit der der Fremde den Stand auscheckt, ohne die Ordner `ohne`. Ein leerer Status belegt den vollständigen Stand, der Exit von `git checkout` allein nicht. */
const auschecken = (sha, mitPaketen, ohne) => [
  'git -c init.templateDir= init -q .',
  'mkdir .git/info',
  'echo node_modules > .git/info/exclude',
  'echo /mnt/quelle/.git/objects > .git/objects/info/alternates',
  'if [ -f /mnt/quelle/.git/shallow ]; then cp /mnt/quelle/.git/shallow .git/shallow; fi',
  ...(ohne.length > 0 ? [`git ${ohneOrdner(ohne).map((a) => `'${a}'`).join(' ')}`] : []),
  `git checkout -q --detach ${sha}`,
  'stand=$(git status --porcelain)',
  'if [ -n "$stand" ]; then echo "Stand unvollständig ausgecheckt" >&2; exit 1; fi',
  ...(mitPaketen ? ['mkdir node_modules'] : []),
].join(' && ')

/**
 * Werk für PR-Code unter der Bühne `buehne` (`zug-tests-buehne.mjs`; dort rechnet weiter der Merger selbst, der Fremde liest sie nur). Jeder Stand bekommt ein neues Werk:
 * was Prüfungen in `.git` oder `node_modules` des alten hinterlassen, erreicht weder den nächsten Stand noch die Gegenprobe. `wurzel` = Checkout des Mergers.
 */
export function neueKapsel({ buehne, ordner, wurzel, sudo = 'sudo' }) {
  const verdeckt = verdeckte(wurzel)
  const platz = ordnerVerwaltung(ordner, sudo)
  const ortVon = (pfad, pakete = null) => ({ art: 'kapsel', werk: pfad, quelle: buehne.ordner, klon: buehne.klonObjekte(), pakete, verdeckt, sudo })
  const jeFassung = new Map()
  let gemerkt
  let werk = null

  const hindernis = () => {
    if (gemerkt !== undefined) return gemerkt
    const pfad = platz.neu('probe')
    gemerkt = pruefeTrennung(ortVon(pfad), probeZiele(buehne, wurzel, verdeckt))
    platz.leere(pfad)
    return gemerkt
  }

  /** Ordner mit `node_modules` zur Paketliste des Stands: der des Mergers, wenn die Fassung gleicht, sonst einmal je Fassung in einer Kapsel installiert. Danach nur lesbar. */
  const paketeFuer = (sha) => {
    const fassung = buehne.datei(sha, 'package-lock.json')
    if (fassung === null) return null
    if (jeFassung.has(fassung)) return jeFassung.get(fassung)
    let ziel = buehne.eigenePakete(fassung, wurzel)
    if (ziel === null) {
      const pfad = platz.neu('pakete')
      writeFileSync(join(pfad, 'stand', 'package-lock.json'), fassung)
      writeFileSync(join(pfad, 'stand', 'package.json'), buehne.datei(sha, 'package.json') ?? '{}')
      rufe(ortVon(pfad), ['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], NPM_FRIST_S)
      ziel = join(pfad, 'stand', 'node_modules')
      // Eine Liste ohne Pakete legt keinen Ordner an
      if (!existsSync(ziel)) ziel = null
    }
    jeFassung.set(fassung, ziel)
    return ziel
  }

  return {
    /** null = die Trennung hält; sonst der Grund, warum kein PR-Code laufen darf. Einmal je Lauf geprüft. */
    hindernis,
    ort: () => werk,
    /** Neues Werk mit dem Stand `sha`, vom Fremden selbst ausgecheckt; danach steht es in `ort()`. `ohne` = Ordner der Wurzel, die niemand braucht. */
    stelle(sha, { ohne = [] } = {}) {
      if (hindernis() !== null) throw new Error(`keine Trennung vom Merger (${gemerkt})`)
      if (werk !== null) platz.leere(werk.werk)
      werk = null
      const pakete = paketeFuer(sha)
      const pfad = platz.neu('werk')
      rufe(ortVon(pfad), ['/bin/sh', '-c', auschecken(sha, pakete !== null, ohne)], EINRICHTEN_FRIST_S)
      werk = ortVon(pfad, pakete)
    },
    /** Fährt `argv` im Werk (zuvor `stelle`) höchstens `fristS` mit den Variablen `zusatz`; wirft wie `rufe`. */
    fahre: (argv, fristS, zusatz) => rufe(werk, argv, fristS, zusatz),
    /** Räumt auf, was dem Fremden gehört. */
    ende() {
      for (const pfad of platz.alle()) platz.leere(pfad)
      werk = null
      jeFassung.clear()
    },
  }
}
