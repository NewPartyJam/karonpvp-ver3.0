import { getRankings, norm, type Player } from '@/data/rankings'

/** 国家（運営パネルから追加する）。国旗は /api/nations/:id/flag で配信される */
export type Nation = {
  id: string
  name: string
  /** アバターカラー（国旗の周りの色）。例: #e8b43c */
  color: string
  /** Map のリンク */
  link?: string
  /** メンバーのMCID */
  members: string[]
  hasFlag: boolean
  flagVersion?: number
}

let NATIONS: readonly Nation[] = []

export function setNations(list: readonly Nation[]): void {
  NATIONS = list
}

export const getNations = () => NATIONS

export const flagUrl = (n: Nation) => `/api/nations/${encodeURIComponent(n.id)}/flag?v=${n.flagVersion ?? 0}`

export type NationStats = {
  nation: Nation
  /** メンバーのうち、選手として登録されている人（ポイント順） */
  members: Player[]
  /** 登録されていないMCID */
  unknown: string[]
  points: number
  invasions: number
}

/** 国家ごとの合計ポイント・合計侵略数。メンバーのポイントの合計が多い順に並べる */
export function rankNations(): NationStats[] {
  const players = getRankings()
  const byName = new Map(players.map((p) => [norm(p.name), p]))
  return NATIONS.map((nation) => {
    const members: Player[] = []
    const unknown: string[] = []
    for (const m of nation.members) {
      const p = byName.get(norm(m))
      if (p) members.push(p)
      else unknown.push(m)
    }
    members.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    return {
      nation,
      members,
      unknown,
      points: members.reduce((sum, p) => sum + p.points, 0),
      invasions: members.reduce((sum, p) => sum + p.ffa.kills, 0),
    }
  }).sort((a, b) => b.points - a.points || b.invasions - a.invasions || a.nation.name.localeCompare(b.nation.name))
}

/** 選手の所属国。どこにも所属していなければ undefined（無所属） */
export function nationOf(player: Pick<Player, 'name'>): Nation | undefined {
  const key = norm(player.name)
  return NATIONS.find((n) => n.members.some((m) => norm(m) === key))
}
