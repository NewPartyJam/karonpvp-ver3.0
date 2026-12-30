import { useEffect, useState } from 'react'

import { setNations, type Nation } from '@/data/nations'
import { setPlayerRecords, type PlayerRecord } from '@/data/rankings'

/**
 * サイトの管理画面で編集された選手データを取得して反映する。
 * 反映されたら値が増えるので、呼び出し側は key にして画面を作り直す。
 */
export function useLivePlayers(): number {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let alive = true
    Promise.all([
      fetch('/api/players')
        .then((r) => (r.ok ? (r.json() as Promise<{ records: PlayerRecord[] }>) : null))
        .catch(() => null),
      fetch('/api/nations')
        .then((r) => (r.ok ? (r.json() as Promise<{ nations: Nation[] }>) : null))
        .catch(() => null),
    ]).then(([players, nations]) => {
      if (!alive) return
      const hasPlayers = !!players && players.records.length > 0
      const hasNations = !!nations && nations.nations.length > 0
      if (hasPlayers) setPlayerRecords(players.records)
      if (hasNations) setNations(nations.nations)
      if (hasPlayers || hasNations) setVersion((v) => v + 1)
    })
    return () => {
      alive = false
    }
  }, [])
  return version
}
