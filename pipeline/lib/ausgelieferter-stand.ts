import { ladeBasis } from '../../tools/pr-basis.mjs'

/**
 * Der Commit, dessen `public/data` vor diesem Bau ausgeliefert war. Überall, wo eine Bestandsprüfung den frischen, noch nicht committeten Bau liest
 * (Bestandsbau, Probebau der Sammler, lokal), ist das `HEAD`: Erzeugnisse kommen erst nach grüner Prüfung dorthin. Im PR-Ereignis ist `HEAD` der
 * Merge-Commit; bringt der PR selbst Erzeugnisse mit (eine Zug-Fahrt nach einem Konflikt), stünde dort schon der neue Stand und ein Verlust fiele nie auf.
 * Dort gilt die PR-Basis, der erste Elternteil. Die Gegenprobe von `tools/pr-bestand-vergleich.mjs` läuft im selben Ereignis auf der Basis selbst
 * (`HEAD` ist dann nicht der geprüfte Commit) und vergleicht wieder mit `HEAD`. Wirft, wenn Git die Basis nicht kennt.
 */
export function ausgelieferterCommit(git: (...args: string[]) => string, env: NodeJS.ProcessEnv): string {
  const pruefling = env.GITHUB_EVENT_NAME === 'pull_request' && git('rev-parse', 'HEAD').trim() === env.GITHUB_SHA
  return pruefling ? ladeBasis(git) : 'HEAD'
}
