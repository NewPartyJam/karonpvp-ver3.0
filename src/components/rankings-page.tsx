import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  ChevronsDown,
  ChevronsUp,
  Copy,
  Gamepad2,
  Headset,
  House,
  Info,
  Search,
  Server,
  Swords,
  Trophy,
} from 'lucide-react'
import { toast } from 'sonner'

import { AuthNav } from '@/components/auth-nav'
import { InfoContent } from '@/components/info-dialog'
import { RankEmblem, RegionBadge } from '@/components/rank-badges'
import { TierHistory } from '@/components/tier-history'
import { REGION_NAMES } from '@/lib/types'
import { flagUrl, getNations, nationOf, rankNations, type NationStats } from '@/data/nations'
import { useLivePlayers } from '@/lib/live-players'
import { CategoryIcon } from '@/components/icons'
import { PixelAvatar, SkinBust } from '@/components/pixel-avatar'
import {
  MODES,
  SITE,
  ffaTier,
  getMode,
  getRankings,
  isHigh,
  modeEntries,
  rankLevel,
  rankTitle,
  warRanked,
  tierLevel,
  type Category,
  type ModeId,
  type Player,
} from '@/data/rankings'

const PAGE_SIZE = 15

export function RankingsPage({ category }: { category: Category }) {
  // サイトから編集された選手データを取得し、届いたら画面を作り直す
  const version = useLivePlayers()
  return <RankingsPageInner key={version} category={category} />
}

function RankingsPageInner({ category }: { category: Category }) {
  const [query, setQuery] = useState('')
  const [profile, setProfile] = useState<Player | null>(null)
  const [infoOpen, setInfoOpen] = useState(false)
  const [nation, setNation] = useState<NationStats | null>(null)

  return (
    <div className="hg">
      <a className="hg-skip" href="#rankings">
        ランキングへスキップ
      </a>
      <Masthead query={query} onQuery={setQuery} />
      <main id="rankings" className="hg-wrap hg-main">
        <ModeTabs current={category} />
        <section className="hg-board" aria-labelledby="mode-title">
          <BoardTitle category={category} onInfo={() => setInfoOpen(true)} />
          {category === 'overall' && (
            <OverallList query={query} onSelect={setProfile} />
          )}
          {category === 'war' && (
            <WarBoard query={query} onSelect={setProfile} onNation={setNation} />
          )}
          {category !== 'overall' && category !== 'war' && (
            <TierGrid mode={category} query={query} onSelect={setProfile} />
          )}
        </section>
      </main>
      <SiteFooter />
      <Modal open={infoOpen} onClose={() => setInfoOpen(false)} labelledBy="info-title">
        <InfoContent />
      </Modal>
      <Modal open={!!nation} onClose={() => setNation(null)} labelledBy="nation-name">
        {nation && (
          <NationDetail
            stats={nation}
            onSelect={(p) => {
              setNation(null)
              setProfile(p)
            }}
          />
        )}
      </Modal>
      <Modal open={!!profile} onClose={() => setProfile(null)} labelledBy="profile-name">
        {profile && <Profile player={profile} />}
      </Modal>
    </div>
  )
}

/* ───────────────────────── Header ───────────────────────── */

function Masthead({
  query,
  onQuery,
}: {
  query: string
  onQuery: (q: string) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.key === '/' && !/INPUT|TEXTAREA/.test(target.tagName)) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className="hg-wrap hg-masthead">
      <Link to="/" className="hg-brand" aria-label="KaroTiers ホーム">
        <img className="hg-logo" src="/karotiers-logo.svg" alt="KaroTiers" width={156} height={27} />
      </Link>
      <nav className="hg-topnav" aria-label="メインナビゲーション">
        <Link to="/">
          <House /> ホーム
        </Link>
        <Link to="/" aria-current="page">
          <Trophy /> ランキング
        </Link>
        <Link to="/apply">
          <Swords /> ティア申請
        </Link>
        <Link to="/support">
          <Headset /> サポート
        </Link>
        <a href={SITE.discordUrl} target="_blank" rel="noreferrer">
          <Gamepad2 /> Discord
        </a>
        <a href="#server-ip">
          <Server /> サーバーIP
        </a>
      </nav>
      <label className="hg-search">
        <Search />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          aria-label="プレイヤー検索"
          placeholder="プレイヤーを検索…"
          autoComplete="off"
        />
        <kbd aria-hidden="true">/</kbd>
      </label>
      <AuthNav />
    </header>
  )
}

/* ───────────────────────── Tabs ───────────────────────── */

const TAB_LIST: { id: Category; label: string }[] = [
  { id: 'overall', label: 'Overall' },
  { id: 'war', label: 'War' },
  ...MODES.map((m) => ({ id: m.id as Category, label: m.name })),
]

function ModeTabs({ current }: { current: Category }) {
  return (
    <nav className="hg-modes" aria-label="ランキングカテゴリー">
      {TAB_LIST.map((tab) => {
        const active = tab.id === current
        const content = (
          <>
            <span className="hg-mode-item">
              <CategoryIcon category={tab.id} />
            </span>
            <strong className="hg-mode-name">{tab.label}</strong>
          </>
        )
        return tab.id === 'overall' ? (
          <Link
            key={tab.id}
            to="/"
            className="hg-mode"
            data-mode={tab.id}
            aria-current={active ? 'page' : undefined}
          >
            {content}
          </Link>
        ) : (
          <Link
            key={tab.id}
            to="/rankings/$mode"
            params={{ mode: tab.id }}
            className="hg-mode"
            data-mode={tab.id}
            aria-current={active ? 'page' : undefined}
          >
            {content}
          </Link>
        )
      })}
    </nav>
  )
}

/* ───────────────────────── Board title ───────────────────────── */

function categoryTitle(category: Category): string {
  if (category === 'overall') return '総合 Minecraft PvP ランキング'
  if (category === 'war') return 'War ランキング'
  const mode = getMode(category)
  return `${mode?.name ?? category} ティアリスト`
}

function categoryCount(category: Category): string {
  const players = getRankings()
  if (category === 'overall') return `${players.length}人のランク入りプレイヤー`
  if (category === 'war')
    return `プレイヤー${warRanked(players).length}人・国家${getNations().length}か国`
  const n = players.filter((p) => p.tiers[category]).length
  return `${n}人がティア認定済み`
}

function BoardTitle({
  category,
  onInfo,
}: {
  category: Category
  onInfo: () => void
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SITE.serverIp)
      toast.success('サーバーIPをコピーしました', { description: SITE.serverIp })
    } catch {
      toast(SITE.serverIp)
    }
  }
  return (
    <div className="hg-board-title">
      <div className="hg-heading">
        <h1 id="mode-title">{categoryTitle(category)}</h1>
        <p className="hg-count" aria-live="polite">
          {categoryCount(category)}
        </p>
      </div>
      <div className="hg-board-tools">
        <button className="hg-info-button" type="button" onClick={onInfo}>
          <Info /> 情報
        </button>
        <div className="hg-server-box" id="server-ip">
          <span className="hg-server-trophy" aria-hidden="true">
            <Trophy />
          </span>
          <div className="hg-server-copy">
            <span className="hg-server-label">Server IP</span>
            <button
              className="hg-server"
              type="button"
              onClick={copy}
              aria-label="サーバーアドレスをコピー"
            >
              <span>{SITE.serverIp}</span>
              <Copy />
            </button>
          </div>
          <a
            className="hg-discord"
            href={SITE.discordUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Discordに参加"
          >
            <Gamepad2 />
          </a>
        </div>
      </div>
    </div>
  )
}

/* ───────────────────────── Overall ───────────────────────── */

function matches(player: Player, query: string) {
  return player.name.toLowerCase().includes(query.trim().toLowerCase())
}

function OverallList({
  query,
  onSelect,
}: {
  query: string
  onSelect: (p: Player) => void
}) {
  const [limit, setLimit] = useState(PAGE_SIZE)
  const ranked = useMemo(
    () => getRankings().map((player, i) => ({ player, rank: i + 1 })),
    [],
  )
  const filtered = ranked.filter(({ player }) => matches(player, query))
  const visible = query ? filtered : filtered.slice(0, limit)

  if (filtered.length === 0) return <Notice query={query} />

  return (
    <div className="hg-results-enter">
      <div className="hg-column-labels" aria-hidden="true">
        <span>#</span>
        <span>プレイヤー</span>
        <span>ティア</span>
      </div>
      {visible.map(({ player, rank }) => (
        <button
          key={player.name}
          type="button"
          className="hg-rank-row"
          onClick={() => onSelect(player)}
        >
          <Podium rank={rank} name={player.name} />
          <span className="hg-player">
            <span className="hg-player-head">
              <span className="hg-player-name">{player.name}</span>
              <RegionBadge region={player.region} />
            </span>
            <span className="hg-player-note">
              <RankEmblem points={player.points} />
              <span className="hg-title">{rankTitle(player.points)}</span>
            </span>
            <span className="hg-player-meta">
              総合 {player.overall} · {player.points} pt
            </span>
          </span>
          <span className="hg-chips">
            {modeEntries(player).map(({ mode, result: r }) => {
              return (
                <span
                  key={mode.id}
                  className={`hg-chip t${tierLevel(r.tier)}`}
                  title={`${mode.name}: ${r.tier}`}
                >
                  <span className="hg-chip-icon">
                    <CategoryIcon category={mode.id} />
                  </span>
                  <span className="hg-chip-label">{r.tier}</span>
                </span>
              )
            })}
          </span>
        </button>
      ))}
      {!query && limit < filtered.length && (
        <button
          type="button"
          className="hg-more"
          onClick={() => setLimit((l) => l + PAGE_SIZE)}
        >
          さらに表示
        </button>
      )}
    </div>
  )
}

function Podium({ rank, name, flag }: { rank: number; name: string; flag?: React.ReactNode }) {
  const place = rank === 1 ? 'first' : rank === 2 ? 'second' : rank === 3 ? 'third' : ''
  return (
    <span className={`hg-podium ${place}`}>
      <span className="hg-podium-ribbon" aria-hidden="true" />
      <strong>{rank}.</strong>
      {flag ?? <PixelAvatar name={name} size={44} className="hg-avatar" />}
    </span>
  )
}

function Notice({ query }: { query: string }) {
  return (
    <p className="hg-notice" role="status">
      「{query}」に一致するプレイヤーは見つかりませんでした。
    </p>
  )
}

/* ───────────────────────── War ───────────────────────── */

const WAR_FIRST = 15

function WarBoard({
  query,
  onSelect,
  onNation,
}: {
  query: string
  onSelect: (p: Player) => void
  onNation: (n: NationStats) => void
}) {
  const [view, setView] = useState<'players' | 'nations'>('players')
  return (
    <>
      <div className="hg-ffa-metrics" role="group" aria-label="Warの表示">
        <button type="button" aria-pressed={view === 'players'} onClick={() => setView('players')}>
          プレイヤー
        </button>
        <button type="button" aria-pressed={view === 'nations'} onClick={() => setView('nations')}>
          国家
        </button>
      </div>
      {view === 'players' ? (
        <WarPlayers query={query} onSelect={onSelect} />
      ) : (
        <WarNations query={query} onNation={onNation} />
      )}
    </>
  )
}

function MoreButton({ remaining, onClick }: { remaining: number; onClick: () => void }) {
  return (
    <button type="button" className="hg-more" onClick={onClick}>
      もっと見る（残り{remaining}件）
    </button>
  )
}

/** 侵略数が1以上のプレイヤーを、Warの総合ティア → 侵略数の順に並べる。最初は15位まで */
function WarPlayers({ query, onSelect }: { query: string; onSelect: (p: Player) => void }) {
  const [all, setAll] = useState(false)
  const ranked = useMemo(() => warRanked(getRankings()).map((player, i) => ({ player, rank: i + 1 })), [])
  const filtered = ranked.filter(({ player }) => matches(player, query))
  const searching = query.trim() !== ''
  const visible = all || searching ? filtered : filtered.slice(0, WAR_FIRST)

  if (ranked.length === 0) return <p className="hg-notice">Warに登録されているプレイヤーはまだいません。</p>
  if (filtered.length === 0) return <Notice query={query} />

  return (
    <div className="hg-results-enter">
      <div className="hg-column-labels" aria-hidden="true">
        <span>#</span>
        <span>プレイヤー</span>
        <span>War</span>
      </div>
      {visible.map(({ player, rank }) => {
        const tier = ffaTier(player.ffa.level)
        return (
          <button key={player.name} type="button" className="hg-rank-row" onClick={() => onSelect(player)}>
            <Podium rank={rank} name={player.name} />
            <span className="hg-player">
              <span className="hg-player-head">
                <span className="hg-player-name">{player.name}</span>
                <RegionBadge region={player.region} />
              </span>
              <span className="hg-player-meta">
                War 総合 {tier} ・ 総侵略数 {player.ffa.kills.toLocaleString('ja-JP')}回
              </span>
            </span>
            <span className="hg-chips hg-ffa-values">
              <span className={`hg-ffa-tier t${tierLevel(tier)}`}>総合 {tier}</span>
              <span className="hg-ffa-score">{player.ffa.kills.toLocaleString('ja-JP')}</span>
              <span className="hg-ffa-unit">回</span>
            </span>
          </button>
        )
      })}
      {!all && !searching && filtered.length > WAR_FIRST && (
        <MoreButton remaining={filtered.length - WAR_FIRST} onClick={() => setAll(true)} />
      )}
    </div>
  )
}

function NationFlag({ nation, className }: { nation: NationStats['nation']; className?: string }) {
  return (
    <span className={`hg-flag ${className ?? ''}`} style={{ borderColor: nation.color }}>
      {nation.hasFlag ? <img src={flagUrl(nation)} alt="" loading="lazy" /> : <span aria-hidden="true">🏳</span>}
    </span>
  )
}

/** メンバーのptの合計が多い順。最初は15位まで */
function WarNations({ query, onNation }: { query: string; onNation: (n: NationStats) => void }) {
  const [all, setAll] = useState(false)
  const ranked = useMemo(() => rankNations().map((stats, i) => ({ stats, rank: i + 1 })), [])
  const q = query.trim().toLowerCase()
  const filtered = ranked.filter(({ stats }) => !q || stats.nation.name.toLowerCase().includes(q))
  const visible = all || q ? filtered : filtered.slice(0, WAR_FIRST)

  if (ranked.length === 0) return <p className="hg-notice">国家はまだ登録されていません。</p>
  if (filtered.length === 0) return <p className="hg-notice">「{query}」に一致する国家は見つかりませんでした。</p>

  return (
    <div className="hg-results-enter">
      <div className="hg-column-labels" aria-hidden="true">
        <span>#</span>
        <span>国家</span>
        <span>合計</span>
      </div>
      {visible.map(({ stats, rank }) => (
        <button key={stats.nation.id} type="button" className="hg-rank-row" onClick={() => onNation(stats)}>
          <Podium rank={rank} name={stats.nation.name} flag={<NationFlag nation={stats.nation} className="hg-avatar" />} />
          <span className="hg-player">
            <span className="hg-player-head">
              <span className="hg-player-name">{stats.nation.name}</span>
            </span>
            <span className="hg-player-meta">
              メンバー {stats.members.length + stats.unknown.length}人 ・ 合計 {stats.points} pt
            </span>
          </span>
          <span className="hg-chips hg-ffa-values">
            <span className="hg-ffa-score">{stats.invasions.toLocaleString('ja-JP')}</span>
            <span className="hg-ffa-unit">回</span>
          </span>
        </button>
      ))}
      {!all && !q && filtered.length > WAR_FIRST && (
        <MoreButton remaining={filtered.length - WAR_FIRST} onClick={() => setAll(true)} />
      )}
    </div>
  )
}

/** 国家の詳細: 国旗・合計・Map・メンバー一覧 */
function NationDetail({ stats, onSelect }: { stats: NationStats; onSelect: (p: Player) => void }) {
  const { nation } = stats
  return (
    <>
      <div className="hg-profile-hero">
        <NationFlag nation={nation} className="hg-flag-large" />
        <h2 id="nation-name">{nation.name}</h2>
        <dl className="hg-profile-facts">
          <div>
            <dt>メンバーの合計ポイント</dt>
            <dd>{stats.points} pt</dd>
          </div>
          <div>
            <dt>メンバー全員の総侵略数</dt>
            <dd>{stats.invasions.toLocaleString('ja-JP')}回</dd>
          </div>
        </dl>
        {nation.link && (
          <a className="hg-map-button" href={nation.link} target="_blank" rel="noopener noreferrer">
            Mapで表示
          </a>
        )}
      </div>

      <h3 className="hg-profile-h">メンバー（{stats.members.length + stats.unknown.length}人）</h3>
      <ul className="hg-member-list">
        {stats.roster.map((m) => {
          const role = m.captain ? 'is-captain' : m.ace ? 'is-ace' : ''
          const badges = (
            <>
              {m.captain && (
                <span className="hg-role captain">
                  <RankEmblem points={250} size={16} />
                  キャプテン
                </span>
              )}
              {m.ace && (
                <span className="hg-role ace">
                  <RankEmblem points={80} size={16} />
                  エース
                </span>
              )}
            </>
          )
          if (!m.player) {
            return (
              <li key={m.name} className={`hg-member-unknown ${role}`}>
                <span className="hg-member-name">
                  {m.name}
                  {badges}
                </span>
                <small>選手未登録</small>
              </li>
            )
          }
          const p = m.player
          return (
            <li key={m.name} className={role}>
              <button type="button" onClick={() => onSelect(p)}>
                <PixelAvatar name={p.name} size={28} className="hg-avatar" />
                <span className="hg-member-text">
                  <span className="hg-member-name">
                    <strong>{p.name}</strong>
                    {badges}
                  </span>
                  <small>
                    {p.points} pt ・ 侵略数 {p.ffa.kills.toLocaleString('ja-JP')}回
                  </small>
                </span>
                <RegionBadge region={p.region} />
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/* ───────────────────────── Tier grid ───────────────────────── */

function TierGrid({
  mode,
  query,
  onSelect,
}: {
  mode: ModeId
  query: string
  onSelect: (p: Player) => void
}) {
  const columns = useMemo(() => {
    const ranked = getRankings().filter((p) => p.tiers[mode])
    return [1, 2, 3, 4, 5].map((level) =>
      ranked
        .filter((p) => tierLevel(p.tiers[mode]!.tier) === level)
        .sort((a, b) => {
          const ta = a.tiers[mode]!
          const tb = b.tiers[mode]!
          return (
            Number(isHigh(tb.tier)) - Number(isHigh(ta.tier)) ||
            tb.wins - tb.losses - (ta.wins - ta.losses) ||
            a.name.localeCompare(b.name)
          )
        }),
    )
  }, [mode])

  return (
    <div className="hg-tier-grid hg-results-enter" key={mode}>
      {columns.map((members, i) => {
        const level = i + 1
        const shown = members.filter((p) => matches(p, query))
        return (
          <div key={level} className={`hg-tier-column tier-${level}`}>
            <h2>
              {level === 1 && <Trophy />}
              Tier {level}
            </h2>
            {shown.length === 0 && <p className="hg-vacancy">—</p>}
            {shown.map((p) => {
              const r = p.tiers[mode]!
              const high = isHigh(r.tier)
              return (
                <button
                  key={p.name}
                  type="button"
                  className={`hg-member ${high ? 'high' : 'low'}`}
                  onClick={() => onSelect(p)}
                  title={`${p.name} · ${r.tier}`}
                >
                  <PixelAvatar name={p.name} size={26} className="hg-avatar" />
                  <span className="hg-member-name">{p.name}</span>
                  <RegionBadge region={p.region} />
                  <span className="hg-chevrons" aria-label={high ? 'High Tier' : 'Low Tier'}>
                    {high ? <ChevronsUp /> : <ChevronsDown />}
                  </span>
                </button>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

/* ───────────────────────── Profile ───────────────────────── */

function Profile({ player }: { player: Player }) {
  const rank = getRankings().indexOf(player) + 1
  const ffa = ffaTier(player.ffa.level)
  const owned = modeEntries(player)
  const nation = nationOf(player)
  const first = player.firstTierAt
    ? new Date(player.firstTierAt).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' })
    : null
  return (
    <>
      <div className="hg-profile-hero">
        <div className="hg-profile-avatar" data-rank={rank >= 1 && rank <= 3 ? rank : 'other'}>
          <SkinBust name={player.name} />
        </div>
        <h2 id="profile-name">{player.name}</h2>
        <p className="hg-profile-title" data-level={rankLevel(player.points)}>
          <RankEmblem points={player.points} size={26} />
          <span>{rankTitle(player.points)}</span>
        </p>
        <p className="hg-profile-region">
          <RegionBadge region={player.region} />
          {REGION_NAMES[player.region]}
        </p>
        <dl className="hg-profile-facts">
          <div>
            <dt>所属国</dt>
            <dd>{nation?.name ?? '無所属'}</dd>
          </div>
          {player.discord && (
            <div>
              <dt>Discord</dt>
              <dd>@{player.discord.replace(/^@/, '')}</dd>
            </div>
          )}
          {first && (
            <div>
              <dt>ティア初登録日</dt>
              <dd>{first}</dd>
            </div>
          )}
        </dl>
      </div>

      <h3 className="hg-profile-h">順位</h3>
      <div className="hg-profile-position" data-rank={rank >= 1 && rank <= 3 ? rank : 'other'}>
        <span className="hg-profile-rank">{rank}.</span>
        <span className="hg-profile-pos-label">
          <Trophy /> 総合
        </span>
        <span className="hg-profile-pos-points">
          総合 {player.overall} ・ {player.points} pt
        </span>
      </div>

      <h3 className="hg-profile-h">ティア</h3>
      {owned.length === 0 ? (
        <p className="hg-muted-note">ティアはまだ登録されていません。</p>
      ) : (
        <div className="hg-profile-chips">
          {owned.map(({ mode, result: r }) => {
            return (
              <span key={mode.id} className={`hg-chip t${tierLevel(r.tier)}`} title={`${mode.name}: ${r.tier}`}>
                <span className="hg-chip-icon">
                  <CategoryIcon category={mode.id} />
                </span>
                <span className="hg-chip-label">{r.tier}</span>
              </span>
            )
          })}
        </div>
      )}
      {player.ffa.kills > 0 && (
        <p className="hg-muted-note">
          侵略数 {player.ffa.kills.toLocaleString('ja-JP')}回（{ffa}）
        </p>
      )}

      <h3 className="hg-profile-h">ティア更新履歴</h3>
      <TierHistory name={player.name} />
    </>
  )
}

/* ───────────────────────── Modal ───────────────────────── */

function Modal({
  open,
  onClose,
  labelledBy,
  children,
}: {
  open: boolean
  onClose: () => void
  labelledBy: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="hg-dialog"
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <button className="hg-close" aria-label="閉じる" type="button" onClick={onClose}>
        ×
      </button>
      {children}
    </dialog>
  )
}

/* ───────────────────────── Footer ───────────────────────── */

function SiteFooter() {
  return (
    <footer className="hg-wrap hg-footer">
      <div className="hg-footer-brand">
        <Link to="/" className="hg-brand" aria-label="KaroTiers ホーム">
          <img className="hg-logo" src="/karotiers-logo.svg" alt="KaroTiers" width={140} height={24} />
        </Link>
        <p>{SITE.romaji} · Duel & War ランキング</p>
      </div>
      <nav aria-label="ランキング">
        <strong>ランキング</strong>
        <Link to="/">総合</Link>
        <Link to="/rankings/$mode" params={{ mode: 'war' }}>
          War
        </Link>
        <Link to="/rankings/$mode" params={{ mode: 'sword' }}>
          Sword
        </Link>
        <Link to="/rankings/$mode" params={{ mode: 'crystal' }}>
          Crystal
        </Link>
      </nav>
      <nav aria-label="その他">
        <strong>その他</strong>
        <a href="#server-ip">サーバーIP</a>
        <a href={SITE.discordUrl} target="_blank" rel="noreferrer">
          Discord
        </a>
      </nav>
      <p className="hg-unofficial">
        非公式のかろEarthコミュニティサイトです。KaronNetWork および かろEarth運営チーム による承認・提携はありません。
      </p>
    </footer>
  )
}
