import { getRankings, norm, type Player } from '@/data/rankings'

/** 国家（運営パネルから追加する）。国旗は /api/nations/:id/flag で配信される */
export type Nation = {
  id: string
  name: string
  /** アバターカラー（国旗の周りの色）。例: #e8b43c */
  color: string
  /** Map のリンク */
  link?: string
  /** キャプテン（メンバーの中の1人。運営パネルでのみ設定できる）のMCID */
  captain?: string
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

export type RosterEntry = {
  name: string
  /** 選手として登録されていない人は undefined */
  player?: Player
  captain: boolean
  /** メンバーの中で一番ptが高い人 */
  ace: boolean
}

export type NationStats = {
  nation: Nation
  /** メンバーのうち、選手として登録されている人（ポイント順） */
  members: Player[]
  /** 登録されていないMCID */
  unknown: string[]
  /** 表示順: キャプテン > エース > メンバー（ポイント順） */
  roster: RosterEntry[]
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
    const captainKey = nation.captain ? norm(nation.captain) : null
    const top = members[0] && members[0].points > 0 ? members[0] : undefined
    const entries: RosterEntry[] = [
      ...members.map((p) => ({ name: p.name, player: p, captain: norm(p.name) === captainKey, ace: p === top })),
      ...unknown.map((m) => ({ name: m, captain: norm(m) === captainKey, ace: false })),
    ]
    // キャプテンを先頭、その次にエース、残りはポイント順（選手未登録の人は最後）
    const rank = (e: RosterEntry) => (e.captain ? 0 : e.ace ? 1 : e.player ? 2 : 3)
    const roster = entries
      .map((e, i) => ({ e, i }))
      .sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i)
      .map(({ e }) => e)
    return {
      nation,
      members,
      unknown,
      roster,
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
